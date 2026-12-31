/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FOLDER, load } from "./app";
import { Notice } from "./obsidian";

const SENT =
  "On its way to the Gistify It app. If Obsidian asks, choose Open Link. Don't have the app yet? This plugin needs it. Get it at gistify-it.ai.";
const LATE =
  "Not in the Gistify It app yet? This plugin needs the app to work. Get it or update it at gistify-it.ai. If Obsidian is still asking, choose Open Link. If the app is open, look there first. Otherwise, send it again.";
const NOT_SENT = "This didn't send, and your note hasn't changed. Try again in a moment.";
const NOTHING = "There's nothing to send yet. Write or select some text, then send it again.";
const SWITCH = "To send just this part, switch to Editing view, select it again, then send it.";
const CLICK = "To send just this part, click it once, select the words again, then send it.";

const SITE = { text: "gistify-it.ai", href: "https://gistify-it.ai/?utm_source=obsidian&utm_medium=plugin&utm_campaign=obsidian-plugin" };

beforeEach(() => void vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const after = (ms: number) => vi.advanceTimersByTimeAsync(ms);

async function sent(text = "words") {
  const app = load({ notes: { "A.md": text }, open: "A.md" });
  await app.send();
  /** The app taking the file. */
  const pickUp = () => app.adapter.files.clear();
  return { ...app, pickUp };
}

describe("after a Send", () => {
  it("says it is on its way until the file is picked up", async () => {
    const app = await sent();
    expect(Notice.words()).toEqual([SENT]);
    await after(14_000);
    expect(Notice.words()).toEqual([SENT]);
    app.pickUp();
    await after(500);
    expect(Notice.words()).toEqual([]);
  });

  it("stays on screen until then", async () => {
    await sent();
    expect(Notice.showing()[0].duration).toBe(0);
  });

  it("says at once that the plugin needs the app, and links to it", async () => {
    await sent();
    expect(Notice.words()[0]).toContain("This plugin needs it.");
    expect(Notice.showing()[0].links).toEqual([SITE]);
  });

  it("asks at 15 seconds, with the address as a tagged link", async () => {
    await sent();
    await after(15_000);
    expect(Notice.words()).toEqual([LATE]);
    expect(Notice.showing()[0].duration).toBe(0);
    expect(Notice.showing()[0].links).toEqual([SITE]);
  });

  it("takes the question away when the app picks the file up late", async () => {
    const app = await sent();
    await after(40_000);
    app.pickUp();
    await after(500);
    expect(Notice.words()).toEqual([]);
  });

  it("removes the file itself at 2 minutes, and leaves the question", async () => {
    const app = await sent();
    await after(119_000);
    expect(app.waiting()).toHaveLength(1);
    await after(1_000);
    expect(app.waiting()).toEqual([]);
    await after(5_000);
    expect(Notice.words()).toEqual([LATE]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("asks even when the computer slept past the 2 minutes", async () => {
    const app = await sent();
    vi.setSystemTime(Date.now() + 600_000);
    await after(500);
    expect(app.waiting()).toEqual([]);
    expect(Notice.words()).toEqual([LATE]);
  });

  it("shows one message for the newest Send, and starts the 15 seconds again", async () => {
    const app = await sent();
    await after(10_000);
    await app.send();
    expect(Notice.words()).toEqual([SENT]);
    await after(10_000);
    expect(Notice.words()).toEqual([SENT]);
    await after(5_000);
    expect(Notice.words()).toEqual([LATE]);
  });

  it("says when the file can't be written, and opens nothing", async () => {
    const app = load({ notes: { "A.md": "words" }, open: "A.md" });
    app.adapter.write.mockRejectedValueOnce(new Error("disk full"));
    await app.send();
    expect(Notice.words()).toEqual([NOT_SENT]);
    expect(app.opened).toEqual([]);
    await app.send();
    expect(Notice.words()).toEqual([SENT]);
  });

  it("says so, and still sends the next one, when the link can't be made", async () => {
    const app = load({ notes: { "A.md": "words" }, open: "A.md" });
    const path = app.adapter.getFullPath;
    app.adapter.getFullPath = () => "\uD800";
    await app.send();
    expect(Notice.words()).toEqual([NOT_SENT]);
    app.adapter.getFullPath = path;
    await app.send();
    expect(Notice.words()).toEqual([SENT]);
  });

  it("says so when a note can't be read", async () => {
    const app = load({ notes: { "A.md": "words", "B.md": "" }, open: "A.md" });
    app.plugin.app.vault.cachedRead = async () => Promise.reject(new Error("gone"));
    await app.choose(app.rightClick(["file-menu", app.file("B.md"), "x"]));
    expect(Notice.words()).toEqual([NOT_SENT]);
  });

  it("stops watching when the plugin unloads", async () => {
    const app = await sent();
    app.plugin.unload();
    expect(Notice.words()).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("when there is nothing to send", () => {
  it.each(["", "  \n\n\t\n", "---\ntags: [a]\n---\n\n"])("says so for %j", async (text) => {
    const app = await sent(text);
    expect(Notice.words()).toEqual([NOTHING]);
    expect(app.waiting()).toEqual([]);
    expect(app.opened).toEqual([]);
  });

  it("says so when only properties are selected", async () => {
    const app = load({ notes: { "A.md": "---\na: 1\n---\nbody" }, open: "A.md" });
    app.view.ranges = [[4, 8]];
    await app.send();
    expect(Notice.words()).toEqual([NOTHING]);
    expect(app.waiting()).toEqual([]);
  });

  it("points to Editing view for words selected in Reading view", async () => {
    const app = load({ notes: { "A.md": "words" }, open: "A.md" });
    Object.assign(app.view, { mode: "preview", picked: "words" });
    await app.send();
    expect(Notice.words()).toEqual([SWITCH]);
  });

  it("sends nothing for words selected in a drawn callout, and says how to select them", async () => {
    const app = load({ notes: { "A.md": "> [!note] A callout\n> words" }, open: "A.md" });
    Object.assign(app.view, { ranges: [[3, 3]], picked: "words" });
    await app.send();
    expect(Notice.words()).toEqual([CLICK]);
    await app.choose(app.rightClick(["editor-menu", app.view.editor, app.view]));
    expect(Notice.words()).toEqual([CLICK]);
    expect(app.waiting()).toEqual([]);
  });

  it("keeps one message on screen, and lets an earlier Send carry on", async () => {
    const app = load({ notes: { "A.md": "words", "B.md": "" }, open: "A.md" });
    await app.send();
    await app.choose(app.rightClick(["file-menu", app.file("B.md"), "x"]));
    expect(Notice.words()).toEqual([NOTHING]);
    expect(app.waiting()).toHaveLength(1);
    await after(120_000);
    expect(Notice.words()).toHaveLength(1);
    expect(app.waiting()).toEqual([]);
  });
});

describe("when the plugin loads", () => {
  it("removes hand-over files left behind, and nothing else", async () => {
    const app = load({ stale: [`${FOLDER}/send-0123456789abcdef.json`, `${FOLDER}/data.json`, "send-note.json"] });
    await app.settled();
    expect([...app.adapter.files.keys()]).toEqual([`${FOLDER}/data.json`, "send-note.json"]);
  });
});
