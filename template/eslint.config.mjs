import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import boundaries from 'eslint-plugin-boundaries';
import { defineConfig, globalIgnores } from 'eslint/config';

// Libraries that only the outer layers may use.
const WEB_FRAMEWORK = [
  'next',
  'next/**',
  'react',
  'react/**',
  'react-dom',
  'react-dom/**',
  '@clearweb/rails-ui',
  '@clearweb/rails-ui/**',
];
const DATABASE = [
  'drizzle-orm',
  'drizzle-orm/**',
  'pg',
  '@clearweb/rails-postgres',
  '@clearweb/rails-postgres/**',
];
const CONTAINER = ['@evyweb/ioctopus'];

const element = (types) => ({ element: { types } });
const library = (source) => ({ module: { origin: 'external', source } });
const CONFIG_FILE = { file: { categories: 'config' } };

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  {
    plugins: { boundaries },
    settings: {
      'import/resolver': { typescript: { alwaysTryTypes: true } },
      // The layers of the app. ARCHITECTURE.md of the project this template
      // comes from explains them.
      'boundaries/elements': [
        { type: 'app', pattern: 'app' },
        { type: 'di', pattern: 'di' },
        { type: 'drizzle', pattern: 'drizzle' },
        { type: 'entities', pattern: 'src/entities' },
        { type: 'use-cases', pattern: 'src/application/use-cases' },
        {
          type: 'interfaces',
          pattern: ['src/application/repositories', 'src/application/services'],
        },
        { type: 'infrastructure', pattern: 'src/infrastructure' },
        { type: 'controllers', pattern: 'src/interface-adapters' },
        { type: 'scripts', pattern: 'scripts' },
        { type: 'tests', pattern: 'tests' },
      ],
      'boundaries/files': [{ pattern: 'config.ts', category: 'config' }],
      'boundaries/root-path': import.meta.dirname,
      // In the workspace of the project this template comes from, the
      // appointment packages are folders beside this one. They count as
      // libraries here all the same.
      'boundaries/flag-as-external': { outsideRootPath: true },
    },
    rules: {
      // The dependency rule: each layer uses only layers further in. A later
      // policy overrides an earlier one.
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          checkAllOrigins: true,
          policies: [
            // Libraries are allowed unless a policy below forbids them.
            { allow: { to: { module: { origin: ['external', 'core'] } } } },

            // Which layers each layer may import.
            {
              from: element('app'),
              allow: { to: element(['controllers', 'entities', 'di']) },
            },
            {
              from: element(['app', 'infrastructure', 'tests']),
              allow: { to: CONFIG_FILE },
            },
            {
              from: element('controllers'),
              allow: { to: element(['use-cases', 'interfaces', 'entities']) },
            },
            {
              from: element('use-cases'),
              allow: { to: element(['interfaces', 'entities']) },
            },
            {
              from: element('interfaces'),
              allow: { to: element(['entities']) },
            },
            {
              from: element('infrastructure'),
              allow: { to: element(['interfaces', 'entities', 'drizzle']) },
            },
            {
              from: element('di'),
              allow: {
                to: element([
                  'controllers',
                  'use-cases',
                  'interfaces',
                  'infrastructure',
                  'entities',
                  'drizzle',
                ]),
              },
            },
            { from: element('scripts'), allow: { to: element(['drizzle']) } },
            { from: element('tests'), allow: { to: element(['*']) } },

            // Libraries that a layer must not use.
            {
              from: element([
                'entities',
                'use-cases',
                'interfaces',
                'controllers',
              ]),
              disallow: {
                to: library([...WEB_FRAMEWORK, ...DATABASE, ...CONTAINER]),
              },
              message:
                'The inner layers must not depend on the web framework, the database or the container. Put this code in src/infrastructure or app.',
            },
            {
              from: element('infrastructure'),
              disallow: {
                to: library([
                  ...WEB_FRAMEWORK,
                  ...CONTAINER,
                  '@clearweb/rails-postgres',
                ]),
              },
              message:
                'Infrastructure must not depend on the web framework or the container.',
            },
            {
              from: element('app'),
              disallow: { to: library([...DATABASE, ...CONTAINER]) },
              message:
                'Pages must not use the database or the container directly. Call a controller through getInjection.',
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'test-results/**',
    'playwright-report/**',
    'next-env.d.ts',
  ]),
]);
