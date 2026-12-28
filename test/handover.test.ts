/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import link from "./fixtures/link.json";
import note from "./fixtures/note.json";
import passage from "./fixtures/passage.json";
import pdf from "./fixtures/pdf.json";
import { FOLDER, load } from "./app";
import { Platform } from "./obsidian";

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(Platform, { isDesktopApp: true, isMacOS: true, isWin: false });
});
afterEach(() => vi.useRealTimers());

const LABEL = '> **My Thoughts on "We agreed to ship in March." (3 Dec 2026):**';
const KICKOFF = `---
tags:
  - meeting
---
${LABEL}
> This is too soon for a team this size.
> I'd ask for April.

The budget is fixed until June.

> **My Comment on "The budget is fixed" (3 Dec 2026):**
> Say what happens after June.
`;

/** Where `from` starts and `to` ends, as an editor selection. */
function between(text: string, from: string, to = from): [number, number] {
  return [text.indexOf(from), text.indexOf(to, text.indexOf(from)) + to.length];
}

/** The command in Editing view, with these words selected. */
async function sendSelected(text: string, from: string, to?: string) {
  const app = load({ notes: { "Meetings/Kickoff.md": text }, open: "Meetings/Kickoff.md" });
  app.view.ranges = [between(text, from, to)];
  await app.send();
  return app.sent()[0];
}

const words = async (text: string, from: string, to?: string) => (await sendSelected(text, from, to)).text;

describe("each kind is the file the app expects", () => {
  it("a note, with its properties left out", async () => {
    const app = load({ notes: { [note.path]: `---\ntitle: x\n---\n${note.text}` }, open: note.path });
    await app.send();
    expect(app.sent()).toEqual([note]);
  });

  it("a passage from partway through a Thought, running past it", async () => {
    expect(await sendSelected(KICKOFF, "too soon", "Say what happens after June.")).toEqual(passage);
  });

  it("a PDF", async () => {
    const app = load({ notes: { [pdf.path]: "" }, open: pdf.path });
    await app.send();
    expect(app.sent()).toEqual([pdf]);
  });

  it("a link", async () => {
    const app = load();
    await app.choose(app.rightClick(["url-menu", link.url]));
    expect(app.sent()).toEqual([link]);
  });
});

describe("the file and the link", () => {
  it("writes a new file in the plugin's folder and opens a link that holds only its path", async () => {
    const app = load({ notes: { "A note.md": "words" }, open: "A note.md" });
    await app.send();
    const [[path]] = app.waiting();
    expect(path).toMatch(new RegExp(`^${FOLDER}/send-[0-9a-f]{16}\\.json$`));
    expect(app.opened).toEqual([`gistify://send?file=${encodeURIComponent(`/Users/me/My Vault/${path}`)}`]);
  });

  it("removes an earlier hand-over file first, and nothing else", async () => {
    const app = load({ notes: { "A.md": "words" }, open: "A.md" });
    app.adapter.files.set(`${FOLDER}/send-0000000000000000.json`, "{}");
    app.adapter.files.set(`${FOLDER}/manifest.json`, "{}");
    await app.send();
    expect(app.waiting()).toHaveLength(1);
    expect(app.sent()[0].text).toBe("words");
    expect(app.adapter.files.has(`${FOLDER}/manifest.json`)).toBe(true);
  });

  it("leaves one file when two Sends come at once", async () => {
    const app = load({ notes: { "A.md": "words" }, open: "A.md" });
    app.command("send")!.checkCallback!(false);
    app.command("send")!.checkCallback!(false);
    await app.settled();
    expect(app.waiting()).toHaveLength(1);
    expect(app.opened).toHaveLength(2);
  });
});

