import type { ApplicationSettings, CourierConfig, CourierRecipientLayout, ExtractedLabelFields, OCRTextRegion } from '../../types';
import { normalizedText, safeRegex } from '../courierClassification';
const postal = /\b([A-Z]\d[A-Z])[ -]?(\d[A-Z]\d)\b/i;
const weight = /\b\d+(?:[.,]\d+)?\s*(?:LB|LBS|KG|KGS|G|OZ)\b/i;
const unitPatterns = [/(?:UNIT|APT|APARTMENT|SUITE|STE|#)\s*([A-Z]?\d{2,5}[A-Z]?)/i, /\b([A-Z]?\d{2,5}[A-Z]?)-\d{1,6}\s+\w+\s+(?:STREET|ST|AVENUE|AVE|ROAD|RD|BOULEVARD|BLVD)\b/i, /\b\d{1,6}\s+\w+\s+(?:STREET|ST|AVENUE|AVE|ROAD|RD|BOULEVARD|BLVD)[^\n]*?,\s*([A-Z]?\d{2,5}[A-Z]?)\b/i];
const streetPattern = /\b\d{1,6}\s+[A-Z0-9.' -]+?\s+(?:STREET|ST|AVENUE|AVE|ROAD|RD|BOULEVARD|BLVD|DRIVE|DR|MEWS)\b(?:\s+(?:WEST|EAST|NORTH|SOUTH|W|E|N|S))?/i;
const genericRecipientAnchors = ['SHIP TO', 'DELIVER TO', 'RECIPIENT', 'CONSIGNEE', 'DESTINATAIRE', 'TO'];
const genericSenderAnchors = ['SHIP FROM', 'FROM', 'RETURN ADDRESS', 'SENDER'];
const anchorRegex = (anchors: string[]) => new RegExp(`^(?:${anchors.map(a => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b(?:\\/(?:DEST|DESTINATAIRE|À|A|DE))?\\s*[:\\-]?\\s*(.*)$`, 'i');
const ignored = /^(?:TRACKING|TRK|REF|ORDER|QTY|WEIGHT|BILL|DATE|SERVICE|CANADA|TORONTO|ON\b|POSTAL)/i;
const nameLine = /^[\p{L}][\p{L}.'’,-]*(?:\s+[\p{L}][\p{L}.'’,-]*){1,5}$/u;
function plausibleName(line: string, recipientAnchor: RegExp, senderAnchor: RegExp): boolean {
  return nameLine.test(line) && !ignored.test(line) && !weight.test(line) && !recipientAnchor.test(line) && !senderAnchor.test(line);
}
const implicitThreeLineLayout: CourierRecipientLayout = { nameLine: 1, unitAddressLine: 2, postalCityLine: 3, headerKeywords: [] };
export function normalizeAddress(s: string) { return normalizedText(s).replace(/\bST\b/g, 'STREET').replace(/\bAVE\b/g, 'AVENUE').replace(/\bRD\b/g, 'ROAD').replace(/\bW\b/g, 'WEST').replace(/\bE\b/g, 'EAST').replace(/\bN\b/g, 'NORTH').replace(/\bS\b/g, 'SOUTH').replace(/[.,]/g, ''); }
function readPostalCode(source: string, settings: ApplicationSettings, addressMatchesBuilding: boolean): string {
  const exact = source.match(postal);
  if (exact) return `${exact[1].toUpperCase()} ${exact[2].toUpperCase()}`;
  const expected = settings.postalCode.toUpperCase().replace(/\s/g, '');
  for (const match of source.matchAll(/\b([A-Z0-9]{3})[ -]?([A-Z0-9]{3})\b/gi)) {
    const candidate = `${match[1]}${match[2]}`.toUpperCase().split('').map((character, index) => index % 2 && character === 'O' ? '0' : character).join('');
    if (!/^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(candidate)) continue;
    // Do not infer the configured postal code from ambiguous OCR when the street conflicts.
    if (candidate === expected) return addressMatchesBuilding ? settings.postalCode.toUpperCase() : '';
    return `${candidate.slice(0, 3)} ${candidate.slice(3)}`;
  }
  return '';
}
function layoutLines(lines: string[], settings: ApplicationSettings, layout: CourierRecipientLayout | undefined, recipientAnchor: RegExp): string[] | undefined {
  if (!layout) return undefined;
  const length = Math.max(layout.nameLine, layout.unitAddressLine, layout.postalCityLine);
  const buildingStreet = normalizeAddress(settings.street);
  const buildingPostal = settings.postalCode.toUpperCase().replace(/\s/g, '');
  let best: { lines: string[]; score: number } | undefined;
  for (let start = 0; start + length <= lines.length; start++) {
    const selected = lines.slice(start, start + length);
    const nameIndex = layout.nameLine - 1;
    if (recipientAnchor.test(selected[nameIndex])) {
      const inline = selected[nameIndex].replace(recipientAnchor, '$1').trim();
      if (inline) selected[nameIndex] = inline;
    }
    const name = selected[nameIndex].replace(/^\s*(?:[|!]\s*)*(?:[01]\s+)?/, '').trim();
    selected[nameIndex] = name;
    const address = selected[layout.unitAddressLine - 1];
    const postalCity = selected[layout.postalCityLine - 1];
    if (!name || !/^[\p{L}][\p{L} .,'’-]*$/u.test(name) || name.replace(/[^\p{L}]/gu, '').length < 3 || ignored.test(name) || recipientAnchor.test(name) || genericSenderAnchors.some(anchor => normalizedText(name) === anchor) || layout.headerKeywords.some(keyword => normalizedText(name).includes(normalizedText(keyword)))) continue;
    if (!streetPattern.test(address) || !(postal.test(postalCity) || new RegExp(`\\b${settings.city}\\b`, 'i').test(postalCity))) continue;
    const score = 1
      + (normalizeAddress(address).includes(buildingStreet) ? 6 : 0)
      + (unitFromAddressLine(address, settings.validUnits) ? 2 : 0)
      + (postal.test(postalCity) ? 2 : 0)
      + (postalCity.toUpperCase().replace(/\s/g, '').includes(buildingPostal) ? 3 : 0)
      + (start > 0 && recipientAnchor.test(lines[start - 1]) ? 4 : 0);
    if (!best || score > best.score) best = { lines: selected, score };
  }
  return best?.lines;
}
function unitFromAddressLine(line: string, validUnits: string[]): string {
  const explicit = line.match(unitPatterns[0])?.[1]?.toUpperCase();
  if (explicit) return explicit;
  const prefix = line.match(/^\s*([A-Z]?\d{1,5}[A-Z]?)\s*(?:[,-]\s*|\s+)(?=\d{1,6}\s+[A-Z])/i)?.[1]?.toUpperCase();
  return prefix && validUnits.includes(prefix) ? prefix : '';
}
function withoutUnitPrefix(line: string, unit: string): string {
  if (!unit) return line;
  const prefix = new RegExp(`^\\s*(?:(?:UNIT|APT|APARTMENT|SUITE|STE|#)\\s*)?${unit}\\s*(?:[,-]\\s*|\\s+)(?=\\d{1,6}\\s+[A-Z])`, 'i');
  return line.replace(prefix, '').trim();
}
export function extractFields(text: string, settings: ApplicationSettings, courier: CourierConfig | undefined, regions: OCRTextRegion[] = []): ExtractedLabelFields {
  const lines = text.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const recipientAnchor = anchorRegex([...new Set([...genericRecipientAnchors, ...(courier?.recipientAnchors || [])])]);
  const senderAnchor = anchorRegex([...new Set([...genericSenderAnchors, ...(courier?.senderAnchors || [])])]);
  let anchorIndex = lines.findIndex(l => recipientAnchor.test(l));
  let start = anchorIndex;
  if (start < 0 && regions.length) {
    const anchor = regions.find(r => r.level === 'line' && recipientAnchor.test(r.text));
    if (anchor) { anchorIndex = lines.findIndex(l => l.includes(anchor.text.trim())); start = anchorIndex; }
  }
  const buildingStreet = normalizeAddress(settings.street);
  if (start < 0) { const buildingIndex = lines.findIndex(l => normalizeAddress(l).includes(buildingStreet)); if (buildingIndex >= 0) start = Math.max(0, buildingIndex - 3); }
  const recipientLayout = courier?.recipientLayout ?? (!courier ? implicitThreeLineLayout : undefined);
  const configuredLines = layoutLines(anchorIndex >= 0 ? lines.slice(anchorIndex) : lines, settings, recipientLayout, recipientAnchor);
  let section = configuredLines || (start >= 0 ? lines.slice(start, start + 12) : lines);
  const nextSender = section.findIndex((l, i) => i > 0 && senderAnchor.test(l));
  if (nextSender >= 0) section = section.slice(0, nextSender);
  const recipientLines = section.filter(l => !senderAnchor.test(l));
  const layoutAddress = configuredLines?.[recipientLayout!.unitAddressLine - 1] || '';
  const layoutUnit = layoutAddress ? unitFromAddressLine(layoutAddress, settings.validUnits) : '';
  const addressLine = layoutAddress || recipientLines.find(l => normalizeAddress(l).includes(buildingStreet)) || recipientLines.find(l => streetPattern.test(l)) || '';
  const street = withoutUnitPrefix(addressLine, layoutUnit).match(streetPattern)?.[0] || '';
  const addressIndex = recipientLines.indexOf(addressLine);
  const addressMatchesBuilding = normalizeAddress(addressLine).includes(buildingStreet);
  const standaloneCandidate = addressIndex >= 0 ? recipientLines[addressIndex + 1]?.match(/^(?:UNIT|APT|APARTMENT|SUITE|STE|#)?\s*([A-Z]?\d{1,5}[A-Z]?)$/i)?.[1].toUpperCase() || '' : '';
  const followingLine = addressIndex >= 0 ? recipientLines[addressIndex + 2] || '' : '';
  const followsAddress = /\b(?:ON|QC|BC|AB|MB|SK|NS|NB|PE|NL|NT|NU|YT)\b/i.test(followingLine)
    || new RegExp(`\\b${settings.city}\\b`, 'i').test(followingLine);
  const standaloneUnit = standaloneCandidate && (settings.validUnits.includes(standaloneCandidate) || (standaloneCandidate.length <= 4 && followsAddress)) ? standaloneCandidate : '';
  const unitSource = recipientLines.join('\n');
  const candidates = unitPatterns.flatMap(p => [...unitSource.matchAll(new RegExp(p.source, 'gi'))].map(m => m[1].toUpperCase()));
  const unit = layoutUnit || candidates.find(u => settings.validUnits.includes(u)) || standaloneUnit || candidates[0] || '';
  const layoutPostalCity = configuredLines?.[recipientLayout!.postalCityLine - 1] || '';
  const postalCode = readPostalCode(layoutPostalCity || recipientLines.join(' '), settings, addressMatchesBuilding);
  const anchorLine = anchorIndex >= 0 ? lines[anchorIndex].replace(recipientAnchor, '$1').trim() : '';
  const configuredName = configuredLines?.[recipientLayout!.nameLine - 1] || '';
  const nearAddressName = addressIndex > 0 ? recipientLines.slice(Math.max(0, addressIndex - 5), addressIndex).reverse().find(l => plausibleName(l, recipientAnchor, senderAnchor)) : '';
  const likelyName = configuredName || (plausibleName(anchorLine, recipientAnchor, senderAnchor) ? anchorLine : nearAddressName || recipientLines.find((l, i) => i < 4 && l !== lines[start] && !streetPattern.test(l) && !ignored.test(l) && !unitPatterns[0].test(l) && /^[A-Z ,.'-]{3,}$/i.test(l)) || '');
  const recipientName = likelyName.replace(/\b(?:UNIT|APT|SUITE|STE)\b.*$/i, '').trim();
  const trackingLine = lines.find(l => /TRACKING|TRACK #|TRK|WAYBILL/i.test(l)) || '';
  let trackingNumber = '';
  for (const p of courier?.trackingPatterns || []) { const m = text.match(safeRegex(p) || /$^/); if (m) { trackingNumber = m[0]; break; } }
  if (!trackingNumber) trackingNumber = trackingLine.match(/(?:TRACKING(?: NO| NUMBER)?|TRACK #|TRK|WAYBILL)\s*[:#-]?\s*([A-Z0-9-]{8,30})/i)?.[1] || '';
  const warnings: string[] = [];
  if (!recipientName) warnings.push('Recipient name could not be read reliably.');
  if (!unit) warnings.push('Unit number is missing.');
  else if (!settings.validUnits.includes(unit)) warnings.push('Unit is not in the building directory.');
  if (!street) warnings.push('Recipient street address is missing.');
  else if (!normalizeAddress(street).includes(buildingStreet)) warnings.push('Recipient street address conflicts with the configured building.');
  if (!postalCode) warnings.push('Postal code is missing.');
  if (postalCode && postalCode !== settings.postalCode.toUpperCase()) warnings.push('Postal code conflicts with the configured building.');
  const citySource = layoutPostalCity || recipientLines.join(' ');
  const city = new RegExp(`\\b${settings.city}\\b`, 'i').test(citySource) ? settings.city : '';
  const province = citySource.match(/\b(?:ON|QC|BC|AB|MB|SK|NS|NB|PE|NL|NT|NU|YT)\b/i)?.[0].toUpperCase() || (/\bONTARIO\b/i.test(citySource) ? 'ON' : '');
  if (!city) warnings.push('City is missing.');
  return { recipientName, unit, street, city, province, postalCode, courier: courier?.displayName || 'Unknown courier', trackingNumber, warnings };
}
