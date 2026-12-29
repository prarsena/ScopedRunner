# Changelog

## 0.1.1

- Publish ScopedRunner to the Visual Studio Marketplace and Open VSX.

## 0.1.0

- Introduce ScopedRunner, a trust-aware VS Code extension for running files with
  user-configured language profiles.
- Run structured argument arrays without a shell by default, support ordered
  steps, and require confirmation for explicitly configured shell scripts.
- Ignore workspace-defined executor settings and disable the extension in
  untrusted workspaces.
- Remove inherited telemetry and runtime npm dependencies; add pinned tooling,
  dependency auditing, secret scanning, SBOM generation, and release attestations.
