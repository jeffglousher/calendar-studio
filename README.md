# Calendar Studio

Open [index.html](index.html) in Chrome or Edge. The editor runs from local files in the browser and works offline. It needs no app server or account. Keep `index.html`, the two JavaScript files, `styles.css`, and the `assets` folder together when moving it to another computer.

## Make a calendar

1. Pick December 2026 or one of the November 2026 examples under **Open calendar**. The **Theme** controls the arrangement and decorations. Under **Color scheme**, pick a palette. Use **Page colors** to adjust the text, year, grid lines, weekday row, or highlighted notes individually.
2. Click a date to type a note. Clear the text and save to remove it. Use **Highlight this note** for special days. Each date box shows up to two or three lines, depending on the number of weeks. You can reopen a date to see its full note.
3. Use **Photo**, **Sticker**, or **Text** to add something. Drag it on the sheet, or select it and use the arrow keys. Use **Size**, **Rotate**, **Bring front**, and **Send back** in the sidebar to arrange it. Photos are reduced to a maximum of 1,200 pixels on the long edge for portable saves.
4. Use **New calendar** to start another month. Select **Reuse the open calendar’s layout, colors, and page items** to carry the arrangement, palette, photos, text, and week start forward with empty date boxes. Select a different theme on an open calendar to swap the preset decorations while keeping its notes and items you added or edited.
5. Use **Print / PDF** to print one landscape US Letter sheet or select **Save as PDF** in the print dialog. If the browser adds its own headers and footers, turn them off in the print dialog.

## Keep old releases

Use **Save file** any time you want to keep a draft or a final release. Each download is a timestamped `.calendar` file with that calendar’s notes, layout, colors, and photos. The filename uses UTC. Use **Open file** to reopen any release as its own editable calendar. The calendar picker shows the saved time in your local time zone for imported releases.

Autosave keeps the current library in this browser profile. To keep a release in Git, put the downloaded `.calendar` file in `releases/` and commit it. Keep any original photos you want to version in [`assets/photos/`](assets/photos/README.md) and commit those files too. The browser handles editing and exporting. Git records the files you choose to commit.

You can try **Open file** with the [archived December Christmas draft](releases/December-2026-Christmas_2026-12-05_16-10-32-548Z.calendar) or the [November Woodland starter](releases/November-2026-Woodland_2026-12-05_15-50-20-072Z.calendar).

```sh
git add -- releases/ assets/photos/
git commit -m "Save calendar release and photos"
```

## Verify locally

Run `node tests/browser-archive.cjs` with Git, Node.js 22 or later, and Chrome or Edge installed. The test uses temporary browser profiles and blocks web requests. It exercises downloads, physical pointer dragging, two releases recovered from Git, browser reload, and one-page Letter PDF rendering. Set `CALENDAR_BROWSER_PATH` if your browser is installed in a different location.

## Project files

- `calendar.js` holds the date calculations, layouts, and versioned calendar file format.
- `studio.js` connects the editor to the calendar model and browser storage.
- `styles.css` defines both the editor and the print layout.
- `assets/` contains original fall and Christmas sticker PNGs. The built-in image generator made transparent watercolor and colored-pencil sticker sheets, which were split into individual files for the editor. Christmas illustrations are in `assets/christmas-*.png`.

<details>
<summary>Sticker artwork prompt</summary>

> Create one transparent PNG sticker sheet for a printable family calendar, original hand-drawn children's-book clip art. Reference photos in conversation are mood only. Exactly ten separate compact stickers, five columns by two rows on a landscape sheet, equal cells, with ample fully transparent gutters and no objects crossing cell boundaries. Top row left to right: red and golden autumn maple leaf and olive sprig cluster; smiling squat orange pumpkin with tiny boots; smiling warm brown hedgehog holding a russet leaf; red squirrel holding an acorn; friendly little turkey with rust-orange fanned feathers. Bottom row left to right: small cozy autumn gnome in floppy mustard cap with a cream beard; pair of knitted orange patterned socks; green vintage pickup truck carrying three pumpkins; loose wreath of yellow and orange autumn leaves with open transparent middle; two acorns with a little olive sprig. Each group centered exactly in its slot, no labels or text, no frames, no calendar, no paper or shadows across cells. Cozy watercolor and colored pencil texture, bold readable silhouettes, deep cocoa ink accents, warm orange, terracotta and sage, genuine transparent background. Each sticker will be cropped as a separate movable object.

</details>

<details>
<summary>Christmas artwork prompt</summary>

> Create a single horizontal transparent sticker sheet for an editable, printable December family calendar. Exactly eight separate illustrations arranged in a strict four-column by two-row evenly spaced grid, each centered in its own cell with generous clear alpha gutters. Top row left to right: a horizontal sprig of green holly leaves with bright red berries; a decorated evergreen Christmas tree with a small gold star and tidy tree skirt; a smiling snowman with a red knit scarf and dark green hat; a tiny snowy Christmas cottage with amber-lit windows and a pine beside it. Bottom row left to right: a smiling gingerbread person with white icing and a red bow; two wrapped Christmas presents with red and pine-green ribbon; a festive evergreen wreath with a small red bow and open transparent center; a pair of gold jingle bells with a cranberry ribbon. Original hand-painted watercolor and colored pencil Christmas clip art, gently textured, crisp silhouettes, timeless storybook charm. Restrained evergreen and cranberry palette with antique gold and soft snowy white. Genuine transparent alpha background; no white backdrop, panels, calendar, text, labels, surrounding sparkles, drop shadow, or scenery crossing a cell boundary. Keep all edges fully inside the cells so I can cut the single sheet into eight independently movable images.

</details>
