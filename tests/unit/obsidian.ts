// The API package ships types only. These tests need no Obsidian application.
export class TAbstractFile {}
export class TFile extends TAbstractFile {}
export class TFolder extends TAbstractFile {}
export class MarkdownView {}
export class PluginSettingTab {
  constructor(public app: unknown, public plugin: any) {}
  getControlValue(key: string) { return this.plugin.settings[key]; }
  async setControlValue(key: string, value: unknown) {
    this.plugin.settings[key] = value;
    await this.plugin.saveData(this.plugin.settings);
  }
  getSettingDefinitions(): any[] { return []; }
}
