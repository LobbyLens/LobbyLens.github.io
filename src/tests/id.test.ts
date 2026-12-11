import { describe, expect, it } from 'vitest';
import { newId } from '../utils/id';

describe('local record IDs', () => {
  it('uses getRandomValues when randomUUID is absent on an HTTP LAN origin', () => {
    let next = 0;
    const source = {
      randomUUID: undefined,
      getRandomValues: (array: Uint8Array) => { array.fill(++next); return array; }
    } as unknown as Pick<Crypto, 'randomUUID' | 'getRandomValues'>;
    const first = newId(source);
    const second = newId(source);
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(second).not.toBe(first);
  });
});
