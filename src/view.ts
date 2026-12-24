import { ItemView, debounce, type HoverParent, type Menu, type PaneType, type TFile, type WorkspaceLeaf } from "obsidian";
import { modifiedPaths, renderSections } from "./sections";
import type { Store } from "./store";

export const VIEW_TYPE = "recents-view";

export class RecentsView extends ItemView {
  private readonly hover: HoverParent = { hoverPopover: null };
  private readonly requestRedraw = debounce(() => this.redraw(), 30, true);
  /** Vault events come in bursts while typing or syncing, so look at most once a second. */
  private readonly checkModified = debounce(() => this.redrawIfModifiedChanged(), 1000);
  /** The added or modified list as last drawn. */
  private drawnModified = "";
  /** Stops the width watcher from the last draw. */
  private stopWatching: () => void = () => undefined;

  public constructor(
    leaf: WorkspaceLeaf,
    private readonly store: Store,
    private readonly openFromList: (file: TFile, mode: PaneType | boolean) => void,
  ) {
    super(leaf);
  }

  public getViewType(): string {
    return VIEW_TYPE;
  }

  public getDisplayText(): string {
    return "Recents";
  }

  public getIcon(): string {
    return "history";
  }

  public onOpen(): Promise<void> {
    this.contentEl.addClass("recents-view");
    this.register(this.store.onChange(() => this.requestRedraw()));
    // The active file highlight follows the editor, not the store.
    this.registerEvent(this.app.workspace.on("file-open", () => this.requestRedraw()));
    const check = (): void => {
      if (this.store.settings.showModified) this.checkModified();
    };
    this.registerEvent(this.app.vault.on("create", check));
    this.registerEvent(this.app.vault.on("modify", check));
    this.registerEvent(this.app.vault.on("rename", check));
    this.registerEvent(this.app.vault.on("delete", check));
    // Files age out of the list without any event.
    this.registerInterval(window.setInterval(check, 60_000));
    this.redraw();
    return Promise.resolve();
  }

  public onClose(): Promise<void> {
    this.stopWatching();
    return Promise.resolve();
  }

  public onPaneMenu(menu: Menu, source: string): void {
    super.onPaneMenu(menu, source);
    menu.addItem((item) =>
      item
        .setTitle("Clear recently opened files")
        .setIcon("eraser")
        .setSection("action")
        .onClick(() => this.store.clearRecents()),
    );
  }

  /** Redraw only when the list differs, so an edit does not rebuild the pane for nothing. */
  private redrawIfModifiedChanged(): void {
    if (modifiedPaths(this.app, this.store).join("\n") !== this.drawnModified) this.requestRedraw();
  }

  private redraw(): void {
    this.drawnModified = modifiedPaths(this.app, this.store).join("\n");
    // Rebuilding the list resets the scroll position unless it is put back.
    const scrollTop = this.contentEl.scrollTop;
    this.stopWatching();
    this.stopWatching = renderSections(this.contentEl, {
      app: this.app,
      store: this.store,
      hoverSource: VIEW_TYPE,
      hoverParent: this.hover,
      openFromList: this.openFromList,
    });
    this.contentEl.scrollTop = scrollTop;
  }
}
