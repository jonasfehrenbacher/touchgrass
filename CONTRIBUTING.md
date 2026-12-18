# Contributing to touchgrass 🌱

Thank you for taking an interest in touchgrass!

Our goal is simple: help people stop working when their workday ends. Whether you are reporting a bug, suggesting an idea, improving the documentation, translating the app, or contributing code, you are welcome here.

## Ways to contribute

You don't need to be a developer to make a difference.

- **Report a bug:** Help us identify unexpected behavior.
- **Suggest an improvement:** Share an idea that makes touchgrass more useful or easier to use.
- **Improve documentation:** Fix unclear instructions, typos, or missing information.
- **Improve translations:** Help make touchgrass accessible to more people.
- **Contribute code:** Fix a bug, improve the user experience, or implement an agreed feature.

Use [GitHub Discussions](https://github.com/jonasfehrenbacher/touchgrass/discussions) for questions, feedback, and early feature ideas. Use [GitHub Issues](https://github.com/jonasfehrenbacher/touchgrass/issues) for reproducible bugs and concrete development tasks.

## Reporting bugs

Before opening an issue, search existing issues and check whether the problem occurs in the [latest release](https://github.com/jonasfehrenbacher/touchgrass/releases/latest).

A helpful bug report includes:

- Your touchgrass version.
- Your operating system and version. On Linux, include your desktop environment and whether you use X11 or Wayland, if known.
- Steps to reproduce the problem.
- What you expected to happen and what actually happened.
- Relevant screenshots, configuration snippets, or log excerpts, if available.

Please remove sensitive information, personal data, and machine-specific details before sharing logs or configuration. The [README](README.md) lists the locations of the app's configuration and log files.

## Suggesting features

Explain the problem you want to solve, why it matters, and how the improvement would fit into your workday.

For larger features, new dependencies, or architectural changes, please start a discussion or open an issue before writing the implementation. This helps us agree on the scope and avoids unnecessary work.

Small fixes and documentation improvements are welcome without prior discussion.

## Getting started with development

touchgrass uses Tauri 2, Svelte, TypeScript, Vite, and Rust. The currently supported desktop platforms are Windows and Linux.

### Prerequisites

- Git
- Node.js and npm
- Rust and Cargo
- Tauri 2 system dependencies for your operating system

See the [development environment guide](docs/vitepress/development-environment.md) for detailed setup instructions and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for platform-specific requirements.

### Set up your local environment

1. Fork the [touchgrass repository](https://github.com/jonasfehrenbacher/touchgrass).
2. Clone your fork and create a branch:

   ```bash
   git clone https://github.com/YOUR_USERNAME/touchgrass.git
   cd touchgrass
   git switch -c fix/short-description
   ```

3. Install dependencies and start the desktop app:

   ```bash
   npm ci
   npm run tauri -- dev
   ```

For frontend-only work, you can use `npm run dev`, but it does not start the native desktop shell. Desktop integrations must be verified in the Tauri app.

See the [developer guide](docs/vitepress/getting-started.md) for more commands, documentation, and packaging instructions.

## Project structure and guidelines

Before making a code change, familiarize yourself with the relevant parts of the [specification](SPEC.md), [implementation plan](PLAN.md), and [architecture guide](docs/vitepress/architecture.md).

| Location | Responsibility |
| --- | --- |
| `src/core/` | Application-independent helpers, including time utilities |
| `src/app/` | touchgrass-specific behavior, configuration, and presentation |
| `src/app/modules/workday/` | Workday state, timer calculations, and persistence |
| `src/app/views/` | User interface and presentation |
| `src-tauri/` | Rust and native desktop integration |
| `touchgrass.toml` | Runtime configuration |
| `docs/vitepress/` | Developer documentation |

Please follow these principles:

- Keep touchgrass simple, lightweight, and focused on work-life balance.
- Preserve local-first operation and user privacy.
- Keep changes small, focused, and consistent with the existing code.
- Do not introduce new dependencies or abstractions without a concrete reason.
- Keep `core/` independent of `app/`. Views should render state, not own workday logic.
- Derive remaining time and overtime from absolute timestamps, rather than a decrementing counter.
- Keep platform-specific behavior separate from shared workday logic.
- Use the existing configuration and translation mechanisms where appropriate.
- Use English for code comments and documentation, and follow the existing BEM CSS naming conventions.
- Never commit secrets, credentials, personal configuration, or unrelated generated files.

Coding agents should additionally follow [AGENTS.md](AGENTS.md). If a change requires modifying the specification or implementation plan, discuss that with the maintainer first.

## Verify your changes

Before submitting code, run the checks relevant to your change from the repository root:

```bash
# Frontend build
npm run build

# Svelte and TypeScript diagnostics
node node_modules/svelte-check/bin/svelte-check --tsconfig ./tsconfig.json

# Rust checks (requires the native system dependencies)
cargo check --manifest-path src-tauri/Cargo.toml

# Run the desktop app
npm run tauri -- dev
```

For documentation changes, use `npm run docs:build` when appropriate.

Manually verify the behavior you changed. Depending on the change, this may include starting or ending a workday, entering overtime, restoring an active session after a restart, or checking desktop overlays and notifications.

If you change desktop integration, identify which operating systems and desktop environments you tested. Testing both Windows and Linux is appreciated, but if you only have access to one, mention that limitation in your pull request.

## Submitting a pull request

1. Commit your changes with a clear, descriptive commit message.
2. Push your branch to your fork.
3. Open a pull request targeting the `main` branch.
4. Describe what changed, why it changed, and how you verified it.
5. Link any related issue or discussion and include screenshots or a short recording for visible UI changes.

Before submitting, check that:

- [ ] The changes are focused on one bug or improvement.
- [ ] Relevant build checks and manual verification have been completed.
- [ ] The change follows the project's existing architecture and conventions.
- [ ] Relevant documentation and configuration descriptions are up to date.
- [ ] Any untested platforms, known limitations, or remaining issues are documented.

Please be patient during review and open to feedback. We value thoughtful, maintainable contributions over the number of changes submitted.

## Community and license

Be kind, respectful, and constructive when interacting with other contributors.

touchgrass is licensed under the [GNU General Public License v3.0](LICENSE). Contributions are made under the project's license. Only submit material you have the right to contribute.

Thank you for helping make touchgrass better — and remember to log off on time. 🌱
