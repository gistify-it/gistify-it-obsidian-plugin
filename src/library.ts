/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// "Open library": open the Bases file of every saved note, or once make it.
// One that exists belongs to the person and is never written to.
import { type App, getAllTags, Notice, type TFile } from "obsidian";
import { withSite } from "./site";

const NAME = "Gistify It library.base";

const BASES_OFF =
  "Your library needs Bases, a part of Obsidian that's turned off. Turn it on in Settings, under Core plugins, then open your library again.";
const noNotes = () =>
  withSite(
    "Your library is empty for now. It shows the notes you make with the Gistify It app on a Mac or Windows computer. Get the app at ",
    ", save a note from it into this vault, then open your library again.",
  );
const NOT_MADE = "Your library couldn't be made. Try again in a moment.";

export const LIBRARY = `filters:
  and:
    - file.hasTag("gistify")
formulas:
  name: if(note.title, note.title, file.basename.replace(/^\\d{4}-\\d{2}-\\d{2} .+? - /, ""))
  about: '[if(note.date, date(note.date).format("D MMM YYYY")), if(note.title, "", file.basename.replace(/^(\\d{4}-\\d{2}-\\d{2} (.+?) - )?.*$/, "$2")), note.channel, note.site].filter(value).join(" · ")'
  picture: if(note.thumbnail, note.thumbnail, file.embeds[0])
properties:
  formula.name:
    displayName: Title
  formula.about:
    displayName: Details
  note.channel:
    displayName: Channel
  note.site:
    displayName: Site
views:
  - type: cards
    name: Newest
    order:
      - formula.name
      - formula.about
    sort:
      - property: note.date
        direction: DESC
    image: formula.picture
    imageAspectRatio: 0.56
  - type: cards
    name: By channel
    filters: note.channel
    groupBy:
      property: note.channel
      direction: ASC
    order:
      - formula.name
      - formula.about
    sort:
      - property: note.date
        direction: DESC
    image: formula.picture
    imageAspectRatio: 0.56
  - type: cards
    name: By site
    filters: note.site
    groupBy:
      property: note.site
      direction: ASC
    order:
      - formula.name
      - formula.about
    sort:
      - property: note.date
        direction: DESC
    image: formula.picture
    imageAspectRatio: 0.56
`;

/** Obsidian has no official way to ask. If this unofficial one goes, Obsidian says it can't open the file. */
function basesOff(app: App): boolean {
  const { viewRegistry } = app as App & { viewRegistry?: { getTypeByExtension?(extension: string): string | undefined } };
  return !!viewRegistry?.getTypeByExtension && !viewRegistry.getTypeByExtension("base");
}

const depth = (file: TFile) => file.path.split("/").length;

/** The one nearest the top of the vault, then the first by path. Most disks allow no second one that differs only by its capitals. */
const existing = (app: App): TFile | undefined =>
  app.vault
    .getFiles()
    .filter((file) => file.name.toLowerCase() === NAME.toLowerCase())
    .sort((a, b) => depth(a) - depth(b) || a.path.localeCompare(b.path))[0];

const hasNotes = (app: App): boolean =>
  app.vault.getMarkdownFiles().some((file) => {
    const cache = app.metadataCache.getFileCache(file);
    return !!cache && !!getAllTags(cache)?.some((tag) => /^#gistify(\/|$)/i.test(tag));
  });

export async function openLibrary(app: App): Promise<void> {
  if (basesOff(app)) return void new Notice(BASES_OFF, 10_000);
  let file = existing(app);
  if (!file) {
    if (!hasNotes(app)) return void new Notice(noNotes(), 20_000);
    try {
      file = await app.vault.create(NAME, LIBRARY);
    } catch {
      return void new Notice(NOT_MADE, 10_000);
    }
  }
  await app.workspace.getLeaf(false).openFile(file);
}
