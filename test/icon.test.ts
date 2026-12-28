/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { beforeEach, expect, it, vi } from "vitest";
import { load } from "./app";
import { icons } from "./obsidian";

beforeEach(() => void vi.useFakeTimers());

it("shows Gistify It's own mark beside Send, in the menu and the command", () => {
  const app = load({ notes: { "A.md": "words" }, open: "A.md" });
  const menu = app.rightClick(["file-menu", app.file("A.md")]);
  expect(menu.items.map(({ title, icon }) => [title, icon])).toEqual([["Send to Gistify It", "gistify-it"]]);
  expect(app.command("send")?.icon).toBe("gistify-it");
});

it("draws the funnel in the theme's colour, and keeps the block orange", () => {
  load();
  expect(icons.get("gistify-it")).toMatch(/<path [^>]*stroke="currentColor".*<rect [^>]*fill="#ff7436"/);
});
