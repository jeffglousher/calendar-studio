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

1. Choose **Browse months…**, enter a year, and pick a month. Each month uses its own title placement, grid layout, and sticker set. Returning to the same month reopens its browser draft.
2. **New calendar…** suggests the month following the one on screen, including January after December. Use the suggested monthly preset, choose **Plain** for an empty grid, pick another theme, or reuse your current layout. **Calendar settings** holds the date, theme, colors, and page format.
3. Select a date to open its note editor. Clear the text and save to remove it. Use **Highlight this note** for special days. Select a date again to read the full note.
4. Use **Add items** in the sidebar to add a photo, sticker, or text. An ellipsis marks buttons that open a dialog or file picker. The sticker picker starts with art for the displayed month. Select artwork on the page or in **Page items** to adjust it, and use **Back to items** to return to the list. Drag artwork on the page or move it with the arrow keys while it has focus.
5. Open **Calendar settings → Page format** to pick US Letter or A4, then portrait or landscape. **Print / PDF** uses the chosen format. Select **Save as PDF** in the print dialog for a file. If the browser adds its own headers and footers, turn them off in the print dialog.

## Holidays in the monthly presets

Each monthly preset includes holidays from both the United States and Canada. A small **US**, **CA**, or **US·CA** mark appears alongside each federal holiday and in its date details. Both Thanksgivings appear on their respective dates. Existing versions and earlier drafts are available in **Calendar history**.

