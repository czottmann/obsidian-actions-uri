import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";

export function getTestEnvironment(env: NodeJS.ProcessEnv = process.env) {
  const port = Number(env.GEORDI_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Set GEORDI_PORT to an available callback port (1-65535).");
  }
  const vaultName = "plugin-test-vault";
  return {
    port,
    vaultName,
    vaultPath: path.join(os.homedir(), "tmp", vaultName),
    blueprintPath: path.join(__dirname, "plugin-test-vault.original"),
  };
}

/** Keep the registered vault directory present, including between test runs. */
export async function clearTestVault(vaultPath: string): Promise<void> {
  await fs.mkdir(vaultPath, { recursive: true });
  if ((await fs.lstat(vaultPath)).isSymbolicLink()) {
    throw new Error("Test vault root must not be a symbolic link.");
  }
  const entries = await fs.readdir(vaultPath);
  await Promise.all(entries.map(entry =>
    fs.rm(path.join(vaultPath, entry), { recursive: true, force: true })
  ));
}
