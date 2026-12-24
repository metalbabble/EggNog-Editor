# EggNog Editor

A festive little text editor for developers on the nice list. Electron + CodeMirror 6, for Mac, Windows and Linux.

![EggNog Editor with Santa's sleigh flying over some JavaScript](docs/screenshot.png)

> **Tested on Mac and Linux (the AppImage, on Fedora).** The Windows version builds, but nobody has tried it yet.

## Giving it as a gift

1. Edit `gift.json` with the names and your message. The first launch shows a present to unwrap.
   Leave `from` empty to stay anonymous, or set `enabled` to `false` to skip the gift.
2. Run `npm install`, then `npm run dist:mac`, `npm run dist:win` or `npm run dist:linux`.
3. Send the file that appears in `release/`.

The apps are not signed with a paid developer certificate, so the first launch shows a warning:

- **Mac:** open the app once, then go to System Settings > Privacy & Security and choose **Open Anyway**.
- **Windows:** choose **More info**, then **Run anyway**.
- **Linux:** make the AppImage executable (`chmod +x`), then run it.

To preview the gift, choose **Holiday > Unwrap the Gift Again**.

## What it does

- Tabs, recent files, drag and drop, and your open files come back next time
- Undo, multiple cursors, folding, find and replace with regular expressions, go to line, word wrap
- Colours for HTML, Markdown, JSON, XML, JavaScript, SQL and 100+ other languages
- Keeps each file's encoding and line endings, and warns before overwriting someone else's changes

## The festive parts

- **Santa's List** reviews your file as you type: `var`, `==`, leftover `console.log`, `DELETE` with no `WHERE`,
  broken JSON and more. Click an entry to jump to it.
- **String lights** light up as you type, and the snow settles at the bottom of the window.
- **The mug** fills with eggnog as you type. When it is full, take a break.
- **Themes:** Silent Night, Eggnog (it snows nutmeg) and Ugly Sweater.
- Type `hohoho`.
- **Bah Humbug Mode** switches the decorations off when there is real work to do.

## Development

    npm start     # build and run
    npm test      # unit tests, plus tests that drive the real app
    npm run icon  # redraw build/icon.png from icon.svg (needs librsvg)

Every push to `main` builds all three apps and publishes them on the
[Releases page](https://github.com/metalbabble/EggNog-Editor/releases). See `.github/workflows/release.yml`.

Santa's rules live in `src/renderer/rules.js`. Adding one is a line or two.

## License

[MIT](LICENSE). The bundled packages and fonts (JetBrains Mono, Mountains of Christmas) keep their own licenses.
The build collects them into `THIRD-PARTY-NOTICES.txt`, which ships with the app: see **Help > Open Source Credits**.
