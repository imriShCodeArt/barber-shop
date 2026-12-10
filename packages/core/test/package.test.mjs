import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

const exec = promisify(execFile);

test("the built Core tarball works outside the workspace without adapters or UI", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "appointment-core-consumer-"));
  t.after(() => rm(directory, { force: true, recursive: true }));
  const npm = process.env.npm_execpath;
  assert.ok(npm, "run through npm run test:package");

  const { stdout } = await exec(process.execPath, [
    npm, "pack", "--json", "--pack-destination", directory,
  ]);
  const [tarball] = JSON.parse(stdout);
  const files = tarball.files.map(({ path }) => path);
  assert.ok(files.includes("dist/LICENSE"));
  assert.ok(files.includes("dist/index.js"));
  assert.ok(files.includes("dist/index.d.ts"));
  assert.ok(!files.some((file) => /(?:^|\/)test-support\.|\.test\./.test(file)), "test helpers are not shipped");

  await exec(process.execPath, [
    npm, "install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--no-package-lock",
    join(directory, tarball.filename),
  ], { cwd: directory });

  await exec(process.execPath, ["--input-type=module", "--eval", `
    import assert from "node:assert/strict";
    import { addMoney, createApplicationBoundary } from "@barber-shop/core";
    assert.equal(addMoney("12.35", "0.65"), "13");
    assert.equal(typeof createApplicationBoundary, "function");
    await assert.rejects(import("@barber-shop/core/dist/index.js"), {
      code: "ERR_PACKAGE_PATH_NOT_EXPORTED",
    });
  `], { cwd: directory });
});
