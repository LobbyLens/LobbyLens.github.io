import type { Resident } from '../types';
import { newId } from '../utils/id';

export const residentImportColumns = ['firstName', 'lastName', 'unit', 'aliases', 'email', 'active'] as const;

const cellText = (value: unknown) => value == null ? '' : String(value).trim();
const headerKey = (value: unknown) => cellText(value).toLowerCase().replace(/[^a-z0-9]/g, '');
const residentKey = (firstName: string, lastName: string, unit: string) =>
  `${firstName} ${lastName}|${unit}`.toLowerCase().replace(/\s+/g, ' ').trim();

export interface ResidentImportPlan {
  incoming: Resident[];
  skipped: number;
  newUnits: string[];
}

export function prepareResidentImport(rows: readonly (readonly unknown[])[], existing: readonly Resident[], validUnits: readonly string[]): ResidentImportPlan {
  const header = (rows[0] || []).map(headerKey);
  const firstNameIndex = header.indexOf('firstname');
  const lastNameIndex = header.indexOf('lastname');
  const unitIndex = header.indexOf('unit');
  if (firstNameIndex < 0 || lastNameIndex < 0 || unitIndex < 0) {
    throw new Error('The file needs firstName, lastName and unit columns. Download the sample Excel file for the format.');
  }
  const index = (name: string) => header.indexOf(name);
  const value = (row: readonly unknown[], name: string) => cellText(row[index(name)]);
  const seen = new Set(existing.map(resident => residentKey(resident.firstName, resident.lastName, resident.unit)));
  const units = new Set(validUnits);
  const newUnits: string[] = [];
  const incoming: Resident[] = [];
  let skipped = 0;
  let populated = 0;

  rows.slice(1).forEach((row, offset) => {
    if (!row.some(cell => cellText(cell))) return;
    populated++;
    const rowNumber = offset + 2;
    const firstName = cellText(row[firstNameIndex]);
    const lastName = cellText(row[lastNameIndex]);
    const unit = cellText(row[unitIndex]);
    if (!firstName || !lastName || !unit) throw new Error(`Row ${rowNumber}: enter firstName, lastName and unit.`);
    const activeValue = value(row, 'active').toLowerCase();
    if (activeValue && !['true', 'false', 'yes', 'no', '1', '0', 'active', 'inactive'].includes(activeValue)) {
      throw new Error(`Row ${rowNumber}: active must be true or false (yes/no and 1/0 also work).`);
    }
    const key = residentKey(firstName, lastName, unit);
    if (seen.has(key)) { skipped++; return; }
    seen.add(key);
    if (!units.has(unit)) { units.add(unit); newUnits.push(unit); }
    incoming.push({
      id: newId(), firstName, lastName, fullName: `${firstName} ${lastName}`, unit,
      aliases: value(row, 'aliases').split('|').map(alias => alias.trim()).filter(Boolean),
      email: value(row, 'email'),
      active: !['false', 'no', '0', 'inactive'].includes(activeValue)
    });
  });
  if (!populated) throw new Error('The file has no resident rows. Add residents below the header and try again.');
  return { incoming, skipped, newUnits };
}
