import { describe, expect, it } from 'vitest';
import { readSheet } from 'read-excel-file/node';
import { demoResidents } from '../data/residents';
import { prepareResidentImport } from '../services/residentDirectoryImport';

describe('resident directory import', () => {
  it('reads the downloadable sample workbook and skips residents already in the directory', async () => {
    const rows = await readSheet('public/resident-import-sample.xlsx');
    expect(rows[0]).toEqual(['firstName', 'lastName', 'unit', 'aliases', 'email', 'active']);
    const plan = prepareResidentImport(rows, demoResidents, demoResidents.map(resident => resident.unit));
    expect(plan.incoming).toEqual([]);
    expect(plan.skipped).toBe(2);
  });

  it('accepts new units, optional fields and inactive residents', () => {
    const plan = prepareResidentImport([
      ['First Name', 'Last Name', 'Unit', 'Aliases', 'Email', 'Active'],
      ['Asha', 'Patel', 450, 'Ash | A. Patel', 'asha@example.com', 'false'],
      ['asha', 'patel', '450', '', '', 'true']
    ], [], ['11']);
    expect(plan.incoming).toMatchObject([{ fullName: 'Asha Patel', unit: '450', aliases: ['Ash', 'A. Patel'], email: 'asha@example.com', active: false }]);
    expect(plan.newUnits).toEqual(['450']);
    expect(plan.skipped).toBe(1);
  });

  it('rejects missing required values before importing any rows', () => {
    expect(() => prepareResidentImport([
      ['firstName', 'lastName', 'unit'],
      ['Asha', 'Patel', '450'],
      ['No', 'Unit', '']
    ], [], [])).toThrow('Row 3');
  });
});
