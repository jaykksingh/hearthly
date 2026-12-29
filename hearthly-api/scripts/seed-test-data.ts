/**
 * Test data for a shared testing database (hearthly-staging): staff in every role, customers
 * with finished and half-finished onboarding, partners (one still signing up, five waiting for
 * verification), open and expired invites,
 * and a week of audit history. Safe to run again: existing people are kept, missing ones are
 * added.
 *
 *   printf '%s' '<staff password>' | npm run seed:test -- --yes
 *
 * Reads the API's .env (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, PASSWORD_PEPPER). Every
 * seeded staff member gets the password from stdin (12+ characters), stored peppered like the
 * API stores it, and sets up two-step sign-in on first sign-in. Seeded accounts use
 * @hearthly.test emails and +91 70000 000xx numbers; audit entries carry `metadata.seed`.
 * Refuses NODE_ENV=production.
 */
import { randomBytes, createHash } from 'node:crypto';
import { pepperPassword } from '../src/auth/passwords.js';
import { env } from '../src/config/env.js';
import type { AddressInput, PartnerRow, StaffRole } from '../src/data/types.js';
import { SupabaseStore } from '../src/data/supabaseStore.js';
import { createServiceClient } from '../src/lib/supabase.js';

type Staff = { email: string; full_name: string; staff_role: StaffRole };
type Customer = {
  phone: string;
  full_name: string | null;
  email?: string;
  language: 'en' | 'hi';
  address?: Omit<AddressInput, 'label' | 'street' | 'landmark' | 'lat' | 'lng' | 'tower'> &
    Partial<AddressInput>;
};

const STAFF: Staff[] = [
  { email: 'ops.priya@hearthly.test', full_name: 'Priya Nair', staff_role: 'ops' },
  { email: 'ops.mohit@hearthly.test', full_name: 'Mohit Arora', staff_role: 'ops' },
  { email: 'verify.kavita@hearthly.test', full_name: 'Kavita Rao', staff_role: 'verification' },
  { email: 'finance.neeraj@hearthly.test', full_name: 'Neeraj Tyagi', staff_role: 'finance' },
  { email: 'support.anjali@hearthly.test', full_name: 'Anjali Mehta', staff_role: 'support' },
  { email: 'admin.rahul@hearthly.test', full_name: 'Rahul Verma', staff_role: 'super_admin' },
];

const flat = (
  society_name: string,
  tower: string,
  flat_no: string,
  area: string,
  city: string,
  pincode: string,
  gate_approval: AddressInput['gate_approval'],
): Customer['address'] => ({
  kind: 'flat',
  society_name,
  tower,
  flat_no,
  house_no: null,
  area,
  city,
  pincode,
  gate_approval,
});

const CUSTOMERS: Customer[] = [
  {
    phone: '+917000000001',
    full_name: 'Asha Verma',
    email: 'asha.verma@example.com',
    language: 'en',
    address: flat('Green Meadows', 'B', '1204', 'Sector 62', 'Noida', '201301', 'gate_app'),
  },
  {
    phone: '+917000000002',
    full_name: 'Rakesh Gupta',
    language: 'hi',
    address: flat('Supertech Capetown', 'C4', '803', 'Sector 74', 'Noida', '201301', 'guard_desk'),
  },
  {
    phone: '+917000000003',
    full_name: 'Neha Sharma',
    email: 'neha.s@example.com',
    language: 'en',
    address: flat('DLF Park Place', 'T2', '1602', 'Sector 54', 'Gurugram', '122002', 'gate_app'),
  },
  {
    phone: '+917000000004',
    full_name: 'Sunil Yadav',
    language: 'hi',
    address: {
      kind: 'house',
      society_name: null,
      flat_no: null,
      house_no: 'H-114',
      area: 'Sector 15',
      city: 'Faridabad',
      pincode: '121007',
      gate_approval: 'no_gate',
    },
  },
  {
    phone: '+917000000005',
    full_name: 'Meera Iyer',
    email: 'meera.iyer@example.com',
    language: 'en',
    address: flat(
      'Prestige Shantiniketan',
      'D',
      '502',
      'Whitefield',
      'Bengaluru',
      '560048',
      'call_me',
    ),
  },
  {
    phone: '+917000000006',
    full_name: 'Imran Khan',
    language: 'en',
    address: flat('ATS Greens', 'A', '304', 'Sector 50', 'Noida', '201301', 'gate_app'),
  },
  // Signed in but never finished onboarding (next_step customer_onboarding).
  { phone: '+917000000007', full_name: null, language: 'hi' },
  { phone: '+917000000008', full_name: null, language: 'en' },
];

