import type { CourierClassificationResult, CourierConfig, CourierRecipientLayout, CourierRule } from '../../types';
export const normalizedText = (s: string) => s.normalize('NFKC').toUpperCase().replace(/\s+/g, ' ').trim();
export function safeRegex(value: string): RegExp | null {
  const syntax = value.replace(/\\./g, '');
  const repeats = [...syntax.matchAll(/\{(\d+)(?:,(\d+))?\}/g)];
  if (value.length > 120 || /[()*+?]/.test(syntax) || /\\[1-9]/.test(value) || repeats.length > 5 || repeats.some(m => +m[1] > 40 || (m[2] !== undefined && (+m[2] > 40 || +m[2] < +m[1])))) return null;
  try { return new RegExp(value, 'i'); } catch { return null; }
}
function validRecipientLayout(value: CourierRecipientLayout | undefined): boolean {
  if (value === undefined) return true;
  if (!value || !Array.isArray(value.headerKeywords) || value.headerKeywords.length > 10 || !value.headerKeywords.every(keyword => typeof keyword === 'string' && keyword.length > 0 && keyword.length <= 60)) return false;
  const lineNumbers = [value.nameLine, value.unitAddressLine, value.postalCityLine];
  return lineNumbers.every(n => Number.isInteger(n) && n >= 1 && n <= 10) && new Set(lineNumbers).size === 3;
}
export function validateCouriers(value: unknown): value is CourierConfig[] {
  return Array.isArray(value) && value.length <= 40 && new Set(value.map(c => c?.id)).size === value.length && value.every(c => c && typeof c.id === 'string' && c.id.length > 0 && typeof c.displayName === 'string' && c.displayName.length > 0 && Array.isArray(c.rules) && c.rules.length <= 30 && c.rules.every((r: CourierRule) =>
    ['keyword', 'regex'].includes(r.type) && typeof r.value === 'string' && r.value.length <= 120 && r.value.length > 0 && typeof r.weight === 'number' && r.weight >= 0 && r.weight <= 100 && typeof r.enabled === 'boolean' && (r.type !== 'regex' || safeRegex(r.value))
  ) && Array.isArray(c.recipientAnchors) && c.recipientAnchors.every((a: string) => typeof a === 'string' && a.length <= 60) && (c.senderAnchors === undefined || (Array.isArray(c.senderAnchors) && c.senderAnchors.every((a: string) => typeof a === 'string' && a.length <= 60))) && Array.isArray(c.trackingPatterns) && c.trackingPatterns.every((p: string) => safeRegex(p)) && validRecipientLayout(c.recipientLayout) && Array.isArray(c.templates) && c.templates.every((t: { id?: unknown; region?: { x?: number; y?: number; width?: number; height?: number } }) => t && typeof t.id === 'string' && t.region && ['x','y','width','height'].every(k => { const n = t.region?.[k as keyof typeof t.region]; return typeof n === 'number' && n >= 0 && n <= 1; }) && t.region.x! + t.region.width! <= 1 && t.region.y! + t.region.height! <= 1));
}
export function classifyCourier(text: string, couriers: CourierConfig[], minimum = 30, margin = 15): CourierClassificationResult {
  const input = normalizedText(text);
  const results = couriers.map(c => {
    const matched: CourierRule[] = [];
    let score = 0;
    for (const rule of c.rules) {
      if (!rule.enabled) continue;
      const regex = rule.type === 'regex' ? safeRegex(rule.value) : new RegExp(`(?:^|[^A-Z0-9])${rule.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^A-Z0-9])`, 'i');
      if (regex?.test(input)) { score += rule.weight; matched.push(rule); }
    }
    return { courier: c.displayName, score, matched };
  }).sort((a, b) => b.score - a.score);
  const top = results[0];
  const ambiguous = top && results[1] && top.score - results[1].score < margin;
  const courier = top && top.score >= minimum && !ambiguous ? top.courier : 'Unknown courier';
  return { courier, score: top?.score ?? 0, alternatives: results.filter(r => r.score > 0).slice(0, 3).map(({ courier, score }) => ({ courier, score })),
    matchedRules: results.flatMap(r => r.matched.map(rule => ({ courier: r.courier, rule }))),
    explanation: !top || top.score < minimum ? 'No courier reached the minimum rule score.' : ambiguous ? 'Several couriers have similar rule scores; confirm manually.' : `Identified ${courier} from ${top.matched.length} matched rule${top.matched.length === 1 ? '' : 's'}.` };
}
