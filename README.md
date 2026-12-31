![Gistify It](images/banner.png)

# Gistify It for Obsidian

**This is a companion plugin for the Gistify It desktop app. It doesn't work on its own: you need the app, on a Mac or a Windows computer, and an account.**

[Get the app at gistify-it.ai](https://gistify-it.ai/?utm_source=obsidian&utm_medium=plugin&utm_campaign=obsidian-plugin). It's free to start, and you don't need an AI key.

**What is Gistify It?** A desktop app that uses AI to turn notes, PDFs, articles and YouTube videos into clear summaries and structured notes.

**What does this plugin add?** A way to send things to the app without leaving Obsidian. Right-click a note, a PDF or a link and choose **Send to Gistify It**. The app opens with it filled in, and you make the new note there. Save it to your vault, and it links back to the note you started from. Your original is never changed.

![Right-clicking a rough note in Obsidian and choosing Send to Gistify It](images/send.jpg)

## Set it up

The app comes first, then the plugin.

1. **Get the app.** Download [Gistify It](https://gistify-it.ai/?utm_source=obsidian&utm_medium=plugin&utm_campaign=obsidian-plugin) onto the same computer as Obsidian, install it, open it and sign in. If you're new, signing in makes your account. If you already have the app, check it's version 1.1.0 or later.
2. **Add the plugin.** In Obsidian, open Settings, then Community plugins, and choose Browse. Search for "Gistify It", then choose Install and Enable.
3. **Try it.** Right-click a note in Obsidian and choose **Send to Gistify It**.

## How to use it

- **Send:** right-click a note, a PDF, a web link or, in Editing view, the text of a note, and choose **Send to Gistify It**. To send just a part, select it first. Or use the Gistify It button in Obsidian's left bar, or run **Gistify It: Send to app** from the command list. Sending works only in Obsidian on a Mac or a Windows computer.
- **The first time,** Obsidian asks before it opens the app: choose Open Link. Tick **Always open gistify:// links** and it won't ask again.
- **Then, in the app,** pick the kind of note you want, press Run, read it, and save it to your vault. Nothing runs or saves by itself.
- **Library:** use the same button, or run **Gistify It: Open library**, to see your saved Gistify It notes as cards. The library also opens on a phone, but making notes always needs the app on a computer. The library needs Bases, under Core plugins. The library file is yours to change.

No left bar? Turn on Show ribbon in Obsidian's Settings, under Interface. Every step, with pictures, is in [our help page](https://gistify-it.ai/help/send-from-obsidian/?utm_source=obsidian&utm_medium=plugin&utm_campaign=obsidian-plugin).

![The Gistify It library in Obsidian, with saved notes shown as cards](images/library.jpg)

## What you need, and what it reads

- You need the Gistify It app on a Mac or a Windows computer, and an account. It's free to start, with paid plans if you want more.
- To send, the plugin reads only what you choose, when you choose it, and looks just above it for the label of a Thought (your own private words, added to a note in the app), so the app can leave your Thoughts out. It hands what you chose, and where the note is on your computer, to the app. When you press Run, the app sends the words to the AI, but never where the note is. A link is looked up as soon as it reaches the app, as when you paste one there.
- When you send something from Obsidian, it sits in a small file in your vault until the app picks it up, usually within seconds. If the app can't, the file is removed after about 2 minutes, or when Obsidian next opens. If you sync your vault or keep version history, a copy may stay there.
- Opening your library looks through the vault for notes Gistify It has made, and sends none of them anywhere. Video pictures load from YouTube.
- The plugin never signs in, contacts a server or counts what you do. The app counts that something came from Obsidian and what kind it was, never what it said. You can turn that off in the app's Settings. Links here to our website say that you came from the plugin. Its [privacy page](https://gistify-it.ai/privacy?utm_source=obsidian&utm_medium=plugin&utm_campaign=obsidian-plugin) says what it keeps.
- Your original note is never changed.
- The plugin's code is here for anyone to read. The Gistify It app's code isn't public.

## Help make it better

Found a problem, got an idea, or want to send a change? [Start here](CONTRIBUTING.md).

## Licence

The code is open source under the [Mozilla Public License 2.0](LICENSE). You can use it, change it and share it. If you pass on a changed version, share the files you changed under the same licence.

The Gistify It name, logo and pictures aren't part of that: see [the name and logo](CONTRIBUTING.md#the-name-and-logo).