/** One partner still filling in the application (status draft). */
const PARTNER = { phone: '+917000000009', full_name: 'Ramesh Kumar' };

/** Applications waiting in the verification queue, one per queue status. */
const APPLICATIONS: {
  phone: string;
  full_name: string;
  hours_ago: number;
  fields: Partial<PartnerRow>;
}[] = [
  {
    phone: '+917000000010',
    full_name: 'Sunita Devi',
    hours_ago: 3,
    fields: { trade: 'house_help', experience_years: 3, work_area: 'Sector 62, Noida' },
  },
  {
    phone: '+917000000011',
    full_name: 'Mohd. Arif',
    hours_ago: 50,
    fields: { trade: 'carpenter', experience_years: 10, work_area: 'Greater Noida West' },
  },
  {
    phone: '+917000000012',
    full_name: 'Suresh Yadav',
    hours_ago: 72,
    fields: {
      trade: 'mason',
      experience_years: 5,
      work_area: 'Sector 15, Faridabad',
      upi_name: 'Kamla Yadav',
      upi_status: 'failed',
    },
  },
  {
    phone: '+917000000013',
    full_name: 'Deepak Singh',
    hours_ago: 96,
    fields: {
      trade: 'electrician',
      experience_years: 5,
      work_area: 'Sector 50, Noida',
      police_status: 'passed',
    },
  },
  {
    phone: '+917000000014',
    full_name: 'Pooja Kumari',
    hours_ago: 120,
    fields: {
      trade: 'cook',
      experience_years: 3,
      work_area: 'Sector 54, Gurugram',
      police_status: 'passed',
      skill_test_status: 'passed',
    },
  },
];

const OPEN_INVITES: { email: string; staff_role: StaffRole; expired?: boolean }[] = [
  { email: 'ops.deepak@hearthly.test', staff_role: 'ops' },
  { email: 'verify.sana@hearthly.test', staff_role: 'verification' },
  { email: 'finance.old@hearthly.test', staff_role: 'finance', expired: true },
];

const IPS = ['103.211.14.20', '49.36.201.7', '117.96.33.90', '122.176.9.14', '223.190.4.61'];
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

async function readPassword(): Promise<string> {
  let password = '';
  for await (const chunk of process.stdin) password += chunk;
  password = password.replace(/\r?\n$/, '');
  if (password.length < 12) throw new Error('Pipe a staff password of at least 12 characters.');
  return password;
}

