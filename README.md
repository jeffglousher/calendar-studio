# Calendar Studio

Open [index.html](index.html) in Chrome or Edge. The editor runs locally and works offline. Keep `index.html`, the two JavaScript files, `styles.css`, and the `assets` folder together when moving it to another computer.

## Make a calendar

1. Pick one of the November 2026 examples under **Open calendar**. Woodland has warm lines and a row of fall characters. Dotted leaves more space for illustrations around the edges. The Plain layout starts with an empty border.
2. Click a date to type a note. Clear the text and save to remove it. Use **Highlight this note** for special days. Each date box shows up to two or three lines, depending on the number of weeks. You can reopen a date to see its full note.
3. Use **Photo**, **Sticker**, or **Text** to add something. Drag it on the sheet, or select it and use the arrow keys. Use **Size**, **Rotate**, **Bring front**, and **Send back** in the sidebar to arrange it. Photos are reduced to a maximum of 1,200 pixels on the long edge for portable saves.
4. Use **New calendar** to start another month. Select **Reuse the open calendar’s layout and page items** to carry the arrangement, photos, text, and week start forward with empty date boxes. Select a different layout on an open calendar to swap the preset decorations while keeping its notes and items you added or edited.
5. Use **Print / PDF** to print one landscape US Letter sheet or select **Save as PDF** in the print dialog. If the browser adds its own headers and footers, turn them off in the print dialog.

The editor autosaves to the browser profile. Use **Save file** to download an editable `.calendar` file containing that calendar’s notes, layout, and photos. Use **Open file** to import it as a separate editable copy. Save a file for each calendar you want to back up or move. Files remain separate from the project source and are ignored by Git when saved here.

## Project files

- `calendar.js` holds the date calculations, layouts, and versioned calendar file format.
- `studio.js` connects the editor to the calendar model and browser storage.
- `styles.css` defines both the editor and the print layout.
- `assets/` contains original fall sticker PNGs. The built-in image generator made a transparent sheet of ten watercolor and colored-pencil stickers, which were split into individual files for the editor.

<details>
<summary>Sticker artwork prompt</summary>

> Create one transparent PNG sticker sheet for a printable family calendar, original hand-drawn children's-book clip art. Reference photos in conversation are mood only. Exactly ten separate compact stickers, five columns by two rows on a landscape sheet, equal cells, with ample fully transparent gutters and no objects crossing cell boundaries. Top row left to right: red and golden autumn maple leaf and olive sprig cluster; smiling squat orange pumpkin with tiny boots; smiling warm brown hedgehog holding a russet leaf; red squirrel holding an acorn; friendly little turkey with rust-orange fanned feathers. Bottom row left to right: small cozy autumn gnome in floppy mustard cap with a cream beard; pair of knitted orange patterned socks; green vintage pickup truck carrying three pumpkins; loose wreath of yellow and orange autumn leaves with open transparent middle; two acorns with a little olive sprig. Each group centered exactly in its slot, no labels or text, no frames, no calendar, no paper or shadows across cells. Cozy watercolor and colored pencil texture, bold readable silhouettes, deep cocoa ink accents, warm orange, terracotta and sage, genuine transparent background. Each sticker will be cropped as a separate movable object.

</details>
