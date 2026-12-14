// Run against a copy so test requests cannot seed the deployment's data cache.
// Restrict child processes to public configuration and isolated fixture values.
import { cp, mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as delay } from "node:timers/promises";

const root = await mkdtemp(join(tmpdir(), "ere-release-"));
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  /^(PATH|HOME|TMPDIR|LANG|LD_LIBRARY_PATH|PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH|NEXT_PUBLIC_SANITY_\w+)$/.test(key)));
Object.assign(env, { NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1", VERCEL_BROWSER_TEST: "1" });
if (process.env.VERCEL) env.VERCEL = "1";
const server = createServer();
server.listen(0, "127.0.0.1");
await once(server, "listening");
const port = String(server.address().port);
const base = "http://127.0.0.1:" + port;
let app;
try {
  await mkdir(join(root, ".next"));
  for (const name of ["node_modules", "public"]) await symlink(resolve(name), join(root, name), "dir");
  for (const name of ["package.json", "next.config.mjs", ".next"]) {
    await cp(resolve(name), join(root, name), { recursive: true, filter: path => path !== resolve(".next/cache") });
  }
  await new Promise(resolve => server.close(resolve));
  app = spawn(process.execPath, ["--import", resolve("scripts/fixtures/website-browser-server.mjs"),
    resolve("node_modules/next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", port],
  { cwd: root, stdio: "inherit", env });
  for (let i = 0; i < 60; i++) {
    if (app.exitCode !== null) throw new Error("Isolated Next server stopped");
    const r = await fetch(base + "/spark/login", { signal: AbortSignal.timeout(2000) }).catch(() => null);
    if (r?.ok) break;
    if (i === 59) throw new Error("Isolated Next server failed to start");
    await delay(250);
  }
  const suite = spawn(process.execPath, ["scripts/check-website-browser.mjs", base],
    { env, stdio: "inherit", timeout: 170_000 });
  const [code] = await once(suite, "exit");
  if (code !== 0) throw new Error("Website browser checks failed");
} finally {
  if (server.listening) server.close();
  if (app && app.exitCode === null) {
    const closed = once(app, "exit");
    app.kill();
    await Promise.race([closed, delay(3500, undefined, { ref: false })]);
    if (app.exitCode === null && !app.signalCode) app.kill("SIGKILL");
  }
  await rm(root, { recursive: true, force: true });
}
