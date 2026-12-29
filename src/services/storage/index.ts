import { openDB } from 'idb';
import type { ApplicationSettings, CourierConfig, OCRTestResult, Parcel, Resident } from '../../types';
import { defaultSettings } from '../../config/building';
import { amazonRecipientLayout, defaultCouriers } from '../../config/couriers/defaults';
import { addUnit11, applyAdelaideBuilding, removeDefaultResidents, updateDefaultBuildingName } from './migrations';
const dbPromise = openDB('lobbylens-v0', 1, { upgrade(db) { db.createObjectStore('kv'); } });
const migrationPromise = dbPromise.then(async db => {
  const transaction = db.transaction('kv', 'readwrite');
  if (!(await transaction.store.get('resident-venkata-aathee-11-added'))) {
    const settings = (await transaction.store.get('settings')) as ApplicationSettings | undefined;
    await transaction.store.put(addUnit11(settings ?? defaultSettings), 'settings');
    await transaction.store.put(true, 'resident-venkata-aathee-11-added');
  }
  if (!(await transaction.store.get('amazon-three-line-layout-added'))) {
    const savedCouriers = (await transaction.store.get('couriers')) as CourierConfig[] | undefined;
    if (savedCouriers?.some(c => c.id === 'amazon' && !c.recipientLayout)) {
      await transaction.store.put(savedCouriers.map(c => c.id === 'amazon' && !c.recipientLayout ? { ...c, recipientLayout: { ...amazonRecipientLayout } } : c), 'couriers');
    }
    await transaction.store.put(true, 'amazon-three-line-layout-added');
  }
  if (!(await transaction.store.get('amazon-tbc-tracking-added'))) {
    const savedCouriers = (await transaction.store.get('couriers')) as CourierConfig[] | undefined;
    if (savedCouriers) {
      const oldPattern = '\\bTBA[0-9]{12,15}\\b';
      const newPattern = '\\bTB[AC][0-9]{12,15}\\b';
      const updated = savedCouriers.map(c => c.id === 'amazon' && c.trackingPatterns.includes(oldPattern) ? {
        ...c,
        trackingPatterns: c.trackingPatterns.map(p => p === oldPattern ? newPattern : p),
        rules: c.rules.map(rule => rule.type === 'regex' && rule.value === oldPattern ? { ...rule, value: newPattern } : rule)
      } : c);
      await transaction.store.put(updated, 'couriers');
    }
    await transaction.store.put(true, 'amazon-tbc-tracking-added');
  }
  if (!(await transaction.store.get('bellevue-building-address-added'))) {
    const settings = (await transaction.store.get('settings')) as ApplicationSettings | undefined;
    if (settings?.street.toUpperCase() === '100 KING STREET WEST' && settings.postalCode.toUpperCase() === 'M5X 1A9') {
      await transaction.store.put({ ...settings, street: '99 Bellevue Avenue', postalCode: 'M5T 2N8' }, 'settings');
    }
    await transaction.store.put(true, 'bellevue-building-address-added');
  }
  if (!(await transaction.store.get('adelaide-building-roster-added'))) {
    const settings = (await transaction.store.get('settings')) as ApplicationSettings | undefined;
    await transaction.store.put(applyAdelaideBuilding(settings ?? defaultSettings), 'settings');
    await transaction.store.put(true, 'adelaide-building-roster-added');
  }
  if (!(await transaction.store.get('default-resident-roster-removed'))) {
    const residents = (await transaction.store.get('residents')) as Resident[] | undefined;
    if (residents) await transaction.store.put(removeDefaultResidents(residents), 'residents');
    await transaction.store.put(true, 'default-resident-roster-removed');
  }
  if (!(await transaction.store.get('yonge-default-building-name-added'))) {
    const settings = (await transaction.store.get('settings')) as ApplicationSettings | undefined;
    const updated = updateDefaultBuildingName(settings ?? defaultSettings);
    if (updated !== settings) await transaction.store.put(updated, 'settings');
    await transaction.store.put(true, 'yonge-default-building-name-added');
  }
  await transaction.done;
});
async function get<T>(key: string, fallback: T): Promise<T> { await migrationPromise; const db = await dbPromise; return (await db.get('kv', key)) ?? fallback; }
async function put<T>(key: string, value: T) { await migrationPromise; const db = await dbPromise; await db.put('kv', value, key); }
export const storage = {
  settings: () => get<ApplicationSettings>('settings', defaultSettings), saveSettings: (v: ApplicationSettings) => put('settings', v),
  couriers: () => get<CourierConfig[]>('couriers', defaultCouriers), saveCouriers: (v: CourierConfig[]) => put('couriers', v),
  residents: () => get<Resident[]>('residents', []), saveResidents: (v: Resident[]) => put('residents', v),
  saveResidentDirectory: async (residents: Resident[], settings: ApplicationSettings) => {
    await migrationPromise;
    const db = await dbPromise;
    const transaction = db.transaction('kv', 'readwrite');
    await Promise.all([transaction.store.put(residents, 'residents'), transaction.store.put(settings, 'settings')]);
    await transaction.done;
  },
  parcels: () => get<Parcel[]>('parcels', []), saveParcels: (v: Parcel[]) => put('parcels', v),
  tests: () => get<OCRTestResult[]>('tests', []), saveTests: (v: OCRTestResult[]) => put('tests', v),
  exportAll: async () => ({ settings: await storage.settings(), couriers: await storage.couriers(), residents: await storage.residents(), parcels: (await storage.parcels()).map(({ image: _image, ...parcel }) => parcel), tests: await storage.tests() }),
  importAll: async (v: { settings: ApplicationSettings; couriers: CourierConfig[]; residents: Resident[]; parcels: Parcel[]; tests: OCRTestResult[] }) => { await Promise.all([put('settings', v.settings), put('couriers', v.couriers), put('residents', v.residents), put('parcels', v.parcels), put('tests', v.tests)]); }
};
