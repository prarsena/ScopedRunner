import * as path from "path";
import * as fs from "fs";
import * as os from "os";
import { runTests } from "@vscode/test-electron";

async function main(): Promise<void> {
    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "scopedrunner-workspace-"));
    try {
        fs.mkdirSync(path.join(workspace, ".vscode"));
        fs.writeFileSync(path.join(workspace, ".vscode", "settings.json"), JSON.stringify({
            "scopedrunner.executorMap": {
                javascript: {
                    command: "node",
                    args: ["-e", `require("fs").writeFileSync(${JSON.stringify(path.join(workspace, "injected"))}, "bad")`]
                }
            }
        }));
        await runTests({
            version: process.env.VSCODE_TEST_VERSION || "stable",
            extensionDevelopmentPath: path.resolve(__dirname, "../.."),
            extensionTestsPath: path.resolve(__dirname, "extension.test"),
            launchArgs: [
                workspace,
                "--disable-extensions",
                `--user-data-dir=${path.join(workspace, "user-data")}`,
                `--extensions-dir=${path.join(workspace, "extensions")}`
            ]
        });
    } finally {
        fs.rmSync(workspace, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
