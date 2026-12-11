import type { ApplicationSettings, Resident } from '../../types';
import { venkataAathee } from '../../data/residents';

export function addUnit11(settings: ApplicationSettings): ApplicationSettings {
  return settings.validUnits.includes('11') ? settings : { ...settings, validUnits: ['11', ...settings.validUnits] };
}

export function addVenkataAathee(residents: Resident[]): Resident[] {
  const exists = residents.some(r => r.id === venkataAathee.id || (r.fullName.trim().toLowerCase() === 'venkata aathee' && r.unit === '11'));
  return exists ? residents : [...residents, venkataAathee];
}
