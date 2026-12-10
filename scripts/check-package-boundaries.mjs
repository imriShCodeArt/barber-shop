import { readdir, readFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const sourceFile = /\.[cm]?[jt]sx?$/;
const frameworkPackages = ["next", "react", "react-dom", "pg"];
const sourceDirectories = ["packages", "apps"];

function isWithin(directory, path) {
  const suffix = relative(directory, path);
  return suffix === "" || (!isAbsolute(suffix) && suffix !== ".." && !suffix.startsWith(`..${sep}`));
}

function references(source) {
  const imports = [];
  function visit(node) {
    let target;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      target = node.moduleSpecifier;
    } else if (ts.isExternalModuleReference(node)) {
      target = node.expression;
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      target = node.argument.literal;
    } else if (ts.isCallExpression(node) && (
      node.expression.kind === ts.SyntaxKind.ImportKeyword ||
      (ts.isIdentifier(node.expression) && node.expression.text === "require")
    )) {
      target = node.arguments[0];
    }

    if (target && ts.isStringLiteralLike(target)) imports.push(target);
    ts.forEachChild(node, visit);
  }
  visit(source);
  return imports;
}

export function boundaryViolation(from, specifier, workspaces, resolvedPath) {
  const declared = workspaces.find(({ name }) => specifier === name || specifier.startsWith(`${name}/`));
  const to = declared ?? (resolvedPath && workspaces.find(({ path }) => isWithin(path, resolvedPath)));

  if (from.kind === "core" && frameworkPackages.some((name) => specifier === name || specifier.startsWith(`${name}/`))) {
    return "Core must not depend on Next.js, React, or PostgreSQL implementations";
  }
  if (!to || to === from) return undefined;
  if (from.kind === "core") return `Core must not depend on ${to.name}`;
  if (from.kind === "adapters" && to.kind !== "core") return `Adapters must not depend on ${to.name}`;
  if (from.kind === "app" && to.kind === "app") return `Independent apps must not depend on ${to.name}`;
  if (specifier !== to.name) return `use the public entry point ${to.name}`;
  return undefined;
}

export function checkSource(text, fileName, from, workspaces, resolveImport) {
  const source = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true);
  return references(source).flatMap((target) => {
    const reason = boundaryViolation(from, target.text, workspaces, resolveImport(target.text, fileName));
    if (!reason) return [];
    const { line, character } = source.getLineAndCharacterOfPosition(target.getStart(source));
    return [`${fileName}:${line + 1}:${character + 1}: ${target.text}: ${reason}`];
  });
}

async function* sources(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory() && ![".git", ".next", "coverage", "dist", "node_modules"].includes(entry.name)) {
      yield* sources(path);
    } else if (entry.isFile() && sourceFile.test(entry.name)) {
      yield path;
    }
  }
}

async function workspacePackages(root) {
  const workspaces = [];
  for (const parent of sourceDirectories) {
    for (const entry of await readdir(join(root, parent), { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const path = join(root, parent, entry.name);
      let manifest;
      try {
        manifest = JSON.parse(await readFile(join(path, "package.json"), "utf8"));
      } catch (error) {
        if (error.code === "ENOENT") continue;
        throw error;
      }
      if (!manifest.name) throw new Error(`${relative(root, path)}/package.json must declare a package name`);
      const kind = parent === "apps" ? "app" : entry.name;
      workspaces.push({ name: manifest.name, kind, path, manifest });
    }
  }
  return workspaces;
}

export async function checkRepository(root) {
  const workspaces = await workspacePackages(root);
  const failures = [];
  for (const from of workspaces) {
    for (const section of ["dependencies", "optionalDependencies", "peerDependencies"]) {
      for (const specifier of Object.keys(from.manifest[section] ?? {})) {
        const reason = boundaryViolation(from, specifier, workspaces);
        if (reason) failures.push(`${relative(root, join(from.path, "package.json"))}: ${section}.${specifier}: ${reason}`);
      }
    }

    const config = ts.findConfigFile(from.path, ts.sys.fileExists);
    const options = config && ts.getParsedCommandLineOfConfigFile(config, {}, {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic(diagnostic) {
        throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
      },
    })?.options;
    const resolver = (specifier, file) => {
      if (specifier.startsWith("./") || specifier.startsWith("../") || isAbsolute(specifier)) {
        return resolve(dirname(file), specifier);
      }
      return ts.resolveModuleName(specifier, file, options ?? {}, ts.sys).resolvedModule?.resolvedFileName;
    };

    for await (const file of sources(from.path)) {
      const violations = checkSource(await readFile(file, "utf8"), file, from, workspaces, resolver);
      failures.push(...violations.map((violation) => relative(root, file) + violation.slice(file.length)));
    }
  }
  return failures;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const failures = await checkRepository(fileURLToPath(new URL("../", import.meta.url)));
  if (failures.length) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
  } else {
    console.log("Package boundaries passed.");
  }
}
