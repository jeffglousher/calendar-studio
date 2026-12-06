/* Document data and layout rules. This file also runs under Node for local checks. */
globalThis.CalendarModel = (() => {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const themes = {
    plain: "Plain", winter: "Winter", hearts: "Valentine", spring: "Spring garden", summer: "Summer days",
    woodland: "Woodland", halloween: "Halloween", christmas: "Christmas", construction: "Christmas Construction", dotted: "Dotted",
  };
  const monthThemes = ["winter", "hearts", "spring", "spring", "spring", "summer", "summer", "summer", "woodland", "halloween", "woodland", "christmas"];
  const years = { first: 1900, last: 2199 };
  const countries = { US: "United States", CA: "Canada" };
  const legacyEditions = { ca: "Canada", both: "U.S. + Canada" };
  const paperSizes = {
    letter: { name: "US Letter", short: 8.5, long: 11 },
    a4: { name: "A4", short: 210 / 25.4, long: 297 / 25.4 },
  };
  const orientations = { landscape: "Landscape", portrait: "Portrait" };
  const colorFields = { ink: "Text", year: "Year", grid: "Grid lines", weekdays: "Weekday row", highlight: "Highlights" };
  const schemes = { default: "Theme colors", festive: "Cranberry & pine", winter: "Winter blue", harvest: "Warm autumn", mono: "Black & white", custom: "Custom" };
  const palettes = {
    festive: { ink: "#233d32", year: "#a4313c", grid: "#849d85", weekdays: "#e3eee3", highlight: "#a4313c" },
    winter: { ink: "#1f3857", year: "#376d9f", grid: "#82a7be", weekdays: "#e5f0f8", highlight: "#285f8f" },
    harvest: { ink: "#37231b", year: "#b85328", grid: "#cf926f", weekdays: "#f9e4cf", highlight: "#a64030" },
    mono: { ink: "#272421", year: "#272421", grid: "#807974", weekdays: "#f0eeea", highlight: "#373034" },
  };
  const themeColors = {
    winter: palettes.winter,
    hearts: { ink: "#542635", year: "#a93355", grid: "#c78d9d", weekdays: "#fae5ea", highlight: "#9e2950" },
    spring: { ink: "#293c32", year: "#615189", grid: "#8da99a", weekdays: "#eaf2e3", highlight: "#794d81" },
    summer: { ink: "#193a4b", year: "#216c7b", grid: "#76a4b1", weekdays: "#e4f3f4", highlight: "#a54c23" },
    halloween: { ink: "#33263b", year: "#a34923", grid: "#9a849e", weekdays: "#efe7f3", highlight: "#914417" },
    woodland: palettes.harvest,
    dotted: { ink: "#373034", year: "#373034", grid: "#65575b", weekdays: "#ffffff", highlight: "#a64030" },
    christmas: palettes.festive,
    construction: { ink: "#263431", year: "#bb561e", grid: "#83988d", weekdays: "#e5eddf", highlight: "#9a3b24" },
    plain: { ...palettes.mono, highlight: "#a64030" },
  };
  const monthColors = {
    5: { ink: "#284536", year: "#a13350", grid: "#88a396", weekdays: "#e7f0df", highlight: "#8d3451" },
    6: { ink: "#233751", year: "#aa3a39", grid: "#8d9ab0", weekdays: "#edf0f6", highlight: "#953539" },
    7: { ink: "#263f48", year: "#2b7782", grid: "#82a9ae", weekdays: "#eef0d9", highlight: "#a24b2b" },
  };
  const regionalStickers = {
    "canada-maple": "Canada Day maple leaf", "victoria-crown": "Victoria Day crown", "orange-shirt": "Orange Shirt Day",
    "boxing-day-gift": "Boxing Day gift", "maple-harvest": "Canadian harvest basket", "ice-skates": "Ice skates and scarf",
    "maple-syrup": "Maple syrup", "remembrance-candle": "Remembrance Day candle", "good-friday-lilies": "Good Friday lilies",
    "parade-bunting": "U.S. parade bunting", "picnic-basket": "Summer picnic basket", "canoe-pines": "Canoe and pine",
  };
  const constructionStickers = {
    "construction-wreath": "Gear wreath", "construction-snowman": "Hard-hat snowman",
    "construction-excavator": "Excavator with a present", "construction-dump-truck": "Gift-filled dump truck",
    "construction-crane": "Crane with a Christmas tree", "construction-gears": "Toy bricks and gears",
    "construction-workshop": "Snowy workshop", "construction-pulley": "Holiday pulley and baubles",
  };
  const stickers = {
    leaves: "Fall leaves", pumpkin: "Pumpkin", hedgehog: "Hedgehog", squirrel: "Squirrel", turkey: "Turkey",
    gnome: "Gnome", socks: "Cozy socks", truck: "Pumpkin truck", wreath: "Leaf wreath", acorns: "Acorns",
    "christmas-holly": "Holly", "christmas-tree": "Christmas tree", "christmas-snowman": "Snowman", "christmas-cottage": "Snowy cottage",
    "christmas-gingerbread": "Gingerbread", "christmas-presents": "Presents", "christmas-wreath": "Christmas wreath", "christmas-bells": "Jingle bells",
    "valentine-hearts": "Valentine hearts", "spring-bouquet": "Spring bouquet", "spring-butterfly": "Butterfly and wildflowers",
    "summer-beach": "Beach umbrella", "summer-melon": "Watermelon and sunshine", "halloween-cat": "Halloween cat",
    "new-year-clock": "New Year clock", "peace-dove": "Peace dove", "patriotic-rosette": "Patriotic ribbon", shamrock: "Shamrocks",
    "easter-bunny": "Easter bunny and eggs", "earth-day": "Earth Day globe", "mothers-day": "Mother’s Day flowers", "memorial-poppies": "Remembrance poppies",
    "fathers-day": "Father’s Day gift", "juneteenth-star": "Juneteenth star", "independence-fireworks": "Independence Day fireworks", "school-backpack": "Back-to-school backpack",
    "labor-day": "Labor Day tools", "veterans-day": "Veterans Day remembrance", "lunar-lanterns": "Lunar New Year lanterns", "hanukkah-dreidel": "Hanukkah dreidel and gelt",
    "winter-snowflake": "Snowflake and pine", "winter-cocoa": "Winter cocoa", "love-letter": "Love letter",
    "spring-rain-boots": "Spring rain boots", "garden-watering-can": "Watering can and sprout", "june-strawberries": "June strawberries",
    "june-fireflies": "Firefly jar", "july-lemonade": "July lemonade", "august-sandcastle": "Summer sandcastle",
    "september-sunflower": "Sunflowers", "halloween-moon": "Halloween moon and bats", "november-pie": "Pumpkin pie",
    ...regionalStickers,
    ...constructionStickers,
  };
  const christmasId = "december-2026-christmas";
  const uid = () => globalThis.crypto.randomUUID();
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const dateKey = (year, month, day) => `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  function monthGrid(year, month, weekStart) {
    const first = new Date(year, month, 1).getDay();
    const days = new Date(year, month + 1, 0).getDate();
    const offset = (first - weekStart + 7) % 7;
    const weeks = Math.ceil((offset + days) / 7);
    const dates = Array.from({ length: weeks * 7 }, (_, index) => {
      const day = index - offset + 1;
      return day >= 1 && day <= days ? day : null;
    });
    return { dates, weeks, labels: [...weekdays.slice(weekStart), ...weekdays.slice(0, weekStart)] };
  }

  function pageObject(type, values = {}) {
    return { id: uid(), type, x: 50, y: 88, size: 14, rotation: 0, ...values };
  }

  function colorsFor(calendar) {
    const override = monthColors[calendar.monthlyLayout];
    const base = override ? { ...themeColors[calendar.theme], ...override } : themeColors[calendar.theme];
    if (calendar.scheme === "custom") return { ...base, ...calendar.colors };
    return palettes[calendar.scheme] || base;
  }

  function pageFormat(calendar) {
    const paperSize = typeof calendar.paperSize === "string" && Object.hasOwn(paperSizes, calendar.paperSize) ? calendar.paperSize : "letter";
    const orientation = typeof calendar.orientation === "string" && Object.hasOwn(orientations, calendar.orientation) ? calendar.orientation : "landscape";
    const { name, short, long } = paperSizes[paperSize];
    const [width, height] = orientation === "portrait" ? [short, long] : [long, short];
    return { paperSize, orientation, width, height, label: `${name} · ${orientations[orientation]}` };
  }

  function federalMarks(note, text = note?.text) {
    if (!Array.isArray(note?.federal) || typeof text !== "string") return [];
    const lines = new Set(text.split(/\r?\n/));
    return note.federal.flatMap(mark => {
      if (typeof mark?.label !== "string" || !lines.has(mark.label) || !Array.isArray(mark.countries)) return [];
      const codes = Object.keys(countries).filter(code => mark.countries.includes(code));
      return codes.length ? [{ label: mark.label, countries: codes }] : [];
    });
  }

  const themeStickers = {
    winter: [
      ["socks", 13, 9, 8, -8], ["christmas-cottage", 23, 90.3, 13.5, 0],
      ["christmas-snowman", 77, 90.3, 11, 0],
    ],
    hearts: [
      ["valentine-hearts", 13, 9, 9, -12], ["valentine-hearts", 87, 9, 9, 12],
      ["valentine-hearts", 50, 90.3, 12, 0],
    ],
    spring: [
      ["spring-butterfly", 13, 9.5, 10, -7], ["spring-bouquet", 87, 9.5, 9, 9],
      ["spring-bouquet", 24, 90.3, 10.3, -7], ["spring-butterfly", 76, 90.3, 11, 5],
    ],
    summer: [
      ["summer-melon", 13, 9.5, 10, -8], ["summer-beach", 23, 90.3, 12, 0],
      ["summer-melon", 77, 90.3, 11, 7],
    ],
    halloween: [
      ["leaves", 13, 9.5, 8.8, -12], ["pumpkin", 87, 9.5, 9, 8],
      ["halloween-cat", 25, 90.3, 10, -3], ["pumpkin", 75, 90.3, 9.5, 7],
    ],
    woodland: [
      ["leaves", 13, 10, 11.5, -12], ["acorns", 87.5, 10, 9, 10],
      ["leaves", 8.5, 87.5, 12, -22], ["pumpkin", 23, 87.5, 14, -8],
      ["hedgehog", 41, 89, 14, 0], ["squirrel", 58.5, 88, 13, 4],
      ["turkey", 76, 87.5, 14, 3], ["leaves", 91, 88, 10.5, 27],
    ],
    dotted: [
      ["gnome", 9.5, 10.5, 10, -7], ["wreath", 77, 10, 7.5, 8], ["gnome", 90.5, 12, 10, 7],
      ["socks", 7.5, 26, 10, -14], ["pumpkin", 7.5, 47, 10, -9], ["leaves", 7.5, 65, 10.5, 12],
      ["acorns", 92, 33, 8, 10], ["turkey", 92, 53, 10, 9], ["leaves", 92, 69, 8, 18],
      ["pumpkin", 18.5, 87, 13, 0], ["wreath", 32, 87.5, 11, -12],
      ["gnome", 67, 87, 12, -4], ["truck", 83, 88, 15, 5],
    ],
    christmas: [
      ["christmas-holly", 14, 10, 13.5, -9], ["christmas-bells", 86.5, 10, 9.5, 9],
      ["christmas-tree", 11.5, 87.7, 11, -3], ["christmas-gingerbread", 25.5, 89, 10.5, -8],
      ["christmas-presents", 38.5, 91, 11, 2], ["christmas-wreath", 52.4, 88.5, 11.5, 3],
      ["christmas-cottage", 67.5, 89.3, 14, -2], ["christmas-snowman", 82.5, 88.7, 10.5, 4],
      ["christmas-holly", 92.5, 91, 8, 15],
    ],
    construction: [
      ["construction-wreath", 13, 9.9, 9.7, 0], ["construction-snowman", 87, 9.8, 9.7, 0],
      ["construction-excavator", 10.8, 89.8, 14, 0], ["construction-dump-truck", 27.5, 90.7, 12.9, 0],
      ["construction-crane", 45.9, 89.8, 15, 0], ["construction-gears", 61.3, 91, 11.8, 0],
      ["construction-workshop", 76.8, 90.3, 13.2, 0], ["construction-pulley", 91.2, 91.1, 10.2, 0],
    ],
  };

  function themeObjects(theme) {
    const objects = (themeStickers[theme] || []).map(([sticker, x, y, size, rotation]) =>
      pageObject("sticker", { sticker, x, y, size, rotation, preset: true }));
    if (theme === "dotted") {
      objects.push(pageObject("text", { text: "Welcome\nFall", color: "#945035", x: 50, y: 86, size: 19, preset: true }));
    }
    return objects;
  }

  function createCalendar(year, month, theme, name = "") {
    return { id: uid(), year, month, theme, name, weekStart: 0, scheme: "default", paperSize: "letter", orientation: "landscape", notes: {}, objects: themeObjects(theme) };
  }

  function christmasCalendar() {
    const calendar = createCalendar(2026, 11, "christmas");
    calendar.id = christmasId;
    calendar.notes["2026-12-25"] = { text: "Christmas Day", accent: true };
    return calendar;
  }

  function starterCalendars() {
    const woodland = createCalendar(2026, 10, "woodland");
    const dotted = createCalendar(2026, 10, "dotted");
    woodland.id = "november-2026-woodland";
    dotted.id = "november-2026-dotted";
    woodland.notes["2026-11-26"] = { text: "Thanksgiving", accent: true };
    return [woodland, dotted, christmasCalendar()];
  }

  function normalizeCalendar(value) {
    const invalid = () => { throw new Error("This file does not contain a supported calendar."); };
    const isNumber = (input, min, max) => Number.isFinite(input) && input >= min && input <= max;
    const isInteger = (input, min, max) => Number.isInteger(input) && isNumber(input, min, max);
    if (!value || !isInteger(value.year, years.first, years.last) || !isInteger(value.month, 0, 11) ||
        !Object.hasOwn(themes, value.theme) || !isInteger(value.weekStart, 0, 1) ||
        !value.notes || typeof value.notes !== "object" || !Array.isArray(value.objects)) invalid();

    const notes = Object.create(null);
    for (const [key, note] of Object.entries(value.notes)) {
      if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.test(key) || typeof note?.text !== "string") invalid();
      notes[key] = { text: note.text.slice(0, 240), accent: note.accent === true };
      const federal = federalMarks(note, notes[key].text);
      if (federal.length) notes[key].federal = federal;
    }

    const objects = value.objects.map(item => {
      if (!item || !isNumber(item.x, 0, 100) || !isNumber(item.y, 0, 100) ||
          !isNumber(item.size, 3, 70) || !isNumber(item.rotation, -180, 180)) invalid();
      const { x, y, size, rotation } = item;
      const base = pageObject(item.type, { x, y, size, rotation, preset: item.preset === true });
      if (item.type === "sticker" && Object.hasOwn(stickers, item.sticker)) return { ...base, sticker: item.sticker };
      if (item.type === "text" && typeof item.text === "string" && /^#[\da-f]{6}$/i.test(item.color)) {
        return { ...base, text: item.text.slice(0, 100), color: item.color };
      }
      if (item.type === "photo" && typeof item.src === "string" && /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(item.src)) {
        return { ...base, src: item.src, label: String(item.label ?? "Photo").slice(0, 90), preset: false };
      }
      return invalid();
    });

    const { paperSize, orientation } = pageFormat(value);
    const calendar = {
      id: uid(), year: value.year, month: value.month, theme: value.theme,
      name: typeof value.name === "string" ? value.name.slice(0, 60) : "",
      weekStart: value.weekStart, notes, objects, scheme: Object.hasOwn(schemes, value.scheme) ? value.scheme : "default",
      paperSize, orientation,
    };
    if (isInteger(value.monthlyLayout, 0, 11)) calendar.monthlyLayout = value.monthlyLayout;
    // Preserve the label of an already-saved regional edition in Calendar history.
    if (value.holidayRegion === "ca" || value.holidayRegion === "both") calendar.holidayRegion = value.holidayRegion;
    if (value.colors && typeof value.colors === "object") {
      calendar.colors = Object.fromEntries(Object.keys(colorFields).flatMap(key => {
        const color = value.colors?.[key];
        return typeof color === "string" && /^#[\da-f]{6}$/i.test(color) ? [[key, color]] : [];
      }));
    }
    return calendar;
  }

  function readCalendar(contents) {
    const payload = JSON.parse(contents);
    if (payload?.format !== "calendar-studio" || payload.version !== 1) {
      throw new Error("Choose a .calendar file saved by Calendar Studio.");
    }
    const calendar = normalizeCalendar(payload.calendar);
    if (typeof payload.savedAt === "string") {
      const savedAt = new Date(payload.savedAt);
      if (Number.isFinite(savedAt.getTime())) calendar.releaseSavedAt = savedAt.toISOString();
    }
    return calendar;
  }

  function writeCalendar(calendar, date = new Date()) {
    const savedAt = date.toISOString();
    const stamp = savedAt.replace("T", "_").replaceAll(":", "-").replace(".", "-");
    const label = calendar.name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || themes[calendar.theme];
    const snapshot = { ...calendar };
    delete snapshot.releaseSavedAt;
    delete snapshot.recoveredCopy;
    delete snapshot.monthPreset;
    return {
      filename: `${months[calendar.month]}-${calendar.year}-${label}_${stamp}.calendar`,
      contents: JSON.stringify({ format: "calendar-studio", version: 1, savedAt, calendar: snapshot }),
    };
  }

  return { months, themes, monthThemes, years, paperSizes, orientations, pageFormat, countries, legacyEditions, federalMarks, stickers, regionalStickers, constructionStickers, schemes, colorFields, colorsFor, monthGrid, dateKey, pageObject, themeObjects, createCalendar, starterCalendars, christmasId, christmasCalendar, clamp, readCalendar, writeCalendar };
})();
