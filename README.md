# Calendar Studio

Download the ZIP from the GitHub release, extract it, and open [index.html](index.html) in Chrome or Edge. The editor runs from local files in the browser and works offline. It needs no app server, installation, or account. Keep the extracted folder together when moving it to another computer.

## Windows shortcuts

Run [Install-CalendarStudio.ps1](Install-CalendarStudio.ps1) from the extracted project to install or update the app for your Windows account. The installer puts the app in `%LOCALAPPDATA%\Programs\Calendar Studio` and adds **Calendar Studio** to the Start menu and desktop. Both shortcuts open the local editor in a Chrome or Edge app window. To pin it, right-click **Calendar Studio** in Start and choose **Pin to Start**.

## Keep the app and your calendars separate

The Windows installer sets the work folder to `Documents\Calendar Files` under your Windows user folder. Studio shows its full path below **Your calendars**. Paste that path into File Explorer to manage your files and original photos. Use **Connect Calendar Files** to grant Chrome or Edge access to that folder.

- **Save version** creates a new timestamped `.calendar` file in **Calendar Files**.
- **Calendar history** lists versions in the folder, newest first. Choose one to open it as an editable draft.
- Under **Other file options**, use **Open another file…** for a calendar stored elsewhere. **Save a copy elsewhere…** lets you choose another location when the browser supports a Save As picker. Otherwise, check the browser’s Downloads.
- **Photo** opens a regular file picker. Keep original pictures in **Calendar Files / Photos** so you can find them again. Each saved calendar also contains copies of the pictures used on its page.

The portable HTML copy lets you choose a working folder from **Calendar history**. If your browser does not support folder access, **Save version** uses its usual download location.

## Make a calendar

1. Pick December 2026 or one of the November 2026 examples in **Calendar history**. Set the month, year, name, and starting weekday in **Calendar details**. Open **Theme** to change the preset decorations or **Colors** to pick a color scheme. Choose **Custom** to edit individual colors.
2. Click a date to type a note. Clear the text and save to remove it. Use **Highlight this note** for special days. Each date box shows up to two or three lines, depending on the number of weeks. You can reopen a date to see its full note.
3. Use **Add photo**, **Add sticker**, or **Add text** to put something on the page. Select an item to see its controls in **Page items**, or use **Adjust selected item** under the preview to jump there. Drag it or use the arrow keys to move it. Expand **Item list** to select overlapping items, then choose **Adjust selected item** to resize, rotate, or reorder it. Photos are reduced to a maximum of 1,200 pixels on the long edge for portable saves.
4. Use **New calendar** to start another month. Select **Reuse the open calendar’s layout, colors, and page items** to carry the arrangement, palette, photos, text, and week start forward with empty date boxes. Select a different theme on an open calendar to swap the preset decorations while keeping its notes and items you added or edited.
5. Use **Print / PDF** to print one landscape US Letter sheet or select **Save as PDF** in the print dialog. If the browser adds its own headers and footers, turn them off in the print dialog.

## Keep old releases

Use **Save version** any time you want to keep a draft or a final version. Each `.calendar` file keeps that calendar’s notes, layout, colors, and photos. The filename uses UTC. Calendar history shows the saved time in your local time zone.

Autosave keeps working drafts in this browser profile. If two tabs edit the same calendar at once, the browser saves the stale tab’s changes as a recovered draft. Reload to see both under **Drafts in this browser**.

To keep working files in Git, use a separate repository in **Calendar Files**. Commit the `.calendar` releases and originals you want to keep. The public Studio repository contains the app, its artwork, and examples. Use a private repository for calendars or originals you want to keep private.

You can try **Open another file…** with the [December Christmas example](examples/December-2026-Christmas_2026-12-05_16-10-32-548Z.calendar) or the [November Woodland example](examples/November-2026-Woodland_2026-12-05_15-50-20-072Z.calendar).

## Verify locally

Run `node tests/browser-archive.cjs` with Git, Node.js 22 or later, and Chrome or Edge installed. The test uses temporary browser profiles and blocks web requests. It exercises the loader, separate folder saves, HTMX updates, pointer dragging, concurrent saves, two releases recovered from Git, browser reload, and one-page Letter PDF rendering. Set `CALENDAR_BROWSER_PATH` if your browser is installed in a different location.

## Project files

