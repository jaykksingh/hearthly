import type { Address } from '@/types';

/** Default first, then newest first (GET /addresses order). */
export const sortAddresses = (list: Address[]): Address[] =>
  [...list].sort(
    (a, b) =>
      Number(b.is_default) - Number(a.is_default) ||
      b.created_at.localeCompare(a.created_at),
  );

/** With one address left, delete is disabled (CUS-ACC-02, LAST_ADDRESS). */
export const canDeleteAddress = (list: Address[]) => list.length > 1;

/**
 * The list after deleting `id`. Deleting the default promotes the most recent
 * remaining address, as the API does.
 */
export function removeAddress(list: Address[], id: string): Address[] {
  const target = list.find(a => a.id === id);
  const rest = list.filter(a => a.id !== id);
  if (!target || !target.is_default || rest.length === 0) {
    return rest;
  }
  const newest = [...rest].sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  )[0];
  return rest.map(a => ({ ...a, is_default: a.id === newest.id }));
}

/** Makes `id` the only default. */
export const withDefault = (list: Address[], id: string): Address[] =>
  list.map(a => ({ ...a, is_default: a.id === id }));
