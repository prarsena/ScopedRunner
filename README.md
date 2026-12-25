<p align="center">
  <img src="images/scopedrunner-wordmark.png" alt="ScopedRunner" width="460">
</p>

# ScopedRunner

ScopedRunner is a VS Code extension for running saved files with clear,
per-language execution profiles.

## Project goals

- **Trust first:** Run only in trusted workspaces; repository settings cannot
  override execution profiles.
- **Explicit commands:** Use built-in JavaScript, Python, and Java profiles or
  configure your own in user settings.
- **Safer defaults:** Pass arguments directly to programs without a shell.
  Optional shell scripts require explicit configuration and confirmation.
- **Clear boundaries:** Make execution behavior visible without claiming to
  sandbox programs or make untrusted code safe.
- **Maintainability:** Keep runtime dependencies minimal and the project open.

ScopedRunner is available under the [MIT License](LICENSE).
