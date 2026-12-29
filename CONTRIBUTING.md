# Contributing to P3 Code

Use the [P3 tracker](https://github.com/wpflueger/p3code/issues) for desktop work.
Check [security reporting](.github/SECURITY.md) before sharing details. The tracker is public.

Keep changes focused on macOS and native Windows. The renderer and local backend are
internal desktop components. Preserve normal Git, browser and terminal use. The company
approves provider connections. Each provider governs models, plugins, skills, tools and MCP.

Start with the [desktop baseline runbook](docs/operations/p3-baseline.md). Use disposable
profiles with synthetic data. Run the focused checks for your change and record the result
or blocker on both systems. Keep private evidence out of the repository.

For an upstream fix, record the exact revision, affected paths, destination and review
decision in the [upstream ledger](.github/p3/upstream.json). Review any change to P3-owned
files separately. Keep discarded surfaces out of the fork. Retain required license notices.