describe("the command", () => {
  it("takes unsaved typing", async () => {
    const app = load({ notes: { "A.md": "saved" }, open: "A.md", typed: "saved and still typing" });
    await app.send();
    expect(app.sent()[0].text).toBe("saved and still typing");
  });

  it("sends the whole note when nothing is selected, even with the cursor on a link", async () => {
    const app = load({ notes: { "A.md": "see https://example.com now" }, open: "A.md" });
    app.view.ranges = [[10, 10]];
    await app.send();
    expect(app.sent()[0]).toMatchObject({ kind: "note", text: "see https://example.com now" });
  });

  it("sends a note that is only a link as a note", async () => {
    const app = load({ notes: { "A.md": "https://example.com/page\n" }, open: "A.md" });
    await app.send();
    expect(app.sent()[0].kind).toBe("note");
  });

  it("sends a selection that is exactly one web link as that link, inside a Thought too", async () => {
    const text = `${LABEL}\n> https://example.com/a\n`;
    expect(await sendSelected(text, "https://example.com/a")).toEqual({ v: 1, kind: "link", url: "https://example.com/a" });
  });

  it("sends two links as a passage", async () => {
    const text = "https://a.example\nhttps://b.example";
    expect((await sendSelected(text, text)).kind).toBe("passage");
  });

  it("never sends the properties, even when they are selected", async () => {
    expect(await words(KICKOFF, KICKOFF, "for April.")).toBe(`${LABEL}\n> This is too soon for a team this size.\n> I'd ask for April.`);
  });

  it("takes every selection when there are several", async () => {
    const app = load({ notes: { "A.md": "one two three" }, open: "A.md" });
    app.view.ranges = [[8, 13], [0, 3]];
    await app.send();
    expect(app.sent()[0]).toMatchObject({ kind: "passage", text: "one\n\nthree" });
  });

  it("takes a note that is in front but not in focus from the screen", async () => {
    const app = load({ notes: { "A.md": "saved" }, open: "A.md", typed: "on screen" });
    app.plugin.app.workspace.getActiveViewOfType = () => null;
    await app.send();
    expect(app.sent()[0]).toMatchObject({ kind: "note", text: "on screen" });
  });

  it("takes the words selected in it, too", async () => {
    const app = load({ notes: { "A.md": "one two three" }, open: "A.md" });
    app.plugin.app.workspace.getActiveViewOfType = () => null;
    app.view.ranges = [[4, 7]];
    await app.send();
    expect(app.sent()[0]).toMatchObject({ kind: "passage", text: "two" });
  });

  it("takes a PDF in focus, not the note beside it", async () => {
    const app = load({ notes: { "A.md": "one two three", "B.pdf": "" }, open: "A.md" });
    Object.assign(app.plugin.app.workspace, { getActiveViewOfType: () => null, getActiveFile: () => app.file("B.pdf") });
    app.view.ranges = [[4, 7]];
    await app.send();
    expect(app.sent()[0]).toMatchObject({ kind: "pdf", path: "B.pdf" });
  });

  it("sends nothing from Reading view with words selected", async () => {
    const app = load({ notes: { "A.md": "words" }, open: "A.md" });
    Object.assign(app.view, { mode: "preview", picked: "words" });
    await app.send();
    expect(app.waiting()).toEqual([]);
    expect(app.opened).toEqual([]);
  });

  it("sends the whole note from Reading view with nothing selected", async () => {
    const app = load({ notes: { "A.md": "words" }, open: "A.md" });
    app.view.mode = "preview";
    app.view.ranges = [[0, 2]];
    await app.send();
    expect(app.sent()[0]).toMatchObject({ kind: "note", text: "words" });
  });

  it("is offered for a note or a PDF only", () => {
    expect(load({ notes: { "a.png": "" }, open: "a.png" }).offered()).toBe(false);
    expect(load({ notes: { "a.canvas": "" }, open: "a.canvas" }).offered()).toBe(false);
    expect(load().offered()).toBe(false);
  });
});

