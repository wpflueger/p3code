# P3 Code

P3 Code is an unofficial fork of T3 Code for macOS and native Windows desktops.
It is independent of T3 Tools, Inc. and is under development.

**This is a desktop MVP. Enterprise qualification is pending.**
Use synthetic data and an isolated build environment.

- [Desktop baseline and checks](docs/operations/p3-baseline.md)
- [Conversion roadmap](https://github.com/wpflueger/p3code/issues/46)
- [Contributing](CONTRIBUTING.md)
- [Security reporting](.github/SECURITY.md)

## Desktop source

The Electron application lives in `desktop/main`, with the bundled React UI
in `desktop/renderer`, the local process in `desktop/backend` and private
modules in `desktop/internal`. These directories build together. The original
source paths are retained in the review ledger to map future upstream changes.
The desktop starts a private backend on IPv4 loopback. The renderer accepts
matching HTTP and WebSocket endpoints supplied by Electron. The application
has no separate browser login or public server distribution.

Supported local agents use their own accounts and configuration. Organizations
manage access through provider and device controls. Git, browser tabs, the
terminal and provider tools can use the network. Local usage and resource
views remain available. Treat the profile and local logs as sensitive.

## Local desktop build

From the repository root with the pinned Node and Vite+ versions installed, run

```sh
vp install --frozen-lockfile
vp run build:desktop
npm run start:desktop
```

For later launches of the same build, run only the last command. The desktop
starts the bundled renderer and local server. Choose **Start without an agent**
to open a synthetic local project without provider credentials.

The default state is under `~/.p3/userdata`. To isolate a test launch, set
`P3CODE_HOME` and `P3CODE_DESKTOP_USER_DATA_DIR` to separate temporary directories
for application state and the unpackaged Electron profile. Keep the normal OS
home directory so macOS can locate the login keychain.

### Local providers

P3 uses the existing Codex and Claude Code runtimes. On first launch, other
recognized local commands can be turned on individually. A matching filename
only indicates that a command exists. The provider handles authentication,
models and tool access. Explicit provider settings take precedence.

For a Gemini key, open Settings → Providers → Antigravity and select the Gemini
API key sign-in method. For a company gateway, configure the route in the
native agent first, then point a separate named instance at that agent's config
folder. Keep the direct instance separate. Live Databricks compatibility is
pending. P3 does not provision a gateway or grant workspace permissions.

The local MCP endpoint accepts provider session credentials. The desktop does
not register external MCP clients. This is independent of tools configured in
an agent's own runtime.

## License

The source code in this repository is licensed under the [MIT License](./LICENSE).

## Trademarks

The original project retains its trademarks and branding. See the upstream
[trademark policy](TRADEMARK.md). Replace inherited T3 branding before distribution.
