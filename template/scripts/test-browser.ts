import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const source = process.env.DATABASE_URL;
if (!source)
  throw new Error('Set DATABASE_URL to a local test PostgreSQL server.');
const url = new URL(source);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
  throw new Error(
    'Browser tests create temporary databases and require a local PostgreSQL server.',
  );
}

const cli = process.env.npm_execpath;
if (!cli) throw new Error('Run the browser tests through npm.');
const setupOrigin = 'http://localhost';
const runSetup = (env: NodeJS.ProcessEnv, file = 'setup.example.json') => {
  const result = spawnSync(
    process.execPath,
    [cli, 'run', 'db:setup', '--', file, setupOrigin],
    { encoding: 'utf8', env },
  );
  if (result.error) throw result.error;
  return result;
};

function ownerHash(output: string): string {
  const link = output
    .split(/\r?\n/)
    .find((line) => line.startsWith(`${setupOrigin}/owner-setup#`));
  if (!link) throw new Error('Setup did not print the owner activation link.');
  return new URL(link).hash;
}

async function prepareSetup(env: NodeJS.ProcessEnv) {
  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  try {
    // Fail on the last write, after the account, business and schedule were
    // inserted. A successful retry proves they were rolled back together.
    await client.query(`
      ALTER TABLE booking.staff_access ADD CONSTRAINT test_reject_owner
      CHECK (role <> 'owner')
    `);
    try {
      const failed = runSetup(env);
      if (
        failed.status !== 1 ||
        !failed.stderr.includes('Setup failed in the database')
      )
        throw new Error('The setup rollback fixture did not fail as expected.');
    } finally {
      await client.query(
        'ALTER TABLE booking.staff_access DROP CONSTRAINT test_reject_owner',
      );
    }

    const initialized = runSetup(env);
    if (initialized.status !== 0)
      throw new Error(
        `Could not initialize the browser test database: ${initialized.stderr}`,
      );
    const staleHash = ownerHash(initialized.stdout);

    const repeated = runSetup(env);
    if (repeated.status !== 1 || repeated.stdout.includes('/owner-setup#'))
      throw new Error(
        'Setup did not refuse to run against an initialized database.',
      );
    const rotated = runSetup(env, '--reissue-owner-link');
    if (rotated.status !== 0)
      throw new Error('Could not rotate the owner link.');
    const currentHash = ownerHash(rotated.stdout);
    if (currentHash === staleHash)
      throw new Error('The rotated link did not change.');
    return { currentHash, staleHash };
  } finally {
    await client.end();
  }
}

const name = `browser_test_${randomUUID().replaceAll('-', '')}`;
const admin = new pg.Client({ connectionString: source });
await admin.connect();
try {
  await admin.query(`CREATE DATABASE ${name}`);
  try {
    url.pathname = `/${name}`;
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      DATABASE_URL: url.toString(),
    };
    const run = (command: string[]) => {
      const { error, status } = spawnSync(process.execPath, [cli, ...command], {
        stdio: 'inherit',
        env,
      });
      if (error) throw error;
      return status ?? 1;
    };
    process.exitCode = run(['run', 'db:migrate']);
    if (process.exitCode === 0) {
      const { currentHash, staleHash } = await prepareSetup(env);
      env.BROWSER_TEST_OWNER_HASH = currentHash;
      env.BROWSER_TEST_STALE_OWNER_HASH = staleHash;
      process.exitCode = run([
        'exec',
        '--no',
        '--',
        'playwright',
        'test',
        ...process.argv.slice(2),
      ]);
    }
  } finally {
    await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);
  }
} finally {
  await admin.end();
}
