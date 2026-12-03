import * as fs from "fs/promises";
import * as path from "path";
import teardown from "../global-teardown";

jest.mock("../helpers", () => ({ asyncExec: jest.fn(), pause: jest.fn() }));

test("removes test contents but retains the registered vault directory", async () => {
  const context = path.resolve(__dirname, "../../.context");
  await fs.mkdir(context, { recursive: true });
  const vaultPath = await fs.mkdtemp(path.join(context, "teardown-test-"));
  try {
    await fs.mkdir(path.join(vaultPath, ".obsidian"));
    await fs.writeFile(path.join(vaultPath, "note.md"), "test");
    global.testVault = { name: "plugin-test-vault", path: vaultPath, logWatcher: { close: jest.fn() } } as any;
    global.httpServer = { stop: jest.fn() } as any;
    await teardown();
    expect(await fs.readdir(vaultPath)).toEqual([]);
  } finally {
    await fs.rm(vaultPath, { recursive: true, force: true });
  }
});
