/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import expected from "./library.base?raw";
import { load } from "./app";
import { Notice, Platform, TFile } from "./obsidian";

const NAME = "Gistify It library.base";
const BASES_OFF =
  "Your library needs Bases, a part of Obsidian that's turned off. Turn it on in Settings, under Core plugins, then open your library again.";
const NO_NOTES =
  "Your library is empty for now. It shows the notes you make with the Gistify It app on a Mac or Windows computer. Get the app at gistify-it.ai, save a note from it into this vault, then open your library again.";
const NOT_MADE = "Your library couldn't be made. Try again in a moment.";

beforeEach(() => void Object.assign(Platform, { isDesktopApp: true, isMacOS: true, isWin: false }));
afterEach(() => vi.useRealTimers());

interface Library {
  /** Every file in the vault, with its tags. */
  files?: Record<string, string[]>;
  bases?: boolean;
  /** Obsidian no longer says what opens a `.base` file. */
  noRegistry?: boolean;
  refuses?: boolean;
}

async function openLibrary({ files = { "Note.md": ["#gistify"] }, bases = true, noRegistry, refuses }: Library = {}) {
  const app = load();
  const vault = Object.entries(files).map(([path, tags]) => ({ file: new TFile(path), tags }));
  const made: [string, string][] = [];
  const opened: string[] = [];
  const obsidian = app.plugin.app;
  Object.assign(obsidian.vault, {
    getFiles: () => vault.map((v) => v.file),
    getMarkdownFiles: () => vault.map((v) => v.file).filter((f) => f.extension === "md"),
    create: vi.fn(async (path: string, data: string) => {
      if (refuses) throw new Error("no room");
      made.push([path, data]);
      return new TFile(path);
    }),
    modify: vi.fn(),
    process: vi.fn(),
  });
  obsidian.metadataCache = { getFileCache: (file: TFile) => ({ tags: vault.find((v) => v.file === file)!.tags }) };
  obsidian.viewRegistry = noRegistry ? undefined : { getTypeByExtension: () => (bases ? "bases" : undefined) };
  obsidian.workspace.getLeaf = () => ({ openFile: async (file: TFile) => void opened.push(file.path) });
  await app.command("open-library")!.callback!();
  await new Promise((done) => setTimeout(done));
  expect(obsidian.vault.modify).not.toHaveBeenCalled();
  expect(obsidian.vault.process).not.toHaveBeenCalled();
  return { made, opened, create: obsidian.vault.create };
}

describe("Open library", () => {
  it("makes exactly the file in the contract, at the top of the vault, and opens it", async () => {
    const { made, opened } = await openLibrary();
    expect(made).toEqual([[NAME, expected]]);
    expect(opened).toEqual([NAME]);
  });

  it("opens one that exists and never writes to it", async () => {
    const { opened, create } = await openLibrary({ files: { [`Deep/er/${NAME}`]: [] } });
    expect(opened).toEqual([`Deep/er/${NAME}`]);
    expect(create).not.toHaveBeenCalled();
  });

  it("opens the one nearest the top, then the first by path", async () => {
    const files = { [`A/B/${NAME}`]: [], [`c/${NAME}`]: [], [`B/${NAME}`]: [] };
    expect((await openLibrary({ files })).opened).toEqual([`B/${NAME}`]);
  });

  it("makes a new one when the old one was renamed", async () => {
    const files = { "My library.base": [], "Note.md": ["#gistify"] };
    expect((await openLibrary({ files })).opened).toEqual([NAME]);
  });

  it("opens one renamed only by its capitals, since Obsidian won't make a second beside it", async () => {
    const { opened, create } = await openLibrary({ files: { "gistify it Library.base": [] } });
    expect(opened).toEqual(["gistify it Library.base"]);
    expect(create).not.toHaveBeenCalled();
  });

  it("counts a tag below gistify, as Bases does", async () => {
    expect((await openLibrary({ files: { "Note.md": ["#Gistify/video"] } })).made).toHaveLength(1);
  });

  it("is there on a phone", async () => {
    Object.assign(Platform, { isDesktopApp: false, isMacOS: true });
    expect((await openLibrary()).opened).toEqual([NAME]);
  });

  it("carries on when Obsidian no longer says whether Bases is on", async () => {
    expect((await openLibrary({ noRegistry: true })).opened).toEqual([NAME]);
  });

  it("is named without the plugin's name", () => {
    expect(load().command("open-library")!.name).toBe("Open library");
  });
});

describe("when the library can't open", () => {
  it.each<[string, string, Library]>([
    ["Bases is off, even with a library there", BASES_OFF, { bases: false, files: { [NAME]: [] } }],
    ["Bases is off and there are no notes", BASES_OFF, { bases: false, files: {} }],
    ["there are no Gistify It notes", NO_NOTES, { files: { "Note.md": ["#gistifying"], "other.pdf": [] } }],
    ["it can't be made", NOT_MADE, { refuses: true }],
  ])("says so when %s", async (_, message, library) => {
    const { made, opened } = await openLibrary(library);
    expect(Notice.words()).toEqual([message]);
    expect(made).toEqual([]);
    expect(opened).toEqual([]);
  });

  it("links to the app when there are no notes, and leaves time to choose it", async () => {
    await openLibrary({ files: {} });
    const [{ links, duration }] = Notice.showing();
    expect(links).toEqual([{ text: "gistify-it.ai", href: "https://gistify-it.ai/?utm_source=obsidian&utm_medium=plugin&utm_campaign=obsidian-plugin" }]);
    expect(duration).toBe(20_000);
  });
});
