import { createRepositories, getPrismaClient } from "@barbershop/database";
import type { Repositories } from "@barbershop/core";
import { getMemoryRepositories } from "./memory-repositories";

export function getShopRepositories(): Repositories {
  if (process.env.DATABASE_URL) {
    return createRepositories(getPrismaClient());
  }
  return getMemoryRepositories();
}
