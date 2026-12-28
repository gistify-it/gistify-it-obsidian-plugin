/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// The plugin, loaded into a pretend vault.
import { vi } from "vitest";
import GistifyIt from "../src/main";
import { type Doc, FileSystemAdapter, MarkdownView, Menu, Notice, Plugin, TFile } from "./obsidian";

export const FOLDER = ".obsidian/plugins/gistify-it";

export interface Vault {
  /** Notes and PDFs on disk, by their path. */
  notes?: Record<string, string>;
  /** The note or file in front; a note given here is open in a view. */
  open?: string;
  /** What is on screen in the open note, when it differs from the disk. */
  typed?: string;
  /** Files already in the adapter, such as an earlier hand-over file. */
  stale?: string[];
}

export function load({ notes = {}, open, typed, stale = [] }: Vault = {}) {
  Notice.all = [];
  const adapter = new FileSystemAdapter();
  stale.forEach((path) => adapter.files.set(path, "{}"));
  const files = new Map(Object.keys(notes).map((path) => [path, new TFile(path)]));
  const view = open?.toLowerCase().endsWith(".md") ? new MarkdownView(files.get(open)!, typed ?? notes[open]) : null;
  const events = new Map<string, (...args: any[]) => unknown>();
  const page = (): Doc => ({ getSelection: () => ({ toString: () => view?.picked ?? "" }), listeners: [] });
  const doc = page();
  const app = {
    vault: { adapter, configDir: ".obsidian", cachedRead: async (file: TFile) => notes[file.path] },
    workspace: {
      containerEl: { doc },
      on: (name: string, callback: (...args: any[]) => unknown) => events.set(name, callback),
      getActiveViewOfType: () => view,
      getMostRecentLeaf: () => (view ? { view } : null),
      getActiveFile: () => (open ? files.get(open)! : null),
      getLeavesOfType: () => (view ? [{ view }] : []),
    },
  };
  const opened: string[] = [];
  globalThis.open = vi.fn((url?: string | URL) => (opened.push(String(url)), null));
  const plugin = new (GistifyIt as unknown as new (app: unknown, manifest: { id: string }) => Plugin & { onload(): void })(app, {
    id: "gistify-it",
  });
  plugin.onload();

  const settled = () => vi.advanceTimersByTimeAsync(0);
  const command = (id: string) => plugin.commands.find((c) => c.id === id);
  return {
    plugin,
    adapter,
    view: view!,
    opened,
    command,
    settled,
    file: (path: string) => files.get(path)!,
    /** Whether the Send command is offered now. */
    offered: () => command("send")?.checkCallback?.(true) ?? false,
    send: async () => {
      command("send")!.checkCallback!(false);
      await settled();
    },
    /** The mouse going down, before the computer selects anything. */
    press: (event: { button: number; ctrlKey?: boolean }, on = doc) =>
      on.listeners.forEach(([type, callback]) => type === "mousedown" && callback({ ctrlKey: false, ...event })),
    type: () => doc.listeners.forEach(([type, callback]) => type === "keydown" && callback({})),
    /** A note moved to its own window. */
    popOut() {
      const own = page();
      events.get("window-open")?.({}, { document: own });
      return own;
    },
    /** A right-click: every event Obsidian fires for it, on the one menu. */
    rightClick(...fired: [string, ...unknown[]][]) {
      const menu = new Menu();
      fired.forEach(([name, ...args]) => events.get(name)?.(menu, ...args));
      return menu;
    },
    /** The button in the left bar, pressed: the menu it opens, if it opens one. */
    button() {
      Menu.shown = null;
      plugin.ribbon[0].click({});
      return Menu.shown as Menu | null;
    },
    async choose(menu: Menu, at = 0) {
      await menu.items[at].click();
      await settled();
    },
    /** The hand-over files waiting in the plugin's folder. */
    waiting: () => [...adapter.files].filter(([path]) => path.startsWith(`${FOLDER}/send-`)),
    sent: () => [...adapter.files].filter(([path]) => path.startsWith(`${FOLDER}/send-`)).map(([, data]) => JSON.parse(data)),
  };
}
