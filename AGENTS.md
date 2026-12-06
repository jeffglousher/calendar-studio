# Calendar Studio contributor guidance

Start with the [README](README.md) for the user workflow, Windows setup, and test command.

## Source map

- [index.html](index.html), [styles.css](styles.css), and [src/studio.js](src/studio.js) define the editor controls and their interactions. Print styling lives in the same stylesheet.
- [src/calendar.js](src/calendar.js) defines the calendar model, date grid, page objects, and versioned `.calendar` format. [src/calendar-designs.js](src/calendar-designs.js) defines the twelve monthly layouts. [src/calendar-presets.js](src/calendar-presets.js) applies the layouts and holiday rules.
- [src/calendar-view.js](src/calendar-view.js) renders the page. Its HTMX swaps use markup generated in the browser. Keep the [vendored HTMX script](vendor/htmx/htmx.min.js) and [license](vendor/htmx/LICENSE) together.
- [src/calendar-library.js](src/calendar-library.js) owns browser drafts and concurrent edit recovery. [src/calendar-files.js](src/calendar-files.js) owns folder permissions, local saves, and reopening saved files.
- [Install-CalendarStudio.ps1](Install-CalendarStudio.ps1) installs the app separately from the calendar folder and writes the installed workspace configuration. [src/windows-workspace.js](src/windows-workspace.js) is the portable default in the checkout.

## Preserve the editing workflow

- Keep the normal entry point usable directly from local files in Chrome or Edge. Use bundled scripts and assets. New network or server dependencies require a change to the project’s offline design.
- Keep dates, notes, and page items independently editable. Use individual sticker assets for preset art. Keep the U.S. and Canadian federal holidays on a shared monthly preset and preserve earlier files when reading them.
- Keep **Calendar settings** and **Page items** distinct. Retain the ellipsis and popup cues for dialogs and file pickers. When changing the editor layout, verify focus, narrow widths, and that controls stay out of the printed page.
- Treat browser drafts and saved versions as separate. **Save version** creates a new editable file, and reopening it starts a draft. Keep older calendar files readable and retain embedded photos and user edits across save and reopen.
- Commit synthetic examples and reusable assets to this public repo. Keep personal calendars, original family photos, generated machine paths, and browser profiles out of it.

## Validate changes

Run `node tests/browser-archive.cjs` for changes to editing, storage, rendering, or printing. When changing the Windows installer, verify shortcut targets and check that existing saved calendars are preserved. Keep the README in sync when changing labels, behavior, or setup steps.
