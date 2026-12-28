/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { openLibrary } from "../src/library";
import { load } from "./app";
import { type Menu, Notice, Platform } from "./obsidian";

vi.mock("../src/library", () => ({ openLibrary: vi.fn(async () => {}) }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(openLibrary).mockClear();
});
afterEach(() => void Object.assign(Platform, { isDesktopApp: true, isMacOS: true }));

const words = (menu: Menu | null) => menu?.items.map(({ title, disabled }) => (disabled ? `(${title})` : title));
const NOTE = { notes: { "A.md": "one two" }, open: "A.md" };

it("offers both things the plugin does", async () => {
  const app = load(NOTE);
  expect(app.plugin.ribbon.map(({ icon, title }) => [icon, title])).toEqual([["gistify-it", "Gistify It"]]);
  const menu = app.button()!;
  expect(words(menu)).toEqual(["Send this note", "Open library"]);
  await app.choose(menu);
  expect(app.sent()).toEqual([{ v: 1, kind: "note", path: "A.md", text: "one two" }]);
  expect(openLibrary).not.toHaveBeenCalled();
  await app.choose(app.button()!, 1);
  expect(openLibrary).toHaveBeenCalledTimes(1);
});

it("sends only the words selected, and says so", async () => {
  const app = load(NOTE);
  app.view.ranges = [[0, 3]];
  const menu = app.button()!;
  expect(words(menu)).toEqual(["Send selected text", "Open library"]);
  await app.choose(menu);
  expect(app.sent()).toMatchObject([{ kind: "passage", text: "one" }]);
});

it.each(["preview", "source"] as const)("never sends the whole note when words Obsidian has drawn were selected (%s)", async (mode) => {
  const app = load(NOTE);
  Object.assign(app.view, { mode, picked: "two" });
  const menu = app.button()!;
  expect(words(menu)![0]).toBe("Send selected text");
  // Choosing from a menu can clear what was selected on the page.
  app.view.picked = "";
  await app.choose(menu);
  expect(app.sent()).toEqual([]);
  expect(Notice.words()[0]).toMatch(/^To send just this part/);
});

it("names a PDF as one", async () => {
  const app = load({ notes: { "Report.pdf": "" }, open: "Report.pdf" });
  const menu = app.button()!;
  expect(words(menu)).toEqual(["Send this PDF", "Open library"]);
  await app.choose(menu);
  expect(app.sent()).toEqual([{ v: 1, kind: "pdf", path: "Report.pdf" }]);
});

it("still opens the library when nothing in front can be sent", async () => {
  const app = load({ notes: { "Plan.canvas": "" }, open: "Plan.canvas" });
  expect(words(app.button())).toEqual(["(Send this note)", "Open library"]);
});

it("opens the library straight away where sending can't work, such as a phone", () => {
  Object.assign(Platform, { isDesktopApp: false, isMacOS: false });
  const app = load(NOTE);
  expect(app.plugin.ribbon.map(({ title }) => title)).toEqual(["Open Gistify It library"]);
  expect(app.button()).toBeNull();
  expect(openLibrary).toHaveBeenCalledTimes(1);
});
