import { closeTestVaultInObsidian } from "./helpers";
import { removeMarkedTestVault } from "./test-vault";

/**
 * Tears down (removes) the specified test vault directory.
 */
export default async function globalTeardown() {
  console.log("\nTearing down test vault…");
  const errors: unknown[] = [];

  try {
    await closeTestVaultInObsidian(global.testVault.name);
    console.log("- Signalled Obsidian to close the vault…");
  } catch (error) {
    errors.push(error);
  }

  // Close the console log watcher
  if (global.testVault.logWatcher) {
    try {
      await global.testVault.logWatcher.close();
      console.log("- Quit the console log watcher");
    } catch (error) {
      errors.push(error);
    }
  }

  if (global.testVault.path) {
    // We don't remove the parent directory anymore, only the vault itself
    try {
      await removeMarkedTestVault(global.testVault.path);
      console.log(`- Removed temp vault at ${global.testVault.path}`);
    } catch (error) {
      errors.push(error);
    }
  } else {
    console.warn("- No vault path found in `global.testVault.path`!");
  }

  if (global.httpServer) {
    try {
      await global.httpServer.stop();
      console.log("- Stopped HTTP callback server");
    } catch (error) {
      errors.push(error);
    }
  } else {
    console.warn("- No HTTP server instance found!");
  }

  if (errors.length > 0) {
    throw errors[0];
  }
}
