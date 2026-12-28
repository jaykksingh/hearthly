import {
  canDeleteAddress,
  removeAddress,
  sortAddresses,
  withDefault,
} from '../src/shared/lib/addresses';
import {
  addressToForm,
  emptyAddress,
  toAddressInput,
} from '../src/features/customer/addressForm';
import type { Address } from '../src/types';

const addr = (id: string, is_default: boolean, day: number): Address => ({
  id,
  user_id: 'u',
  kind: 'house',
  house_no: id,
  area: 'A',
  city: 'C',
  pincode: '201318',
  gate_approval: 'no_gate',
  is_default,
  created_at: `2026-11-0${day}T00:00:00Z`,
  updated_at: `2026-11-0${day}T00:00:00Z`,
});

describe('address default and last-address rules (CUS-ACC-02)', () => {
  const list = [addr('a', true, 1), addr('b', false, 3), addr('c', false, 2)];

  it('sorts default first, then newest', () => {
    expect(sortAddresses(list).map(a => a.id)).toEqual(['a', 'b', 'c']);
  });

  it('disables delete with a single address', () => {
    expect(canDeleteAddress([addr('a', true, 1)])).toBe(false);
    expect(canDeleteAddress(list)).toBe(true);
  });

  it('sets exactly one default', () => {
    const out = withDefault(list, 'c');
    expect(out.filter(a => a.is_default).map(a => a.id)).toEqual(['c']);
  });

  it('deleting the default promotes the most recent remaining', () => {
    const out = removeAddress(list, 'a');
    expect(out.map(a => a.id)).toEqual(['b', 'c']);
    expect(out.find(a => a.is_default)?.id).toBe('b');
  });

  it('deleting a non-default keeps the default', () => {
    const out = removeAddress(list, 'b');
    expect(out.find(a => a.is_default)?.id).toBe('a');
    expect(out).toHaveLength(2);
  });
});

describe('address form round trip', () => {
  it('keeps society id and label when editing', () => {
    const a: Address = {
      ...addr('x', true, 1),
      kind: 'flat',
      label: 'Parents',
      society_id: 'soc-1',
      society_name: 'Ace City',
      tower: 'B',
      flat_no: '12',
    };
    const input = toAddressInput(addressToForm(a));
    expect(input).toMatchObject({
      label: 'Parents',
      society_id: 'soc-1',
      society_name: 'Ace City',
      flat_no: '12',
    });
  });
  it('defaults the label to Home and omits society_id when unset', () => {
    const f = { ...emptyAddress(), society: 'S', flatNo: '1' };
    const input = toAddressInput(f);
    expect(input.label).toBe('Home');
    expect('society_id' in input).toBe(false);
  });
});
