import { describe, expect, it } from 'vitest';
import { silentLogger } from '../src/http/logger.js';
import { createProviders, ProviderError } from '../src/providers/index.js';

describe('stub providers (PROVIDER_MODE=stub)', () => {
  const p = createProviders('stub', silentLogger);

  it('DigiLocker completes with the profile name (or Test Worker) and last-4 4821', async () => {
    const { state, redirect_url } = await p.digilocker.start('u1');
    expect(redirect_url).toContain(state);
    await expect(
      p.digilocker.complete({ state, code: 'any', profileName: 'Suresh Yadav' }),
    ).resolves.toMatchObject({
      name: 'Suresh Yadav',
      aadhaar_last4: '4821',
    });
    const anon = await p.digilocker.complete({ state, code: 'any', profileName: null });
    expect(anon.name).toBe('Test Worker');
    expect(JSON.stringify(anon)).not.toMatch(/\d{12}/); // never a full Aadhaar number
  });

  it('DigiLocker code "fail" fails the eKYC', async () => {
    await expect(
      p.digilocker.complete({ state: 's', code: 'fail', profileName: null }),
    ).rejects.toBeInstanceOf(ProviderError);
  });

  it('face match passes unless the path contains "nomatch"', async () => {
    expect(await p.faceMatch.compare({ userId: 'u', selfiePath: 'u/selfie-1.jpg' })).toBe(
      'matched',
    );
    expect(await p.faceMatch.compare({ userId: 'u', selfiePath: 'u/nomatch.jpg' })).toBe(
      'not_matched',
    );
  });

  it('UPI resolves to the KYC name unless the ID starts with "mismatch"', async () => {
    expect((await p.upi.resolveName({ upiId: 'suresh@upi', kycName: 'Suresh' })).name).toBe(
      'Suresh',
    );
    expect((await p.upi.resolveName({ upiId: 'mismatch@upi', kycName: 'Suresh' })).name).not.toBe(
      'Suresh',
    );
  });

  it('SMS only logs', async () => {
    await expect(p.sms.send('+919999999999', 'hi')).resolves.toBeUndefined();
  });

  it('live mode fails fast until vendor adapters exist', () => {
    expect(() => createProviders('live', silentLogger)).toThrow(/not available yet/);
  });
});
