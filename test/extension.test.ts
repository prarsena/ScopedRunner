import * as assert from "assert";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import * as vscode from "vscode";
import { readUserProfile, resolveArgs, Runner, validateProfile } from "../src/runner";

export async function run(): Promise<void> {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "scopedrunner-test-"));
    const injected = path.join(directory, "scopedrunner-injected");
    const script = path.join(directory, "file $&;$(touch scopedrunner-injected).js");
    const result = path.join(directory, "result.txt");
    const config = vscode.workspace.getConfiguration("scopedrunner");
    const original = config.inspect("executorMap")?.globalValue;
    try {
        assert.deepStrictEqual(resolveArgs(["${file}", "${fileBasename}"], script), [script, path.basename(script)]);
        const injectedPlaceholder = path.join(directory, "${fileBasename}.js");
        assert.strictEqual(resolveArgs(["${file}"], injectedPlaceholder)[0], injectedPlaceholder);
        assert.throws(() => validateProfile({ command: "node", args: "not-an-array" }));
        assert.throws(() => validateProfile({ command: "echo ${file}", args: [], useShell: true }));
        assert.throws(() => validateProfile({ command: "echo", args: ["${file}"], useShell: true }));
        assert.throws(() => validateProfile({ steps: [] }));

        const fakeConfig = {
            inspect: () => ({
                defaultValue: { javascript: { command: "default", args: [] } },
                globalValue: { javascript: { command: "user", args: [] } },
                workspaceValue: { javascript: { command: "workspace", args: [] } },
                workspaceFolderValue: { javascript: { command: "folder", args: [] } }
            })
        } as unknown as vscode.WorkspaceConfiguration;
        assert.deepStrictEqual(readUserProfile("javascript", fakeConfig), { command: "user", args: [] });

        fs.writeFileSync(script, "console.log('example');");
        await config.update("executorMap", {
            javascript: {
                command: "node",
                args: ["-e", `require("fs").writeFileSync(${JSON.stringify(result)}, process.argv[1])`, "${file}"]
            }
        }, vscode.ConfigurationTarget.Global);
        const document = await vscode.workspace.openTextDocument(script);
        await vscode.window.showTextDocument(document);
        const output = {} as vscode.OutputChannel;
        const untrustedRunner = new Runner(output, () => false);
        await untrustedRunner.runActiveFile();
        assert.strictEqual(fs.existsSync(result), false, "Untrusted workspaces must not execute a profile");
        untrustedRunner.dispose();
        await vscode.commands.executeCommand("scopedrunner.runFile");
        assert.strictEqual(fs.readFileSync(result, "utf8"), script);
        assert.strictEqual(fs.existsSync(injected), false);
        assert.strictEqual(fs.existsSync(path.join(vscode.workspace.workspaceFolders![0].uri.fsPath, "injected")), false,
            "Workspace profile overrides must not execute");

        fs.unlinkSync(result);
        await config.update("executorMap", {
            javascript: {
                steps: [
                    { command: "node", args: ["-e", "process.exit(7)"] },
                    { command: "node", args: ["-e", `require("fs").writeFileSync(${JSON.stringify(result)}, "bad")`] }
                ]
            }
        }, vscode.ConfigurationTarget.Global);
        await vscode.commands.executeCommand("scopedrunner.runFile");
        assert.strictEqual(fs.existsSync(result), false, "A failed step must stop the sequence");

        await config.update("executorMap", {
            javascript: {
                steps: [
                    { command: "node", args: ["-e", `require("fs").writeFileSync(${JSON.stringify(result)}, "first")`] },
                    { command: "node", args: ["-e", `require("fs").appendFileSync(${JSON.stringify(result)}, " second")`] }
                ]
            }
        }, vscode.ConfigurationTarget.Global);
        await vscode.commands.executeCommand("scopedrunner.runFile");
        assert.strictEqual(fs.readFileSync(result, "utf8"), "first second");

        fs.unlinkSync(result);
        const ready = path.join(directory, "ready");
        await config.update("executorMap", {
            javascript: {
                steps: [
                    {
                        command: "node",
                        args: ["-e", `require("fs").writeFileSync(${JSON.stringify(ready)}, "ready"); setInterval(() => {}, 1000)`]
                    },
                    { command: "node", args: ["-e", `require("fs").writeFileSync(${JSON.stringify(result)}, "bad")`] }
                ]
            }
        }, vscode.ConfigurationTarget.Global);
        const running = vscode.commands.executeCommand("scopedrunner.runFile");
        const deadline = Date.now() + 15000;
        while (!fs.existsSync(ready) && Date.now() < deadline) {
            await new Promise((resolve) => setTimeout(resolve, 50));
        }
        assert.ok(fs.existsSync(ready), "The first step must start");
        await vscode.commands.executeCommand("scopedrunner.stopRun");
        await running;
        assert.strictEqual(fs.existsSync(result), false, "Stopping must prevent later steps");
        console.log("ScopedRunner profile, workspace isolation, filename, and step tests passed");
    } finally {
        await vscode.commands.executeCommand("scopedrunner.stopRun");
        await config.update("executorMap", original, vscode.ConfigurationTarget.Global);
        fs.rmSync(directory, { recursive: true, force: true });
    }
}
