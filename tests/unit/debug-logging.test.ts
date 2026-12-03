import { logToConsole, logErrorToConsole } from "src/utils/ui";
import { self } from "src/utils/self";
import { SettingsTab } from "src/settings";

jest.mock("src/utils/file-handling", () => ({}));

afterEach(() => jest.restoreAllMocks());

test("console output follows the current debug setting", () => {
  const plugin = { settings: { debugMode: false } };
  self(plugin as any);
  const log = jest.spyOn(console, "debug").mockImplementation(() => {});
  const error = jest.spyOn(console, "error").mockImplementation(() => {});

  logToConsole("activity");
  logErrorToConsole("error");
  expect(log).not.toHaveBeenCalled();
  expect(error).not.toHaveBeenCalled();

  plugin.settings.debugMode = true;
  logToConsole("activity");
  logErrorToConsole("error");
  expect(log).toHaveBeenCalledWith("[Actions URI]", "activity");
  expect(error).toHaveBeenCalledWith("[Actions URI]", "error");

  plugin.settings.debugMode = false;
  logToConsole("activity");
  logErrorToConsole("error");
  expect(log).toHaveBeenCalledTimes(1);
  expect(error).toHaveBeenCalledTimes(1);
});

test("the debug toggle persists its value", async () => {
  const plugin = { settings: { debugMode: false },
    defaultSettings: { frontmatterKey: "uid", debugMode: false }, saveData: jest.fn() };
  const tab = new SettingsTab({} as any, plugin as any);
  expect(tab.getSettingDefinitions()).toEqual(expect.arrayContaining([
    expect.objectContaining({ name: "Debug mode", control: { type: "toggle", key: "debugMode" } }),
  ]));
  await tab.setControlValue("debugMode", true);
  expect(plugin.saveData).toHaveBeenCalledWith({ debugMode: true });
});
