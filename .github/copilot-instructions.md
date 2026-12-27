# ScopedRunner repository instructions

ScopedRunner is a VS Code extension for running saved files using per-language
profiles. Execution is trust-aware, not sandboxed. Keep documentation precise
about security boundaries and do not claim that running code is safe.

## Build and test

- Install dependencies with the pinned pnpm release:
  `npx --yes pnpm@12.30.1 install --frozen-lockfile`
- Compile TypeScript: `npx --yes pnpm@12.30.1 run compile`
- Watch compilation: `npx --yes pnpm@12.30.1 run watch`
- Build the installable VSIX: `npx --yes pnpm@12.30.1 run package`
- Run lint: `npx --yes pnpm@12.30.1 run lint`
- Audit dependencies: `npx --yes pnpm@12.30.1 audit`
- Generate the production SBOM: `npx --yes pnpm@12.30.1 run sbom`
- Run the full extension integration suite:
  `npx --yes pnpm@12.30.1 run test`
- Run the already-compiled integration host:
  `npx --yes pnpm@12.30.1 run test:host`
- On Linux, run the extension host under a virtual display:
  `xvfb-run -a npx --yes pnpm@12.30.1 run test:host`
- CI uses Node.js 26.x to install, audit, lint, package, and run integration
  tests on macOS, Linux, and Windows; macOS also tests VS Code 1.95.0.
  `test` compiles first; `test:host` assumes `dist/` already exists.
- The suite is one assertion-based integration function in
  `test/extension.test.ts`; there is no per-test filter.
- Debugging from VS Code uses `.vscode/launch.json`; "Launch Extension" starts
  the extension host after the `pnpm` watch task.

## Architecture

- `src/extension.ts` is the activation entry point. It creates the
  `ScopedRunner` output channel and `Runner`, registers `runFile` and
  `stopRun`, and registers disposables in the extension context.
- `src/runner.ts` contains the execution model:
  - It refuses to run outside trusted workspaces.
  - It resolves only user/remote `scopedrunner.executorMap` profiles; workspace
    and folder settings are deliberately ignored.
  - Profiles are either a command plus argument array or an ordered `steps`
    array. Steps stop at the first nonzero exit.
  - File placeholders are expanded only in discrete arguments, never executable
    names. Direct processes use `spawn` without a shell.
  - Shell mode is opt-in per step, requires confirmation on each run, and
    accepts neither arguments nor placeholders in its command.
- `package.json` is the VS Code extension manifest and source of command IDs,
  keybindings, configuration schema, default profiles, activation metadata, and
  build scripts. Keep runtime behavior and manifest declarations aligned.
- `test/runTest.ts` launches the development extension with an isolated
  temporary workspace, user-data directory, and extensions directory.
- `test/extension.test.ts` is an assertion-based Electron integration suite. It
  verifies profile validation, user-profile isolation, trust checks, filename
  injection resistance, ordered steps, and stopping.
- TypeScript compiles from the repository root into `dist/`; `dist/` and
  `.vscode-test/` are generated and excluded from source control.
- `roadmap.md` describes proposed features, not existing behavior.
- `rebrand/` is Git-ignored and contains local planning and publishing notes;
  keep its contents private rather than adding them to the repository.

## Repository conventions

- Keep runtime dependencies minimal. Development dependencies and pnpm are
  pinned in the manifest and lockfile; use the repository's pinned tooling.
- Preserve workspace trust and profile isolation. Read profiles with
  `config.inspect("executorMap")`, using `defaultValue` and `globalValue`;
  do not accept `workspaceValue` or `workspaceFolderValue`.
- Preserve the current restriction on placeholders in executable names unless
  explicitly implementing a reviewed change; see `roadmap.md` for the
  proposed per-file executable feature. Never interpolate paths into shell
  scripts or silently change shell defaults.
- Before changing process behavior, account for:
  - saved local files only (`untitled` and non-file URIs are rejected);
  - dirty documents being saved before execution;
  - active-run deconfliction;
  - trust changing or cancellation occurring while waiting or between steps;
  - platform-specific shell selection and output handling.
- Use VS Code's output channel for runtime output and the warning/error APIs for
  user-facing failures. Keep child-process close/error handling in `Runner`.
- Stopping signals the direct child and does not guarantee termination of
  descendants. Do not describe it as process-tree isolation.
- Preserve profile validation invariants: no null characters, no placeholders
  in commands, string argument arrays, nonempty steps, and no arguments in shell
  steps.
- Integration tests restore the original global `executorMap` in `finally`.
  Create test files within the isolated temporary workspace; let the launcher
  remove it after the extension host exits, including on Windows.
- CI uploads a VSIX artifact after the Linux job passes. Tag pushes matching
  `v*` trigger `.github/workflows/release.yml`, which publishes externally;
  do not create or push release tags without an explicit request.
- Preserve the existing MIT license and original copyright notice.