async function main() {
  if (!process.argv.includes('--yes')) {
    throw new Error(`This writes test data to ${env.SUPABASE_URL}. Run again with --yes.`);
  }
  if (env.NODE_ENV === 'production') throw new Error('Refusing to seed with NODE_ENV=production.');
  const password = await readPassword();

  const db = createServiceClient();
  const store = new SupabaseStore(db);
  const created: string[] = [];

  async function userIdByEmail(email: string): Promise<string | null> {
    const { data, error } = await db.rpc('user_id_by_email', { p_email: email });
    if (error) throw new Error(`user_id_by_email: ${error.message}`);
    return (data as string | null) ?? null;
  }

  // ---- super admin who "did" the seeded history: the first super admin found
  const { data: supers, error: supersError } = await db
    .from('staff_members')
    .select('user_id')
    .eq('staff_role', 'super_admin')
    .order('created_at', { ascending: true })
    .limit(1);
  if (supersError) throw new Error(`staff_members: ${supersError.message}`);
  const bossId = supers?.[0]?.user_id as string | undefined;
  if (!bossId) throw new Error('No super admin yet: create one first (see LOCAL_TESTING.md).');

  // ---- staff
  const staffIds = new Map<string, string>();
  for (const s of STAFF) {
    let id = await userIdByEmail(s.email);
    if (!id) {
      const { data, error } = await db.auth.admin.createUser({
        email: s.email,
        password: pepperPassword(env.PASSWORD_PEPPER, password),
        email_confirm: true,
        user_metadata: { full_name: s.full_name },
      });
      if (error) throw new Error(`createUser ${s.email}: ${error.message}`);
      id = data.user.id;
      created.push(`staff ${s.email} (${s.staff_role})`);
    }
    await db
      .from('profiles')
      .update({ role: 'admin', full_name: s.full_name })
      .eq('id', id)
      .throwOnError();
    await db
      .from('staff_members')
      .upsert(
        { user_id: id, staff_role: s.staff_role },
        { onConflict: 'user_id', ignoreDuplicates: true },
      )
      .throwOnError();
    staffIds.set(s.email, id);
  }

  // ---- customers and the partner
  async function phoneUser(phone: string, metadata: Record<string, unknown>) {
    const { data: found, error: findError } = await db
      .from('profiles')
      .select('id')
      .eq('phone', phone)
      .maybeSingle();
    if (findError) throw new Error(`profiles: ${findError.message}`);
    if (found) return { id: found.id as string, isNew: false };
    const { data, error } = await db.auth.admin.createUser({
      phone,
      phone_confirm: true,
      user_metadata: metadata,
    });
    if (error) throw new Error(`createUser ${phone}: ${error.message}`);
    return { id: data.user.id, isNew: true };
  }

  for (const c of CUSTOMERS) {
    const u = await phoneUser(c.phone, {
      role: 'customer',
      whatsapp_opt_in: true,
      preferred_language: c.language,
    });
    if (u.isNew)
      created.push(
        `customer ${c.phone}${c.full_name ? ` ${c.full_name}` : ' (onboarding not finished)'}`,
      );
    if (c.full_name && c.address) {
      const { data: existing } = await db
        .from('addresses')
        .select('id')
        .eq('user_id', u.id)
        .limit(1);
      if (!existing?.length) {
        await store.saveCustomerOnboarding(
          u.id,
          { full_name: c.full_name, email: c.email ?? null, referral_code: null },
          {
            label: 'Home',
            tower: null,
            street: null,
            landmark: null,
            lat: null,
            lng: null,
            ...c.address,
          } as AddressInput,
        );
      }
    }
  }
  const partner = await phoneUser(PARTNER.phone, { role: 'partner', full_name: PARTNER.full_name });
  if (partner.isNew) created.push(`partner ${PARTNER.phone} ${PARTNER.full_name}`);

  for (const a of APPLICATIONS) {
    const u = await phoneUser(a.phone, { role: 'partner', full_name: a.full_name });
    // Only fills in an untouched draft, so a decision made while testing stays.
    const { data: filled, error } = await db
      .from('partner_profiles')
      .update({
        kyc_name: a.full_name,
        aadhaar_last4: '4821',
        aadhaar_reference: 'seed',
        aadhaar_status: 'passed',
        selfie_status: 'passed',
        police_consent_at: hoursAgo(a.hours_ago),
        police_status: 'pending',
        upi_id: `${a.full_name.split(/\W/)[0].toLowerCase()}@okbank`,
        upi_name: a.full_name,
        upi_status: 'passed',
        status: 'under_review',
        submitted_at: hoursAgo(a.hours_ago),
        ...a.fields,
      })
      .eq('user_id', u.id)
      .eq('status', 'draft')
      .is('submitted_at', null)
      .select('user_id');
    if (error) throw new Error(`partner_profiles: ${error.message}`);
    if (filled.length) created.push(`application ${a.phone} ${a.full_name}`);
  }

  // ---- invites (the links are never sent: the token is random and thrown away)
  for (const inv of OPEN_INVITES) {
    const { data: open } = await db
      .from('staff_invites')
      .select('id')
      .eq('email', inv.email)
      .limit(1);
    if (open?.length) continue;
    const outcome = await store.createStaffInvite({
      email: inv.email,
      staff_role: inv.staff_role,
      token_hash: createHash('sha256').update(randomBytes(32)).digest('hex'),
      invited_by: bossId,
    });
    if (outcome.outcome !== 'created') continue;
    if (inv.expired) {
      await db
        .from('staff_invites')
        .update({ created_at: hoursAgo(24 * 9), expires_at: hoursAgo(24 * 2) })
        .eq('id', outcome.invite.id)
        .throwOnError();
    }
    created.push(`invite ${inv.email} (${inv.staff_role}${inv.expired ? ', expired' : ''})`);
  }

  // ---- a week of audit history, written once
  const { count } = await db
    .from('audit_logs')
    .select('id', { count: 'exact', head: true })
    .eq('metadata->>seed', 'true');
  if (!count) {
    const rows: Record<string, unknown>[] = [];
    const add = (
      h: number,
      actor: string,
      action: string,
      target: { type: string; id: string } | null,
      metadata: Record<string, unknown> = {},
    ) =>
      rows.push({
        created_at: hoursAgo(h),
        actor_id: actor,
        action,
        target_type: target?.type ?? null,
        target_id: target?.id ?? null,
        metadata: { ...metadata, seed: true },
        ip: IPS[rows.length % IPS.length],
      });
    const user = (id: string) => ({ type: 'user', id });

    let h = 24 * 7;
    for (const s of STAFF) {
      const id = staffIds.get(s.email)!;
      add(
        h,
        bossId,
        'admin.staff.invited',
        { type: 'staff_invite', id },
        { email: s.email, staff_role: s.staff_role },
      );
      add(
        h - 2,
        id,
        'admin.staff.invite_accepted',
        { type: 'staff_invite', id },
        { email: s.email, staff_role: s.staff_role },
      );
      add(h - 2.1, id, 'admin.sign_in.success', user(id), {
        email: s.email,
        staff_role: s.staff_role,
        mfa_enrolled: false,
      });
      add(h - 2.15, id, 'admin.mfa_enrolled', user(id), { staff_role: s.staff_role });
      h -= 9;
    }
    const priya = staffIds.get('ops.priya@hearthly.test')!;
    const mohit = staffIds.get('ops.mohit@hearthly.test')!;
    const kavita = staffIds.get('verify.kavita@hearthly.test')!;
    add(70, mohit, 'admin.sign_in.failed', user(mohit), {
      email: 'ops.mohit@hearthly.test',
      reason: 'invalid_credentials',
      attempts_left: 4,
    });
    add(69.9, mohit, 'admin.sign_in.success', user(mohit), {
      email: 'ops.mohit@hearthly.test',
      staff_role: 'ops',
      mfa_enrolled: true,
    });
    add(69.8, mohit, 'admin.mfa_failed', user(mohit), {
      staff_role: 'ops',
      attempts_left: 4,
      enrolling: false,
    });
    add(69.7, mohit, 'admin.mfa_verified', user(mohit), { staff_role: 'ops' });
    add(48, bossId, 'admin.staff.mfa_reset', user(kavita), { factors_to_remove: 1 });
    add(47.99, bossId, 'admin.staff.mfa_factors_removed', user(kavita), { factors_removed: 1 });
    add(47.98, bossId, 'admin.sign_out', user(kavita), { reason: 'mfa_reset', everywhere: true });
    add(30, bossId, 'admin.staff.role_changed', user(priya), { from: 'support', to: 'ops' });
    add(29.99, bossId, 'admin.sign_out', user(priya), { reason: 'role_changed', everywhere: true });
    for (let i = 0; i < 5; i++) {
      add(
        20 - i * 0.01,
        priya,
        i < 4 ? 'admin.sign_in.failed' : 'admin.sign_in.locked',
        user(priya),
        i < 4
          ? {
              email: 'ops.priya@hearthly.test',
              reason: 'invalid_credentials',
              attempts_left: 4 - i,
            }
          : { email: 'ops.priya@hearthly.test', locked_until: hoursAgo(19.75), blocked: false },
      );
    }
    for (let d = 6; d >= 1; d--) {
      for (const s of STAFF) {
        const id = staffIds.get(s.email)!;
        add(d * 24 - 3, id, 'admin.sign_in.success', user(id), {
          email: s.email,
          staff_role: s.staff_role,
          mfa_enrolled: true,
        });
        add(d * 24 - 3.01, id, 'admin.mfa_verified', user(id), { staff_role: s.staff_role });
        add(d * 24 - 11, id, 'admin.sign_out', user(id), { everywhere: true });
      }
    }
    const { error } = await db.from('audit_logs').insert(rows);
    if (error) throw new Error(`audit_logs: ${error.message}`);
    created.push(`${rows.length} audit entries`);
  }

  console.log(
    created.length
      ? `Added:\n- ${created.join('\n- ')}`
      : 'Nothing to add: the test data is already there.',
  );
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
