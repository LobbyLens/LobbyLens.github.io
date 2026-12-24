import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../config/building';
import { demoResidents, venkataAathee } from '../data/residents';
import { addUnit11, applyAdelaideBuilding, removeDefaultResidents } from '../services/storage/migrations';

describe('building settings migrations', () => {
  it('keeps unit 11 available without adding a resident', () => {
    const oldSettings = { ...defaultSettings, validUnits: ['1001'] };
    const settings = addUnit11(oldSettings);
    expect(settings.validUnits).toEqual(['11', '1001']);
    expect(addUnit11(settings)).toBe(settings);
  });
  it('updates the Adelaide address and known units', () => {
    const settings = applyAdelaideBuilding({ ...defaultSettings, street: '99 Bellevue Avenue', postalCode: 'M5T 2N8', courierThreshold: 42 });
    expect(settings).toMatchObject({ buildingName: '525 Adelaide St W', street: '525 Adelaide St W', city: 'Toronto', postalCode: 'M5V 0N7', courierThreshold: 42 });
    expect(settings.validUnits).toEqual(['11', '335', '1202', '1127', '329', '1620', '1527', '216', '103', '1219']);
  });
});

describe('default resident removal', () => {
  it('clears the seeded roster while preserving user-added and renamed residents', () => {
    const added = { ...venkataAathee, id: 'user-added-venkata' };
    const renamed = { ...venkataAathee, fullName: 'Venkata Newname', lastName: 'Newname' };
    expect(removeDefaultResidents([...demoResidents, added, renamed])).toEqual([added, renamed]);
    expect(removeDefaultResidents([])).toEqual([]);
  });
});
