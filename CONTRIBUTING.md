# Help make this plugin better

Ideas, fixes and improvements are welcome. Baker, who makes Gistify It, reads them and decides what goes in. Please be kind to each other here.

## Got an idea, or found a problem?

[Open an issue](../../issues/new/choose) and pick the one that fits. You don't need to write code. Anyone can read it, so leave out anything private from your notes, and check your pictures too.

Found a security problem? Don't open an issue: [tell us privately](.github/SECURITY.md).

## Sending a change

For anything bigger than a small fix, open an issue first, so we can agree on it before you spend time.

1. Fork this repository and make a branch.
2. Make one change, small enough to read in one sitting, and add a test for it. Use made-up words in tests, never your own notes.
3. With [Bun](https://bun.sh), run `bun install`, `bun run typecheck`, `bun run test` and `bun run build`.
4. Try it in a spare vault, not the one you rely on. Copy `main.js` and `manifest.json` into the vault's `.obsidian/plugins/gistify-it/` folder, then turn the plugin on under Settings, Community plugins.
5. Open a pull request and fill in the short form. The same checks run by themselves.

If AI helped you write it, that's fine. Read it and try it yourself before you send it.

Not every change will fit. If one doesn't, we'll try to say why.

## What this plugin stays

It's a small bridge between Obsidian and the Gistify It app, and the app does the work. So the plugin never:

- signs in, holds a key or contacts a server
- runs a pattern, or saves a note without the person reading it first
- changes the note that was sent
- counts what anyone does

## The licence

The code is under the [Mozilla Public License 2.0](LICENSE), and so is any change you send. The logo and pictures aren't: they're in `src/mark.ts` and `images/`. Your work stays yours, and everyone can use it on the same terms.

## The name and logo

The code is here to build on. The Gistify It name, logo and pictures aren't part of that. You can say your work "works with Gistify It", but please don't use the name or logo as your own, or suggest we made it or stand behind it. If you publish your own version, give it its own name, id and picture. If you're not sure, ask at support@gistify-it.ai.
