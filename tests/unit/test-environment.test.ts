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
