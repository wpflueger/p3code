# P3 desktop baseline

Use a fresh macOS or native Windows runner with a clean OS account, full Git history,
no existing app or provider profiles, no signing identities and no repository secrets.
Keep the inherited app off production machines. This build still includes upstream
networking and reporting code. Avoid running the T3 development, release or installer
commands on a workstation. Never point test software at a live profile.

## Reproduce the unsigned bundles

Use the Node and pnpm pins from `package.json` and the Vite+ pin from
`pnpm-workspace.yaml`. Set `VP_REMOTE_CACHE=off` and `DO_NOT_TRACK=1`.
Use a short checkout path and enable Git long paths on Windows. Check that the tree
has no private environment files. Start from clean output directories.

```sh
node .github/scripts/p3-inventory.cjs
node --test .github/scripts/p3-baseline.test.cjs
vp install --frozen-lockfile
vp run build:desktop
node .github/scripts/p3-bundles.cjs
node node_modules/vite-plus/bin/vp test run apps/server/src/triage apps/server/src/cli/triage.test.ts scripts/build-desktop-artifact.test.ts
```

The [manual workflow](../../.github/workflows/p3-baseline.yml) runs these checks on
both hosts. Review the selected revision before dispatch. It uses read-only checkout,
disables credential persistence and remote task caching, and has no artifact upload,
signing, deployment or publishing step. This is a local source safeguard. Check the
default branch and repository settings separately before enabling hosted execution.
Dependency installation still uses external registries and inherited native postinstall
downloads, including the mobile markdown dependency. Record any network exceptions.

Save the command outcomes, revision and working tree state, OS build, CPU, tool versions,
lock digest and output hashes in the private evidence store. A dirty tree needs a patch
or equivalent source digest. Rebuild from a clean committed revision for qualification.

## Trace the desktop build

| Input | Dependency and output | Check before removal |
| --- | --- | --- |
| Root task graph | `package.json`, `vite.config.ts`, workspace catalog, lock, `.pnpmfile.cjs`, patches and local tarballs | Reinstall from a clean store. Resolve workspace dependencies before deleting manifests. |
| Renderer | `apps/web/vite.config.ts` builds React into `dist`. The web tsconfig maps `~/*` to source and the Words core and WASM aliases to local dependencies. | Check compiled assets, translations, fonts, WASM, workers and startup HTML after staging. |
| Backend | `apps/server/vite.config.ts` depends on the web build. Its CLI build copies the renderer to `dist/client`, embeds raw assets, aliases jsonc-parser and emits `dist/bin.mjs`. | Preserve the private bootstrap, SQLite migrations, runtime externals and IPC. Remove the independent CLI later. |
| Shell | `apps/desktop/vite.config.ts` depends on the server. Preview CSS, page-world code, main, boot, compile caches and preloads go into the desktop build. | Exercise window startup, browser preview and terminal on both hosts. Check dynamic loads outside the bundler. |
| Native code | Electron, node-pty, Ghostty, native credential bindings and the Rust monitor need platform review. Apple speech uses Swift. The Linux browser helper should skip these hosts. | Check architecture, ABI and load paths. A compiled bundle alone cannot verify native startup. |
| Installers | `scripts/build-desktop-artifact.ts` stages runtime dependencies, resources and Electron packaging for DMG and NSIS. | The inherited Windows packager expects a WSL archive and sidecar. Remove that dependency before native-only qualification. Sign only through the approved P3 process. |

The bundle check inspects the two unpacked output trees, verifies critical entry points
and rejects selected unexpected artifacts. It does not inspect a packaged ASAR or
establish the absence of all excluded code. The tests exercise the missing-preload
and extra-archive cases. The synthetic repository has no remote. Its preview and
provider doubles bind only to IPv4 loopback for the test lifetime. The standalone
stdio fixture runs with `node .github/scripts/p3-fixture.cjs` and exposes one fixed response.

## Runtime observations

On each isolated native host, start collection **before** launch. Use an approved
process and network recorder scoped to the test account and child processes. Capture
process identity, socket owner, bind address class, destination category, protocol,
timestamps and result. Exclude payloads, tokens, user paths and prompt text.

1. Cold start with a new profile. Record Electron children, backend startup, listeners,
   provider discovery, update checks and outbound attempts, including denied requests.
2. Idle for five minutes. Record retries, scheduled jobs, diagnostics and persistent sockets.
3. Work in a synthetic Git repository. Exercise a local change, terminal, loopback
   preview, provider double and stdio MCP. Separate requested development traffic
   from automatic product traffic. Compare against the approved provider cases.
4. Quit and observe for one minute. Record remaining children, listeners, late requests
   and autostart entries. Repeat on the other OS using the same source revision.

Reconcile HTTP and WebSocket registrations in `apps/server/src/server.ts` and
`ws.ts`, IPC channels in `apps/desktop/src/ipc/channels.ts`, and scheduled tasks,
workflows, relays, updates and reporting with observations. Mark unmeasured stages
pending. Keep release qualification blocked until both hosts have evidence.

## Review upstream changes

[The ledger](../../.github/p3/upstream.json) separates the fork point, last reviewed
revision and last integrated revision. A review can reject every change. In that case,
advance only the review cursor. For each selected fix record the source SHA and paths,
P3 destination, issue, decision, exclusions, reviewer, verification and resulting P3
commit in `imports`. Never treat the integrated cursor as acceptance of intervening commits.

[The path map](../../.github/p3/paths.tsv) uses the most specific whole path or directory
prefix. Counts describe the original tree. Targets describe intended locations until
the move lands. Replace each target with the actual location when moving code. Extract
only the required subset. Mark deleted roots in `retired` in the same change. A
restoration requires a separate reviewed ledger change. Review P3-owned paths,
especially policy, identity, CI, distribution and signing, independently of an upstream
patch. Run the inventory before pushing. A manual workflow alone cannot prevent a
new workflow from triggering on push.

## Connection qualification

The [eight-case matrix](../../.github/p3/acceptance.tsv) assigns accountable roles.
Endpoint IT must confirm fleet OS versions and CPUs. Initial test candidates are macOS
15 arm64 and Windows 11 24H2 x64. Hosted runner images are build environments only.
The platform owner must name a decision maker for each connection privately and provision
isolated allowed and denied identities, a restricted Google key, a test gateway workspace
and a sandbox repository. GRC must approve the synthetic inputs before tenant tests.

Use a fixed synthetic marker and a tiny generated repository. Never put company data,
identities, secrets or logs in the tracker. For each row verify the intended account
and destination, reject the denied case, and compare a permitted and a prohibited
capability with provider-native behavior. Providers control models, plugins, skills,
tools and MCP. Record unsupported controls explicitly. Verify optional reporting
settings and residual mandatory traffic separately. Revoke access and repeat after
restart. Record propagation time, observed outcome and absence of fallback to another
connection. Keep evidence identifiers and named approvals private.
