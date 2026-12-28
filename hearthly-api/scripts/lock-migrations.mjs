// Adds new migrations to supabase/migrations.sha256. Existing entries are never changed:
// a committed migration must not be edited; add a new, later-versioned migration instead.
// Usage: npm run migrations:lock
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dir = 'supabase/migrations';
const manifestPath = 'supabase/migrations.sha256';
const sha = (f) =>
  createHash('sha256')
    .update(readFileSync(`${dir}/${f}`))
    .digest('hex');

const manifest = new Map(
  existsSync(manifestPath)
    ? readFileSync(manifestPath, 'utf8')
        .split('\n')
        .filter((l) => l.trim() && !l.startsWith('#'))
        .map((l) => {
          const [hash, file] = l.split(/\s+/);
          return [file, hash];
        })
    : [],
);

const files = readdirSync(dir)
  .filter((f) => f.endsWith('.sql'))
  .sort();
const changed = files.filter((f) => manifest.has(f) && manifest.get(f) !== sha(f));
if (changed.length > 0) {
  console.error(
    `These committed migrations were edited: ${changed.join(', ')}.\n` +
      'Restore them and put the change in a new migration with a later version.',
  );
  process.exit(1);
}
const added = files.filter((f) => !manifest.has(f));
for (const f of added) manifest.set(f, sha(f));
const lines = [...manifest.entries()]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([f, h]) => `${h}  ${f}`);
writeFileSync(
  manifestPath,
  `# Checksums of committed migrations. Never edit a listed migration; add a new one and run\n# \`npm run migrations:lock\`. tests/migrations.test.ts enforces this.\n${lines.join('\n')}\n`,
);
console.log(added.length ? `Locked: ${added.join(', ')}` : 'No new migrations.');
