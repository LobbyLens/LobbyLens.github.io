import { describe, expect, it } from 'vitest';
import { defaultCouriers } from '../config/couriers/defaults';
import { defaultSettings } from '../config/building';
import { demoResidents } from '../data/residents';
import { classifyCourier, validateCouriers } from '../services/courierClassification';
import { extractFields } from '../services/fieldExtraction';
import { matchResident, normalizeName } from '../services/residentMatching';
import { potentialDuplicate } from '../services/parcelManagement';
import type { ExtractedLabelFields, Parcel } from '../types';
import { senderRecipient, unknownCourier, ambiguousCourier } from './fixtures/ocrTexts';

const label = (name = 'MAYA CHEN', unit = 'UNIT 1001', address = '99 BELLEVUE AVENUE') => `UPS STANDARD\nSHIP FROM\nDEPOT COMPANY\n45 DEPOT ROAD\nSHIP TO\n${name}\n${unit}\n${address}\nTORONTO ON M5T 2N8\nTRACKING 1Z999AA10123456784`;
const extract = (text: string) => { const courier = defaultCouriers.find(c => c.displayName === classifyCourier(text, defaultCouriers).courier); return extractFields(text, defaultSettings, courier); };
describe('courier classification', () => {
  it('uses distinctive UPS tracking and keywords', () => { const r = classifyCourier(label(), defaultCouriers); expect(r.courier).toBe('UPS'); expect(r.matchedRules.length).toBeGreaterThan(0); });
  it('falls back for generic digits', () => expect(classifyCourier('TRACKING 123456789012', defaultCouriers).courier).toBe('Unknown courier'));
  it('flags ambiguous supported couriers', () => expect(classifyCourier(ambiguousCourier, defaultCouriers, 30, 40).courier).toBe('Unknown courier'));
  it('rejects invalid or risky regex configurations', () => { const c = structuredClone(defaultCouriers); c[0].rules.push({ type: 'regex', value: '(a+)+', weight: 50, enabled: true }); expect(validateCouriers(c)).toBe(false); });
});
describe('field extraction', () => {
  it('extracts postal code, tracking and recipient rather than sender', () => { const f = extract(label()); expect(f.recipientName).toBe('MAYA CHEN'); expect(f.postalCode).toBe('M5T 2N8'); expect(f.trackingNumber).toBe('1Z999AA10123456784'); expect(f.street).toBe('99 BELLEVUE AVENUE'); });
  it.each(['UNIT 1001','APT 1001','SUITE 1001','#1001','1001-99 BELLEVUE AVENUE','99 BELLEVUE AVENUE, UNIT 1001','99 BELLEVUE AVENUE, 1001'])('extracts unit format %s', format => { const f = extract(`UPS\nSHIP TO\nMAYA CHEN\n${format}\nTORONTO ON M5T 2N8`); expect(f.unit).toBe('1001'); });
  it('warns for missing fields', () => { const f = extract('UNREADABLE LABEL'); expect(f.unit).toBe(''); expect(f.warnings.length).toBeGreaterThan(0); });
  it('flags a conflicting building address', () => expect(extract(label('MAYA CHEN','UNIT 1001','200 QUEEN STREET WEST')).warnings.join(' ')).toMatch(/conflicts/));
  it('ignores the sender section before the recipient', () => { const f = extract(senderRecipient); expect(f.recipientName).toBe('GRACE KIM'); expect(f.street).toBe('99 BELLEVUE AVENUE'); });
  it('uses generic extraction for an unknown courier', () => { const f = extract(unknownCourier); expect(f.recipientName).toBe('LEILA HADDAD'); expect(f.unit).toBe('1006'); expect(f.courier).toBe('Unknown courier'); });
});
describe('resident matching', () => {
  const fields = (): ExtractedLabelFields => extract(label());
  it('normalizes initials, reversed names and punctuation', () => { expect(normalizeName('Màya  Chen')).toBe('MAYA CHEN'); for (const name of ['MAYA CHEN','M Chen','Chen, Maya']) { const r = matchResident({ ...fields(), recipientName: name }, demoResidents, defaultSettings); expect(r.suggested?.fullName).toBe('Maya Chen'); } });
  it('verifies an exact resident with matching building and unit', () => expect(matchResident(fields(), demoResidents, defaultSettings).status).toBe('verified'));
  it('shows only the exact resident when name, unit and building agree', () => {
    const result = matchResident(fields(), demoResidents, defaultSettings);
    expect(result.candidates.map(c => c.resident.fullName)).toEqual(['Maya Chen']);
  });
  it('does not suggest residents based on the building address alone', () => {
    const result = matchResident({ ...fields(), recipientName: '', unit: '1001' }, demoResidents, defaultSettings);
    expect(result.candidates.map(c => c.resident.fullName)).toEqual(['Maya Chen', 'Daniel Chen']);
  });
  it('suggests a possible fuzzy name match', () => { const r = matchResident({ ...fields(), recipientName: 'MAYA CHN' }, demoResidents, defaultSettings); expect(['possible','verified']).toContain(r.status); });
  it('does not verify a conflicting name and unit', () => expect(matchResident({ ...fields(), unit: '1002' }, demoResidents, defaultSettings).status).toBe('unresolved'));
  it('rejects a conflicting building', () => expect(matchResident({ ...fields(), street: '200 Queen Street West' }, demoResidents, defaultSettings).status).toBe('unresolved'));
  it('does not resolve missing information', () => expect(matchResident({ ...fields(), recipientName: '', unit: '', street: '' }, demoResidents, defaultSettings).status).toBe('unresolved'));
});
describe('duplicate detection', () => {
  const parcel = { courier: 'UPS', trackingNumber: '1Z 999-AA', id: 'one' } as Parcel;
  it('compares normalized courier and tracking number', () => expect(potentialDuplicate([parcel], 'ups', '1z999aa')?.id).toBe('one'));
  it('does not deduplicate missing tracking numbers', () => expect(potentialDuplicate([parcel], 'UPS', '')).toBeUndefined());
});
