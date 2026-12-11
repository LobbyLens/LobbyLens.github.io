import Fuse from 'fuse.js';
import type { ApplicationSettings, ExtractedLabelFields, MatchCandidate, Resident, ResidentMatchResult } from '../../types';
import { normalizeAddress } from '../fieldExtraction';
export function normalizeName(s: string) { return s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z\s,]/g, ' ').replace(/\s+/g, ' ').trim(); }
function nameStrength(input: string, resident: Resident, threshold: number): { score: number; evidence: string[] } {
  const name = normalizeName(input); const full = normalizeName(resident.fullName);
  if (!name) return { score: 0, evidence: [] };
  if (name === full || name === `${normalizeName(resident.lastName)}, ${normalizeName(resident.firstName)}`) return { score: 65, evidence: ['Exact name'] };
  if (resident.aliases.some(a => normalizeName(a) === name)) return { score: 62, evidence: ['Alias'] };
  const parts = name.replace(',', '').split(' '); const first = normalizeName(resident.firstName); const last = normalizeName(resident.lastName);
  if (parts.includes(last) && parts.some(p => p === first || (p.length === 1 && p === first[0]))) return { score: 55, evidence: ['Name and initial'] };
  const fuse = new Fuse([resident.fullName, ...resident.aliases], { includeScore: true, threshold: Math.max(0, 1 - threshold) });
  const similarity = 1 - (fuse.search(input)[0]?.score ?? 1);
  return similarity >= threshold ? { score: Math.round(similarity * 45), evidence: ['Similar name'] } : { score: 0, evidence: [] };
}
export function matchResident(fields: ExtractedLabelFields, residents: Resident[], settings: ApplicationSettings): ResidentMatchResult {
  const streetConflict = !!fields.street && !normalizeAddress(fields.street).includes(normalizeAddress(settings.street));
  const postalConflict = !!fields.postalCode && fields.postalCode.toUpperCase() !== settings.postalCode.toUpperCase();
  const candidates: MatchCandidate[] = residents.filter(r => r.active).map(resident => {
    const name = nameStrength(fields.recipientName, resident, settings.fuzzyThreshold); const evidence = [...name.evidence]; const conflicts: string[] = [];
    let score = name.score;
    if (fields.unit) { if (fields.unit === resident.unit) { score += 35; evidence.push('Unit agrees'); } else if (name.score >= 40) conflicts.push('Name points to a different unit'); }
    if (fields.street && !streetConflict) { score += 10; evidence.push('Building street agrees'); }
    if (fields.postalCode && !postalConflict) { score += 5; evidence.push('Postal code agrees'); }
    if (streetConflict) conflicts.push('Building street conflicts');
    if (postalConflict) conflicts.push('Postal code conflicts');
    return { resident, score, evidence, conflicts };
  }).filter(c => c.evidence.some(e => ['Exact name', 'Alias', 'Name and initial', 'Similar name', 'Unit agrees'].includes(e))).sort((a, b) => b.score - a.score);
  const top = candidates[0];
  const conflict = streetConflict || postalConflict || !!top?.conflicts.length || !!(top && candidates[1] && top.score - candidates[1].score < 10);
  const strongName = top?.evidence.some(e => ['Exact name', 'Alias', 'Name and initial'].includes(e));
  const verified = top && !conflict && strongName && fields.unit === top.resident.unit && !!fields.street && !streetConflict;
  const status = verified ? 'verified' : top && !conflict && (top.score >= 45 || fields.unit === top.resident.unit) ? 'possible' : 'unresolved';
  return { status, suggested: status === 'unresolved' ? undefined : top?.resident, candidates: verified && top ? [top] : candidates.slice(0, 3), evidence: top?.evidence || [],
    conflicts: [...new Set([...(top?.conflicts || []), ...(streetConflict ? ['Building street conflicts'] : []), ...(postalConflict ? ['Postal code conflicts'] : []), ...(top && candidates[1] && top.score - candidates[1].score < 10 ? ['Multiple residents are similarly plausible'] : [])])],
    explanation: status === 'verified' ? 'Name, unit and building agree. Concierge confirmation is still required.' : status === 'possible' ? 'A resident is plausible; please review missing or uncertain details.' : 'Resident match is unresolved or conflicting. Select a resident manually.' };
}
