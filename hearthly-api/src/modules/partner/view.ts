import type { PartnerRow } from '../../data/types.js';

type Internal = 'aadhaar_last4' | 'aadhaar_reference' | 'selfie_path';

/** API_CONTRACT_M1 `PartnerProfile`: what the worker and staff see. */
export type PartnerView = Omit<PartnerRow, Internal> & { aadhaar_masked: string | null };

export function partnerView(row: PartnerRow): PartnerView {
  const view: Partial<PartnerRow> & Pick<PartnerView, 'aadhaar_masked'> = {
    ...row,
    aadhaar_masked: row.aadhaar_last4 ? `XXXX XXXX ${row.aadhaar_last4}` : null,
  };
  delete view.aadhaar_last4;
  delete view.aadhaar_reference;
  delete view.selfie_path;
  return view as PartnerView;
}
