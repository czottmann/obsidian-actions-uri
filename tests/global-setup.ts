import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";
import chokidar from "chokidar";
import { CallbackServer } from "./callback-server";
import {
  callObsidian,
  closeTestVaultInObsidian,
  pause,
  sendUri,
} from "./helpers";
import { markTestVault, removeMarkedTestVault } from "./test-vault";
import { id as pluginID } from "../manifest.json";

/**
 * The name of the vault used for testing. The value of the constant is the same
 * as the "blueprint" test vault stored in the `__tests__/` folder, sans the
 * extension, i.e. `plugin-test-vault` (value) instead of
 * `plugin-test-vault.original` (the folder).
 *
 * This constant is used in setting up the actual test vault (see the
 * `setup-vault.ts` script), and for deciding how XCU callbacks are made (see
 * `src/utils/callbacks.ts`).
 */
const testVaultName = "plugin-test-vault";

/**
 * Sets up a temporary Obsidian vault for testing purposes.
 *
 * This function performs the following steps:
 * 1. Ensures the parent directory for the test vault exists.
 * 2. Removes any existing test vault at the target location.
 * 3. Copies a blueprint vault to the test location.
 * 4. Ensures the plugin is enabled in the vault's `community-plugins.json`.
 * 5. Copies the compiled plugin files into the vault's plugin directory.
 * 6. Starts the global callback server.
 * 7. Opens the copied vault in Obsidian.
 */
export default async function globalSetup() {
  console.log("\nSetting up test vault…");

  const blueprintVaultPath = path.join(__dirname, `${testVaultName}.original`);
  const testVaultDir = path.join(os.homedir(), "tmp");
  const testVaultPath = path.join(testVaultDir, testVaultName);
  const obsidianDir = path.join(testVaultPath, ".obsidian");
  const pluginDir = path.join(obsidianDir, "plugins", pluginID);

  global.httpServer = undefined;
  global.testVault = {
    logPath: "",
    logRows: [],
    name: testVaultName,
    path: testVaultPath,
  };
  let vaultOpened = false;

  try {
    // Ensure the parent directory for the test vault exists
    console.log("- Creating temp vault…");
    await createTestVault(testVaultDir, testVaultPath, blueprintVaultPath);

    // Ensure the plugin is in the community-plugins.json and compiled files are copied
    console.log(`- Ensuring ${pluginID} plugin is enabled…`);
    await ensureTestPluginIsEnabled(pluginDir, obsidianDir);

    console.log("- Copying new plugin build into test vault…");
    await copyNewPluginBuildIntoTestVault(pluginDir);

    console.log(`- Starting the global callback server…`);
    global.httpServer = await startHTTPServer();

    console.log(`- Opening test vault in Obsidian…`);
    await openTestVaultInObsidian();
    vaultOpened = true;

    console.log("- Finding NDJSON console log file and setting up watcher…");
    const consoleLogFile = await locateLogstravaganzaLogFile(testVaultPath);

    console.log(`- Watching ${consoleLogFile} for new log entries…`);
    const { logPath, logWatcher } = await startLogFileWatcher(
      testVaultPath,
      consoleLogFile,
    );
    global.testVault.logPath = logPath;
    global.testVault.logWatcher = logWatcher;

    console.log("- Waiting for the Actions URI handler…");
    await waitForActionsUriHandler();

    console.log("Test vault set up!\n");
  } catch (error) {
    if (vaultOpened) {
      await closeTestVaultInObsidian(testVaultName).catch(console.error);
    }
    await global.testVault.logWatcher?.close().catch(console.error);
    await global.httpServer?.stop().catch(console.error);
    await removeMarkedTestVault(testVaultPath).catch(console.error);
    throw error;
  }
}

