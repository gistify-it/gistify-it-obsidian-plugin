/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// How a Send gets to the app: one small file in the plugin's folder, and a link
// that names it. The app deleting the file is the only answer it gets.
import { type DataAdapter, type FileSystemAdapter, getFrontMatterInfo, normalizePath, Notice, type Plugin } from "obsidian";

export type Handover =
  | { v: 1; kind: "note" | "passage"; path: string; text: string }
  | { v: 1; kind: "pdf"; path: string }
  | { v: 1; kind: "link"; url: string };

/**
 * The labels the app writes above a reader's words, known exactly as the app knows them. A Comment's must be bold,
 * so a Thought that happens to say "My Comment on" isn't cut short.
 */
const THOUGHT = /^[ \t]*(?:>[ \t]*)+[*_]{0,3}My Thoughts on\b/;
const COMMENT = /^[ \t]*(?:>[ \t]*)+\*\*My Comment on\b/;
const QUOTE = /^[ \t]*(?:>[ \t]*)+/;
/** What ends a quote with no blank line before it, as in the app. */
const NEW_BLOCK = /^ {0,3}(?:#{1,6}\s|[-*+]\s|1[.)]\s|```|~~~|\$\$|<|(?:[-*_][ \t]*){3,}\r?$)/;
/** Whether this line, with no > of its own, is past the quote above it rather than carrying it on. */
const endsQuote = (line: string, above = "") => !QUOTE.test(line) && (NEW_BLOCK.test(line) || !above.replace(QUOTE, "").trim());

const SENT = "On its way to Gistify It. If Obsidian asks, choose Open Link.";
export const NOT_SENT = "This didn't send, and your note hasn't changed. Try again in a moment.";
const NOTHING_YET = "There's nothing to send yet. Write or select some text, then send it again.";
export const SWITCH_TO_EDITING = "To send just this part, switch to Editing view, select it again, then send it.";
export const CLICK_IT_FIRST = "To send just this part, click it once, select the words again, then send it.";
const SITE = "https://gistify-it.ai/?utm_source=obsidian&utm_medium=plugin&utm_campaign=obsidian-plugin";

const notYet = () =>
  createFragment((words) => {
    words.appendText(
      "Not in Gistify It yet? If Obsidian is still asking, choose Open Link. If the app is open, look there first. Otherwise, send it again. To get or update the app, go to ",
    );
    words.createEl("a", { text: "gistify-it.ai", href: SITE, attr: { target: "_blank", rel: "noopener" } });
    words.appendText(".");
  });

export function webLink(text: string): string | null {
  const link = text.trim();
  return /^https?:\/\/\S+$/i.test(link) && URL.canParse(link) ? link : null;
}

/**
 * The selected words. Picked from inside a Thought, they go with its label and
 * stay one quote, so the app can tell they are a Thought and leave them out.
 */
export function passage(content: string, from: number, to: number): string {
  const lines = content.split("\n");
  const first = content.slice(0, from).split("\n").length - 1;
  const lineStart = content.lastIndexOf("\n", from - 1) + 1;
  const selected = content.slice(from, to);
  for (let i = first; i >= 0 && lines[i].trim(); i--) {
    if (COMMENT.test(lines[i]) || endsQuote(lines[i], lines[i - 1])) return selected;
    if (!THOUGHT.test(lines[i])) continue;
    const whole = content.slice(lineStart, to);
    if (i === first) return whole;
    const quote = QUOTE.exec(lines[first])?.[0];
    if (from - lineStart <= (quote?.length ?? 0)) return `${lines[i]}\n${whole}`;
    return `${lines[i]}\n${quote ?? QUOTE.exec(lines[i])![0]}${selected}`;
  }
  return selected;
}

export function noteHandover(path: string, content: string): Handover | null {
  const text = content.slice(getFrontMatterInfo(content).contentStart);
  return text.trim() ? { v: 1, kind: "note", path, text } : null;
}

/** What Editing view sends: the selected words, or the whole note when there are none. */
export function selectionHandover(path: string, content: string, ranges: [number, number][]): Handover | null {
  const picked = ranges.filter(([from, to]) => content.slice(from, to).trim()).sort(([a], [b]) => a - b);
  if (picked.length === 0) return noteHandover(path, content);
  const body = getFrontMatterInfo(content).contentStart;
  const kept = picked
    .map(([from, to]) => [Math.max(from, body), to])
    .filter(([from, to]) => content.slice(from, to).trim());
  if (kept.length === 0) return null;
  const link = kept.length === 1 ? webLink(content.slice(...(kept[0] as [number, number]))) : null;
  if (link) return { v: 1, kind: "link", url: link };
  return { v: 1, kind: "passage", path, text: kept.map(([from, to]) => passage(content, from, to)).join("\n\n") };
}

const folderOf = (plugin: Plugin) => normalizePath(`${plugin.app.vault.configDir}/plugins/${plugin.manifest.id}`);

export async function clearHandovers(plugin: Plugin): Promise<void> {
  const adapter: DataAdapter = plugin.app.vault.adapter;
  const { files } = await adapter.list(folderOf(plugin));
  const old = files.filter((path) => /\/send-[^/]*\.json$/.test(path));
  // Gone already, or held open by the app that is taking it: either way there is nothing to do.
  await Promise.all(old.map((path) => adapter.remove(path).catch(() => {})));
}

export class Sender {
  private queue = Promise.resolve();
  private timer?: number;
  private notice?: Notice;

  constructor(
    private plugin: Plugin,
    private adapter: FileSystemAdapter,
  ) {}

  /** One message at a time. It stays for 10 seconds, or with 0 until it is hidden. */
  say(message: string | DocumentFragment, duration = 10_000): Notice {
    this.notice?.hide();
    return (this.notice = new Notice(message, duration));
  }

  /** One at a time, so a second Send always clears the first one's file. */
  send(handover: Handover | null): Promise<void> {
    if (!handover) {
      this.say(NOTHING_YET);
      return Promise.resolve();
    }
    return (this.queue = this.queue.then(() => this.deliver(handover)));
  }

  stop(): void {
    this.unwatch();
    this.notice?.hide();
  }

  private unwatch(): void {
    window.clearInterval(this.timer);
    this.timer = undefined;
  }

  private async deliver(handover: Handover): Promise<void> {
    this.stop();
    const name = Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const file = `${folderOf(this.plugin)}/send-${name}.json`;
    let link: string;
    try {
      await clearHandovers(this.plugin);
      await this.adapter.write(file, JSON.stringify(handover));
      link = `gistify://send?file=${encodeURIComponent(this.adapter.getFullPath(file))}`;
    } catch {
      this.say(NOT_SENT);
      return;
    }
    const sent = this.say(SENT, 0);
    window.open(link);
    this.watch(file, sent);
  }

  /** The file going is the only answer. Time is read from the clock: a hidden window's timers run late. */
  private watch(file: string, sent: Notice): void {
    const since = Date.now();
    let message = sent;
    const timer = window.setInterval(async () => {
      const there = await this.adapter.exists(file);
      if (timer !== this.timer) return;
      const waited = Date.now() - since;
      if (!there) {
        this.unwatch();
        message.hide();
        return;
      }
      if (waited >= 15_000 && message === sent) message = this.say(notYet(), 0);
      if (waited >= 120_000) {
        this.unwatch();
        // The app may be taking it this very moment.
        await this.adapter.remove(file).catch(() => {});
      }
    }, 500);
    this.timer = this.plugin.registerInterval(timer);
  }
}
