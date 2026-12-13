import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Run this check through npm run test:delivery.');
if (!process.env.DATABASE_URL)
  throw new Error('Set DATABASE_URL to a local test PostgreSQL server.');
const database = new URL(process.env.DATABASE_URL);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(database.hostname)) {
  throw new Error(
    'The delivery check requires a local test PostgreSQL server.',
  );
}

const packages = [
  ['@clearweb/rails', ['dist/index.d.ts', 'dist/testing/index.js']],
  [
    '@clearweb/rails-postgres',
    ['dist/migrate.js', 'migrations/meta/_journal.json'],
  ],
  ['@clearweb/rails-ui', ['dist/index.d.ts', 'dist/styles.css']],
];
const temporary = await mkdtemp(join(tmpdir(), 'rails-delivery-'));

function run(args, cwd, env = process.env) {
  const { status, error } = spawnSync(process.execPath, [npm, ...args], {
    cwd,
    env,
    stdio: 'inherit',
  });
  if (error) throw error;
  if (status !== 0)
    throw new Error(`npm ${args[0]} failed with status ${status}.`);
}

try {
  const app = join(temporary, 'app');
  const tarballs = [];
  for (const [name, expected] of packages) {
    const [packed] = JSON.parse(
      execFileSync(
        process.execPath,
        [
          npm,
          'pack',
          '--workspace',
          name,
          '--json',
          '--pack-destination',
          temporary,
        ],
        { cwd: root, encoding: 'utf8' },
      ),
    );
    const files = new Set(packed.files.map(({ path }) => path));
    for (const path of [
      'LICENSE',
      'package.json',
      'dist/index.js',
      ...expected,
    ]) {
      if (!files.has(path)) throw new Error(`${name} is missing ${path}.`);
    }
    if (
      name === '@clearweb/rails-postgres' &&
      ![...files].some((path) => /^migrations\/.+\.sql$/.test(path))
    ) {
      throw new Error(`${name} is missing the SQL migrations.`);
    }
    tarballs.push(join(temporary, packed.filename));
  }

  // Copy only the app as it will be exported. A workspace symlink in the
  // installed tree would hide missing exports or missing runtime files.
  const paths = execFileSync(
    'git',
    [
      '--no-pager',
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      '--',
      'template',
    ],
    {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    },
  );
  for (const path of new Set(paths.split('\0').filter(Boolean))) {
    const destination = join(app, path.slice('template/'.length));
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(join(root, path), destination);
  }
  run(['install', '--no-audit', '--no-fund', ...tarballs], app);
  run(['run', 'typecheck'], app);
  run(['run', 'lint'], app);
  run(['test'], app);

  const { Client } = createRequire(
    new URL('../template/package.json', import.meta.url),
  )('pg');
  const admin = new Client({ connectionString: database.toString() });
  await admin.connect();
  try {
    const name = `rails_delivery_${randomUUID().replaceAll('-', '')}`;
    await admin.query(`CREATE DATABASE ${name}`);
    try {
      database.pathname = `/${name}`;
      run(['run', 'build'], app, {
        ...process.env,
        DATABASE_URL: database.toString(),
      });
    } finally {
      await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);
    }
  } finally {
    await admin.end();
  }
  console.log(
    'The packed Rails packages built as an app outside the workspace.',
  );
  if (process.argv.includes('--browser')) {
    run(['exec', '--no', '--', 'playwright', 'install', 'chromium'], app);
    run(['run', 'test:e2e'], app);
  }
} finally {
  await rm(temporary, { recursive: true, force: true, maxRetries: 3 });
}
