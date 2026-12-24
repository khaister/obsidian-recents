import { PluginSettingTab, type App, type Setting, type SettingDefinitionItem } from "obsidian";
import { compilePatterns } from "./model";
import type RecentsPlugin from "./main";
import { MAX_ITEMS_LIMIT, MAX_KEEP_FOLDERS, MAX_MODIFIED_HOURS, MAX_TOOLTIP_DELAY, type PathLocation, type SectionOrder, type ShortenMode, type TooltipMode, type TooltipPosition } from "./types";

function lines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export class RecentsSettingTab extends PluginSettingTab {
  public constructor(
    app: App,
    private readonly plugin: RecentsPlugin,
  ) {
    super(app, plugin);
  }

  public getSettingDefinitions(): SettingDefinitionItem[] {
    return [
      {
        type: "group",
        heading: "Sections",
        items: [
          { name: "Show pinned section", control: { type: "toggle", key: "showPinned" } },
          { name: "Show recently opened section", control: { type: "toggle", key: "showRecent" } },
          {
            name: "Show recently added/modified section",
            desc: "List files added or changed lately, whether by you, an AI agent, sync or anything else. Goes by file timestamps.",
            control: { type: "toggle", key: "showModified" },
          },
          {
            name: "Hours to look back",
            desc: "How recently a file must have been added or modified to be listed.",
            visible: () => this.plugin.store.settings.showModified,
            control: {
              type: "number",
              key: "modifiedHours",
              min: 1,
              max: MAX_MODIFIED_HOURS,
              step: 1,
              validate: (value) =>
                Number.isInteger(value) && value >= 1 && value <= MAX_MODIFIED_HOURS
                  ? undefined
                  : "Enter a whole number from 1 to " + MAX_MODIFIED_HOURS,
            },
          },
          {
            name: "Section order",
            control: {
              type: "dropdown",
              key: "sectionOrder",
              options: { "pinned-first": "Pinned first", "recent-first": "Recently opened first" },
            },
          },
          {
            name: "Show pinned files in recently opened",
            desc: "A pinned file also shows in the recently opened section. Turn it off to show it only in the pinned section.",
            control: { type: "toggle", key: "showPinnedInRecent" },
          },
        ],
      },
      {
        type: "group",
        heading: "Rows",
        items: [
          {
            name: "Folder path",
            desc: "Show the folder each file is in, so files with the same name are easy to tell apart. Below the name, a long path wraps onto more lines.",
            control: {
              type: "dropdown",
              key: "pathLocation",
              options: { off: "Off", beside: "Beside the name", below: "Below the name" },
            },
          },
          {
            name: "Shorten folder names",
            desc: "Cut each folder to the fewest letters that tell it apart from the folders next to it, such as h/im/bathroom for home/improvements/bathroom. When clipped shortens only as much as needed, starting from the left: to fit one line beside the name, or two lines below it.",
            visible: () => this.plugin.store.settings.pathLocation !== "off",
            control: {
              type: "dropdown",
              key: "shortenFolders",
              options: { never: "Never", clipped: "When clipped", always: "Always" },
            },
          },
          {
            name: "Folders kept whole",
            desc: "How many of the innermost folders are never shortened. 1 keeps the folder the file is in.",
            visible: () => {
              const { pathLocation, shortenFolders } = this.plugin.store.settings;
              return pathLocation !== "off" && shortenFolders !== "never";
            },
            control: {
              type: "number",
              key: "keepFolders",
              min: 0,
              max: MAX_KEEP_FOLDERS,
              step: 1,
              validate: (value) =>
                Number.isInteger(value) && value >= 0 && value <= MAX_KEEP_FOLDERS
                  ? undefined
                  : "Enter a whole number from 0 to " + MAX_KEEP_FOLDERS,
            },
          },
          {
            name: "Show absolute path",
            desc: "Start the path at the root of your disk instead of the vault. Desktop only.",
            visible: () => this.plugin.store.settings.pathLocation !== "off",
            control: { type: "toggle", key: "absolutePath" },
          },
          {
            name: "Path tooltip",
            desc: "Show the full path when you hover over a file. When hidden shows it only when the row can't show the whole path, because the folder path is off, shortened or cut off.",
            control: {
              type: "dropdown",
              key: "tooltipMode",
              options: { never: "Never", hidden: "When hidden", always: "Always" },
            },
          },
          {
            name: "Tooltip position",
            desc: "Where the full path appears, next to the file.",
            visible: () => this.plugin.store.settings.tooltipMode !== "never",
            control: {
              type: "dropdown",
              key: "tooltipPosition",
              options: { bottom: "Below", top: "Above", left: "Left", right: "Right" },
            },
          },
          {
            name: "Tooltip delay",
            desc: "Milliseconds to wait before the full path shows when you hover over a file. Enter 0 to show it at once.",
            visible: () => this.plugin.store.settings.tooltipMode !== "never",
            control: {
              type: "number",
              key: "tooltipDelay",
              min: 0,
              max: MAX_TOOLTIP_DELAY,
              step: 50,
              validate: (value) =>
                Number.isInteger(value) && value >= 0 && value <= MAX_TOOLTIP_DELAY
                  ? undefined
                  : "Enter a whole number from 0 to " + MAX_TOOLTIP_DELAY,
            },
          },
          {
            name: "Highlight the open file",
            desc: "Marks the file you are viewing, the way the file explorer does.",
            control: { type: "toggle", key: "highlightActive" },
          },
        ],
      },
      {
        type: "group",
        heading: "Lists",
        items: [
          {
            name: "Maximum files per list",
            desc: "Older files drop off the end of the recently opened and recently added/modified lists.",
            control: {
              type: "number",
              key: "maxItems",
              min: 1,
              max: MAX_ITEMS_LIMIT,
              step: 1,
              validate: (value) =>
                Number.isInteger(value) && value >= 1 && value <= MAX_ITEMS_LIMIT
                  ? undefined
                  : "Enter a whole number from 1 to " + MAX_ITEMS_LIMIT,
            },
          },
          {
            name: "Keep order when opening from the list",
            desc: "A file you open from this pane stays where it is instead of jumping to the top.",
            control: { type: "toggle", key: "keepOrderOnListClick" },
          },
          {
            name: "Switch to an open tab",
            desc: "Clicking a file that is already open goes to that tab. Hold Ctrl or Cmd to open another copy.",
            control: { type: "toggle", key: "focusExistingTab" },
          },
          {
            name: "Clear recently opened files",
            desc: "Pinned files are not affected.",
            action: () => this.plugin.store.clearRecents(),
          },
        ],
      },
      {
        type: "group",
        heading: "Exclude",
        items: [
          {
            name: "Path patterns",
            desc: "Files to keep out of the recently opened and recently added/modified lists, one regular expression per line, matched against the full path.",
            render: (setting) => this.renderPathPatterns(setting),
          },
        ],
      },
    ];
  }

  /**
   * A text box under the description, as wide as the page, in a monospace font.
   * The built-in textarea control sits beside the description, so this draws its own.
   */
  private renderPathPatterns(setting: Setting): void {
    const { store } = this.plugin;
    setting.settingEl.addClass("recents-wide-setting");
    setting.addTextArea((area) => {
      area.inputEl.rows = 5;
      area.inputEl.addClass("recents-pattern-input");
      area.setPlaceholder("^daily/\n\\.png$").setValue(store.settings.omittedPaths.join("\n"));
      const warning = setting.controlEl.createDiv({ cls: "recents-setting-warning" });
      area.onChange((value) => {
        const { invalid } = compilePatterns(lines(value));
        warning.setText(invalid.length > 0 ? "Not a valid pattern: " + invalid.join(", ") : "");
        // An invalid pattern is shown but not saved, so the last good list stays in effect.
        if (invalid.length > 0) return;
        store.updateSettings({ omittedPaths: lines(value) });
        this.plugin.pruneOmitted();
      });
    });
  }

  public getControlValue(key: string): unknown {
    const { settings } = this.plugin.store;
    switch (key) {
      case "showPinned":
        return settings.showPinned;
      case "showRecent":
        return settings.showRecent;
      case "sectionOrder":
        return settings.sectionOrder;
      case "showModified":
        return settings.showModified;
      case "modifiedHours":
        return settings.modifiedHours;
      case "showPinnedInRecent":
        return settings.showPinnedInRecent;
      case "pathLocation":
        return settings.pathLocation;
      case "shortenFolders":
        return settings.shortenFolders;
      case "absolutePath":
        return settings.absolutePath;
      case "maxItems":
        return settings.maxItems;
      case "tooltipMode":
        return settings.tooltipMode;
      case "keepFolders":
        return settings.keepFolders;
      case "tooltipPosition":
        return settings.tooltipPosition;
      case "tooltipDelay":
        return settings.tooltipDelay;
      case "keepOrderOnListClick":
        return settings.keepOrderOnListClick;
      case "highlightActive":
        return settings.highlightActive;
      case "focusExistingTab":
        return settings.focusExistingTab;
      default:
        return undefined;
    }
  }

  public setControlValue(key: string, value: unknown): void {
    const { store } = this.plugin;
    if (typeof value === "boolean") {
      switch (key) {
        case "showPinned":
          return store.updateSettings({ showPinned: value });
        case "showRecent":
          return store.updateSettings({ showRecent: value });
        case "showModified":
          store.updateSettings({ showModified: value });
          // Hours to look back only shows while the section is on.
          return this.update();
        case "showPinnedInRecent":
          return store.updateSettings({ showPinnedInRecent: value });
        case "absolutePath":
          return store.updateSettings({ absolutePath: value });
        case "keepOrderOnListClick":
          return store.updateSettings({ keepOrderOnListClick: value });
        case "highlightActive":
          return store.updateSettings({ highlightActive: value });
        case "focusExistingTab":
          return store.updateSettings({ focusExistingTab: value });
        default:
          return;
      }
    }
    if (typeof value === "number") {
      if (key === "modifiedHours") return store.updateSettings({ modifiedHours: value });
      if (key === "maxItems") return store.updateSettings({ maxItems: value });
      if (key === "tooltipDelay") return store.updateSettings({ tooltipDelay: value });
      if (key === "keepFolders") return store.updateSettings({ keepFolders: value });
    }
    if (typeof value !== "string") return;
    switch (key) {
      case "sectionOrder":
        return store.updateSettings({ sectionOrder: value as SectionOrder });
      case "pathLocation":
        store.updateSettings({ pathLocation: value as PathLocation });
        // Shortening and absolute path only show while a path does.
        return this.update();
      case "shortenFolders":
        store.updateSettings({ shortenFolders: value as ShortenMode });
        // Folders kept whole only shows while shortening is on.
        return this.update();
      case "tooltipPosition":
        return store.updateSettings({ tooltipPosition: value as TooltipPosition });
      case "tooltipMode":
        store.updateSettings({ tooltipMode: value as TooltipMode });
        // The delay only matters while tooltips can show.
        return this.update();
      default:
        return;
    }
  }
}
