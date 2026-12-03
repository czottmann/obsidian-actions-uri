import { App, PluginSettingTab, SettingDefinitionItem } from "obsidian";
import type ActionsURI from "src/main";

export class SettingsTab extends PluginSettingTab {
  plugin: ActionsURI;

  constructor(app: App, plugin: ActionsURI) {
    super(app, plugin);
    this.plugin = plugin;
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    if (key === "frontmatterKey" && typeof value === "string") {
      value = value.trim() || this.plugin.defaultSettings.frontmatterKey;
    }
    await super.setControlValue(key, value);
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    return [
      {
        name: "UID frontmatter key",
        desc: `
          Actions URI is able to find notes by their UID.
          This unique identifier is stored in the note's frontmatter.
          The plugin needs to know under which frontmatter key it can find the UID. (Default: "uid".)
        `,
        control: {
          type: "text",
          key: "frontmatterKey",
          placeholder: this.plugin.defaultSettings.frontmatterKey,
        },
      },
      {
        name: "Debug mode",
        desc: "Log plugin activity and errors to the developer console.",
        control: {
          type: "toggle",
          key: "debugMode",
        },
      },
      {
        name: "Actions for Obsidian",
        searchable: false,
        render: (setting) => {
          setting.settingEl.empty();
          // Sponsoring
          const afoURL =
            "https://actions.work/actions-for-obsidian?ref=plugin-actions-uri";
          const banner = setting.settingEl.createEl("div", {
            attr: {
              style: `
                border-radius: 0.5rem;
                border: 1px dashed var(--text-muted);
                color: var(--text-muted);
                display: grid;
                font-size: 85%;
                grid-gap: 1rem;
                grid-template-columns: auto 1fr;
                margin-top: 4rem;
                opacity: 0.75;
                padding: 1rem;
              `,
            },
          });

          banner.createEl("a", { href: afoURL }).createEl("img", {
            attr: {
              src: "https://actions.work/img/afo-icon.png",
              style: "margin: -0.4rem -0.5rem -0.5rem 0; width: 5rem;",
              alt:
                "Actions for Obsidian icon, a cog wheel on a glossy black background",
            },
          });

          const blurb = banner.createEl("span");
          blurb.appendText("Actions URI is brought to you by ");
          blurb.createEl("a", { href: afoURL })
            .createEl("strong", { text: "Actions for Obsidian" });
          blurb.appendText(
            ", a macOS/iOS app made by the same developer as this plugin. AFO is " +
              "the missing link between Obsidian and macOS / iOS: 50+ " +
              "Shortcuts actions to bring your notes and your automations together. ",
          );
          blurb.createEl("a", { href: afoURL, text: "Take a look!" });
        },
      },
    ];
  }
}
