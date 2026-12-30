// Review metadata only. Never execute code or read paths from an upstream checkout.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { classify } = require("./p3-review.cjs");
const { checkPath } = require("./p3-inventory.cjs");
const sha = /^[a-f0-9]{40}$/;
function validate(change, review) {
  assert.match(change.sha, sha);
  assert.match(change.base, sha);
  assert.equal(review.sha, change.sha);
  assert.equal(review.base, change.base);
  assert(Array.isArray(review.dependencies));
  for (const commit of review.dependencies) assert.match(commit, sha);
  for (const key of ["licenses", "lockfile", "native", "migrations", "macOS", "windows"])
    assert(review[key]?.trim(), key);
  assert(change.files.length && review.files.length === change.files.length);
  const pending = new Set(change.files.map((x) => x.file));
  for (const { file, destination, disposition, reason } of review.files) {
    assert(pending.delete(file) && reason?.trim(), file);
    const expected = classify(file);
    assert(["adopt", "adapt", "defer", "reject"].includes(disposition));
    if (expected.disposition === "reject") assert.equal(disposition, "reject", file);
    if (disposition === "adopt" || disposition === "adapt") {
      assert(expected.destination && destination === expected.destination, file);
      if (disposition === "adopt") assert.equal(expected.disposition, "adopt");
      checkPath(destination);
    } else assert(destination == null);
  }
  assert.equal(pending.size, 0);
}
if (require.main === module) {
  const [scan, record] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
  const change = scan.reviews.find((x) => x.sha === record.sha && x.base === record.base);
  assert(change, "Unknown review range");
  validate(change, record);
}
module.exports = { validate };
