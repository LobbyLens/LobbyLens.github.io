import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../config/building';
import { demoResidents, venkataAathee } from '../data/residents';
import { addUnit11, addVenkataAathee, applyAdelaideBuilding, replaceResidentRoster } from '../services/storage/migrations';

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

describe('Adelaide building roster migration', () => {
  it('uses the new address and only units occupied by the supplied residents', () => {
    const settings = applyAdelaideBuilding({ ...defaultSettings, street: '99 Bellevue Avenue', postalCode: 'M5T 2N8', courierThreshold: 42 });
    expect(settings).toMatchObject({ buildingName: '525 Adelaide St W', street: '525 Adelaide St W', city: 'Toronto', postalCode: 'M5V 0N7', courierThreshold: 42 });
    expect(settings.validUnits).toEqual(['11', '335', '1202', '1127', '329', '1620', '1527', '216', '103', '1219']);
  });
  it('replaces old residents while preserving Venkata’s saved record', () => {
    const savedVenkata = { ...venkataAathee, email: 'saved@example.com' };
    const roster = replaceResidentRoster([{ ...demoResidents[1], id: 'old-resident' }, savedVenkata]);
    expect(roster).toHaveLength(11);
    expect(roster.map(resident => resident.fullName)).toEqual([
      'Venkata Aathee', 'Yasmeen Ferris', 'Hassiba Ferris', 'Kayla Neveu Gordon', 'Ari Armani',
      'Heather MacDonald', 'Kate Beers', 'Kirean Neath', 'Julie Toth', 'Jessica Barwell', 'Ranjeet Massey'
    ]);
    expect(roster[0].email).toBe('saved@example.com');
    expect(roster.some(resident => resident.id === 'old-resident')).toBe(false);
  });
});
