import type { ApplicationSettings } from '../types';
import { demoResidents } from '../data/residents';
export function parseValidUnits(text: string): string[] {
  return [...new Set(text.split(',').map(unit => unit.trim()).filter(Boolean))];
}
export const defaultSettings: ApplicationSettings = {
  buildingName: '525 Adelaide St W', street: '525 Adelaide St W', city: 'Toronto', province: 'ON', postalCode: 'M5V 0N7',
  validUnits: [...new Set(demoResidents.map(resident => resident.unit))], ocrLanguage: 'eng',
  image: { maxDimension: 1280, grayscale: true, contrast: false, threshold: false },
  courierThreshold: 30, courierMargin: 15, fuzzyThreshold: 0.72, retainImages: false
};
