# Calendar Studio

Make a printable monthly calendar with your own notes, photos, and decorations. Pick one of twelve monthly designs or start with a plain grid. The calendar stays editable, and the finished page fits on one sheet.

Calendar Studio runs from local HTML files in Chrome or Edge. Once you have the files, editing works offline. There is no server, sign-in, or build step.

## Open the app

- **Already installed on Windows?** Open **Calendar Studio** from Start or your desktop.
- **Try it without installing.** Clone the repository or use GitHub’s **Code → Download ZIP** for the branch you want. Extract the entire ZIP, then open [index.html](index.html) in Chrome or Edge. Keep the extracted files together. Published builds are on [GitHub Releases](https://github.com/jeffglousher/calendar-studio/releases). The steps below describe the controls in this checkout.
- **Install or update the Windows shortcuts.** In PowerShell, go to the extracted project folder and run the [installer](Install-CalendarStudio.ps1). Use the same command for an update.

  ```powershell
  .\Install-CalendarStudio.ps1
  ```

  The installer puts the app in `%LOCALAPPDATA%\Programs\Calendar Studio` and creates Start menu and desktop shortcuts. To pin it, search for **Calendar Studio** in Start and choose **Pin to Start**.

## Make and print a calendar

1. **Pick a month.** Open **Browse months…**, enter the year, and select a month to start with its own layout and stickers. When you return to the same month and year in that browser profile, **Continue draft** reopens your work. Use **New calendar…** to start a separate draft, select another theme, or reuse the open calendar’s layout, colors, and page items. It suggests the month after the one you’re editing.
2. **Adjust the page.** In **Calendar settings**, set the month, year, **Name on page**, and the first day of the week. Open **Theme**, **Colors**, or **Page format** for those options. Changing the theme replaces its preset decorations. Use **Colors → Color scheme → Custom** to edit individual colors.
3. **Write on a day.** Select a date, enter a note, and choose **Save note**. **Highlight this note** emphasizes a special day. To remove a note, clear its text and save it.
4. **Add or arrange decorations.** Use **Add items** in the sidebar for **Photo…**, **Sticker…**, or **Text…**. Drag an item to move it, or use arrow keys while it has focus. Select an item on the page or in **Page items** to resize, rotate, reorder, or remove it. Choose **Back to items** to return to the list, or **Calendar settings** to return to the calendar controls. **Undo** and **Redo** are above the preview.
5. **Save and print.** Use **Save version** to keep an editable `.calendar` file. In **Calendar settings → Page format**, choose US Letter or A4 and landscape or portrait. Select **Print / PDF…**, then choose your printer or **Save as PDF**. Turn off browser headers and footers if they appear in the print preview.

The monthly presets include U.S. and Canadian holidays on the same calendar. Federal holidays carry **US**, **CA**, or **US·CA** in the date cell and its details. The sticker picker starts with art for the month, with more under **U.S. and Canadian stickers**, **Christmas Construction stickers**, and **More stickers**. Choose the **Christmas Construction** theme to start with all eight construction stickers on the page. They appear under **For this month** in the picker when that theme is active.

## Find drafts and saved calendars

- **Drafts in this browser.** Changes autosave in the current browser profile. Find drafts in **Calendar history…**. If two tabs edit the same calendar, the browser can keep the conflicting edit as a recovered draft.
- **Saved versions in your local folder.** **Save version** writes a new timestamped `.calendar` file with the page layout, notes, colors, and embedded photos. Select a version in **Calendar history…** to open it as an editable draft and keep the original on disk.
- **Connect the folder.** The Windows install uses `Documents\Calendar Files` under your Windows user folder. On first save, use **Connect and save…** and grant access to that folder. The portable app lets you use **Calendar history… → Choose calendar folder…**. Paste the path from under the toolbar into File Explorer to see the files. If folder access is unavailable, saved files go through the browser’s download flow.
- **Open or save a file elsewhere.** In **Calendar history… → Other file options**, choose **Open another file…** or **Save a copy elsewhere…**. For a practice edit, try the [November Woodland example](examples/November-2026-Woodland_2026-12-05_15-50-20-072Z.calendar) or [December Christmas example](examples/December-2026-Christmas_2026-12-05_16-10-32-548Z.calendar).

You can keep the original pictures in `Calendar Files\Photos`. To version your work with Git, use a separate Git repository for `Calendar Files` and commit the saved `.calendar` files and any originals you want to keep. Use a private repository for family material. The public Calendar Studio repository holds the app, built-in art, and examples.

## Develop and verify

Open [index.html](index.html) directly to try a source change. Run the offline browser suite from the repository root with Git, Node.js 22 or newer, and Chrome or Edge installed.

```sh
node tests/browser-archive.cjs
```

Set `CALENDAR_BROWSER_PATH` if the suite cannot find your browser. The suite uses temporary profiles and tests editing, draft recovery, file saves and reopening, Git archival, and PDF output across all four paper formats.

See [AGENTS.md](AGENTS.md) for the source map and contributor guidance, and [design notes](docs/design-notes.md) for holiday references and artwork provenance.