describe("the label of a Thought", () => {
  it("goes above a selection within one line of it", async () => {
    expect(await words(KICKOFF, "too soon", "team")).toBe(`${LABEL}\n> too soon for a team`);
  });

  it("goes above a selection that starts at a later line", async () => {
    expect(await words(KICKOFF, "> I'd", "April.")).toBe(`${LABEL}\n> I'd ask for April.`);
    expect(await words(KICKOFF, "I'd", "April.")).toBe(`${LABEL}\n> I'd ask for April.`);
  });

  it("goes above a line with no > of its own, which stays in the quote", async () => {
    const text = `${LABEL}\n> first\nstill my thought`;
    expect(await words(text, "my thought")).toBe(`${LABEL}\n> my thought`);
    expect(await words(text, "still my thought")).toBe(`${LABEL}\nstill my thought`);
  });

  it("is found past an empty quoted line, indented, unbolded or deeper in the quote", async () => {
    for (const [label, mark] of [[LABEL, "> "], ['  > My Thoughts on "x"', "  > "], ['> > **My Thoughts on this', "> > "]]) {
      const text = `- item\n\n${label}\n${mark}one\n${mark.trimEnd()}\n${mark}two words`;
      expect(await words(text, "words")).toBe(`${label}\n${mark}words`);
    }
  });

  it("stands whole when the selection starts partway into it", async () => {
    expect(await words(KICKOFF, "March.", "for April.")).toBe(`${LABEL}\n> This is too soon for a team this size.\n> I'd ask for April.`);
  });

  it("is not repeated when the selection starts with it", async () => {
    expect(await words(KICKOFF, LABEL, "This is")).toBe(`${LABEL}\n> This is`);
  });

  it("knows a Thought's label as the app does, and isn't fooled by the reader's own words", async () => {
    const own = `${LABEL}\n> My Comment on this is private\n> and so is this`;
    expect(await words(own, "so is this")).toBe(`${LABEL}\n> so is this`);
    expect(await words("> *My Thoughts on* it:\n> private words", "words")).toBe("> *My Thoughts on* it:\n> words");
  });

  it("adds nothing once the quote has ended, with no blank line after it", async () => {
    for (const next of ["## Next\nShip the words", "- Ship the words", "---\nShip the words", ">\nShip the words"]) {
      expect(await words(`${LABEL}\n> mine\n${next}`, "words")).toBe("words");
    }
  });

  it("adds nothing inside a Comment, a plain quote or ordinary text", async () => {
    expect(await words(KICKOFF, "happens")).toBe("happens");
    expect(await words("> a plain quote", "plain")).toBe("plain");
    expect(await words(KICKOFF, "budget")).toBe("budget");
    expect(await words(`${LABEL}\n> x\n> **My Comment on "y":**\n> z words`, "words")).toBe("words");
  });
});

