import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { checkRepository, checkSource } from "./check-package-boundaries.mjs";

const core = { kind: "core", name: "@barber-shop/core", path: resolve("packages/core") };
const adapters = { kind: "adapters", name: "@barber-shop/adapters", path: resolve("packages/adapters") };
const app = { kind: "app", name: "@barber-shop/barber-shop", path: resolve("apps/barber-shop") };
const workspaces = [core, adapters, app];

function scan(from, source, resolveImport = () => undefined) {
  return checkSource(source, join(from.path, "src", "fixture.ts"), from, workspaces, resolveImport);
}

test("allows public inward imports and Core's platform and local imports", () => {
  assert.deepEqual(scan(app, 'import "@barber-shop/core"; export * from "@barber-shop/adapters";'), []);
  assert.deepEqual(scan(adapters, 'type Core = typeof import("@barber-shop/core");'), []);
  assert.deepEqual(scan(core, 'import "node:crypto"; import "./internal.js";'), []);
});

test("rejects workspace imports pointing outward and concrete stack packages in Core", () => {
  const violations = scan(core, [
    'import type { Port } from "@barber-shop/adapters";',
    'import "next/headers";',
    'import "react";',
    'const store = require("pg");',
  ].join("\n"));
  assert.equal(violations.length, 4);
  assert.match(violations[0], /fixture\.ts:1:\d+: @barber-shop\/adapters: Core must not depend/);
  assert.match(scan(adapters, 'await import("@barber-shop/barber-shop");')[0], /Adapters must not depend/);
});

test("rejects deep imports regardless of static syntax and reports the entry point", () => {
  const violations = scan(app, [
    'export * from "@barber-shop/core/dist/index.js";',
    'type Core = typeof import("@barber-shop/core/src/index.js");',
    'import adapter = require("@barber-shop/adapters/src/postgres/store.js");',
  ].join("\n"));
  assert.equal(violations.length, 3);
  assert.match(violations[0], /use the public entry point @barber-shop\/core$/);
  assert.match(violations[2], /use the public entry point @barber-shop\/adapters$/);
});

test("scans real workspace manifests, relative paths and configured TypeScript aliases", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "appointment-boundaries-"));
  t.after(() => rm(root, { force: true, recursive: true }));
  async function write(path, text) {
    const file = join(root, path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, typeof text === "string" ? text : JSON.stringify(text));
  }

  await write("packages/core/package.json", { name: core.name });
  await write("packages/core/src/index.ts", "export {};");
  await write("apps/barber-shop/package.json", { name: app.name, dependencies: { [core.name]: "1.0.0" } });
  await write("apps/barber-shop/tsconfig.json", {
    compilerOptions: { paths: { "@internal-core": ["../../packages/core/src/index.ts"] } },
  });
  await write("apps/barber-shop/src/index.ts", `import "${core.name}";`);
  assert.deepEqual(await checkRepository(root), []);

  await write("packages/core/package.json", { name: core.name, dependencies: { [app.name]: "1.0.0" } });
  await write("apps/barber-shop/src/index.ts", [
    'import "../../../packages/core/src/index.js";',
    'import "@internal-core";',
  ].join("\n"));
  const violations = await checkRepository(root);
  assert.equal(violations.length, 3);
  assert.ok(violations.some((violation) => violation.includes(`dependencies.${app.name}: Core must not depend`)));
  assert.ok(violations.some((violation) => violation.includes("../../../packages/core/src/index.js: use the public")));
  assert.ok(violations.some((violation) => violation.includes("@internal-core: use the public")));
});
