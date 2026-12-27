import * as vscode from "vscode";
import { Runner } from "./runner";

export function activate(context: vscode.ExtensionContext): void {
    const output = vscode.window.createOutputChannel("ScopedRunner");
    const runner = new Runner(output);
    context.subscriptions.push(
        output,
        runner,
        vscode.commands.registerCommand("scopedrunner.runFile", () => runner.runActiveFile()),
        vscode.commands.registerCommand("scopedrunner.stopRun", () => runner.stop())
    );
}
