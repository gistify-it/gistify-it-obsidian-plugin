/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

const SITE = "https://gistify-it.ai/?utm_source=obsidian&utm_medium=plugin&utm_campaign=obsidian-plugin";

/** A message with the address of the app as a link between its two parts. */
export const withSite = (before: string, after: string): DocumentFragment =>
  createFragment((words) => {
    words.appendText(before);
    words.createEl("a", { text: "gistify-it.ai", href: SITE, attr: { target: "_blank", rel: "noopener" } });
    words.appendText(after);
  });
