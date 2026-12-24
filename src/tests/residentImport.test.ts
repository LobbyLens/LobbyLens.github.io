import { describe, expect, it } from 'vitest';
import { readSheet } from 'read-excel-file/node';
import { prepareResidentImport } from '../services/residentDirectoryImport';

describe('resident directory import', () => {
  it('provides an empty import template with examples on a separate sheet', async () => {
    const rows = await readSheet('public/resident-import-sample.xlsx');
    expect(rows[0]).toEqual(['firstName', 'lastName', 'unit', 'aliases', 'email', 'active']);
    expect(rows.slice(1).flat().every(value => value == null || value === '')).toBe(true);
    const examples = await readSheet('public/resident-import-sample.xlsx', 'Examples');
    expect(examples[1]).toEqual(['Alex', 'Example', '101', 'A. Example', 'alex@example.com', 'true']);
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
