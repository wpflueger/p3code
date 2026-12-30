const assert = require("node:assert/strict");
const fs = require("node:fs");
const { join } = require("node:path");
const { createHash } = require("node:crypto");

const shell = "desktop/main/dist-electron";
const backend = "desktop/backend/dist";
const required = [
  "boot.cjs",
  "main.cjs",
  "preload.cjs",
  "preview-pick-preload.cjs",
  "preview-pip-preload.cjs",
  "compileCache.cjs",
  "serverCompileCache.cjs",
]
  .map((name) => shell + "/" + name)
  .concat(backend + "/bin.mjs", backend + "/client/index.html");

function verify(files) {
  for (const path of required) assert(files.has(path), "Missing desktop dependency: " + path);
  for (const path of files) {
    assert(
      !/(^|\/)(?:(?:DesktopWaylandOutputWorker\.cjs|t3-browser-secret|apple-speech|t3-apple-speech|appimagetool|relay-client|linux-unpacked|t3code-cli)(?:\.exe)?|wsl-runtime\.tar\.gz(?:\.sha256)?|\.env(?:\..*)?|[^/]+\.(?:apk|aab|ipa|deb|rpm|AppImage|msi|dmg|tgz))$/i.test(
        path,
      ),
      "Unexpected artifact: " + path,
    );
  }
}

function inspect(root) {
  const files = new Set();
  for (const dir of [shell, backend]) {
    for (const name of fs.readdirSync(join(root, dir), { recursive: true })) {
      const path = dir + "/" + name.replaceAll("\\", "/");
      const stat = fs.lstatSync(join(root, path));
      assert(!stat.isSymbolicLink(), "Linked output: " + path);
      if (stat.isFile()) files.add(path);
    }
  }
  verify(files);
  for (const path of required) {
    const bytes = fs.readFileSync(join(root, path));
    assert(bytes.length > 0, path);
    console.log(createHash("sha256").update(bytes).digest("hex"), path);
  }
  console.log(files.size, "desktop bundle files inspected");
}
if (require.main === module) inspect(process.cwd());
module.exports = { required, verify };
