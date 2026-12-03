import * as path from "path";

export function getTestEnvironment(env: NodeJS.ProcessEnv = process.env) {
  const port = Number(env.GEORDI_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Set GEORDI_PORT to an available callback port (1-65535).");
  }
  const workspace = path.resolve(__dirname, "..");
  const vaultName = "plugin-test-vault";
  return {
    port,
    vaultName,
    vaultPath: path.join(workspace, ".context", vaultName),
    blueprintPath: path.join(__dirname, "plugin-test-vault.original"),
  };
}
