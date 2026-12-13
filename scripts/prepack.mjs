import { copyFileSync, rmSync } from 'node:fs';

const name = process.argv[2];
if (!['core', 'postgres', 'ui'].includes(name)) {
  throw new Error(`Unknown release package: ${name}`);
}

const directory = new URL(`../packages/${name}/`, import.meta.url);
// Do not ship stale output after a source file is renamed or removed.
rmSync(new URL('dist', directory), { recursive: true, force: true });
copyFileSync(
  new URL('../LICENSE', import.meta.url),
  new URL('LICENSE', directory),
);
