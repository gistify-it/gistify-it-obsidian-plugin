/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// A small stand-in for what Obsidian provides: only what the plugin touches.
import { vi } from "vitest";

export class TFile {
  name: string;
  basename: string;
  extension: string;
  constructor(public path: string) {
    this.name = path.slice(path.lastIndexOf("/") + 1);
    const dot = this.name.lastIndexOf(".");
    this.basename = this.name.slice(0, dot);
    this.extension = this.name.slice(dot + 1).toLowerCase();
  }
}

export const Platform = { isDesktopApp: true, isMacOS: true, isWin: false };

/** Icons a plugin has added, by name. */
export const icons = new Map<string, string>();
export const addIcon = (name: string, svg: string) => void icons.set(name, svg);

export class Notice {
  static all: Notice[] = [];
  static showing = () => Notice.all.filter((n) => !n.hidden);
  /** The words on screen. */
  static words = () => Notice.showing().map((n) => n.text);
  hidden = false;
  text: string;
  links: { text: string; href: string }[];
  constructor(message: string | Fragment, public duration?: number) {
    this.text = typeof message === "string" ? message : message.text;
    this.links = typeof message === "string" ? [] : message.links;
    Notice.all.push(this);
  }
  hide() {
    this.hidden = true;
  }
}

export class Fragment {
  text = "";
  links: { text: string; href: string }[] = [];
  appendText(text: string) {
    this.text += text;
  }
  createEl(_tag: "a", { text, href }: { text: string; href: string }) {
    this.text += text;
    this.links.push({ text, href });
  }
}

export class FileSystemAdapter {
  files = new Map<string, string>();
  constructor(public root = "/Users/me/My Vault") {}
  getFullPath = (path: string) => `${this.root}/${path}`;
  write = vi.fn(async (path: string, data: string) => void this.files.set(path, data));
  exists = async (path: string) => this.files.has(path);
  remove = async (path: string) => void this.files.delete(path);
  list = async (folder: string) => ({
    folders: [],
    files: [...this.files.keys()].filter((path) => path.startsWith(`${folder}/`)),
  });
}

/** One open note. `selected` is what Editing view holds; `picked` is what the eye sees selected where Obsidian has drawn the words: Reading view, or a callout. */
export class MarkdownView {
  mode: "source" | "preview" = "source";
  ranges: [number, number][] = [];
  picked = "";
  editor = {
    getValue: () => this.data,
    listSelections: () => this.ranges.map(([from, to]) => ({ anchor: from, head: to })),
    posToOffset: (offset: number) => offset,
    somethingSelected: () => this.ranges.some(([from, to]) => from !== to),
  };
  containerEl = { win: { getSelection: () => ({ toString: () => this.picked, anchorNode: "text" }) } };
  contentEl = { querySelector: () => ({ contains: (node: string) => node === "text" }) };
  previewMode = { containerEl: { contains: (node: string) => node === "text" } };
  constructor(public file: TFile, public data: string) {}
  getViewData = () => this.data;
  getMode = () => this.mode;
}

/** A window's page: what is selected on it, and what listens to it. */
export interface Doc {
  getSelection: () => { toString: () => string } | null;
  listeners: [string, (event: any) => void][];
}

export class Menu {
  static shown: Menu | null = null;
  items: { title: string; icon: string; disabled: boolean; click: () => unknown }[] = [];
  addItem(build: (item: any) => void) {
    const item = { title: "", icon: "", disabled: false, click: (() => {}) as () => unknown };
    const chain = {
      setTitle: (title: string) => ((item.title = title), chain),
      setIcon: (icon: string) => ((item.icon = icon), chain),
      setDisabled: (disabled: boolean) => ((item.disabled = disabled), chain),
      onClick: (click: () => unknown) => ((item.click = click), chain),
    };
    build(chain);
    this.items.push(item);
    return this;
  }
  showAtMouseEvent() {
    Menu.shown = this;
    return this;
  }
}

export class Plugin {
  ribbon: { icon: string; title: string; click: (event: unknown) => unknown }[] = [];
  commands: { id: string; name: string; icon?: string; hotkeys?: unknown; callback?: () => unknown; checkCallback?: (checking: boolean) => boolean }[] = [];
  private cleanups: (() => void)[] = [];
  constructor(public app: any, public manifest: { id: string }) {}
  addCommand(command: Plugin["commands"][number]) {
    this.commands.push(command);
  }
  addRibbonIcon(icon: string, title: string, click: (event: unknown) => unknown) {
    this.ribbon.push({ icon, title, click });
  }
  register(cleanup: () => void) {
    this.cleanups.push(cleanup);
  }
  registerEvent() {}
  registerDomEvent(doc: Doc, type: string, callback: (event: any) => void) {
    doc.listeners.push([type, callback]);
  }
  registerInterval(id: number) {
    return id;
  }
  unload() {
    this.cleanups.forEach((cleanup) => cleanup());
  }
}

export function getFrontMatterInfo(content: string) {
  const close = /^---\r?\n/.test(content) ? /\n---[ \t]*(\r?\n|$)/.exec(content) : null;
  return { exists: !!close, contentStart: close ? close.index + close[0].length : 0 };
}

export function getAllTags(cache: { tags?: string[] }) {
  return cache.tags ?? null;
}

Object.assign(globalThis, {
  window: globalThis,
  createFragment: (build: (fragment: Fragment) => void) => {
    const fragment = new Fragment();
    build(fragment);
    return fragment;
  },
});

export const normalizePath = (path: string) => path.replace(/\/{2,}/g, "/").replace(/^\/|\/$/g, "");
