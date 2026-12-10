import { defineConfig } from 'drizzle-kit';

// Used only to generate migration files from src/schema.ts. No database is needed.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema.ts',
  out: './migrations',
});
