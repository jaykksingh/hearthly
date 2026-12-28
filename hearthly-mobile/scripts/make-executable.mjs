// Keeps the project's shell entry points runnable: android/gradlew and scripts/*.sh. Git
// records them as executable, but archives (zip files, some copy tools) can drop file modes,
// and then `./gradlew ...`, `npm run android*`, release builds and the CI Firebase step fail
// with "Permission denied". Runs after every npm install / npm ci. Windows needs nothing.
import { chmodSync, existsSync, readdirSync, statSync } from 'node:fs';

if (process.platform !== 'win32') {
  const root = new URL('../', import.meta.url);
  const files = [
    'android/gradlew',
    ...(existsSync(new URL('scripts/', root))
      ? readdirSync(new URL('scripts/', root))
          .filter(f => f.endsWith('.sh'))
          .map(f => `scripts/${f}`)
      : []),
  ];
  for (const file of files) {
    const url = new URL(file, root);
    if (!existsSync(url)) {
      continue;
    }
    const mode = statSync(url).mode;
    if ((mode & 0o111) !== 0o111) {
      chmodSync(url, mode | 0o755);
      console.log(`${file} was not executable: fixed (chmod +x).`);
    }
  }
}
