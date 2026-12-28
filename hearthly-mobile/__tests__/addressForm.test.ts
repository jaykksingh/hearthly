import {
  emptyAddress,
  isValidEmail,
  toAddressInput,
  validateAddress,
} from '@/features/customer/addressForm';

describe('address form', () => {
  it('requires society, flat, area, city and pincode for a flat', () => {
    expect(validateAddress(emptyAddress())).toEqual({
      society: 'required',
      flatNo: 'required',
      area: 'required',
      city: 'required',
      pincode: 'required',
    });
  });
  it('requires a house number for an independent house, not a society', () => {
    const e = validateAddress({ ...emptyAddress(), kind: 'house' });
    expect(e.houseNo).toBe('required');
    expect(e.society).toBeUndefined();
    expect(e.flatNo).toBeUndefined();
  });
  it('validates the pincode like the API', () => {
    const base = {
      ...emptyAddress(),
      society: 'S',
      flatNo: '1',
      area: 'A',
      city: 'C',
    };
    expect(validateAddress({ ...base, pincode: '201306' })).toEqual({});
    expect(validateAddress({ ...base, pincode: '012345' }).pincode).toBe(
      'pincode',
    );
    expect(validateAddress({ ...base, pincode: '2013' }).pincode).toBe(
      'pincode',
    );
  });
  it('builds the AddressInput payload', () => {
    const input = toAddressInput({
      ...emptyAddress(),
      society: ' Eldeco ',
      tower: 'B',
      flatNo: '1204',
      area: 'Greater Noida West',
      city: 'Noida',
      pincode: '201306',
      lat: 28.6,
      lng: 77.4,
    });
    expect(input).toMatchObject({
      kind: 'flat',
      label: 'Home',
      society_name: 'Eldeco',
      tower: 'B',
      flat_no: '1204',
      area: 'Greater Noida West',
      city: 'Noida',
      pincode: '201306',
      lat: 28.6,
      lng: 77.4,
      gate_approval: 'gate_app',
    });
    expect(input.house_no).toBeUndefined();
  });
  it('builds a house payload without society fields', () => {
    const input = toAddressInput({
      ...emptyAddress(),
      kind: 'house',
      houseNo: '12',
      street: 'Lane 3',
      area: 'A',
      city: 'C',
      pincode: '201306',
      gate: 'no_gate',
    });
    expect(input.house_no).toBe('12');
    expect(input.society_name).toBeUndefined();
    expect(input.gate_approval).toBe('no_gate');
  });
  it('validates email loosely', () => {
    expect(isValidEmail('a@b.in')).toBe(true);
    expect(isValidEmail('nope')).toBe(false);
  });
});
