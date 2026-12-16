/**
 * Writes a readme and a placeholder into each source directory of the skeleton.
 * It creates missing files and refuses to overwrite anything already there.
 */
import { access, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const coreRule =
  'This package imports no framework, database library, React, or other package from this repository. Booking rules stay here, not in the template or the UI package.';
const postgresRule =
  'This package imports `@clearweb/rails`, Drizzle and the PostgreSQL driver only.';
const uiRule =
  'This package imports React and Radix UI only. It does not import `@clearweb/rails` or `@clearweb/rails-postgres`, and it does not contain booking rules.';
const templateRule =
  'Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.';

/** @type {{ dir: string, title: string, body: string, names?: string, rule?: string, placeholder?: 'ts' | 'tsx' | 'sql' | null }[]} */
const directories = [
  {
    dir: 'packages/core/src',
    title: 'Public entry',
    body: '`index.ts` is the public entry of `@clearweb/rails`. Export the models, errors, interfaces and use cases from here once the layer folders contain them.',
    names:
      'Keep `index.ts`. Replace `placeholder.ts` with the first module that belongs in this folder rather than in a layer folder, then delete the placeholder.',
    rule: coreRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/core/src/entities',
    title: 'Entities',
    body: 'Models, errors and rules each have their own folder. This folder holds no modules of its own.',
    rule: coreRule,
    placeholder: null,
  },
  {
    dir: 'packages/core/src/entities/models',
    title: 'Models',
    body: 'The business, customer, service, staff member and appointment models belong here. An appointment stores an exact start instant and copies the price, currency and duration agreed at booking.',
    names:
      'Name a file for the model it defines, such as `appointment.ts`. Replace `placeholder.ts` with the first model, then delete the placeholder.',
    rule: coreRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/core/src/entities/errors',
    title: 'Errors',
    body: 'Errors for invalid input, denied access, booking conflicts and configuration conflicts belong here.',
    names:
      'Name a file for the area, such as `booking.ts`. Replace `placeholder.ts` with the first error module, then delete the placeholder.',
    rule: coreRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/core/src/entities/rules',
    title: 'Rules',
    body: 'Pure booking rules belong here, including availability and conversion between local time and an exact instant. A rule takes values in and returns a result. It does not read the database or the clock itself.',
    names:
      'Name a file for the rule, such as `availability.ts`. Replace `placeholder.ts` with the first rule, then delete the placeholder.',
    rule: coreRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/core/src/application',
    title: 'Application',
    body: 'Use cases, repository interfaces and service interfaces each have their own folder. This folder holds no modules of its own.',
    rule: coreRule,
    placeholder: null,
  },
  {
    dir: 'packages/core/src/application/use-cases',
    title: 'Use cases',
    body: 'Booking and business use cases belong here. A use case validates its own input, checks access and applies the domain rules. Later changes to a service do not change an appointment that is already booked.',
    names:
      'Follow the reference file names, such as `book-appointment.use-case.ts`. Replace `placeholder.ts` with the first use case, then delete the placeholder.',
    rule: coreRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/core/src/application/repositories',
    title: 'Repository interfaces',
    body: 'Interfaces for appointments, customers, services, staff members and the business belong here. The PostgreSQL implementations live in `@clearweb/rails-postgres`.',
    names:
      'End a file name with `.repository.interface.ts`, such as `appointments.repository.interface.ts`. Replace `placeholder.ts` with the first interface, then delete the placeholder.',
    rule: coreRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/core/src/application/services',
    title: 'Service interfaces',
    body: 'The clock and the transaction manager belong here. A use case receives them. It does not construct a database connection or read the system clock itself.',
    names:
      'End a file name with `.service.interface.ts`. Replace `placeholder.ts` with the first interface, then delete the placeholder.',
    rule: coreRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/core/src/testing',
    title: 'In-memory test doubles',
    body: 'In-memory repositories and services for unit tests belong here. `index.ts` is the `@clearweb/rails/testing` entry.',
    names:
      'Keep `index.ts` as that entry. Name a double for what it stands in for, such as `repositories.mock.ts`. Replace `placeholder.ts` with the first double, then delete the placeholder.',
    rule: coreRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/core/tests',
    title: 'Tests',
    body: 'Unit tests mirror `src` and need no database. Shared fixtures live in `unit`.',
    rule: coreRule,
    placeholder: null,
  },
  {
    dir: 'packages/core/tests/unit',
    title: 'Unit tests',
    body: 'Tests of use cases and rules belong in the folders that mirror `src`. A shared in-memory shop for those tests belongs in this folder.',
    names:
      'Use made-up data. Name a shared fixture for what it builds. Replace `placeholder.ts` with the first fixture, then delete the placeholder.',
    rule: coreRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/core/tests/unit/entities',
    title: 'Entity tests',
    body: 'Tests for models, errors and rules each have their own folder.',
    rule: coreRule,
    placeholder: null,
  },
  {
    dir: 'packages/core/tests/unit/entities/models',
    title: 'Model tests',
    body: 'Tests for the models in `src/entities/models` belong here.',
    names: testNames('models'),
    rule: coreRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/core/tests/unit/entities/errors',
    title: 'Error tests',
    body: 'Tests for the errors in `src/entities/errors` belong here.',
    names: testNames('errors'),
    rule: coreRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/core/tests/unit/entities/rules',
    title: 'Rule tests',
    body: 'Tests for the rules in `src/entities/rules` belong here. Cover a local time that a daylight-saving change skips or repeats.',
    names: testNames('rules'),
    rule: coreRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/core/tests/unit/application',
    title: 'Application tests',
    body: 'Tests for use cases, repository interfaces and service interfaces each have their own folder.',
    rule: coreRule,
    placeholder: null,
  },
  {
    dir: 'packages/core/tests/unit/application/use-cases',
    title: 'Use case tests',
    body: 'Tests for `src/application/use-cases` belong here. Pass the in-memory doubles from `@clearweb/rails/testing`. Assert the domain rules, including a denied caller and a repeated request.',
    names: testNames('use cases'),
    rule: coreRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/core/tests/unit/application/repositories',
    title: 'Repository interface tests',
    body: 'Tests that a repository interface accepts the values the use cases send belong here. Persistence is tested in `@clearweb/rails-postgres`.',
    names: testNames('repository interfaces'),
    rule: coreRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/core/tests/unit/application/services',
    title: 'Service interface tests',
    body: 'Tests for the clock and transaction-manager contracts belong here.',
    names: testNames('service interfaces'),
    rule: coreRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/postgres/src',
    title: 'PostgreSQL package entry',
    body: '`index.ts` is the public entry of `@clearweb/rails-postgres`. `migrate.ts` is the `@clearweb/rails-postgres/migrate` entry. `schema.ts` defines the `booking` tables, `database.ts` opens the connection, and `locks.ts` names the advisory locks.',
    names:
      'Keep `index.ts` and `migrate.ts`. Replace `placeholder.ts` with the first of `schema.ts`, `database.ts` or `locks.ts`, then delete the placeholder.',
    rule: postgresRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/postgres/src/repositories',
    title: 'Repositories',
    body: 'PostgreSQL implementations of the repository interfaces from `@clearweb/rails` belong here. Writes that must succeed or fail together run through the transaction manager.',
    names:
      'Name a file for the interface it implements, such as `appointments.repository.ts`. Replace `placeholder.ts` with the first repository, then delete the placeholder.',
    rule: postgresRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/postgres/src/services',
    title: 'Services',
    body: 'The transaction manager belongs here. It runs one use case on one database connection and rolls back when any step fails.',
    names:
      'Name the file `transaction-manager.service.ts`. Replace `placeholder.ts` with it, then delete the placeholder.',
    rule: postgresRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/postgres/migrations',
    title: 'Booking migrations',
    body: 'SQL migrations for the `booking` schema belong here. The package applies these files before the delivered app applies its own. An exclusion constraint in this folder stops two appointments for the same staff member from overlapping.',
    names:
      'Drizzle Kit writes `meta/` when you generate a migration. Replace `placeholder.sql` with the first migration, then delete the placeholder.',
    rule: postgresRule,
    placeholder: 'sql',
  },
  {
    dir: 'packages/postgres/tests',
    title: 'Tests',
    body: 'Integration tests live in `integration`. Each one creates a database, migrates it, and drops it.',
    rule: postgresRule,
    placeholder: null,
  },
  {
    dir: 'packages/postgres/tests/integration',
    title: 'Integration tests',
    body: 'Tests of repositories and migrations against local PostgreSQL belong here, including two bookings that arrive at the same time.',
    names:
      'Use made-up data. A shared shop for these tests belongs in this folder. Replace `placeholder.ts` with the first test or fixture, then delete the placeholder.',
    rule: postgresRule,
    placeholder: 'ts',
  },
  {
    dir: 'packages/ui/src',
    title: 'Components',
    body: 'Reusable layout, controls and booking views belong here. A component receives display-ready data, messages and actions. It knows no Next.js routes, sessions or scheduling rules. Visible text comes from a messages object, with English defaults. `index.ts` is the public entry. `styles.css` is the stylesheet the package build reads, and components take their colours, fonts and spacing from the app theme.',
    names:
      'Keep `index.ts` and `styles.css`. Replace `placeholder.tsx` with the first component, then delete the placeholder. Browser checks for these components live in the template.',
    rule: uiRule,
    placeholder: 'tsx',
  },
  {
    dir: 'template/app',
    title: 'Pages',
    body: 'Pages, server actions and the theme belong here. `layout.tsx` and `page.tsx` are the App Router entry. `globals.css` holds the theme variables. The default locale is Hebrew, right to left, and English stays available. A page asks `di` for a controller with `getInjection`.',
    names:
      'Add a route folder when a page needs one. Replace `placeholder.tsx` with the first page or shared component, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'tsx',
  },
  {
    dir: 'template/di',
    title: 'Dependency injection',
    body: '`container.ts` builds the container and `types.ts` lists the injection names. `modules` holds one module per area. A page reaches a controller only through this container.',
    names:
      'Keep the names `container.ts` and `types.ts`. Replace `placeholder.ts` with the first of those files, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/di/modules',
    title: 'Container modules',
    body: 'One module binds the interfaces of one area: accounts, authentication, booking, the database, monitoring, and any area added later. Bind each interface to an implementation from this app or from `@clearweb/rails-postgres`.',
    names:
      'Name a file for the area, such as `booking.module.ts`. Replace `placeholder.ts` with the first module, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/drizzle',
    title: 'App database',
    body: "This app's Drizzle client and tables belong here. Accounts and sessions are stored by this app. Appointment tables stay in `@clearweb/rails-postgres`, in the PostgreSQL schema `booking`. `schema.ts` is the schema Drizzle Kit reads.",
    names:
      'Keep `schema.ts` as the schema path. `index.ts` is the database client. Replace `placeholder.ts` with the first other module, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/drizzle/migrations',
    title: 'App migrations',
    body: "SQL migrations for this app's own tables belong here. `scripts/migrate.ts` applies the postgres package migrations first, then these files.",
    names:
      'Drizzle Kit writes `meta/` when you generate a migration. Replace `placeholder.sql` with the first migration, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'sql',
  },
  {
    dir: 'template/scripts',
    title: 'Commands',
    body: '`migrate.ts` applies both sets of migrations. `setup.ts` initialises an empty database and prints a one-time owner link. `seed.ts` and `bootstrap-owner.ts` remain for the earlier sample and owner workflows. `test-browser.ts` starts the Playwright checks.',
    names:
      'Replace `placeholder.ts` with the first command, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/src',
    title: 'Application layers',
    body: 'Sign-in, accounts and anything that differs per delivered app live in the layer folders here. Booking rules stay in `@clearweb/rails`.',
    rule: templateRule,
    placeholder: null,
  },
  {
    dir: 'template/src/entities',
    title: 'Entities',
    body: 'Account, session and cookie models live in `models`. Sign-in errors live in `errors`.',
    rule: templateRule,
    placeholder: null,
  },
  {
    dir: 'template/src/entities/models',
    title: 'Models',
    body: 'The account, session and cookie models belong here. A password is stored only as a salted scrypt hash. A session is a random token; the database stores a hash of it.',
    names:
      'Name a file for the model, such as `account.ts`. Replace `placeholder.ts` with the first model, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/src/entities/errors',
    title: 'Errors',
    body: 'Sign-in and other app-level errors belong here. Booking errors come from `@clearweb/rails`.',
    names:
      'Name a file for the area, such as `auth.ts`. Replace `placeholder.ts` with the first error module, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/src/application',
    title: 'Application',
    body: 'Sign-in use cases, repository interfaces and service interfaces each have their own folder.',
    rule: templateRule,
    placeholder: null,
  },
  {
    dir: 'template/src/application/use-cases',
    title: 'Use cases',
    body: 'Sign-in, sign-up and sign-out belong here. What a signed-in person may do is decided in `@clearweb/rails` from the account id a controller passes in. A use case is a function that receives what it depends on.',
    names:
      'Follow the reference file names, such as `sign-in.use-case.ts`. Replace `placeholder.ts` with the first use case, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/src/application/repositories',
    title: 'Repository interfaces',
    body: 'The accounts repository interface belongs here, plus any other store this app owns. Appointment repository interfaces come from `@clearweb/rails`.',
    names:
      'End a file name with `.repository.interface.ts`. Replace `placeholder.ts` with the first interface, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/src/application/services',
    title: 'Service interfaces',
    body: 'The authentication service, sign-in attempt limit, instrumentation and crash reporter belong here. The default monitoring implementations do nothing, so the first deployment needs no monitoring account.',
    names:
      'End a file name with `.service.interface.ts`. Replace `placeholder.ts` with the first interface, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/src/infrastructure',
    title: 'Infrastructure',
    body: 'Repository and service implementations each have their own folder. A `.mock.ts` file sits beside the real one for tests.',
    rule: templateRule,
    placeholder: null,
  },
  {
    dir: 'template/src/infrastructure/repositories',
    title: 'Repositories',
    body: "Implementations of this app's repository interfaces belong here. Appointment repositories come from `@clearweb/rails-postgres` and are bound in `di`.",
    names:
      'Name a file for the interface it implements, such as `accounts.repository.ts`. Add `accounts.repository.mock.ts` beside it. Replace `placeholder.ts` with the first repository, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/src/infrastructure/services',
    title: 'Services',
    body: 'The authentication service and the monitoring services belong here. Passwords use Node.js `crypto` scrypt. Session cookies are not readable from page scripts.',
    names:
      'Name a file for the interface it implements, and add a `.mock.ts` beside it. Replace `placeholder.ts` with the first service, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/src/interface-adapters',
    title: 'Interface adapters',
    body: 'Controllers live in `controllers`. There is one controller for every operation a page uses.',
    rule: templateRule,
    placeholder: null,
  },
  {
    dir: 'template/src/interface-adapters/controllers',
    title: 'Controllers',
    body: 'A controller reads the session, parses the request, calls a use case and shapes the result for the page. It does not decide whether a booking is allowed. Hiding a control is not an access check.',
    names:
      'Follow the reference file names, such as `book-appointment.controller.ts`. Group controllers by area in a subfolder when more than one belongs together. Replace `placeholder.ts` with the first controller, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/tests',
    title: 'Tests',
    body: "`unit` mirrors `src`. `integration` covers this app's tables. `e2e` walks the app in a browser. `fixtures` holds rendered examples.",
    rule: templateRule,
    placeholder: null,
  },
  {
    dir: 'template/tests/unit',
    title: 'Unit tests',
    body: 'Controller and sign-in tests live in the folders that mirror `src`. The check that the dependency rule rejects a forbidden import belongs in this folder, as `layer-rule.test.ts`. Do not put a test in a directory named `app`: the lint rule would treat that file as a page.',
    names:
      'A test may import any layer. Use made-up data. Replace `placeholder.ts` with `layer-rule.test.ts` or the first shared helper, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/tests/unit/entities',
    title: 'Entity tests',
    body: 'Tests for `src/entities` live in the child folders.',
    rule: templateRule,
    placeholder: null,
  },
  {
    dir: 'template/tests/unit/entities/models',
    title: 'Model tests',
    body: 'Tests for account, session and cookie models belong here.',
    names: testNames('models'),
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/tests/unit/entities/errors',
    title: 'Error tests',
    body: 'Tests for sign-in errors belong here.',
    names: testNames('errors'),
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/tests/unit/application',
    title: 'Application tests',
    body: "Tests for sign-in use cases and this app's interfaces live in the child folders. When the tests run, the container supplies the `.mock.ts` implementations.",
    rule: templateRule,
    placeholder: null,
  },
  {
    dir: 'template/tests/unit/application/use-cases',
    title: 'Use case tests',
    body: 'Tests for `src/application/use-cases` belong here.',
    names: testNames('use cases'),
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/tests/unit/application/repositories',
    title: 'Repository interface tests',
    body: "Tests for this app's repository interfaces belong here.",
    names: testNames('repository interfaces'),
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/tests/unit/application/services',
    title: 'Service interface tests',
    body: "Tests for this app's service interfaces belong here.",
    names: testNames('service interfaces'),
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/tests/unit/infrastructure',
    title: 'Infrastructure tests',
    body: 'Tests for repositories and services live in the child folders.',
    rule: templateRule,
    placeholder: null,
  },
  {
    dir: 'template/tests/unit/infrastructure/repositories',
    title: 'Repository tests',
    body: "Tests for this app's repository implementations belong here.",
    names: testNames('repositories'),
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/tests/unit/infrastructure/services',
    title: 'Service tests',
    body: 'Tests for authentication and monitoring belong here.',
    names: testNames('services'),
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/tests/unit/interface-adapters',
    title: 'Interface adapter tests',
    body: 'Controller tests live in `controllers`.',
    rule: templateRule,
    placeholder: null,
  },
  {
    dir: 'template/tests/unit/interface-adapters/controllers',
    title: 'Controller tests',
    body: 'Tests for `src/interface-adapters/controllers` belong here. Cover the happy path and one failure or empty state for each operation a page uses.',
    names: testNames('controllers'),
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/tests/integration',
    title: 'Database tests',
    body: "Tests of this app's own tables belong here, including owner password setup. Appointment overlap is tested in `@clearweb/rails-postgres`.",
    names:
      'Use made-up data and a disposable database. Replace `placeholder.ts` with the first test, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/tests/e2e',
    title: 'Browser tests',
    body: 'Playwright checks through the running template belong here. They use a disposable PostgreSQL database and made-up customers.',
    names:
      'Name a file for the journey, such as `booking.spec.ts`. Replace `placeholder.ts` with the first journey, then delete the placeholder.',
    rule: templateRule,
    placeholder: 'ts',
  },
  {
    dir: 'template/tests/fixtures',
    title: 'Fixtures',
    body: 'Rendered examples live in the child folders. They are not production pages.',
    rule: templateRule,
    placeholder: null,
  },
  {
    dir: 'template/tests/fixtures/ui',
    title: 'UI fixture',
    body: 'A browser fixture for `@clearweb/rails-ui` belongs here. It renders each component with sample messages so keyboard use, accessible names, copy overrides and replacing one component can be checked.',
    names:
      'Replace `placeholder.tsx` with the fixture entry, then delete the placeholder.',
    rule: uiRule,
    placeholder: 'tsx',
  },
];

const stubs = [
  [
    'packages/core/src/index.ts',
    stub(
      'Public entry of @clearweb/rails. Export the models, errors, interfaces and use cases from here.',
    ),
  ],
  [
    'packages/core/src/testing/index.ts',
    stub('Public entry of @clearweb/rails/testing.'),
  ],
  [
    'packages/postgres/src/index.ts',
    stub(
      'Public entry of @clearweb/rails-postgres. Export the repositories, transaction manager and schema from here.',
    ),
  ],
  [
    'packages/postgres/src/migrate.ts',
    stub(
      'Entry for @clearweb/rails-postgres/migrate. Apply the packaged SQL from this file.',
    ),
  ],
  [
    'packages/ui/src/index.ts',
    stub(
      'Public entry of @clearweb/rails-ui. Export the components from here.',
    ),
  ],
  [
    'packages/ui/src/styles.css',
    '/* Replace this file with the packaged stylesheet. The package build reads this path. */\n',
  ],
  [
    'template/drizzle/schema.ts',
    stub(
      "This app's Drizzle schema. Appointment tables stay in @clearweb/rails-postgres.",
    ),
  ],
  [
    'template/config.ts',
    stub('App constants, including the session and locale cookie names.'),
  ],
];

function testNames(subject) {
  return `Name a test for the module it covers, such as \`appointment.test.ts\`. Replace \`placeholder.ts\` with the first test of the ${subject}, then delete the placeholder.`;
}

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

function readme(dir, entry) {
  const architecture = path
    .relative(path.join(root, dir), path.join(root, 'ARCHITECTURE.md'))
    .split(path.sep)
    .join('/');
  const contributing = path
    .relative(path.join(root, dir), path.join(root, 'CONTRIBUTING.md'))
    .split(path.sep)
    .join('/');
  const lines = [`# ${entry.title}`, '', entry.body, ''];
  if (entry.names) lines.push(entry.names, '');
  if (entry.rule) lines.push(entry.rule, '');
  lines.push(
    `Where a change belongs is in [Contributing](${contributing}#where-a-change-belongs). The dependency rules are in [Architecture](${architecture}#dependency-rules).`,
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

for (const entry of directories) {
  await writeNew(path.join(entry.dir, 'README.md'), readme(entry.dir, entry));
  if (entry.placeholder) {
    const extension = entry.placeholder === 'sql' ? 'sql' : entry.placeholder;
    await writeNew(
      path.join(entry.dir, `placeholder.${extension}`),
      placeholder(entry.placeholder),
    );
  }
}

for (const [file, contents] of stubs) {
  await writeNew(file, contents);
}

console.log(
  `Wrote ${directories.length} directory readmes and ${stubs.length} entry files.`,
);
