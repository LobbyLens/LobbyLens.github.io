import type { ApplicationSettings } from '../types';
export const defaultSettings: ApplicationSettings = {
  buildingName: 'Harbour House (demo)', street: '99 Bellevue Avenue', city: 'Toronto', province: 'ON', postalCode: 'M5T 2N8',
  validUnits: ['11', ...Array.from({ length: 30 }, (_, i) => String(1001 + i))], ocrLanguage: 'eng',
  image: { maxDimension: 1280, grayscale: true, contrast: false, threshold: false },
  courierThreshold: 30, courierMargin: 15, fuzzyThreshold: 0.72, retainImages: false
};
