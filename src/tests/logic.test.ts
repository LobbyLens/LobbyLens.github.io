import { describe, expect, it } from 'vitest';
import { defaultCouriers } from '../config/couriers/defaults';
import { defaultSettings } from '../config/building';
import { demoResidents } from '../data/residents';
import { classifyCourier, validateCouriers } from '../services/courierClassification';
import { extractFields } from '../services/fieldExtraction';
import { matchResident, normalizeName } from '../services/residentMatching';
import { potentialDuplicate, prepareParcelConfirmation } from '../services/parcelManagement';
import type { ExtractedLabelFields, Parcel } from '../types';
import { senderRecipient, unknownCourier, ambiguousCourier } from './fixtures/ocrTexts';

const label = (name = 'YASMEEN FERRIS', unit = 'UNIT 335', address = '525 ADELAIDE ST W') => `UPS STANDARD\nSHIP FROM\nDEPOT COMPANY\n45 DEPOT ROAD\nSHIP TO\n${name}\n${unit}\n${address}\nTORONTO ON M5V 0N7\nTRACKING 1Z999AA10123456784`;
const extract = (text: string) => { const courier = defaultCouriers.find(c => c.displayName === classifyCourier(text, defaultCouriers).courier); return extractFields(text, defaultSettings, courier); };
describe('courier classification', () => {
  it('uses distinctive UPS tracking and keywords', () => { const r = classifyCourier(label(), defaultCouriers); expect(r.courier).toBe('UPS'); expect(r.matchedRules.length).toBeGreaterThan(0); });
  it('falls back for generic digits', () => expect(classifyCourier('TRACKING 123456789012', defaultCouriers).courier).toBe('Unknown courier'));
  it('flags ambiguous supported couriers', () => expect(classifyCourier(ambiguousCourier, defaultCouriers, 30, 40).courier).toBe('Unknown courier'));
  it('rejects invalid or risky regex configurations', () => { const c = structuredClone(defaultCouriers); c[0].rules.push({ type: 'regex', value: '(a+)+', weight: 50, enabled: true }); expect(validateCouriers(c)).toBe(false); });
});
describe('field extraction', () => {
  it('extracts postal code, tracking and recipient rather than sender', () => { const f = extract(label()); expect(f.recipientName).toBe('YASMEEN FERRIS'); expect(f.postalCode).toBe('M5V 0N7'); expect(f.trackingNumber).toBe('1Z999AA10123456784'); expect(f.street).toBe('525 ADELAIDE ST W'); });
  it.each(['UNIT 335','APT 335','SUITE 335','#335','335-525 ADELAIDE ST W','525 ADELAIDE ST W, UNIT 335','525 ADELAIDE ST W, 335'])('extracts unit format %s', format => { const f = extract(`UPS\nSHIP TO\nYASMEEN FERRIS\n${format}\nTORONTO ON M5V 0N7`); expect(f.unit).toBe('335'); });
  it('warns for missing fields', () => { const f = extract('UNREADABLE LABEL'); expect(f.unit).toBe(''); expect(f.warnings.length).toBeGreaterThan(0); });
  it('flags a conflicting building address', () => expect(extract(label('YASMEEN FERRIS','UNIT 335','200 QUEEN STREET WEST')).warnings.join(' ')).toMatch(/conflicts/));
  it('ignores the sender section before the recipient', () => { const f = extract(senderRecipient); expect(f.recipientName).toBe('JULIE TOTH'); expect(f.street).toBe('525 ADELAIDE ST W'); });
  it('uses generic extraction for an unknown courier', () => { const f = extract(unknownCourier); expect(f.recipientName).toBe('JESSICA BARWELL'); expect(f.unit).toBe('103'); expect(f.courier).toBe('Unknown courier'); });
});
describe('resident matching', () => {
  const fields = (): ExtractedLabelFields => extract(label());
  it('normalizes initials, reversed names and punctuation', () => { expect(normalizeName('Yasmèen  Ferris')).toBe('YASMEEN FERRIS'); for (const name of ['YASMEEN FERRIS','Y Ferris','Ferris, Yasmeen']) { const r = matchResident({ ...fields(), recipientName: name }, demoResidents, defaultSettings); expect(r.suggested?.fullName).toBe('Yasmeen Ferris'); } });
  it('verifies an exact resident with matching building and unit', () => expect(matchResident(fields(), demoResidents, defaultSettings).status).toBe('verified'));
  it('shows only the exact resident when name, unit and building agree', () => {
    const result = matchResident(fields(), demoResidents, defaultSettings);
    expect(result.candidates.map(c => c.resident.fullName)).toEqual(['Yasmeen Ferris']);
  });
  it('does not suggest residents based on the building address alone', () => {
    const result = matchResident({ ...fields(), recipientName: '', unit: '335' }, demoResidents, defaultSettings);
    expect(result.candidates.map(c => c.resident.fullName)).toEqual(['Yasmeen Ferris', 'Hassiba Ferris']);
  });
  it('suggests a possible fuzzy name match', () => { const r = matchResident({ ...fields(), recipientName: 'YASMEEN FERRS' }, demoResidents, defaultSettings); expect(['possible','verified']).toContain(r.status); });
  it('does not verify a conflicting name and unit', () => expect(matchResident({ ...fields(), unit: '1202' }, demoResidents, defaultSettings).status).toBe('unresolved'));
  it('rejects a conflicting building', () => expect(matchResident({ ...fields(), street: '200 Queen Street West' }, demoResidents, defaultSettings).status).toBe('unresolved'));
  it('does not resolve missing information', () => expect(matchResident({ ...fields(), recipientName: '', unit: '', street: '' }, demoResidents, defaultSettings).status).toBe('unresolved'));
});
describe('duplicate detection', () => {
  const parcel = { courier: 'UPS', trackingNumber: '1Z 999-AA', id: 'one' } as Parcel;
  it('compares normalized courier and tracking number', () => expect(potentialDuplicate([parcel], 'ups', '1z999aa')?.id).toBe('one'));
  it('does not deduplicate missing tracking numbers', () => expect(potentialDuplicate([parcel], 'UPS', '')).toBeUndefined());
});

describe('parcel confirmation', () => {
  const original = extract(label());
  const yasmeen = demoResidents.find(resident => resident.fullName === 'Yasmeen Ferris')!;
  const hassiba = demoResidents.find(resident => resident.fullName === 'Hassiba Ferris')!;

  it('keeps the extracted recipient for the default verified match', () => {
    const result = prepareParcelConfirmation(original, original, yasmeen, yasmeen.id, 'apple-shortcuts');
    expect(result.corrected.recipientName).toBe('YASMEEN FERRIS');
    expect(result.corrected.unit).toBe('335');
    expect(result.manualCorrection).toBe(false);
  });

  it('records the manually chosen resident in the same unit and preserves the OCR original', () => {
    const result = prepareParcelConfirmation(original, original, hassiba, yasmeen.id, 'apple-shortcuts');
    expect(result.corrected.recipientName).toBe('Hassiba Ferris');
    expect(result.corrected.unit).toBe('335');
    expect(result.manualCorrection).toBe(true);
    expect(original.recipientName).toBe('YASMEEN FERRIS');
  });

  it('uses the selected resident unit when a different unit is chosen', () => {
    const kayla = demoResidents.find(resident => resident.fullName === 'Kayla Neveu Gordon')!;
    const result = prepareParcelConfirmation(original, original, kayla, yasmeen.id, 'apple-shortcuts');
    expect(result.corrected.recipientName).toBe('Kayla Neveu Gordon');
    expect(result.corrected.unit).toBe('1202');
  });
});
