import { describe, expect, it } from 'vitest';
import { ACCESS_MATRIX, ADMIN_AREAS, accessFor, landingFor } from '../src/modules/admin/access.js';

// Transcribed from API_CONTRACT_M1.md "Staff role access matrix" (columns: super_admin, ops,
// verification, finance, support).
const table = `
dashboard    | yes | yes | yes | yes | yes
dispatch     | yes | yes | no  | no  | yes
bookings     | yes | yes | no  | no  | yes
customers    | yes | yes | no  | no  | yes
workers      | yes | yes | yes | no  | yes
verification | yes | no  | yes | no  | no
field-camps  | yes | yes | no  | no  | no
disputes     | yes | yes | no  | yes | yes
rate-cards   | yes | no  | no  | yes | no
societies    | yes | yes | no  | no  | no
payouts      | yes | no  | no  | yes | no
payments     | yes | no  | no  | yes | no
reports      | yes | yes | no  | yes | no
broadcast    | yes | yes | no  | no  | no
staff        | yes | no  | no  | no  | no
settings     | yes | no  | no  | no  | no
audit-log    | yes | no  | no  | no  | no`;

const roles = ['super_admin', 'ops', 'verification', 'finance', 'support'] as const;

describe('staff access matrix', () => {
  const rows = table
    .trim()
    .split('\n')
    .map((l) => l.split('|').map((c) => c.trim()));

  it('covers exactly the 17 contract areas in order', () => {
    expect(rows.map((r) => r[0])).toEqual([...ADMIN_AREAS]);
  });

  it.each(rows.map((r) => [r[0], r.slice(1)] as const))(
    '%s matches the contract',
    (area, cells) => {
      const expected = roles.filter((_, i) => cells[i] === 'yes');
      expect([...ACCESS_MATRIX[area as keyof typeof ACCESS_MATRIX]]).toEqual(expected);
    },
  );

  it('derives access lists and landings', () => {
    expect(accessFor('verification')).toEqual(['dashboard', 'workers', 'verification']);
    expect(landingFor('verification')).toBe('/verification');
    expect(landingFor('finance')).toBe('/payments');
    expect(landingFor('support')).toBe('/dashboard');
  });
});
