import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Checks that the lint configuration really enforces the dependency rule, by
// linting code that breaks it. The files named here do not exist.
const eslint = new ESLint();

async function layerErrors(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === 'boundaries/dependencies')
    .map((message) => message.message);
}

describe('the lint check for the dependency rule', { timeout: 60_000 }, () => {
  it('rejects an inner layer that imports an outer layer', async () => {
    const errors = await layerErrors(
      'src/entities/models/example.ts',
      "import { CrashReporterService } from '@/src/infrastructure/services/crash-reporter.service';\nexport default CrashReporterService;\n",
    );

    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('"entities"');
    expect(errors[0]).toContain('"infrastructure"');
  });

  it('rejects a use case that imports the web framework or the database', async () => {
    const errors = await layerErrors(
      'src/application/use-cases/example.use-case.ts',
      "import { cookies } from 'next/headers';\nimport { db } from '@/drizzle';\nexport default [cookies, db];\n",
    );

    expect(errors).toHaveLength(2);
  });

  it('rejects a page that imports a use case or the postgres package', async () => {
    const errors = await layerErrors(
      'app/example/page.tsx',
      "import { schema } from '@clearweb/rails-postgres';\nimport { signInUseCase } from '@/src/application/use-cases/auth/sign-in.use-case';\nexport default [schema, signInUseCase];\n",
    );

    expect(errors).toHaveLength(2);
  });

  it('rejects a controller that imports the UI package', async () => {
    const errors = await layerErrors(
      'src/interface-adapters/controllers/example.controller.ts',
      "import { StaffSchedule } from '@clearweb/rails-ui';\nexport default StaffSchedule;\n",
    );

    expect(errors).toHaveLength(1);
  });

  it('also rejects imports of postgres package subpaths from a page', async () => {
    const errors = await layerErrors(
      'app/example/page.tsx',
      "import { migrate } from '@clearweb/rails-postgres/migrate';\nexport default migrate;\n",
    );
    expect(errors).toHaveLength(1);
  });

  it('accepts imports that follow the rule', async () => {
    const errors = await layerErrors(
      'app/example/page.tsx',
      "import { InputParseError } from '@clearweb/rails';\nimport { StaffSchedule } from '@clearweb/rails-ui';\nimport { getInjection } from '@/di/container';\nimport { SESSION_COOKIE } from '@/config';\nimport type { ISignInController } from '@/src/interface-adapters/controllers/auth/sign-in.controller';\nexport default [InputParseError, StaffSchedule, getInjection, SESSION_COOKIE] as unknown as ISignInController;\n",
    );

    expect(errors).toEqual([]);
  });
});
