import { spawn, ChildProcess } from "child_process";
import * as path from "path";
import * as vscode from "vscode";

export interface Step {
    command: string;
    args: string[];
    useShell?: boolean;
}

export type Profile = Step | { steps: Step[] };

export function resolveArgs(args: string[], file: string): string[] {
    const basename = path.basename(file);
    const values: Record<string, string> = {
        file,
        fileDirname: path.dirname(file),
        fileBasename: basename,
        fileBasenameNoExtension: basename.slice(0, basename.length - path.extname(basename).length)
    };
    return args.map((arg) => arg.replace(
        /\$\{(file|fileDirname|fileBasename|fileBasenameNoExtension)\}/g,
        (_match, name: string) => values[name]
    ));
}

export function readUserProfile(language: string, config: vscode.WorkspaceConfiguration): unknown {
    const setting = config.inspect<Record<string, unknown>>("executorMap");
    const defaults = setting?.defaultValue ?? {};
    const user = setting?.globalValue ?? {};
    return Object.prototype.hasOwnProperty.call(user, language) ? user[language] :
        Object.prototype.hasOwnProperty.call(defaults, language) ? defaults[language] : undefined;
}

export function validateProfile(value: unknown): Step[] {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error("Expected a command profile or a list of steps.");
    }
    const profile = value as Record<string, unknown>;
    const isMulti = Object.prototype.hasOwnProperty.call(profile, "steps");
    if (isMulti && Object.keys(profile).some((key) => key !== "steps")) {
        throw new Error("A steps profile cannot also define a command.");
    }
    const steps = isMulti ? profile.steps : [profile];
    if (!Array.isArray(steps) || steps.length === 0) {
        throw new Error("A profile must contain at least one step.");
    }
    return steps.map((value: unknown) => {
        if (!value || typeof value !== "object" || Array.isArray(value)) {
            throw new Error("Each step must be an object.");
        }
        const step = value as Record<string, unknown>;
        if (Object.keys(step).some((key) => !["command", "args", "useShell"].includes(key)) ||
            typeof step.command !== "string" || !step.command.trim() || step.command.includes("\0") ||
            !Array.isArray(step.args) || !step.args.every((arg: unknown) => typeof arg === "string" && !arg.includes("\0")) ||
            (step.useShell !== undefined && typeof step.useShell !== "boolean")) {
            throw new Error("Each step needs a non-empty command and an array of string arguments.");
        }
        if (step.command.includes("${")) {
            throw new Error("Placeholders are not permitted in commands.");
        }
        if (step.useShell && step.args.length) {
            throw new Error("Shell steps cannot accept arguments or interpolate file paths.");
        }
        return { command: step.command, args: step.args as string[], useShell: step.useShell === true };
    });
}

export class Runner implements vscode.Disposable {
    private active?: { child?: ChildProcess; cancelled: boolean };

    constructor(
        private readonly output: vscode.OutputChannel,
        private readonly isTrusted: () => boolean = () => vscode.workspace.isTrusted
    ) {}

    public async runActiveFile(): Promise<void> {
        if (!this.isTrusted()) {
            void vscode.window.showErrorMessage("ScopedRunner: Running is disabled in untrusted workspaces.");
            return;
        }
        if (this.active) {
            await vscode.window.showWarningMessage("ScopedRunner: A run is already in progress.");
            return;
        }
        const editor = vscode.window.activeTextEditor;
        if (!editor || editor.document.isUntitled || editor.document.uri.scheme !== "file") {
            await vscode.window.showWarningMessage("ScopedRunner: Open a saved local file before running.");
            return;
        }
        const run = { cancelled: false } as { child?: ChildProcess; cancelled: boolean };
        this.active = run;
        try {
            const document = editor.document;
            if (document.isDirty && !(await document.save())) {
                throw new Error("The file could not be saved.");
            }
            if (run.cancelled || !this.isTrusted()) {
                return;
            }
            const profile = readUserProfile(document.languageId, vscode.workspace.getConfiguration("scopedrunner"));
            if (!profile) {
                throw new Error(`No user-level profile is configured for "${document.languageId}".`);
            }
            const steps = validateProfile(profile);
            if (steps.some((step) => step.useShell)) {
                const choice = await vscode.window.showWarningMessage(
                    "ScopedRunner: This profile contains a shell script. Shell commands can execute arbitrary code. Run it?",
                    { modal: true }, "Run Anyway"
                );
                if (choice !== "Run Anyway") {
                    return;
                }
            }
            if (run.cancelled || !this.isTrusted()) {
                return;
            }
            this.output.clear();
            this.output.show(true);
            for (const step of steps) {
                if (run.cancelled || !this.isTrusted()) {
                    break;
                }
                const code = await this.executeStep(step, document.uri.fsPath, run);
                if (code !== 0 || run.cancelled) {
                    break;
                }
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            this.output.appendLine(`[ScopedRunner] ${message}`);
            await vscode.window.showErrorMessage(`ScopedRunner: ${message}`);
        } finally {
            if (this.active === run) {
                this.active = undefined;
            }
        }
    }

    private executeStep(step: Step, file: string, run: { child?: ChildProcess; cancelled: boolean }): Promise<number | null> {
        const windows = process.platform === "win32";
        const command = step.useShell ? (windows ? (process.env.ComSpec || "cmd.exe") : "/bin/sh") : step.command;
        const args = step.useShell ? (windows ? ["/d", "/s", "/c", step.command] : ["-c", step.command]) :
            resolveArgs(step.args, file);
        this.output.appendLine(`[ScopedRunner] Running ${step.useShell ? "confirmed shell script" : step.command}`);
        return new Promise((resolve, reject) => {
            const child = spawn(command, args, { cwd: path.dirname(file), shell: false, windowsHide: true });
            run.child = child;
            child.stdout?.on("data", (chunk: Buffer) => this.output.append(chunk.toString()));
            child.stderr?.on("data", (chunk: Buffer) => this.output.append(chunk.toString()));
            child.once("error", reject);
            child.once("close", (code, signal) => {
                run.child = undefined;
                this.output.appendLine(`\n[ScopedRunner] ${signal ? `Stopped: ${signal}` : `Exit code: ${code}`}`);
                resolve(code);
            });
        });
    }

    public stop(): void {
        if (this.active) {
            this.active.cancelled = true;
            this.active.child?.kill();
        }
    }

    public dispose(): void {
        this.stop();
    }
}
