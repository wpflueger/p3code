const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const ledger = require("../p3/upstream.json");

const git = (...args) => execFileSync("git", args, { maxBuffer: 32 * 1024 * 1024 });
const list = (...args) =>
  git(...args)
    .toString()
    .split("\0")
    .filter(Boolean);
const within = (file, prefix) => file === prefix || file.startsWith(prefix + "/");
const workflow = ".github/workflows/p3-baseline.yml";

function checkPath(file) {
  const path = file.toLowerCase();
  assert(
    !/^(apps|packages|infra|packaging|evals)\/|^desktop\/(?:backend\/src\/(?:relay|peer|device|guest)|main\/src\/ssh)\/|(?:^|\/)\.\.(?:\/|$)|\\/.test(
      path,
    ),
    "Unsupported source: " + file,
  );
  assert(
    !ledger.retired.some((prefix) => within(path, prefix.toLowerCase())),
    "Retired path: " + file,
  );
  for (const [source, destination] of Object.entries(ledger.relocated)) {
    if (!within(path, destination.toLowerCase())) continue;
    const prior = source + file.slice(destination.length);
    assert(
      !ledger.retired.some(
        (root) => root !== source && within(prior.toLowerCase(), root.toLowerCase()),
      ),
      "Retired path: " + file,
    );
  }
  if (within(path, ".github/workflows"))
    assert([workflow, ".github/workflows/p3-review.yml"].includes(file));
}

function checkContent(file, source) {
  if (file.startsWith(".github/workflows/"))
    assert.doesNotMatch(
      source,
      /\b(?:npm|pnpm|vp) publish\b|action-gh-release|upload-release-asset|contents:\s*write|ubuntu-latest/i,
      file,
    );
  if (/(?:^|\/)package\.json$/.test(file)) {
    const pkg = JSON.parse(source);
    for (const target of Object.values(pkg.exports ?? {})) {
      if (typeof target !== "string" || !target.startsWith("./src/") || target.includes("*"))
        continue;
      assert(
        fs.existsSync(require("node:path").resolve(require("node:path").dirname(file), target)),
        "Missing module export: " + file + " " + target,
      );
    }
    assert(!pkg.bin && !pkg.publishConfig && pkg.private === true, file);
    assert.doesNotMatch(
      JSON.stringify(pkg.scripts ?? {}),
      /--linux\b|appimage|wsl-runtime|\b(?:npm|pnpm|vp) publish\b/i,
      file,
    );
    for (const dep of Object.keys({
      ...pkg.dependencies,
      ...pkg.devDependencies,
      ...pkg.optionalDependencies,
    }))
      assert.doesNotMatch(
        dep,
        /^(?:electron-updater|posthog-js|posthog-node|@sentry\/electron|@p3tools\/(?:ssh|tailscale|audio-cpp)|@clerk\/.+|expo|react-native)$/i,
        file,
      );
  }
  if (/^desktop\/.*\.[cm]?[jt]sx?$/.test(file) && !/\.(test|spec|testkit)\./.test(file))
    assert.doesNotMatch(
      source,
      /\b(?:OtlpTracer|OtlpLogger|OtlpMetrics|Sentry|posthog)\.(?:make|layer|init|capture)\s*\(|\b(?:ipcMain\.handle|ipc\.handle|router\.post)\(\s*["'`][^"'\n]*(?:pairing-token|ssh-environment|remote-control|relay-connect)|\b(?:fallbackProvider|providerFallback)\s*[:=]\s*["'`]/i,
      file,
    );
}
function inventory() {
  git("merge-base", "--is-ancestor", ledger.baseline, "HEAD");
  const baseline = list("ls-tree", "-rz", "--name-only", ledger.baseline);
  assert.equal(baseline.length, ledger.baselineEntries);
  const rules = new Map();
  for (const row of fs
    .readFileSync(".github/p3/paths.tsv", "utf8")
    .trimEnd()
    .split(/\r?\n/)
    .slice(1)) {
    const [path, count, decision, item, owner, target, purpose] = row.split("\t");
    assert(path && !rules.has(path) && owner && target && purpose && /^W\d\d$/.test(item), row);
    assert(["Delete", "Replace", "Extract", "Retain"].includes(decision));
    assert.equal(decision === "Delete", target === "-");
    rules.set(path, { expected: Number(count), actual: 0, decision });
  }
  const lookup = (path) => {
    while (!rules.has(path) && path.includes("/")) path = path.slice(0, path.lastIndexOf("/"));
    return rules.get(path);
  };
  for (const path of baseline) {
    const rule = lookup(path);
    assert(rule, "Missing baseline mapping: " + path);
    rule.actual++;
  }
  for (const [key, rule] of rules) assert.equal(rule.actual, rule.expected, key);
  const files = new Set(list("ls-files", "-z", "--cached", "--others", "--exclude-standard"));
  for (const path of list("ls-files", "-z", "--deleted")) files.delete(path);
  const original = new Set(baseline);
  for (const path of files) {
    checkPath(path);
    if (
      /^(?:desktop\/.*\/src\/.*\.[cm]?[jt]sx?|\.github\/workflows\/.*\.ya?ml|(?:desktop\/(?:main|backend|renderer|internal\/[^/]+)\/|scripts\/)?package\.json)$/.test(
        path,
      )
    )
      checkContent(path, fs.readFileSync(path, "utf8"));
    if (original.has(path)) continue;
    const rule = lookup(path);
    assert(rule || ledger.owned.some((prefix) => within(path, prefix)), "Unmapped: " + path);
    assert(rule?.decision !== "Delete", "New source under a deletion candidate: " + path);
  }
  assert(files.has(workflow));
  assert(files.has(".github/workflows/p3-review.yml"));
  for (const [source, destination] of Object.entries(ledger.relocated)) {
    for (const file of baseline.filter((file) => within(file, source))) {
      if (ledger.retired.some((root) => root !== source && within(file, root))) continue;
      const relocated = destination + file.slice(source.length);
      assert(
        files.has(ledger.renamed[relocated] ?? relocated),
        "Missing relocated source: " + file,
      );
    }
  }
  for (const file of files) {
    if (/^desktop\/(?:main|backend|renderer|internal\/[^/]+)\/package\.json$/.test(file)) {
      const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
      assert(manifest.private && !manifest.bin && !manifest.publishConfig, "Public entry: " + file);
    }
  }
  assert(!fs.existsSync(".task-cache.json"));
  assert.doesNotMatch(fs.readFileSync("vite.config.ts", "utf8"), /remoteCacheUrl|remote\s*:/);
  const lock = createHash("sha256").update(fs.readFileSync("pnpm-lock.yaml")).digest("hex");
  console.log(
    JSON.stringify({
      baseline: ledger.baseline,
      head: git("rev-parse", "HEAD").toString().trim(),
      dirty: git("status", "--porcelain").length > 0,
      baselineFiles: baseline.length,
      rules: rules.size,
      currentFiles: files.size,
      lock,
      baselineLock: lock === ledger.baselineLockSha256,
      node: process.version,
      platform: require("node:os").platform(),
      arch: require("node:os").arch(),
      os: require("node:os").release(),
    }),
  );
}
if (require.main === module) inventory();
module.exports = { checkPath, checkContent };