async function startLogFileWatcher(
  testVaultPath: string,
  consoleLogFile: string,
) {
  const logPath = path.join(testVaultPath, consoleLogFile);

  // Use polling as the file might be written to by another process
  const logWatcher = chokidar.watch(logPath, {
    persistent: true,
    usePolling: true,
    interval: 50,
  });

  // `lastSize` keeps track of the last read position, so we can read only new
  // lines, starting from the moment the vault setup is complete.
  let lastSize = (await fs.stat(logPath)).size;

  logWatcher.on("change", async () => {
    try {
      const stats = await fs.stat(logPath);
      const currentSize = stats.size;

      if (currentSize > lastSize) {
        const fileHandle = await fs.open(logPath, "r");
        const buffer = Buffer.alloc(currentSize - lastSize);
        await fileHandle.read(buffer, 0, currentSize - lastSize, lastSize);
        await fileHandle.close();

        const newContent = buffer.toString();
        const lines = newContent.split("\n").filter((line) => line.length);
        global.testVault.logRows.push(...lines);
        lastSize = currentSize;
      }
    } catch (e) {
      console.error("Error reading new lines from console log file:", e);
    }
  });

  return { logPath, logWatcher };
}

async function locateLogstravaganzaLogFile(
  testVaultPath: string,
): Promise<string> {
  const timeoutAt = Date.now() + 30_000;

  while (Date.now() < timeoutAt) {
    const vaultFiles = await fs.readdir(testVaultPath);
    const consoleLogFile = vaultFiles.find((file) => file.endsWith(".ndjson"));

    if (consoleLogFile) {
      return consoleLogFile;
    }

    await pause(250);
  }

  throw new Error(`No NDJSON file found in test vault at ${testVaultPath}`);
}

async function waitForActionsUriHandler() {
  const timeoutAt = Date.now() + 30_000;

  while (Date.now() < timeoutAt) {
    const result = await callObsidian(
      "note/get",
      { file: "note/get/note-1.md", silent: true },
      3000,
    );

    if (result.ok) {
      return;
    }

    await pause(250);
  }

  throw new Error("Actions URI handler did not become ready");
}

async function startHTTPServer() {
  const httpServer = new CallbackServer();
  await httpServer.start();
  return httpServer;
}

/**
 * Open the vault in Obsidian and give it a moment to load.
 */
async function openTestVaultInObsidian() {
  const uri = new URL("obsidian://open");
  uri.searchParams.set("vault", testVaultName);
  await sendUri(uri.toString());
  await pause(2000);
}

/**
 * Copy the compiled plugin files from the project root to the vault's plugin
 * directory.
 */
async function copyNewPluginBuildIntoTestVault(pluginDir: string) {
  await Promise.all(
    ["main.js", "manifest.json"].map(async (file) => {
      try {
        await fs.copyFile(file, path.join(pluginDir, file));
      } catch (e) {
        throw new Error(`Failed to copy ${file}: ${e}`);
      }
    }),
  );
}

async function ensureTestPluginIsEnabled(
  pluginDir: string,
  obsidianDir: string,
) {
  await fs.mkdir(pluginDir, { recursive: true });

  // Update community-plugins.json to ensure the plugin is enabled
  const communityPluginsPath = path.join(obsidianDir, "community-plugins.json");
  let communityPlugins: string[] = [];
  try {
    const content = await fs.readFile(communityPluginsPath, "utf-8");
    communityPlugins = JSON.parse(content);
  } catch (e) {
    // File might not exist, start with empty array
  }

  if (!communityPlugins.includes(pluginID)) {
    communityPlugins.push(pluginID);
    await fs.writeFile(communityPluginsPath, JSON.stringify(communityPlugins));
  }
}

async function createTestVault(
  testVaultDir: string,
  testVaultPath: string,
  blueprintVaultPath: string,
) {
  await fs.mkdir(testVaultDir, { recursive: true });
  await removeMarkedTestVault(testVaultPath);

  try {
    await fs.cp(blueprintVaultPath, testVaultPath, { recursive: true });
    await markTestVault(testVaultPath);
  } catch (error) {
    // The destination was absent after removeMarkedTestVault returned, so any
    // partial directory here belongs to this setup attempt.
    await fs.rm(testVaultPath, { recursive: true, force: true });
    throw error;
  }
}
