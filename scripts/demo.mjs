import { cpSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { basename } from "node:path";
mkdirSync(".demo", { recursive: true });
for (const path of [
  "app",
  "lib",
  "next.config.mjs",
  "package.json",
  "tsconfig.json",
]) {
  cpSync(path, ".demo/" + path, {
    recursive: true,
    filter: (src) => basename(src) !== "api",
  });
}
const build = spawnSync(
  process.execPath,
  [resolve("node_modules/next/dist/bin/next"), "build", "--webpack"],
  {
    cwd: ".demo",
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_DEMO: "1",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
);
process.exitCode = build.status ?? 1;
