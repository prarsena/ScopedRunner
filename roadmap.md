# ScopedRunner roadmap

## Named run profiles

**Status:** Proposed, not implemented. Configuration shapes for named
profiles have not yet been finalized.

### Goal and current behavior

Allow multiple run behaviors for one language. For example, Java could retain
the normal **ScopedRunner: Run Active File** action and also offer a named
**Run and compile** behavior. Naming the default should not be required.

Today `scopedrunner.executorMap` maps each language ID to exactly one profile:
either `{ "command": "...", "args": [...] }` or `{ "steps": [...] }`.
`src/runner.ts` validates and runs it, and `src/extension.ts` registers the run
and stop commands. The schema and built-in profiles are in `package.json`.
Profiles are read from defaults and user/remote user settings only;
workspace and folder overrides are ignored, including in trusted workspaces.

### Suggested design

- Preserve existing settings, built-in defaults, keybindings, and the behavior
  of **Run Active File**; it should run the language's default profile without
  requiring a name or presenting a picker.
- Add user-named alternatives per language. A separate **ScopedRunner: Run
  Named Profile** command with a Quick Pick filtered to the active file's
  language is one straightforward approach. The picker could display names
  such as `Run and compile`; do not assume arbitrary configuration names
  automatically become separate Command Palette commands.
- Choose and document a backward-compatible settings shape that can represent
  both a default and named profiles. Update the manifest schema, runtime
  validation, README examples, and error messages together. Define what
  happens when no named profiles exist or the picker is cancelled.
- Reuse the runner's execution, save, stop, and output behavior. Preserve
  Workspace Trust checks, user-only configuration, one active run, sequential
  steps, and the per-run shell confirmation. Recheck trust and cancellation
  after any new asynchronous picker interaction.

### Acceptance checks

- Existing single-command and multi-step configurations run unchanged.
- Default Java run works without a profile name; choosing a named Java
  alternative executes its steps, while cancellation starts nothing.
- Profile choices are language-specific, invalid profiles fail clearly, and
  workspace settings cannot inject either defaults or named alternatives.
- Shell-free execution, shell confirmation, trust checks, cancellation, and
  failure-stops-next-step behavior remain covered by integration tests.

## Per-file C executable paths

**Status:** Proposed, not implemented. The current README's C example
compiles every source file to the fixed name `scopedrunner-program`; this can
overwrite an existing file. `resolveArgs` already supports
`${fileBasenameNoExtension}` and `${fileDirname}` in arguments, but
`validateProfile` rejects `${...}` in every `command`.

The desired outcome is for a C profile to compile and run a file-specific
executable, rather than always using the same fixed name. For example, on
macOS/Linux the output argument could be
`${fileDirname}/${fileBasenameNoExtension}-scopedrunner`, and the next step's
executable could resolve to the same path. This existing basename placeholder
may suffice; introduce a new placeholder only if a documented cross-platform
design needs one. A suffix reduces collisions but does **not** prevent
overwriting an existing executable.

Consider allowing the existing file placeholders in **direct-execution**
command paths, while preserving `spawn(command, args, { shell: false })` and
per-argument substitution. Do not interpolate paths into shell scripts or
relax the current shell opt-in restrictions. A dynamically selected executable
can itself run arbitrary code: Workspace Trust and user-defined profiles are
not a sandbox. Decide and document the output-overwrite behavior, Windows
executable suffix and path handling, and any needed platform-specific examples
before presenting this as a general C solution.

Add focused tests for matching compile/run paths, filenames with spaces,
quotes, shell metacharacters and placeholder-like text, non-recursive
substitution, platform-specific paths, and continued rejection of placeholders
in shell commands. Verify the generated executable is the one launched and
that a failed compile does not launch a pre-existing output. Update the schema
description and README only when the feature works.
