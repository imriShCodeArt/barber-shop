import { defineConfig } from 'drizzle-kit';

// Covers this app's own tables only. The appointment tables and their
// migrations come from the postgres package.
export default defineConfig({
  dialect: 'postgresql',
  schema: './drizzle/schema.ts',
  out: './drizzle/migrations',
});
