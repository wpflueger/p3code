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
  const preload = "desktop/main/dist-electron/preload.cjs";
  assert(files.delete(preload));
  assert.throws(() => verify(files), /Missing desktop dependency/);
  files.add(preload);
  files.add("desktop/backend/dist/client/wsl-runtime.tar.gz");
  assert.throws(() => verify(files), /Unexpected artifact/);
});

test("rejects restored upstream jobs, cache configuration and publication credentials", () => {
  for (const name of [
    ".github/workflows/release.yml",
    ".github/actions/deploy/action.yml",
    ".task-cache.json",
    "desktop/backend/resources/cli-entitlements.plist",
    "desktop/main/src/app/DesktopLegacyLocalStorage.ts",
    "apps/web/src/index.ts",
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

test("runner review records local releases once and stops on moved tags and failed fetches", (t) => {
  const { scan, classify } = require("./p3-review.cjs");
  const root = fs.mkdtempSync(join(tmpdir(), "p3-review-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const upstream = join(root, "source");
  const bare = join(root, "review.git");
  const git = (...args) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.name=Fixture",
        "-c",
        "user.email=fixture@example.invalid",
        "-c",
        "commit.gpgSign=false",
        "-c",
        "tag.gpgSign=false",
        ...args,
      ],
      { cwd: upstream, encoding: "utf8" },
    ).trim();
  fs.mkdirSync(upstream);
  git("init", "-q", "-b", "main");
  git("init", "-q", "--bare", bare);
  git("commit", "-qm", "baseline", "--allow-empty");
  const base = git("rev-parse", "HEAD");
  git("tag", "old");
  fs.mkdirSync(join(upstream, "apps", "desktop"), { recursive: true });
  fs.writeFileSync(join(upstream, "apps", "desktop", "new.ts"), "");
  git("add", ".");
  git("commit", "-qm", "desktop change");
  git("tag", "-a", "v1", "-m", "release");
  const input = {
    url: upstream,
    base,
    notices: [{ id: "fixture", updated: "1", severity: "high" }],
  };
  const result = scan(bare, input);
  assert.deepEqual(
    result.map((x) => x.kind),
    ["branch", "tag", "advisory"],
  );
  assert.equal(result[1].sha, git("rev-parse", "HEAD"));
  assert.equal(result[1].files[0].area, "desktop-or-shared");
  assert.equal(result[1].files[0].destination, "desktop/main/new.ts");
  assert.equal(classify("apps/server/src/server.ts").destination, "desktop/backend/src/server.ts");
  assert.equal(
    classify("apps/web/src/components/onboarding/DesktopSignInStep.tsx").destination,
    null,
  );
  assert.equal(
    classify("packages/contracts/src/server.ts").destination,
    "desktop/internal/contracts/src/server.ts",
  );
  assert.equal(classify("apps/mobile/App.ts").area, "retired");
  assert.equal(classify("packages/provider-pi/src/server.ts").decision, "Extract");
  assert.deepEqual(scan(bare, input), []);
  git("tag", "v2");
  assert.deepEqual(
    scan(bare, input).map((x) => x.name),
    ["v2"],
  );
  const state = () => fs.readFileSync(join(bare, "p3-review.json"), "utf8");
  const before = state();
  git("tag", "-f", "v1", base);
  assert.throws(() => scan(bare, input), /Moved or missing tag/);
  assert.throws(() => scan(bare, { ...input, url: join(root, "missing") }), /fetch/);
  assert.equal(state(), before);
});

test("desktop intake rejects restored handlers, reporters and release targets", () => {
  const { checkContent } = require("./p3-inventory.cjs");
  for (const file of [
    "apps/other/src/main.ts",
    ".repos/effect/README.md",
    "desktop/INTERNAL/Tailscale/feature.ts",
    "desktop/backend/src/cloud/new.ts",
    "desktop/main/src/wsl/restore.ts",
    "desktop/backend/src/mcp/toolkits/feedback/index.ts",
    "desktop/backend/src/relay/new.ts",
    "infra/runner.ts",
    "desktop/main/src/ssh/new.ts",
  ])
    assert.throws(() => checkPath(file));
  for (const source of [
    'ipcMain.handle("remote-control", run)',
    'router.post("/pairing-token", create)',
    "OtlpLogger.make({})",
    "posthog.init(token)",
    'const fallbackProvider = "remote"',
  ])
    assert.throws(() => checkContent("desktop/backend/src/renamed.ts", source));
  assert.throws(() => checkContent(".github/workflows/p3-baseline.yml", "run: npm publish"));
  assert.throws(() =>
    checkContent(
      "package.json",
      JSON.stringify({ private: true, scripts: { other: "builder --linux" } }),
    ),
  );
  for (const dep of ["@clerk/react", "@p3tools/tailscale", "electron-updater"]) {
    assert.throws(() =>
      checkContent("package.json", JSON.stringify({ private: true, dependencies: { [dep]: "*" } })),
    );
  }
  checkContent("desktop/main/src/window.ts", "window.focus()");
});

test("review binds a desktop port to its upstream range, mapped paths and both builds", () => {
  const { classify } = require("./p3-review.cjs");
  const { validate } = require("./p3-change.cjs");
  const base = "a".repeat(40),
    sha = "b".repeat(40);
  const change = {
    base,
    sha,
    files: ["apps/server/src/server.ts", "apps/mobile/App.ts"].map(classify),
  };
  const record = {
    base,
    sha,
    dependencies: [],
    licenses: "unchanged",
    lockfile: "unchanged",
    native: "unchanged",
    migrations: "none",
    macOS: "fixture/mac",
    windows: "fixture/win",
    files: change.files.map((x) => ({ ...x, reason: "fixture" })),
  };
  validate(change, record);
  assert.throws(() => validate(change, { ...record, windows: "" }));
  assert.throws(() => validate(change, { ...record, files: record.files.slice(1) }));
  assert.throws(() =>
    validate(change, {
      ...record,
      files: [
        record.files[0],
        { ...record.files[1], disposition: "adapt", destination: "desktop/main/extra.ts" },
      ],
    }),
  );
});
