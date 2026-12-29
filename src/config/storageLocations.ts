import type { ApplicationSettings } from '../types';

export const defaultStorageLocations = ['B1', 'B2', 'B3', 'CB', 'BW', 'GN', 'PH'];

export function parseStorageLocations(text: string): string[] {
  return [...new Set(text.split(',').map(value => value.trim()).filter(Boolean))];
}

export function getStorageLocations(settings: ApplicationSettings): string[] {
  const saved = parseStorageLocations((settings.storageLocations || []).join(',')).filter(value => value.toLowerCase() !== 'other');
  return saved.length ? saved : defaultStorageLocations;
}