describe("the right-click menus", () => {
  it("in a note's text act as the command in Editing view", async () => {
    const app = load({ notes: { "A.md": "one two" }, open: "A.md" });
    app.view.ranges = [[4, 7]];
    const menu = app.rightClick(["editor-menu", app.view.editor, app.view]);
    expect(menu.items.map((i) => i.title)).toEqual(["Send to Gistify It"]);
    await app.choose(menu);
    expect(app.sent()[0]).toMatchObject({ kind: "passage", text: "two" });
  });

  describe("on a Mac, where the click itself selects the word under it", () => {
    type App = ReturnType<typeof load>;
    type Selected = { ranges?: [number, number][]; picked?: string };
    const RIGHT = { button: 2 };
    const ONE: Selected = { ranges: [[0, 3]], picked: "one" };
    const TWO: Selected = { ranges: [[4, 7]], picked: "two" };
    const WHOLE = { kind: "note", text: "one two" };
    const clicked = async (press: (app: App) => void, before: Selected, after: Selected) => {
      const app = load({ notes: { "A.md": "one two" }, open: "A.md" });
      Object.assign(app.view, before);
      press(app);
      Object.assign(app.view, after);
      await app.choose(app.rightClick(["editor-menu", app.view.editor, app.view]));
      return app.sent()[0];
    };

    it("sends the whole note when nothing was selected before it", async () => {
      expect(await clicked((app) => app.press(RIGHT), {}, TWO)).toMatchObject(WHOLE);
      expect(await clicked((app) => app.press({ button: 0, ctrlKey: true }), {}, TWO)).toMatchObject(WHOLE);
      expect(await clicked((app) => app.press(RIGHT, app.popOut()), {}, TWO)).toMatchObject(WHOLE);
    });

    it("sends the whole note when the click moved off what was selected", async () => {
      expect(await clicked((app) => app.press(RIGHT), ONE, TWO)).toMatchObject(WHOLE);
    });

    it("sends the whole note from a word in a drawn callout", async () => {
      expect(await clicked((app) => app.press(RIGHT), {}, { picked: "two" })).toMatchObject(WHOLE);
    });

    it("sends only the words that were selected before it", async () => {
      expect(await clicked((app) => app.press(RIGHT), TWO, TWO)).toMatchObject({ kind: "passage", text: "two" });
    });

    it("leaves what is selected unread by any other click", () => {
      const app = load({ notes: { "A.md": "one two" }, open: "A.md" });
      const read = vi.fn(() => "two");
      Object.defineProperty(app.view, "picked", { get: read });
      app.press({ button: 0 });
      expect(read).not.toHaveBeenCalled();
      app.press(RIGHT);
      expect(read).toHaveBeenCalledOnce();
    });

    it("forgets an earlier right-click once words are selected with the mouse or the keyboard", async () => {
      const mouse = (app: App) => (app.press(RIGHT), app.press({ button: 0 }));
      const keys = (app: App) => (app.press(RIGHT), app.type());
      expect(await clicked(mouse, {}, TWO)).toMatchObject({ kind: "passage", text: "two" });
      expect(await clicked(keys, {}, TWO)).toMatchObject({ kind: "passage", text: "two" });
    });
  });

  it("on a note or PDF send the whole of it, open or not", async () => {
    const app = load({ notes: { "A.md": "open", "B.md": "---\na: 1\n---\nclosed", "c.PDF": "" }, open: "A.md" });
    app.view.ranges = [[0, 2]];
    await app.choose(app.rightClick(["file-menu", app.file("B.md"), "file-explorer-context-menu"]));
    expect(app.sent()).toEqual([{ v: 1, kind: "note", path: "B.md", text: "closed" }]);
    await app.choose(app.rightClick(["file-menu", app.file("A.md"), "tab-header"]));
    expect(app.sent()).toEqual([{ v: 1, kind: "note", path: "A.md", text: "open" }]);
    await app.choose(app.rightClick(["file-menu", app.file("c.PDF"), "link-context-menu"]));
    expect(app.sent()).toEqual([{ v: 1, kind: "pdf", path: "c.PDF" }]);
  });

  it("offer nothing for images, folders or links that are not on the web", () => {
    const app = load({ notes: { "a.png": "" } });
    expect(app.rightClick(["file-menu", app.file("a.png"), "x"]).items).toEqual([]);
    expect(app.rightClick(["file-menu", { path: "Folder", name: "Folder" }, "x"]).items).toEqual([]);
    expect(app.rightClick(["url-menu", "mailto:a@example.com"]).items).toEqual([]);
    expect(app.rightClick(["url-menu", "obsidian://open"]).items).toEqual([]);
  });

  it("offer one Send when a click opens two, and the link's row wins in either order", async () => {
    const app = load({ notes: { "A.md": "words", "B.md": "the linked note" }, open: "A.md" });
    const editor: [string, ...unknown[]] = ["editor-menu", app.view.editor, app.view];
    const url: [string, ...unknown[]] = ["url-menu", "https://example.com/x"];
    for (const menu of [app.rightClick(url, editor), app.rightClick(editor, url)]) {
      expect(menu.items).toHaveLength(1);
      await app.choose(menu);
      expect(app.sent()).toEqual([{ v: 1, kind: "link", url: "https://example.com/x" }]);
    }
    const linked = app.rightClick(["file-menu", app.file("B.md"), "link-context-menu"], editor);
    expect(linked.items).toHaveLength(1);
    await app.choose(linked);
    expect(app.sent()[0].path).toBe("B.md");
  });
});

describe("where Send shows", () => {
  it.each([
    ["a phone", { isDesktopApp: false, isMacOS: true, isWin: false }],
    ["Linux", { isDesktopApp: true, isMacOS: false, isWin: false }],
  ])("not on %s", (_, platform) => {
    Object.assign(Platform, platform);
    const app = load({ notes: { "A.md": "words" }, open: "A.md" });
    expect(app.command("send")).toBeUndefined();
    expect(app.rightClick(["url-menu", "https://example.com"]).items).toEqual([]);
  });

  it("on Windows", () => {
    Object.assign(Platform, { isMacOS: false, isWin: true });
    expect(load({ notes: { "A.md": "words" }, open: "A.md" }).offered()).toBe(true);
  });

  it("names its command without the plugin's name, with no hotkey", () => {
    const send = load().command("send")!;
    expect(send.name).toBe("Send to app");
    expect(send.hotkeys).toBeUndefined();
  });
});
