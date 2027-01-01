// Release engineering only. Never import this module from the desktop.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const ledger = require("../p3/upstream.json");

const rules = fs
  .readFileSync(path.join(__dirname, "../p3/paths.tsv"), "utf8")
  .trimEnd()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => line.split("\t"))
  .sort((a, b) => b[0].length - a[0].length);
const within = (file, root) => file === root || file.startsWith(root + "/");

function classify(file) {
  const rule = rules.find(([root]) => within(file, root));
  let area = "desktop-or-shared";
  if (ledger.retired.some((root) => !Object.hasOwn(ledger.relocated, root) && within(file, root)))
    area = "retired";
  else if (/^apps\/mobile/.test(file)) area = "mobile";
  else if (/linux|gnome-extension|hyprland|appimage|flatpak/i.test(file)) area = "linux";
  else if (/^apps\/server\/src\/cli\//.test(file)) area = "cli";
  else if (
    /^(apps\/(marketing|docs|web\/src\/cloud|server\/src\/(cloud|relay))|infra)\//.test(file)
  )
    area = "hosted";
  else if (/^packages\/[^/]+\/package\.json$/.test(file)) area = "package";
  else if (ledger.owned.some((root) => within(file, root))) area = "p3-owned";
  else if (!rule) area = "unmapped";
  const source = Object.keys(ledger.relocated).find((root) => within(file, root));
  const destination =
    source && area !== "retired" ? ledger.relocated[source] + file.slice(source.length) : null;
  const blocked =
    ["retired", "mobile", "linux", "cli", "hosted"].includes(area) ||
    /^(?:\.github\/|infra\/)|(?:^|\/)(?:wsl|relay|pairing|telemetry)(?:\/|$)|(?:^|\/)\.\.(?:\/|$)|\\/i.test(
      file,
    ) ||
    rule?.[2] === "Delete";
  const disposition = blocked
    ? "reject"
    : !destination || area === "package" || area === "p3-owned"
      ? "defer"
      : rule?.[2] === "Keep"
        ? "adopt"
        : "adapt";
  return {
    file,
    disposition,
    destination: blocked ? null : (ledger.renamed[destination] ?? destination),
    area,
    decision: rule?.[2] ?? "Review",
    item: rule?.[3] ?? null,
  };
}

async function advisories() {
  const entries = [];
  for (let page = 1; page <= 20; page++) {
    const response = await fetch(
      `https://api.github.com/repos${new URL(ledger.upstream).pathname}/security-advisories?per_page=100&page=` +
        page,
      { signal: AbortSignal.timeout(30000), redirect: "error" },
    );
    assert(response.ok, "Advisory fetch failed " + response.status);
    const batch = await response.json();
    assert(Array.isArray(batch));
    for (const { ghsa_id: id, updated_at: updated, severity } of batch) {
      assert(id && updated);
      entries.push({ id, updated, severity });
    }
    if (batch.length < 100) return entries;
  }
  throw Error("Incomplete advisory list");
}

function scan(directory, { url, base, notices }) {
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: directory,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      timeout: 240000,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_NO_REPLACE_OBJECTS: "1" },
      stdio: ["ignore", "pipe", "pipe"],
    });
  assert.equal(
    git("rev-parse", "--is-bare-repository").trim(),
    "true",
    "Use a dedicated bare review repository",
  );
  assert.match(base, /^[0-9a-f]{40}$/);
  const file = path.join(directory, "p3-review.json");
  const previous = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, "utf8"))
    : { tags: {}, notices: {}, reviews: [] };
  const ref = "refs/p3-review/";
  git(
    "fetch",
    "--no-tags",
    "--atomic",
    "--prune",
    "--no-write-fetch-head",
    "--no-recurse-submodules",
    url,
    "+refs/heads/main:" + ref + "main",
    "+refs/tags/*:" + ref + "tags/*",
  );
  const head = git("rev-parse", ref + "main^{commit}").trim();
  git("merge-base", "--is-ancestor", base, head);
  if (previous.head) git("merge-base", "--is-ancestor", previous.head, head);
  const tags = Object.fromEntries(
    git("for-each-ref", "--format=%(refname:strip=3) %(objectname)", ref + "tags/")
      .split("\n")
      .filter(Boolean)
      .map((row) => row.split(" ")),
  );
  for (const [tag, hash] of Object.entries(previous.tags)) {
    assert.equal(tags[tag], hash, "Moved or missing tag " + tag);
  }
  const reviews = [];
  function record(kind, name, sha) {
    const files = git("diff", "--no-ext-diff", "--no-renames", "--name-only", "-z", base, sha)
      .split("\0")
      .filter(Boolean)
      .map(classify);
    reviews.push({ kind, name, base, sha, files });
  }
  if (head !== base && previous.head !== head) record("branch", "main", head);
  const candidates = git(
    "for-each-ref",
    "--no-merged=" + base,
    "--format=%(refname:strip=3)",
    ref + "tags/",
  )
    .split("\n")
    .filter(Boolean);
  for (const tag of candidates) {
    if (!Object.hasOwn(previous.tags, tag))
      record("tag", tag, git("rev-parse", ref + "tags/" + tag + "^{commit}").trim());
  }
  const seen = { ...previous.notices };
  for (const notice of notices) {
    if (seen[notice.id] === notice.updated) continue;
    reviews.push({ kind: "advisory", ...notice, head });
    seen[notice.id] = notice.updated;
  }
  if (
    !reviews.length &&
    previous.head === head &&
    Object.keys(previous.tags).length === Object.keys(tags).length
  )
    return [];
  const temp = file + "." + process.pid;
  fs.writeFileSync(
    temp,
    JSON.stringify({ head, tags, notices: seen, reviews: [...previous.reviews, ...reviews] }) +
      "\n",
    { flag: "wx", mode: 0o600 },
  );
  fs.renameSync(temp, file);
  return reviews;
}

if (require.main === module) {
  (async () => {
    assert(process.argv.length === 3, "Provide the dedicated bare repository directory");
    const reviews = scan(path.resolve(process.argv[2]), {
      url: ledger.upstream,
      base: ledger.lastReviewed,
      notices: await advisories(),
    });
    console.log(JSON.stringify(reviews));
  })().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
module.exports = { scan, classify };
