const assert = require("node:assert/strict");
const { test } = require("node:test");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const { createServer } = require("node:http");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { once } = require("node:events");
const { required, verify } = require("./p3-bundles.cjs");
const { checkPath } = require("./p3-inventory.cjs");

test("rejects missing desktop preloads and extra platform artifacts", () => {
  const files = new Set(required);
  verify(files);
  const preload = "apps/desktop/dist-electron/preload.cjs";
  assert(files.delete(preload));
  assert.throws(() => verify(files), /Missing desktop dependency/);
  files.add(preload);
  files.add("apps/server/dist/client/wsl-runtime.tar.gz");
  assert.throws(() => verify(files), /Unexpected artifact/);
});

test("rejects restored T3 jobs, cache configuration and publication credentials", () => {
  for (const name of [
    ".github/workflows/release.yml",
    ".github/actions/deploy/action.yml",
    ".task-cache.json",
  ]) {
    assert.throws(() => checkPath(name));
  }
  const workflow = fs.readFileSync(join(__dirname, "../workflows/p3-baseline.yml"), "utf8");
  assert.match(
    workflow,
    /\non:\s*\n  workflow_dispatch:\s*\npermissions:\s*\n  contents: read\s*\njobs:/,
  );
  assert.match(workflow, /persist-credentials: false/);
  assert.match(workflow, /VP_REMOTE_CACHE: "off"/);
  assert.doesNotMatch(
    workflow,
    /secrets\s*[.[]|: write|upload-artifact|publish|deploy|actions\/cache/i,
  );
});

test("stdio MCP fixture lists and calls its only tool", () => {
  const messages = [
    {
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "test", version: "1" },
      },
    },
    { method: "notifications/initialized" },
    { id: 2, method: "tools/list" },
    { id: 3, method: "tools/call", params: { name: "fixture_echo", arguments: {} } },
    { id: 4, method: "tools/call", params: { name: "unknown" } },
  ];
  const output = execFileSync(process.execPath, [join(__dirname, "p3-fixture.cjs")], {
    input: messages.map((m) => JSON.stringify({ jsonrpc: "2.0", ...m })).join("\n") + "\n",
    encoding: "utf8",
    timeout: 10000,
  });
  const responses = output
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line));
  assert.deepEqual(
    responses.map((r) => r.id),
    [1, 2, 3, 4],
  );
  assert.equal(responses[1].result.tools[0].name, "fixture_echo");
  assert.equal(responses[2].result.content[0].text, "P3-SYNTHETIC");
  assert.equal(responses[3].error.code, -32602);
});

test("synthetic Git workspace, preview and provider responses stay on loopback", async (t) => {
  const dir = fs.mkdtempSync(join(tmpdir(), "p3-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync("git", ["-c", "core.hooksPath=disabled", ...args], {
      cwd: dir,
      encoding: "utf8",
      timeout: 10000,
      env: {
        PATH: process.env.PATH,
        SystemRoot: process.env.SystemRoot,
        HOME: dir,
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_CONFIG_GLOBAL: join(dir, "empty"),
      },
    });
  git("init", "--quiet", "--template=");
  const page = "<!doctype html><title>P3-SYNTHETIC</title>";
  fs.writeFileSync(join(dir, "index.html"), page);
  git("add", "index.html");
  git(
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=test@example.invalid",
    "commit",
    "-qm",
    "Seed synthetic preview",
  );
  assert.equal(git("remote"), "");
  const providers = ["codex", "claude", "google", "databricks"];
  const server = createServer((req, res) => {
    if (req.url === "/") return res.end(fs.readFileSync(join(dir, "index.html")));
    if (!providers.includes(req.url.slice(1))) return res.writeHead(404).end();
    const allowed = req.headers.authorization === "Bearer synthetic-allowed";
    res.writeHead(allowed ? 200 : 403, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ allowed, provider: req.url.slice(1) }));
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  assert.equal(await (await fetch(origin)).text(), page);
  for (const provider of providers) {
    for (const identity of ["allowed", "denied", "revoked"]) {
      const response = await fetch(origin + "/" + provider, {
        headers: { Authorization: "Bearer synthetic-" + identity },
      });
      assert.equal(response.status, identity === "allowed" ? 200 : 403);
      assert.equal((await response.json()).provider, provider);
    }
  }
});
