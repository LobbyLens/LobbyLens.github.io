import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../config/building';
import { demoResidents, venkataAathee } from '../data/residents';
import { addUnit11, addVenkataAathee } from '../services/storage/migrations';

describe('unit 11 resident migration', () => {
  it('includes Venkata Aathee as an active resident of unit 11', () => {
    expect(demoResidents).toContainEqual(venkataAathee);
    expect(defaultSettings.validUnits).toContain('11');
  });
  it('adds the resident and unit once while preserving existing data', () => {
    const oldSettings = { ...defaultSettings, validUnits: ['1001'] };
    const oldResidents = demoResidents.filter(r => r.id !== venkataAathee.id);
    const settings = addUnit11(oldSettings);
    const residents = addVenkataAathee(oldResidents);
    expect(settings.validUnits).toEqual(['11', '1001']);
    expect(residents).toHaveLength(oldResidents.length + 1);
    expect(addUnit11(settings)).toBe(settings);
    expect(addVenkataAathee(residents)).toBe(residents);
  });
});
