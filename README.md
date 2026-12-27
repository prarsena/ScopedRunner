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

## Install and run locally

With Node.js 26 installed, build and install the extension from this directory:

```sh
npx --yes pnpm@12.30.1 install --frozen-lockfile
npx --yes pnpm@12.30.1 run package
code --install-extension scopedrunner-0.1.0.vsix
```

## Usage

1. Open a trusted workspace and a saved file in VS Code.
2. Run **ScopedRunner: Run Active File** from the Command Palette
   (`Ctrl+Alt+N`). Output appears in the **ScopedRunner** output channel.
3. Use **ScopedRunner: Stop Running Process** (`Ctrl+Alt+M`) to stop the
   direct child process.

ScopedRunner saves changes before running. JavaScript, Python, and Java have
default profiles; install the relevant runtime or compiler separately. Running
code is not sandboxed, and stopping does not guarantee that child processes'
descendants will stop.

### Customize a language

1. Open the Command Palette (`Cmd+Shift+P` on macOS, `Ctrl+Shift+P` on
   Windows or Linux).
2. In a local window, choose **Preferences: Open User Settings (JSON)**.
   In a remote window, choose **Preferences: Open Remote Settings (JSON)**.
3. Add `scopedrunner.executorMap` inside the existing settings object, or add
   a language entry to it if it already exists. Save the file.

For example, this Java profile enables assertions when running a source file:

```json
{
  "scopedrunner.executorMap": {
    "java": {
      "command": "java",
      "args": ["-ea", "${file}"]
    }
  }
}
```

This requires a JDK that supports Java source-file launching (Java 11 or
newer). Use the language ID as the profile key; other languages retain their
defaults unless you override them.

**Why not workspace settings?** A repository can include its own
`.vscode/settings.json`. ScopedRunner ignores workspace and folder profiles,
even in trusted workspaces, so a repository cannot silently replace your run
commands. If VS Code warns that the setting can only be applied in user or
remote settings, remove it from workspace settings and follow the steps above.

Add multiple language entries inside the same `scopedrunner.executorMap`
object. For example, this Python entry runs with unbuffered output:

```json
"python": {
  "command": "python3",
  "args": ["-u", "${file}"]
}
```

Use an installed Python executable appropriate to your system, such as
`python` on Windows.

For a compile-then-run Java profile, use this `java` entry instead:

```json
"java": {
  "steps": [
    { "command": "javac", "args": ["${file}"] },
    { "command": "java", "args": ["-cp", "${fileDirname}", "${fileBasenameNoExtension}"] }
  ]
}
```

This example expects a single source file in the default package, with a
matching class name and `main` method. It writes `.class` files next to the
source. Steps run in order and stop on the first failure.

On macOS or Linux, this C entry compiles a file and runs the result:

```json
"c": {
  "steps": [
    { "command": "cc", "args": ["-Wall", "-Wextra", "${file}", "-o", "scopedrunner-program"] },
    { "command": "./scopedrunner-program", "args": [] }
  ]
}
```

Install a C compiler providing `cc` first. The output is written in the
source file's directory and can overwrite an existing `scopedrunner-program`
file there. Choose another output name in both steps if needed.

Together, the Java, Python, and macOS/Linux C examples look like this:

```json
{
  "scopedrunner.executorMap": {
    "java": {
      "command": "java",
      "args": ["-ea", "${file}"]
    },
    "python": {
      "command": "python3",
      "args": ["-u", "${file}"]
    },
    "c": {
      "steps": [
        { "command": "cc", "args": ["-Wall", "-Wextra", "${file}", "-o", "scopedrunner-program"] },
        { "command": "./scopedrunner-program", "args": [] }
      ]
    }
  }
}
```

### Placeholder variables

Arguments support `${file}`, `${fileDirname}`, `${fileBasename}`, and
`${fileBasenameNoExtension}`; they are passed individually without a shell.
The working directory is the file's directory. Placeholders are not supported
in executable names.

ScopedRunner is available under the [MIT License](LICENSE).