- `src/calendar.js` holds date calculations, layouts, and the versioned calendar file format.
- `src/calendar-view.js` renders the calendar and uses [HTMX’s swap API](https://htmx.org/api/#swap) to update date and title markup generated in the browser. Photos and stickers use separate DOM controls.
- `src/calendar-library.js` handles IndexedDB storage and concurrent saves. `src/studio.js` connects the editor controls to the model, view, and library.
- `src/calendar-files.js` handles file selection, working folders, and editable file copies.
- `styles.css` defines both the editor and the print layout.
- `vendor/htmx/` contains [HTMX 2.0.11](https://github.com/bigskysoftware/htmx/releases/tag/v2.0.11) and its [0BSD license](vendor/htmx/LICENSE). The editor loads this local copy and uses no HTMX requests.
- `assets/` contains original fall and Christmas sticker PNGs. The built-in image generator made transparent watercolor and colored-pencil sticker sheets, which were split into individual files for the editor. Christmas illustrations are in `assets/christmas-*.png`.
- [`assets/brand/`](assets/brand/) contains the app logo and the Windows shortcut icon. The logo was made with the built-in image generator and packaged in seven Windows icon sizes.

<details>
<summary>Sticker artwork prompt</summary>

> Create one transparent PNG sticker sheet for a printable family calendar, original hand-drawn children's-book clip art. Reference photos in conversation are mood only. Exactly ten separate compact stickers, five columns by two rows on a landscape sheet, equal cells, with ample fully transparent gutters and no objects crossing cell boundaries. Top row left to right: red and golden autumn maple leaf and olive sprig cluster; smiling squat orange pumpkin with tiny boots; smiling warm brown hedgehog holding a russet leaf; red squirrel holding an acorn; friendly little turkey with rust-orange fanned feathers. Bottom row left to right: small cozy autumn gnome in floppy mustard cap with a cream beard; pair of knitted orange patterned socks; green vintage pickup truck carrying three pumpkins; loose wreath of yellow and orange autumn leaves with open transparent middle; two acorns with a little olive sprig. Each group centered exactly in its slot, no labels or text, no frames, no calendar, no paper or shadows across cells. Cozy watercolor and colored pencil texture, bold readable silhouettes, deep cocoa ink accents, warm orange, terracotta and sage, genuine transparent background. Each sticker will be cropped as a separate movable object.

</details>

<details>
<summary>App logo prompt</summary>

> Design one polished original Windows app icon for Calendar Studio, an offline tool for building printable monthly calendars. A bold front-facing warm ivory calendar page with two small rounded binder tabs, on a deep evergreen rounded-square base. The date grid is suggested by four large interlocking toy-block shapes, in warm terracotta, golden ochre, and pale mint, with one or two subtle circular studs. Crisp graphic silhouettes, even margins, minimal detail, slight soft dimension inside the badge only, easy to recognize as a calendar even at 16 pixels. Center the compact square badge, nearly filling the canvas with a small uniform genuinely transparent margin. No text, numerals, lettering, external shadows, separate objects, trademarked designs, or opaque background outside the badge. Output one square icon on true transparent alpha.

</details>

<details>
<summary>Christmas artwork prompt</summary>

> Create a single horizontal transparent sticker sheet for an editable, printable December family calendar. Exactly eight separate illustrations arranged in a strict four-column by two-row evenly spaced grid, each centered in its own cell with generous clear alpha gutters. Top row left to right: a horizontal sprig of green holly leaves with bright red berries; a decorated evergreen Christmas tree with a small gold star and tidy tree skirt; a smiling snowman with a red knit scarf and dark green hat; a tiny snowy Christmas cottage with amber-lit windows and a pine beside it. Bottom row left to right: a smiling gingerbread person with white icing and a red bow; two wrapped Christmas presents with red and pine-green ribbon; a festive evergreen wreath with a small red bow and open transparent center; a pair of gold jingle bells with a cranberry ribbon. Original hand-painted watercolor and colored pencil Christmas clip art, gently textured, crisp silhouettes, timeless storybook charm. Restrained evergreen and cranberry palette with antique gold and soft snowy white. Genuine transparent alpha background; no white backdrop, panels, calendar, text, labels, surrounding sparkles, drop shadow, or scenery crossing a cell boundary. Keep all edges fully inside the cells so I can cut the single sheet into eight independently movable images.

</details>
