import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const dir = 'supabase/migrations';
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.sql'))
  .sort();
const manifest = new Map(
  readFileSync('supabase/migrations.sha256', 'utf8')
    .split('\n')
    .filter((l) => l.trim() && !l.startsWith('#'))
    .map((l) => {
      const [hash, file] = l.split(/\s+/);
      return [file, hash] as const;
    }),
);
const sha = (f: string) =>
  createHash('sha256')
    .update(readFileSync(`${dir}/${f}`))
    .digest('hex');

describe('migrations are append-only', () => {
  it('no committed migration has been edited (add a new version instead)', () => {
    const edited = files.filter((f) => manifest.has(f) && manifest.get(f) !== sha(f));
    expect(edited).toEqual([]);
  });

  it('every migration is locked in supabase/migrations.sha256 (npm run migrations:lock)', () => {
    expect(files.filter((f) => !manifest.has(f))).toEqual([]);
  });

  it('no locked migration has been deleted', () => {
    expect([...manifest.keys()].filter((f) => !files.includes(f))).toEqual([]);
  });

  it('versions are unique 14-digit timestamps', () => {
    const versions = files.map((f) => f.split('_')[0]);
    expect(versions.every((v) => /^\d{14}$/.test(v))).toBe(true);
    expect(new Set(versions).size).toBe(versions.length);
  });
});

describe('clients have no database access (everything goes through the API)', () => {
  const LOCKDOWN = '20261114000100_client_roles_no_access.sql';
  const read = (f: string) => readFileSync(`${dir}/${f}`, 'utf8').toLowerCase();

  it('the lock-down migration revokes anon and authenticated everywhere in public', () => {
    const sql = read(LOCKDOWN);
    expect(sql).toContain('revoke all on %s from anon, authenticated');
    expect(sql).toContain('revoke all on routine %s from public, anon, authenticated');
    expect(sql).toContain('alter default privileges in schema public revoke all on tables');
    expect(sql).toContain('alter default privileges revoke execute on functions from public');
  });

  it('no later migration grants anything to anon or authenticated', () => {
    const later = files.filter((f) => f > LOCKDOWN);
    const offending = later.filter((f) =>
      /grant\s[^;]*\sto\s[^;]*\b(anon|authenticated|public)\b/.test(read(f)),
    );
    expect(offending).toEqual([]);
  });
});
