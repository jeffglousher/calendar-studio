/* Document data and layout rules. This file also runs under Node for local checks. */
globalThis.CalendarModel = (() => {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const themes = { woodland: "Woodland", dotted: "Dotted", plain: "Plain" };
  const stickers = {
    leaves: "Fall leaves", pumpkin: "Pumpkin", hedgehog: "Hedgehog", squirrel: "Squirrel", turkey: "Turkey",
    gnome: "Gnome", socks: "Cozy socks", truck: "Pumpkin truck", wreath: "Leaf wreath", acorns: "Acorns",
  };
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

  function themeObjects(theme) {
    const placements = theme === "woodland" ? [
      ["leaves", 13, 10, 11.5, -12], ["acorns", 87.5, 10, 9, 10],
      ["leaves", 8.5, 87.5, 12, -22], ["pumpkin", 23, 87.5, 14, -8],
      ["hedgehog", 41, 89, 14, 0], ["squirrel", 58.5, 88, 13, 4],
      ["turkey", 76, 87.5, 14, 3], ["leaves", 91, 88, 10.5, 27],
    ] : theme === "dotted" ? [
      ["gnome", 9.5, 10.5, 10, -7], ["wreath", 77, 10, 7.5, 8], ["gnome", 90.5, 12, 10, 7],
      ["socks", 7.5, 26, 10, -14], ["pumpkin", 7.5, 47, 10, -9], ["leaves", 7.5, 65, 10.5, 12],
      ["acorns", 92, 33, 8, 10], ["turkey", 92, 53, 10, 9], ["leaves", 92, 69, 8, 18],
      ["pumpkin", 18.5, 87, 13, 0], ["wreath", 32, 87.5, 11, -12],
      ["gnome", 67, 87, 12, -4], ["truck", 83, 88, 15, 5],
    ] : [];

    const objects = placements.map(([sticker, x, y, size, rotation]) =>
      pageObject("sticker", { sticker, x, y, size, rotation, preset: true }));
    if (theme === "dotted") {
      objects.push(pageObject("text", { text: "Welcome\nFall", color: "#945035", x: 50, y: 86, size: 19, preset: true }));
    }
    return objects;
  }

  function createCalendar(year, month, theme, name = "") {
    return { id: uid(), year, month, theme, name, weekStart: 0, notes: {}, objects: themeObjects(theme) };
  }

  function starterCalendars() {
    const woodland = createCalendar(2026, 10, "woodland");
    const dotted = createCalendar(2026, 10, "dotted");
    woodland.id = "november-2026-woodland";
    dotted.id = "november-2026-dotted";
    woodland.notes["2026-11-26"] = { text: "Thanksgiving", accent: true };
    return [woodland, dotted];
  }

  function normalizeCalendar(value) {
    const invalid = () => { throw new Error("This file does not contain a supported calendar."); };
    const isNumber = (input, min, max) => Number.isFinite(input) && input >= min && input <= max;
    const isInteger = (input, min, max) => Number.isInteger(input) && isNumber(input, min, max);
    if (!value || !isInteger(value.year, 1900, 2199) || !isInteger(value.month, 0, 11) ||
        !Object.hasOwn(themes, value.theme) || !isInteger(value.weekStart, 0, 1) ||
        !value.notes || typeof value.notes !== "object" || !Array.isArray(value.objects)) invalid();

    const notes = Object.create(null);
    for (const [key, note] of Object.entries(value.notes)) {
      if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.test(key) || typeof note?.text !== "string") invalid();
      notes[key] = { text: note.text.slice(0, 240), accent: note.accent === true };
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

    return {
      id: uid(), year: value.year, month: value.month, theme: value.theme,
      name: typeof value.name === "string" ? value.name.slice(0, 60) : "",
      weekStart: value.weekStart, notes, objects,
    };
  }

  function readCalendar(contents) {
    const payload = JSON.parse(contents);
    if (payload?.format !== "calendar-studio" || payload.version !== 1) {
      throw new Error("Choose a Calendar Studio file saved with Save file.");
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
    return {
      filename: `${months[calendar.month]}-${calendar.year}-${label}_${stamp}.calendar`,
      contents: JSON.stringify({ format: "calendar-studio", version: 1, savedAt, calendar: snapshot }),
    };
  }

  return { months, themes, stickers, monthGrid, dateKey, pageObject, themeObjects, createCalendar, starterCalendars, clamp, readCalendar, writeCalendar };
})();
