import { clearTestVault } from "./test-environment";
import { asyncExec, pause } from "./helpers";

/**
 * Clears the test vault but retains the directory for Obsidian registration.
 */
export default async function globalTeardown() {
  console.log("\nTearing down test vault…");

  await asyncExec(
    `open "obsidian://actions-uri/vault/close?vault=${encodeURIComponent(global.testVault.name)}"`,
  );
  console.log("- Signalled Obsidian to close the vault…");
  // Wait for a moment to ensure the vault is closed, including all open files
  await pause(500);

  // Close the console log watcher
  if (global.testVault.logWatcher) {
    await global.testVault.logWatcher.close();
    console.log("- Quit the console log watcher");
  }

  if (global.testVault.path) {
    await clearTestVault(global.testVault.path);
    console.log(`- Cleared test vault at ${global.testVault.path}`);
  } else {
    console.warn("- No vault path found in `global.testVault.path`!");
  }

  if (global.httpServer) {
    await global.httpServer.stop();
    console.log("- Stopped HTTP callback server");
  } else {
    console.warn("- No HTTP server instance found!");
  }
}
