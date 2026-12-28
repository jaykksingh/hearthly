import type {
  Address,
  AddressInput,
  AddressKind,
  GateApproval,
} from '@/types';

export type AddressForm = {
  kind: AddressKind;
  label: string;
  /** Set when a society was picked from search; cleared on manual edits. */
  societyId?: string | null;
  society: string;
  tower: string;
  flatNo: string;
  houseNo: string;
  street: string;
  area: string;
  city: string;
  pincode: string;
  gate: GateApproval;
  lat?: number;
  lng?: number;
};

export const emptyAddress = (): AddressForm => ({
  kind: 'flat',
  label: '',
  society: '',
  tower: '',
  flatNo: '',
  houseNo: '',
  street: '',
  area: '',
  city: '',
  pincode: '',
  gate: 'gate_app',
});

export type AddressErrors = Partial<
  Record<
    'society' | 'flatNo' | 'houseNo' | 'area' | 'city' | 'pincode',
    'required' | 'pincode'
  >
>;

/** Mirrors the AddressInput rules of API_CONTRACT_M1.md. */
export function validateAddress(f: AddressForm): AddressErrors {
  const e: AddressErrors = {};
  if (f.kind === 'flat') {
    if (!f.society.trim()) e.society = 'required';
    if (!f.flatNo.trim()) e.flatNo = 'required';
  } else if (!f.houseNo.trim()) {
    e.houseNo = 'required';
  }
  if (!f.area.trim()) e.area = 'required';
  if (!f.city.trim()) e.city = 'required';
  if (!f.pincode.trim()) {
    e.pincode = 'required';
  } else if (!/^[1-9][0-9]{5}$/.test(f.pincode.trim())) {
    e.pincode = 'pincode';
  }
  return e;
}

const opt = (s: string) => (s.trim() ? s.trim() : undefined);

export function toAddressInput(f: AddressForm): AddressInput {
  return {
    kind: f.kind,
    label: opt(f.label) ?? 'Home',
    ...(f.kind === 'flat'
      ? {
          society_name: f.society.trim(),
          tower: opt(f.tower),
          flat_no: f.flatNo.trim(),
        }
      : { house_no: f.houseNo.trim(), street: opt(f.street) }),
    area: f.area.trim(),
    city: f.city.trim(),
    pincode: f.pincode.trim(),
    lat: f.lat,
    lng: f.lng,
    gate_approval: f.gate,
    ...(f.societyId ? { society_id: f.societyId } : {}),
  };
}

/** Existing address to the form (edit). */
export function addressToForm(a: Address): AddressForm {
  return {
    kind: a.kind,
    label: a.label ?? '',
    societyId: a.society_id ?? null,
    society: a.society_name ?? '',
    tower: a.tower ?? '',
    flatNo: a.flat_no ?? '',
    houseNo: a.house_no ?? '',
    street: a.street ?? '',
    area: a.area,
    city: a.city,
    pincode: a.pincode,
    gate: a.gate_approval,
    lat: a.lat,
    lng: a.lng,
  };
}

export const isValidEmail = (s: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());

/**
 * The saved address a form produces (static UI: ids and timestamps are made
 * up here). Editing keeps the id, default flag and user.
 */
export function formToAddress(f: AddressForm, existing?: Address): Address {
  const now = new Date().toISOString();
  return {
    ...toAddressInput(f),
    id: existing?.id ?? `addr-${Date.now()}`,
    user_id: existing?.user_id ?? 'cust-demo',
    is_default: existing?.is_default ?? false,
    created_at: existing?.created_at ?? now,
    updated_at: now,
  };
}

/** Replace the address with the same id, or add it (the first one is default). */
export function upsertAddress(list: Address[], saved: Address): Address[] {
  if (list.some(a => a.id === saved.id)) {
    return list.map(a => (a.id === saved.id ? saved : a));
  }
  return [...list, { ...saved, is_default: list.length === 0 }];
}
