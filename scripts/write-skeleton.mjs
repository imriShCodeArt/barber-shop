/**
 * Writes a readme and a placeholder into each source directory of the skeleton.
 * It creates missing files and refuses to overwrite anything already there.
 * Pass --force-readmes to rewrite the directory readmes only.
 */
import { access, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const forceReadmes = process.argv.includes('--force-readmes');

/** @type {[string, string, 'ts' | 'tsx' | 'sql' | null][]} */
const directories = [
  ['packages/core/src', 'Public entry', 'ts'],
  ['packages/core/src/entities', 'Entities', null],
  ['packages/core/src/entities/models', 'Models', 'ts'],
  ['packages/core/src/entities/errors', 'Errors', 'ts'],
  ['packages/core/src/entities/rules', 'Rules', 'ts'],
  ['packages/core/src/application', 'Application', null],
  ['packages/core/src/application/use-cases', 'Use cases', 'ts'],
  ['packages/core/src/application/repositories', 'Repository interfaces', 'ts'],
  ['packages/core/src/application/services', 'Service interfaces', 'ts'],
  ['packages/core/src/testing', 'In-memory test doubles', 'ts'],
  ['packages/core/tests', 'Tests', null],
  ['packages/core/tests/unit', 'Unit tests', 'ts'],
  ['packages/core/tests/unit/entities', 'Entity tests', null],
  ['packages/core/tests/unit/entities/models', 'Model tests', 'ts'],
  ['packages/core/tests/unit/entities/errors', 'Error tests', 'ts'],
  ['packages/core/tests/unit/entities/rules', 'Rule tests', 'ts'],
  ['packages/core/tests/unit/application', 'Application tests', null],
  ['packages/core/tests/unit/application/use-cases', 'Use case tests', 'ts'],
  [
    'packages/core/tests/unit/application/repositories',
    'Repository interface tests',
    'ts',
  ],
  [
    'packages/core/tests/unit/application/services',
    'Service interface tests',
    'ts',
  ],
  ['packages/postgres/src', 'PostgreSQL package entry', 'ts'],
  ['packages/postgres/src/repositories', 'Repositories', 'ts'],
  ['packages/postgres/src/services', 'Services', 'ts'],
  ['packages/postgres/migrations', 'Booking migrations', 'sql'],
  ['packages/postgres/tests', 'Tests', null],
  ['packages/postgres/tests/integration', 'Integration tests', 'ts'],
  ['packages/ui/src', 'Components', 'tsx'],
  ['template/app', 'Pages', 'tsx'],
  ['template/di', 'Dependency injection', 'ts'],
  ['template/di/modules', 'Container modules', 'ts'],
  ['template/drizzle', 'App database', 'ts'],
  ['template/drizzle/migrations', 'App migrations', 'sql'],
  ['template/scripts', 'Commands', 'ts'],
  ['template/src', 'Application layers', null],
  ['template/src/entities', 'Entities', null],
  ['template/src/entities/models', 'Models', 'ts'],
  ['template/src/entities/errors', 'Errors', 'ts'],
  ['template/src/application', 'Application', null],
  ['template/src/application/use-cases', 'Use cases', 'ts'],
  ['template/src/application/repositories', 'Repository interfaces', 'ts'],
  ['template/src/application/services', 'Service interfaces', 'ts'],
  ['template/src/infrastructure', 'Infrastructure', null],
  ['template/src/infrastructure/repositories', 'Repositories', 'ts'],
  ['template/src/infrastructure/services', 'Services', 'ts'],
  ['template/src/interface-adapters', 'Interface adapters', null],
  ['template/src/interface-adapters/controllers', 'Controllers', 'ts'],
  ['template/tests', 'Tests', null],
  ['template/tests/unit', 'Unit tests', 'ts'],
  ['template/tests/unit/entities', 'Entity tests', null],
  ['template/tests/unit/entities/models', 'Model tests', 'ts'],
  ['template/tests/unit/entities/errors', 'Error tests', 'ts'],
  ['template/tests/unit/application', 'Application tests', null],
  ['template/tests/unit/application/use-cases', 'Use case tests', 'ts'],
  [
    'template/tests/unit/application/repositories',
    'Repository interface tests',
    'ts',
  ],
  ['template/tests/unit/application/services', 'Service interface tests', 'ts'],
  ['template/tests/unit/infrastructure', 'Infrastructure tests', null],
  ['template/tests/unit/infrastructure/repositories', 'Repository tests', 'ts'],
  ['template/tests/unit/infrastructure/services', 'Service tests', 'ts'],
  ['template/tests/unit/interface-adapters', 'Interface adapter tests', null],
  [
    'template/tests/unit/interface-adapters/controllers',
    'Controller tests',
    'ts',
  ],
  ['template/tests/integration', 'Database tests', 'ts'],
  ['template/tests/e2e', 'Browser tests', 'ts'],
  ['template/tests/fixtures', 'Fixtures', null],
  ['template/tests/fixtures/ui', 'UI fixture', 'tsx'],
];

const stubs = [
  [
    'packages/core/src/index.ts',
    stub(
      'Public entry of @clearweb/rails. Export the modules from the layer folders here.',
    ),
  ],
  [
    'packages/core/src/testing/index.ts',
    stub('Public entry of @clearweb/rails/testing.'),
  ],
  [
    'packages/postgres/src/index.ts',
    stub('Public entry of @clearweb/rails-postgres.'),
  ],
  [
    'packages/postgres/src/migrate.ts',
    stub('Entry for @clearweb/rails-postgres/migrate.'),
  ],
  ['packages/ui/src/index.ts', stub('Public entry of @clearweb/rails-ui.')],
  [
    'packages/ui/src/styles.css',
    '/* Replace this file with the packaged stylesheet. The package build reads this path. */\n',
  ],
  ['template/drizzle/schema.ts', stub("This app's Drizzle schema.")],
  ['template/config.ts', stub('App constants.')],
];

function stub(sentence) {
  return `/** ${sentence} */\nexport {};\n`;
}

function placeholder(kind) {
  if (kind === 'sql') {
    return '-- Replace this file with the first migration in this folder.\n';
  }
  if (kind === 'tsx') {
    return '/** Replace this file with the first real component in this folder. */\nexport {};\n';
  }
  return '/** Replace this file with the first real module in this folder. */\nexport {};\n';
}

function readme(dir, title, kind) {
  const link = path
    .relative(path.join(root, dir), path.join(root, 'README.md'))
    .split(path.sep)
    .join('/');
  const lines = [
    `# ${title}`,
    '',
    'Placeholder. This directory is part of the skeleton.',
    '',
  ];
  if (kind) {
    const extension = kind === 'sql' ? 'sql' : kind;
    lines.push(
      `Replace \`placeholder.${extension}\` with the first real file, then delete it.`,
      '',
    );
  } else {
    lines.push('Put files in the directories inside this one.', '');
  }
  lines.push(
    `The notes for this version are in the [repository readme](${link}).`,
    '',
  );
  return lines.join('\n');
}

async function writeNew(file, contents) {
  const full = path.join(root, file);
  await mkdir(path.dirname(full), { recursive: true });
  try {
    await access(full);
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      await writeFile(
        full,
        contents.endsWith('\n') ? contents : `${contents}\n`,
      );
      return;
    }
    throw error;
  }
  throw new Error(`Refusing to overwrite ${file}`);
}

async function writeKeepingExisting(file, contents) {
  try {
    await writeNew(file, contents);
  } catch (error) {
    if (
      forceReadmes &&
      String(error.message).startsWith('Refusing to overwrite')
    ) {
      return;
    }
    throw error;
  }
}

for (const [dir, title, kind] of directories) {
  const text = readme(dir, title, kind);
  const readmePath = path.join(dir, 'README.md');
  if (forceReadmes) {
    await mkdir(path.join(root, dir), { recursive: true });
    await writeFile(path.join(root, readmePath), text);
  } else {
    await writeNew(readmePath, text);
  }
  if (kind) {
    const extension = kind === 'sql' ? 'sql' : kind;
    await writeKeepingExisting(
      path.join(dir, `placeholder.${extension}`),
      placeholder(kind),
    );
  }
}

for (const [file, contents] of stubs) {
  await writeKeepingExisting(file, contents);
}

console.log(
  `Wrote ${directories.length} directory readmes and ${stubs.length} entry files.`,
);
