import { spawn } from "node:child_process";

const command = process.argv.slice(2).join(" ");
if (command.length === 0) {
  console.error("usage: require-unskipped-tests.mjs <command> [args...]");
  process.exit(1);
}

const child = spawn(command, { shell: true, stdio: ["inherit", "pipe", "pipe"] });
let output = "";

function collect(chunk, stream) {
  stream.write(chunk);
  output += chunk.toString();
}

child.stdout.on("data", (chunk) => collect(chunk, process.stdout));
child.stderr.on("data", (chunk) => collect(chunk, process.stderr));

child.on("close", (status) => {
  const skipped = output.match(/ℹ skipped (\d+)/u);
  if (!skipped || Number(skipped[1]) > 0) {
    console.error("Database tests must run. A skipped database test is a failed CI step.");
    process.exit(1);
  }
  process.exit(status ?? 1);
});
