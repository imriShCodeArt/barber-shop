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
const name = `browser_test_${randomUUID().replaceAll('-', '')}`;
const admin = new pg.Client({ connectionString: source });
await admin.connect();
try {
  await admin.query(`CREATE DATABASE ${name}`);
  try {
    url.pathname = `/${name}`;
    const env = { ...process.env, DATABASE_URL: url.toString() };
    for (const command of [
      ['run', 'db:migrate'],
      ['run', 'db:seed'],
      ['exec', '--no', '--', 'playwright', 'test', ...process.argv.slice(2)],
    ]) {
      const { error, status } = spawnSync(process.execPath, [cli, ...command], {
        stdio: 'inherit',
        env,
      });
      if (error) throw error;
      if (status !== 0) {
        process.exitCode = status ?? 1;
        break;
      }
    }
  } finally {
    await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);
  }
} finally {
  await admin.end();
}
