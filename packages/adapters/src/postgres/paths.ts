import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export const migrationsDir = path.resolve(here, "../../migrations");
export const fixturesDir = path.resolve(here, "../../fixtures");