The presets apply current recurring federal dates to the selected year and use calendar dates for fixed-date holidays. Selected family occasions are included as editable notes. Easter and Canadian Good Friday use the Western Gregorian date. Lunar New Year uses the Chinese calendar and Hanukkah is marked on its first evening. [U.S. Office of Personnel Management](https://www.opm.gov/frequently-asked-questions/pay-and-leave-faq/pay-administration/what-are-federal-holidays) · [Government of Canada general holidays](https://www.canada.ca/en/services/jobs/workplace/federal-labour-standards/vacations-holidays.html) · [Canadian commemorative dates](https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/discover-canada/read-online/canadian-symbols.html) · [U.S. Naval Observatory](https://aa.usno.navy.mil/faq/easter) · [Hong Kong Observatory](https://www.hko.gov.hk/en/gts/time/calendar/pdf/files/2026e.pdf) · [Hebcal](https://www.hebcal.com/holidays/chanukah-2026)

**Sticker… → U.S. and Canadian stickers** has regional artwork for any calendar. Month-specific artwork appears under **For this month**.

Choose **Christmas Construction** as a theme to place all eight construction stickers. Add them individually through **Sticker… → Christmas Construction stickers**.

## Keep old releases

Use **Save version** any time you want to keep a draft or a final version. Each `.calendar` file keeps the paper format, notes, layout, colors, and photos. Older files open as US Letter landscape. The filename uses UTC. Calendar history shows the saved time in your local time zone.

Autosave keeps working drafts in this browser profile. If two tabs edit the same calendar at once, the browser saves the stale tab’s changes as a recovered draft. Reload to see both under **Drafts in this browser**.

To keep working files in Git, use a separate repository in **Calendar Files**. Commit the `.calendar` releases and originals you want to keep. The public Studio repository contains the app, its artwork, and examples. Use a private repository for calendars or originals you want to keep private.

You can try **Open another file…** with the [December Christmas example](examples/December-2026-Christmas_2026-12-05_16-10-32-548Z.calendar) or the [November Woodland example](examples/November-2026-Woodland_2026-12-05_15-50-20-072Z.calendar).

## Verify locally

Run `node tests/browser-archive.cjs` with Git, Node.js 22 or later, and Chrome or Edge installed. The test uses temporary browser profiles and blocks web requests. It exercises editor modes, theme suggestions, separate folder saves, HTMX updates, pointer dragging, concurrent saves, recovery from Git, browser reload, and one-page PDF rendering in all four paper formats. Set `CALENDAR_BROWSER_PATH` if your browser is installed in a different location.

## Project files

- `src/calendar.js` holds date calculations, layouts, and the versioned calendar file format.
- `src/calendar-designs.js` defines the twelve monthly compositions. `src/calendar-presets.js` combines the designs with the recurring holiday rules.
- `src/calendar-view.js` renders the calendar and uses [HTMX’s swap API](https://htmx.org/api/#swap) to update date and title markup generated in the browser. Photos and stickers use separate DOM controls.
- `src/calendar-library.js` handles IndexedDB storage and concurrent saves. `src/studio.js` connects the editor controls to the model, view, and library.
- `src/calendar-files.js` handles file selection, working folders, and editable file copies.
- `styles.css` defines both the editor and the print layout.
- `vendor/htmx/` contains [HTMX 2.0.11](https://github.com/bigskysoftware/htmx/releases/tag/v2.0.11) and its [0BSD license](vendor/htmx/LICENSE). The editor loads this local copy and uses no HTMX requests.
- `assets/` contains original seasonal sticker PNGs. The built-in image generator made transparent watercolor and colored-pencil sticker sheets, which were split into individual editable stickers.
- [`assets/brand/`](assets/brand/) contains the app logo and the Windows shortcut icon. The logo was made with the built-in image generator and packaged in seven Windows icon sizes.

<details>
<summary>Monthly motifs and Christmas Construction artwork</summary>

The built-in image generator made the twelve monthly motifs. The cropped files are `winter-snowflake.png`, `winter-cocoa.png`, `love-letter.png`, `spring-rain-boots.png`, `garden-watering-can.png`, `june-strawberries.png`, `june-fireflies.png`, `july-lemonade.png`, `august-sandcastle.png`, `september-sunflower.png`, `halloween-moon.png`, and `november-pie.png` in [assets](assets).

> An original transparent sticker sheet for twelve family calendar motifs, four fixed columns by three fixed rows with equal cells and generous empty alpha gutters. Each subject centered wholly in its cell, readable at small print size, vintage colored pencil and soft watercolor with detailed hand-painted edges and cozy storybook warmth. True zero-alpha outside each subject silhouette, NO colored haze, no canvas texture in the gutters, no white fill, no words or labels or external shadows. Top row, left to right: a single icy blue snowflake with a small winter pine sprig and silver berries; a warm blue mug of cocoa with marshmallows and a tiny cinnamon stick; a lilac love letter with a red heart-shaped wax seal and tiny ribbon; a pair of spring-green rain boots with one small yellow daffodil. Middle row left to right: a blue metal watering can and one tiny sprout; a small pile of ripe June strawberries and two white blossoms; a glass firefly jar with a softly golden interior and two clearly defined tiny fireflies close to the jar, no haze outside the subject; a July lemonade glass with striped blue paper straw, two lemon slices and mint. Bottom row left to right: a late-summer sandcastle with a small coral pennant and two distinct seashells, no surrounding beach scene; a bright sunflower cluster with three simple leaves; a warm ochre Halloween crescent moon with two small bat silhouettes close by; a single sliced pumpkin pie with two cinnamon sticks and one tiny maple leaf. Do not cross cell borders. This is a cutout asset sheet, not a calendar page.

The Christmas Construction collection uses the original eight generated cutouts from the construction calendar artwork. The files are `construction-wreath.png`, `construction-snowman.png`, `construction-excavator.png`, `construction-dump-truck.png`, `construction-crane.png`, `construction-gears.png`, `construction-workshop.png`, and `construction-pulley.png` in [assets](assets).

</details>

<details>
<summary>U.S. and Canadian artwork prompts and sticker files</summary>

The built-in image generator produced the sheet. The cropped stickers are [Canada Day maple](assets/canada-maple.png), [Victoria Day crown](assets/victoria-crown.png), [Orange Shirt Day](assets/orange-shirt.png), [Boxing Day gift](assets/boxing-day-gift.png), [Canadian harvest](assets/maple-harvest.png), [ice skates](assets/ice-skates.png), [maple syrup](assets/maple-syrup.png), [Remembrance Day candle](assets/remembrance-candle.png), [Good Friday lilies](assets/good-friday-lilies.png), [U.S. parade bunting](assets/parade-bunting.png), [picnic basket](assets/picnic-basket.png), and [canoe and pine](assets/canoe-pines.png).

> Create one transparent watercolor-and-colored-pencil sticker sheet for printable U.S. and Canadian family calendars, 12 isolated illustrations in exactly four columns by three rows. Landscape 4:3 or similar. Every object stays well inside its equal-size cell with generous true-alpha gutters, centered and readable at one inch. Match cozy storybook watercolor, gentle colored-pencil texture, clean contours, recognizable silhouettes. Row 1 left to right: a red maple leaf and two tiny red-and-white streamers for Canada Day, unbranded; a generic gold crown with small lilac sprigs for Victoria Day; a simple plain orange short-sleeved T-shirt for Orange Shirt Day, dignified and with no decoration, words, slogan or logo; an opened cranberry gift box tied with ribbon for Boxing Day, no text. Row 2 left to right: Canadian harvest basket of apples, a small squash and two russet maple leaves; a pair of ivory ice skates with a forest-green knit scarf; a tiny unlabelled glass bottle of amber maple syrup alongside a red maple leaf; a solemn ivory remembrance candle with one natural red poppy and dark foliage, without badge or insignia. Row 3 left to right: a modest small wooden cross with two white spring lilies for Good Friday; a short U.S. holiday parade bunting of navy, red and cream pennants with individual stars; a woven summer picnic basket with a blue gingham napkin and apple; a tiny red canoe next to a pine sprig and two ripples, all as one compact sticker. No text, labels, trademarked designs, frames, colored background, or pieces extending into neighboring cells.

> Remove the entire background and translucent haze from this exact 12-sticker sheet. Keep all twelve illustrated subjects with their original watercolor and colored-pencil style, arrangement, and generous space in the four-column by three-row grid. Preserve the pale white skates, lilies, candles, ribbons and other painted material inside their illustrated subject silhouettes. Remove every shadow, parchment tint, color haze, speckle and pixel outside those silhouettes, leaving fully zero-alpha clear transparent gutters and clear corners in every cell. The output is an isolated die-cut sticker sheet. Do not add borders, checkerboard, replacement background, extra subjects, text, or scene elements.

</details>

<details>
<summary>Holiday artwork prompts and sticker files</summary>

The built-in image generator produced two sheets. Cropped artwork is in [assets](assets), from `new-year-clock.png` through the occasion-specific stickers, including `lunar-lanterns.png` and `hanukkah-dreidel.png`. The exact files are named in [the sticker catalog](src/calendar.js).

> Create one genuinely transparent landscape sticker sheet for a printable family calendar. Exactly eight separate original watercolor and colored-pencil stickers in a strict four-column by two-row grid, with equal cells and generous fully transparent gutters. Each illustration compact, visually bold and centered well inside its cell, readable at 1 inch, cozy storybook treatment, tasteful warm color, visible fine texture, and clean silhouettes. All eight isolated, no text or characters, no calendar grid, no opaque background, no frames, no shadows or marks crossing the gutters. Top row left to right: a midnight New Year clock with antique gold and blue star confetti, clock face with plain tick marks; a white dove carrying an olive sprig on soft sky-blue accents; a small stars-and-stripes patriotic rosette ribbon with red, ivory and navy; a four-leaf clover and green shamrock sprig. Bottom row left to right: a little brown Easter bunny peeking from behind a compact nest of pastel painted eggs; a blue and green Earth globe cradled by young leaves; a pink peony bouquet in a cream envelope with a rose heart seal; a small solemn remembrance arrangement of two red poppies and dark green leaves.

> Create one genuinely transparent landscape sticker sheet for a printable family calendar. Exactly eight separate original watercolor and colored-pencil stickers in a strict four-column by two-row grid, with equal cells and generous fully transparent gutters. Each illustration compact, visually bold and centered well inside its cell, readable at 1 inch, cozy storybook treatment, tasteful warm color, visible fine texture, and clean silhouettes. All eight isolated, no text or characters, no calendar grid, no opaque background, no frames, no shadows or marks crossing the gutters. Top row left to right: a blue wrapped Father's Day gift with a navy bow and a paperback book; a white five-pointed star with a white burst on a small red and dark navy flag, with a gently rising curved divide between its red lower half and blue upper half for Juneteenth; a compact grouping of red and blue Independence Day fireworks with gold stars; a blue back-to-school backpack with an orange pencil and a small red apple. Bottom row left to right: a yellow work hard hat with a steel wrench, grouped together; a folded triangular navy flag with white stars and a small olive branch, a quiet Veterans Day motif; two warm red hanging Lunar New Year lanterns with golden tassels; a blue wooden dreidel and a small pile of gold chocolate coins for Hanukkah, with a decorative star instead of lettering.

</details>

<details>
<summary>Seasonal artwork prompt</summary>

The built-in image generator produced the sheet. The cropped stickers are [valentine-hearts.png](assets/valentine-hearts.png), [spring-bouquet.png](assets/spring-bouquet.png), [spring-butterfly.png](assets/spring-butterfly.png), [summer-beach.png](assets/summer-beach.png), [summer-melon.png](assets/summer-melon.png), and [halloween-cat.png](assets/halloween-cat.png).

> One transparent landscape sticker sheet for a printable family calendar. Exactly six original watercolor and colored-pencil illustrations, three columns by two rows with equal cells and wide transparent gutters. Top row in order: a pair of cranberry and rose valentine hearts tied with a small ribbon; a compact spring bouquet of tulips and daffodils; a small butterfly with wildflower sprig. Bottom row in order: a blue striped beach umbrella with a sand pail, compiled as one compact sticker; a watermelon slice beside a small golden sunshine motif; a friendly black cat peeking over a small smiling jack-o'-lantern, grouped as one sticker. Cozy storybook style, restrained color, clean edges, readable at 1 inch. Center each illustration fully inside its cell. True alpha outside the illustrations. No text, labels, frames, scenery extending across cells, white background, or shadows across the gutters.

</details>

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
