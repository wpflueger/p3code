# P3 Code security

Follow the [private reporting guidance](.github/SECURITY.md). Use synthetic
reproductions and redact credentials, paths, prompts and repository content.

P3 runs the desktop backend on loopback. Treat access to the local session as
access to the operating system account. Terminals and agents can run commands,
read project files and reach external services. Review provider permissions,
repository actions and MCP configuration before opening an unfamiliar project.
Do not expose the backend through a proxy, tunnel or public listener.

Keep application state, logs and browser profiles private. See the
[desktop baseline](docs/operations/p3-baseline.md) for isolated testing,
credential handling and cleanup on macOS and Windows.
