/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { addIcon, type Editor, FileSystemAdapter, MarkdownView, Menu, Platform, Plugin, TFile } from "obsidian";
import {
  clearHandovers,
  CLICK_IT_FIRST,
  NOT_SENT,
  noteHandover,
  selectionHandover,
  Sender,
  SWITCH_TO_EDITING,
  webLink,
} from "./handover";
import { openLibrary } from "./library";
import { MARK } from "./mark";

type Send = () => unknown;

const kindOf = (file: TFile) => file.extension.toLowerCase();
const sendable = (file: TFile) => ["md", "pdf"].includes(kindOf(file));

export default class GistifyIt extends Plugin {
  onload(): void {
    addIcon("gistify-it", MARK);
    const library = () => void openLibrary(this.app);
    this.addCommand({ id: "open-library", name: "Open library", icon: "library", callback: library });
    // A folder that can't be listed holds nothing this can clear, and a Send says if it can't write there.
    clearHandovers(this).catch(() => {});
    const adapter = this.app.vault.adapter;
    // Sending needs the desktop app. `isMacOS` alone is also true on an iPhone.
    if (adapter instanceof FileSystemAdapter && Platform.isDesktopApp && (Platform.isMacOS || Platform.isWin)) {
      this.addSend(new Sender(this, adapter), library);
    } else {
      this.addRibbonIcon("gistify-it", "Open Gistify It library", library);
    }
  }

  private addSend(sender: Sender, library: () => void): void {
    this.register(() => sender.stop());

    /** What to do with a note in Editing view, settled now: choosing from a menu can clear what was selected. */
    const editing = (editor: Editor, file: TFile, view: unknown): Send => {
      const ranges = editor.listSelections().map(({ anchor, head }): [number, number] => {
        const [a, b] = [editor.posToOffset(anchor), editor.posToOffset(head)];
        return [Math.min(a, b), Math.max(a, b)];
      });
      // Words picked in a drawn callout aren't a selection to the editor, and the whole note is more than was picked.
      const drawn = view instanceof MarkdownView && hasPickedWords(view, view.contentEl.querySelector(".cm-content"));
      if (drawn && ranges.every(([from, to]) => from === to)) return () => sender.say(CLICK_IT_FIRST);
      return () => sender.send(selectionHandover(file.path, editor.getValue(), ranges));
    };

    const whole = async (file: TFile) => {
      if (kindOf(file) === "pdf") return sender.send({ v: 1, kind: "pdf", path: file.path });
      // An open note's words are on screen, unsaved typing included.
      const view = this.app.workspace
        .getLeavesOfType("markdown")
        .map((leaf) => leaf.view)
        .find((v): v is MarkdownView => v instanceof MarkdownView && v.file?.path === file.path);
      let content: string;
      try {
        content = view ? view.getViewData() : await this.app.vault.cachedRead(file);
      } catch {
        return sender.say(NOT_SENT);
      }
      return sender.send(noteHandover(file.path, content));
    };

    /** What is in front, if it can be sent: what a menu calls it, and what sending it does. */
    const inFront = (): { title: string; send: Send } | null => {
      const { workspace } = this.app;
      const active = workspace.getActiveViewOfType(MarkdownView);
      const file = active?.file ?? workspace.getActiveFile();
      if (!file || !sendable(file)) return null;
      // With a side pane in focus, such as the outline, the note in front still holds what was selected.
      const front = active ?? workspace.getMostRecentLeaf()?.view;
      const title = kindOf(file) === "pdf" ? "Send this PDF" : "Send this note";
      if (!(front instanceof MarkdownView) || front.file !== file) return { title, send: () => whole(file) };
      const reading = front.getMode() === "preview";
      const drawn = hasPickedWords(front, reading ? front.previewMode.containerEl : front.contentEl.querySelector(".cm-content"));
      const picked = drawn || (!reading && front.editor.somethingSelected());
      return {
        title: picked ? "Send selected text" : title,
        send: !reading
          ? editing(front.editor, file, front)
          : drawn
            ? () => sender.say(SWITCH_TO_EDITING)
            : () => sender.send(noteHandover(file.path, front.getViewData())),
      };
    };

    this.addCommand({
      id: "send",
      name: "Send to app",
      icon: "gistify-it",
      checkCallback: (checking) => {
        const front = inFront();
        if (front && !checking) void front.send();
        return !!front;
      },
    });

    // A Mac draws right-click menus with words alone, so this is where the mark is always seen.
    this.addRibbonIcon("gistify-it", "Gistify It", (event) => {
      const front = inFront();
      new Menu()
        .addItem((item) =>
          item
            .setTitle(front?.title ?? "Send this note")
            .setIcon("gistify-it")
            .setDisabled(!front)
            .onClick(() => void front?.send()),
        )
        .addItem((item) => item.setTitle("Open library").setIcon("library").onClick(library))
        .showAtMouseEvent(event);
    });

    // A right-click on a link in a note opens two menus at once: one Send, and the link's wins.
    const rows = new WeakMap<Menu, Send>();
    const offer = (menu: Menu, send: Send, fromText = false) => {
      const offered = rows.has(menu);
      if (!offered || !fromText) rows.set(menu, send);
      if (offered) return;
      menu.addItem((item) =>
        item
          .setTitle("Send to Gistify It")
          .setIcon("gistify-it")
          .onClick(() => rows.get(menu)!()),
      );
    };

    // On a Mac a right-click selects the word under it. The person chose only what was selected before the click.
    let chosen = () => true;
    const remember = (doc: Document) => {
      const selected = () => doc.getSelection()?.toString() ?? "";
      const pressed = ({ button, ctrlKey }: MouseEvent) => {
        chosen = () => true;
        if (button !== 2 && !ctrlKey) return;
        const before = selected();
        chosen = () => selected() === before;
      };
      this.registerDomEvent(doc, "mousedown", pressed, true);
      this.registerDomEvent(doc, "keydown", () => (chosen = () => true), true);
    };
    remember(this.app.workspace.containerEl.doc);
    this.registerEvent(this.app.workspace.on("window-open", (_, { document }) => remember(document)));

    this.registerEvent(
      this.app.workspace.on("editor-menu", (menu, editor, view) => {
        const { file } = view;
        if (!file || kindOf(file) !== "md") return;
        const send = chosen()
          ? () => editing(editor, file, view)()
          : () => sender.send(noteHandover(file.path, editor.getValue()));
        offer(menu, send, true);
      }),
    );
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (file instanceof TFile && sendable(file)) offer(menu, () => whole(file));
      }),
    );
    this.registerEvent(
      this.app.workspace.on("url-menu", (menu, url) => {
        const link = webLink(url);
        if (link) offer(menu, () => sender.send({ v: 1, kind: "link", url: link }));
      }),
    );
  }
}

/** Words selected where Obsidian has drawn them, so the marks that show a Thought are gone. */
function hasPickedWords(view: MarkdownView, drawnIn: Node | null): boolean {
  const selection = view.containerEl.win.getSelection();
  return !!selection?.toString().trim() && !!drawnIn?.contains(selection.anchorNode);
}
