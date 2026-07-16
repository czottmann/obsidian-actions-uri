import * as fs from "fs/promises";
import * as path from "path";

const testVaultMarkerName = ".obsidian-actions-uri-test-vault";

export async function markTestVault(testVaultPath: string) {
  await fs.writeFile(
    path.join(testVaultPath, testVaultMarkerName),
    "Created by the obsidian-actions-uri tests.\n",
  );
}

export async function removeMarkedTestVault(testVaultPath: string) {
  if (!(await pathExists(testVaultPath))) {
    return;
  }

  const markerPath = path.join(testVaultPath, testVaultMarkerName);
  if (!(await pathExists(markerPath))) {
    throw new Error(`Refusing to remove unmarked directory at ${testVaultPath}`);
  }

  await fs.rm(testVaultPath, { recursive: true, force: true });
}

async function pathExists(filePath: string) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}
