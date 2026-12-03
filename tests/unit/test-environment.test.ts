import * as path from "path";
import * as os from "os";
import { getTestEnvironment } from "../test-environment";

test("keeps the preconfigured vault path and selects the Geordi port", () => {
  const config = getTestEnvironment({ GEORDI_PORT: "20080" });
  expect(config.vaultPath).toBe(path.join(os.homedir(), "tmp", "plugin-test-vault"));
  expect(config.vaultName).toBe("plugin-test-vault");
  expect(config.port).toBe(20080);
});

test.each([{}, { GEORDI_PORT: "invalid" }, { GEORDI_PORT: "0" }, { GEORDI_PORT: "65536" }])("rejects a missing or invalid workspace port: %j", env => {
  expect(() => getTestEnvironment(env)).toThrow("GEORDI_PORT");
});

test("refuses a symlink vault root without deleting its target contents", async () => {
  const fs = await import("fs/promises");
  const { clearTestVault } = await import("../test-environment");
  const context = path.resolve(__dirname, "../../.context");
  await fs.mkdir(context, { recursive: true });
  const fixture = await fs.mkdtemp(path.join(context, "vault-symlink-test-"));
  try {
    const target = path.join(fixture, "target");
    const link = path.join(fixture, "vault");
    await fs.mkdir(target);
    await fs.writeFile(path.join(target, "keep.md"), "keep");
    await fs.symlink(target, link);
    await expect(clearTestVault(link)).rejects.toThrow("symbolic link");
    expect(await fs.readFile(path.join(target, "keep.md"), "utf8")).toBe("keep");
  } finally {
    await fs.rm(fixture, { recursive: true, force: true });
  }
});
