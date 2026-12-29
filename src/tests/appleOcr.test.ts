import { describe, expect, it } from 'vitest';
import { APPLE_OCR_RETURN_PREFIX, APPLE_OCR_RETURN_URL, APPLE_SHORTCUT_URL, textFromShortcutHash } from '../config/appleShortcut';
import { defaultCouriers } from '../config/couriers/defaults';
import { defaultSettings } from '../config/building';
import { demoResidents } from '../data/residents';
import { analyzeLabelText } from '../services/labelAnalysis';
import { amazonWeightBeforeName, fleetOpticsDifferentAddress, fleetOpticsStandaloneUnit, icsCourierStandaloneUnit, upsBilingualDestination } from './fixtures/ocrTexts';

describe('Apple Shortcuts raw text analysis', () => {
  it('launches the LobbyLens shortcut', () => expect(APPLE_SHORTCUT_URL).toBe('shortcuts://run-shortcut?name=LobbyLens'));
  it('shows the production return link in shortcut setup', () => {
    expect(APPLE_OCR_RETURN_URL).toBe('https://lobbylens.github.io/scan/apple-ocr/');
    expect(APPLE_OCR_RETURN_PREFIX).toBe('https://lobbylens.github.io/scan/apple-ocr/#ocr=');
  });
  it('decodes multiline shortcut text from a URL fragment', () => {
    const raw = 'Venkata Aathee\n11-99 Bellevue Avenue\nM5T 2N8 Toronto\nTracking A+B & C#7';
    expect(textFromShortcutHash(`#ocr=${encodeURIComponent(raw)}`)).toBe(raw);
    expect(textFromShortcutHash(`#ocr=${raw}`)).toBe(raw);
    expect(textFromShortcutHash('#ocr=')).toBe('');
    expect(textFromShortcutHash('#other=value')).toBeNull();
  });
  it('classifies, extracts, validates the building and verifies the resident without image regions', () => {
    const raw = 'AMAZON\nVenkata Aathee\n11-525 Adelaide St W\nM5V 0N7 Toronto, Ontario Canada\nTBC121645496009';
    const result = analyzeLabelText(raw, defaultSettings, defaultCouriers, demoResidents);
    expect(result.fields.courier).toBe('Amazon Logistics');
    expect(result.fields.recipientName).toBe('Venkata Aathee');
    expect(result.fields.unit).toBe('11');
    expect(result.fields.street).toBe('525 Adelaide St W');
    expect(result.fields.warnings).toEqual([]);
    expect(result.residentMatch.status).toBe('verified');
    expect(result.residentMatch.suggested?.fullName).toBe('Venkata Aathee');
    expect(result).not.toHaveProperty('confidence');
    expect(result).not.toHaveProperty('regions');
    expect(Object.values(result.timings).every(Number.isFinite)).toBe(true);
  });

  it('keeps building conflicts visible for confirmation', () => {
    const raw = 'UPS\nSHIP TO\nYASMEEN FERRIS\nUNIT 335\n200 QUEEN STREET WEST\nTORONTO ON M5V 0N7';
    const result = analyzeLabelText(raw, defaultSettings, defaultCouriers, demoResidents);
    expect(result.fields.warnings.join(' ')).toMatch(/street address conflicts/);
    expect(result.residentMatch.status).toBe('unresolved');
  });
  it('accepts the full Street West spelling for the configured St W address', () => {
    const raw = 'UPS\nSHIP TO\nYasmeen Ferris\n335-525 Adelaide Street West\nToronto ON M5V 0N7';
    const result = analyzeLabelText(raw, defaultSettings, defaultCouriers, demoResidents);
    expect(result.fields.unit).toBe('335');
    expect(result.fields.warnings).toEqual([]);
    expect(result.residentMatch.status).toBe('verified');
  });
  it('finds Kirean after contact lines and a standalone unit', () => {
    const result = analyzeLabelText(icsCourierStandaloneUnit, defaultSettings, defaultCouriers, demoResidents);
    expect(result.fields.recipientName).toBe('Kirean Neath');
    expect(result.fields.unit).toBe('1527');
    expect(result.fields.street).toBe('525 Adelaide Street West');
    expect(result.fields.city).toBe('Toronto');
    expect(result.residentMatch.status).toBe('verified');
    expect(result.residentMatch.suggested?.fullName).toBe('Kirean Neath');
  });
  it('keeps Julie matched when the unit follows the street on its own line', () => {
    const result = analyzeLabelText(fleetOpticsStandaloneUnit, defaultSettings, defaultCouriers, demoResidents);
    expect(result.fields.recipientName).toBe('JULIE TOTH');
    expect(result.fields.unit).toBe('216');
    expect(result.residentMatch.status).toBe('verified');
    expect(result.residentMatch.suggested?.fullName).toBe('Julie Toth');
  });
  it('extracts a different FleetOptics destination and leaves the resident unresolved', () => {
    const result = analyzeLabelText(fleetOpticsDifferentAddress, defaultSettings, defaultCouriers, demoResidents);
    expect(result.fields.courier).toBe('Unknown courier');
    expect(result.fields.recipientName).toBe('Anirudh S');
    expect(result.fields.street).toBe('50 Bruyeres Mews');
    expect(result.fields.unit).toBe('1107');
    expect(result.fields.city).toBe('Toronto');
    expect(result.fields.province).toBe('ON');
    expect(result.fields.postalCode).toBe('M5V 0H8');
    expect(result.fields.warnings.join(' ')).toMatch(/street address conflicts/i);
    expect(result.fields.warnings.join(' ')).toMatch(/postal code conflicts/i);
    expect(result.fields.warnings.join(' ')).toMatch(/unit is not in the building directory/i);
    expect(result.residentMatch.status).toBe('unresolved');
    expect(result.residentMatch.conflicts).toContain('Building street conflicts');
    expect(result.residentMatch.conflicts).toContain('Postal code conflicts');
    const alternateSender = fleetOpticsDifferentAddress.replace('400 Harry Walker Parkway South', '400 Harry Walker Road');
    const withoutDirectory = analyzeLabelText(alternateSender, defaultSettings, defaultCouriers, []);
    expect(withoutDirectory.fields.recipientName).toBe('Anirudh S');
    expect(withoutDirectory.fields.street).toBe('50 Bruyeres Mews');
    expect(withoutDirectory.residentMatch.status).toBe('unresolved');
  });
  it('extracts Ari rather than the weight when suite is on its own line', () => {
    const result = analyzeLabelText(amazonWeightBeforeName, defaultSettings, defaultCouriers, demoResidents);
    expect(result.fields.courier).toBe('Amazon Logistics');
    expect(result.fields.recipientName).toBe('ARI ARMANI');
    expect(result.fields.unit).toBe('1127');
    expect(result.fields.street).toBe('525 ADELAIDE ST W');
    expect(result.fields.postalCode).toBe('M5V 0N7');
    expect(result.fields.warnings).toEqual([]);
    expect(result.residentMatch.status).toBe('verified');
    expect(result.residentMatch.suggested?.fullName).toBe('Ari Armani');
    expect(analyzeLabelText(amazonWeightBeforeName, defaultSettings, defaultCouriers, []).fields.recipientName).toBe('ARI ARMANI');
    expect(analyzeLabelText(amazonWeightBeforeName.replace(/TBC\s?135474541009/g, ''), defaultSettings, defaultCouriers, demoResidents).fields.recipientName).toBe('ARI ARMANI');
  });
  it('ignores an inline weight after a recipient anchor', () => {
    const raw = 'TO: 2.1 Lbs\nARI ARMANI\n525 ADELAIDE ST W\nSUITE 1127\nM5V 0N7 TORONTO ON';
    const result = analyzeLabelText(raw, defaultSettings, defaultCouriers, demoResidents);
    expect(result.fields.recipientName).toBe('ARI ARMANI');
    expect(result.residentMatch.status).toBe('verified');
  });
  it('leaves recipient empty when a weight is the only text near the address', () => {
    const raw = '2.1 Lbs\n525 ADELAIDE ST W\nSUITE 1127\nM5V 0N7 TORONTO ON';
    const result = analyzeLabelText(raw, defaultSettings, defaultCouriers, demoResidents);
    expect(result.fields.recipientName).toBe('');
    expect(result.residentMatch.status).not.toBe('verified');
  });
  it('keeps a different readable postal code as a conflict', () => {
    const raw = amazonWeightBeforeName.replace('M5V ON7', 'M5V 0N8');
    const result = analyzeLabelText(raw, defaultSettings, defaultCouriers, demoResidents);
    expect(result.fields.postalCode).toBe('M5V 0N8');
    expect(result.residentMatch.status).toBe('unresolved');
  });
  it('does not correct a fuzzy postal code for a different street', () => {
    const raw = amazonWeightBeforeName.replace('525 ADELAIDE ST W', '200 QUEEN ST W');
    const result = analyzeLabelText(raw, defaultSettings, defaultCouriers, demoResidents);
    expect(result.fields.postalCode).toBe('');
    expect(result.residentMatch.status).toBe('unresolved');
  });
  it('finds Ranjeet after a bilingual destination marker and phone number', () => {
    const result = analyzeLabelText(upsBilingualDestination, defaultSettings, defaultCouriers, demoResidents);
    expect(result.fields.courier).toBe('UPS');
    expect(result.fields.recipientName).toBe('RANJEET MASSEY');
    expect(result.fields.unit).toBe('1219');
    expect(result.fields.street).toBe('525 ADELAIDE ST W');
    expect(result.fields.postalCode).toBe('M5V 0N7');
    expect(result.residentMatch.status).toBe('verified');
    expect(result.residentMatch.suggested?.fullName).toBe('Ranjeet Massey');
  });
  it('does not treat an unrelated number after the street as a unit', () => {
    const raw = 'TO\nKirean Neath\n525 Adelaide St W\n12345\nToronto ON M5V 0N7';
    const result = analyzeLabelText(raw, defaultSettings, defaultCouriers, demoResidents);
    expect(result.fields.unit).toBe('');
    expect(result.residentMatch.status).not.toBe('verified');
  });
});
