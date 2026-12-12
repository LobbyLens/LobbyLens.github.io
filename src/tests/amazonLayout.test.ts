import { describe, expect, it } from 'vitest';
import { defaultCouriers } from '../config/couriers/defaults';
import { defaultSettings } from '../config/building';
import { demoResidents } from '../data/residents';
import { classifyCourier, validateCouriers } from '../services/courierClassification';
import { extractFields } from '../services/fieldExtraction';
import { matchResident } from '../services/residentMatching';
import { amazonNoisyName, amazonNoisyTbc, amazonThreeLine, amazonThreeLineNoAnchor, amazonWrongBuilding } from './fixtures/ocrTexts';

const amazon = defaultCouriers.find(c => c.id === 'amazon')!;
const legacySettings = { ...defaultSettings, street: '99 Bellevue Avenue', postalCode: 'M5T 2N8' };
describe('Amazon recipient block layout', () => {
  it('reads name, unit and address, then postal code and city on three lines', () => {
    expect(classifyCourier(amazonThreeLine, defaultCouriers).courier).toBe('Amazon Logistics');
    const fields = extractFields(amazonThreeLine, defaultSettings, amazon);
    expect(fields).toMatchObject({ recipientName: 'VENKATA AATHEE', unit: '11', street: '525 ADELAIDE ST W', postalCode: 'M5V 0N7', city: 'Toronto', province: 'ON', trackingNumber: 'TBA123456789012' });
    expect(matchResident(fields, demoResidents, defaultSettings).status).toBe('verified');
  });
  it('locates the block from the building address when the anchor is missing', () => {
    const fields = extractFields(amazonThreeLineNoAnchor, defaultSettings, amazon);
    expect(fields.recipientName).toBe('VENKATA AATHEE');
    expect(fields.unit).toBe('11');
    expect(fields.street).toBe('525 ADELAIDE ST W');
    expect(fields.postalCode).toBe('M5V 0N7');
  });
  it('extracts the recipient from a noisy real scan with a TBC tracking code', () => {
    expect(classifyCourier(amazonNoisyTbc, defaultCouriers).courier).toBe('Amazon Logistics');
    const fields = extractFields(amazonNoisyTbc, legacySettings, amazon);
    expect(fields).toMatchObject({ recipientName: 'Venkata Aathee', unit: '11', street: '99 Bellevue Avenue', postalCode: 'M5T 2N8', city: 'Toronto', province: 'ON', trackingNumber: 'TBC121645496009' });
    expect(fields.warnings).toEqual([]);
    expect(matchResident(fields, demoResidents, legacySettings).status).toBe('verified');
  });
  it('finds the resident when OCR adds a leading digit to the name and misses courier markers', () => {
    expect(classifyCourier(amazonNoisyName, defaultCouriers).courier).toBe('Unknown courier');
    const fields = extractFields(amazonNoisyName, legacySettings, undefined);
    expect(fields).toMatchObject({ recipientName: 'Venkata Aathee', unit: '11', street: '99 Bellevue Avenue', city: 'Toronto' });
    const match = matchResident(fields, demoResidents, legacySettings);
    expect(match.status).toBe('verified');
    expect(match.candidates.map(c => c.resident.fullName)).toEqual(['Venkata Aathee']);
  });
  it('flags a different building instead of verifying the resident', () => {
    const fields = extractFields(amazonWrongBuilding, defaultSettings, amazon);
    expect(fields.warnings.join(' ')).toMatch(/address conflicts/i);
    expect(matchResident(fields, demoResidents, defaultSettings).status).toBe('unresolved');
  });
  it('does not invent a missing postal code', () => {
    const fields = extractFields(amazonThreeLine.replace('M5V 0N7 TORONTO ON', 'TORONTO ON'), defaultSettings, amazon);
    expect(fields.postalCode).toBe('');
    expect(fields.warnings.join(' ')).toMatch(/postal code is missing/i);
  });
  it('validates configured line positions', () => {
    const couriers = structuredClone(defaultCouriers);
    couriers[0].recipientLayout!.postalCityLine = 2;
    expect(validateCouriers(couriers)).toBe(false);
  });
});
