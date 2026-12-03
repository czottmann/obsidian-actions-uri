import { z } from "zod";
import type { AnyParams } from "src/routes";
import { SettingsTab } from "src/settings";
import { routePath } from "src/routes/file";
import { renameFilepath } from "src/utils/file-handling";
import { isCommunityPluginEnabled } from "src/utils/plugins";
import { self } from "src/utils/self";

jest.mock("src/utils/ui", () => ({}));
jest.mock("src/utils/periodic-notes-handling", () => ({}));
jest.mock("src/schemata", () => ({ incomingBaseParams: z.object({}) }));
jest.mock("src/utils/zod", () => ({
  zodExistingFilePath: z.any(), zodOptionalBoolean: z.boolean().optional(),
  zodSanitizedFilePath: z.string(),
}));

const activeHandler = routePath["/file"].find(r => r.path === "/get-active")!.handler;

async function getActive(file: object | null, registered: object | null) {
  const plugin = { app: {
    workspace: { getActiveFile: () => file },
    // Current Obsidian also resolves cached external files by path.
    vault: { getAbstractFileByPath: () => file, getFiles: () => registered ? [registered] : [] },
  } };
  return activeHandler.call(plugin as any, {} as any);
}

describe("file/get-active", () => {
  test.each(["notes/example.md", "attachments/image.png"])("returns vault path %s", async path => {
    const file = { path };
    expect(await getActive(file, file)).toMatchObject({ isSuccess: true, result: { filepath: path } });
  });
  test("rejects an external file without importing TExternalFile", async () => {
    expect(await getActive({ path: "file:///Users/example/private.md" }, null))
      .toEqual({ isSuccess: false, errorCode: 404, errorMessage: "No active file" });
  });
  test("returns the existing error without an active file", async () => {
    expect(await getActive(null, null)).toEqual({ isSuccess: false, errorCode: 404, errorMessage: "No active file" });
  });
});

test.each(["/trash", "/delete"])("file%s delegates removal to Obsidian", async (path) => {
  const file = { path: "attachments/example.png" };
  const trashFile = jest.fn().mockResolvedValue(undefined);
  self({
    app: {
      vault: { getAbstractFileByPath: () => file },
      fileManager: { trashFile },
    },
  } as Parameters<typeof self>[0]);
  const route = routePath["/file"].find((route) => route.path === path)!;

  await expect(route.handler({ file } as AnyParams)).resolves.toMatchObject({
    isSuccess: true,
    result: { message: "Successfully removed from the vault" },
  });
  expect(trashFile).toHaveBeenCalledWith(file);
});

describe("declarative UID settings", () => {
  function setup() {
    const plugin = { settings: { frontmatterKey: "customUid" },
      defaultSettings: { frontmatterKey: "uid" }, saveData: jest.fn(),
      saveSettings: jest.fn(async () => { await plugin.saveData(plugin.settings); }),
    };
    return { plugin, tab: new SettingsTab({} as any, plugin as any) };
  }
  test("binds a text control to the existing saved key", () => {
    const { tab } = setup();
    expect(tab.getSettingDefinitions()).toEqual(expect.arrayContaining([
      expect.objectContaining({ control: expect.objectContaining({ type: "text", key: "frontmatterKey" }) }),
    ]));
    expect(tab.getControlValue("frontmatterKey")).toBe("customUid");
  });
  test.each([[" edited ", "edited"], ["", "uid"], ["   ", "uid"]])("persists %j as %j", async (input, expected) => {
    const { plugin, tab } = setup();
    await tab.setControlValue("frontmatterKey", input);
    expect(plugin.settings.frontmatterKey).toBe(expected);
    expect(plugin.saveData).toHaveBeenCalledWith({ frontmatterKey: expected });
  });
});

test("checks community plugins with standard JavaScript arrays", () => {
  self({ app: { plugins: { enabledPlugins: new Set(["templater-obsidian"]) } } } as any);
  expect(isCommunityPluginEnabled("templater-obsidian")).toBe(true);
  expect(isCommunityPluginEnabled("missing")).toBe(false);
});

test.each([["no such file or directory: missing", "No such file or folder"], ["Permission denied", "Permission denied"]])("preserves rename errors: %s", async (message, expected) => {
  self({ app: { vault: { getAbstractFileByPath: () => ({ path: "old.md" }) },
    fileManager: { renameFile: async () => { throw new Error(message); } },
  } } as any);
  expect(await renameFilepath("old.md", "new.md")).toEqual({ isSuccess: false, errorCode: 404, errorMessage: expected });
});
