/* Ready-to-edit monthly pages and recurring U.S. and Canadian observances. */
globalThis.CalendarPresets = (() => {
  const model = CalendarModel;
  const artwork = [
    ["new-year-clock", "peace-dove", "socks", "christmas-cottage", "christmas-snowman", "peace-dove"],
    ["valentine-hearts", "patriotic-rosette", "mothers-day", "valentine-hearts", "valentine-hearts", "peace-dove"],
    ["shamrock", "spring-butterfly", "shamrock", "spring-bouquet", "spring-butterfly", "shamrock"],
    ["earth-day", "spring-bouquet", "spring-butterfly", "spring-bouquet", "earth-day", "spring-butterfly"],
    ["mothers-day", "memorial-poppies", "spring-bouquet", "mothers-day", "memorial-poppies", "spring-butterfly"],
    ["fathers-day", "juneteenth-star", "summer-beach", "patriotic-rosette", "juneteenth-star", "summer-melon"],
    ["independence-fireworks", "patriotic-rosette", "summer-beach", "parade-bunting", "summer-melon", "picnic-basket"],
    ["summer-melon", "school-backpack", "summer-beach", "picnic-basket", "school-backpack", "summer-beach"],
    ["labor-day", "leaves", "school-backpack", "acorns", "labor-day", "squirrel"],
    ["halloween-cat", "leaves", "pumpkin", "halloween-cat", "wreath", "pumpkin"],
    ["veterans-day", "acorns", "leaves", "turkey", "pumpkin", "memorial-poppies"],
    ["christmas-holly", "christmas-bells", "christmas-tree", "christmas-presents", "christmas-cottage", "new-year-clock"],
  ];
  // Each edition replaces only the seasonal artwork slots it needs.
  const canadaArtwork = [
    { 1: "ice-skates", 5: "maple-syrup" },
    { 1: "ice-skates" },
    {},
    {},
    { 1: "victoria-crown", 4: "maple-syrup" },
    { 1: "canoe-pines", 3: "picnic-basket", 4: "maple-syrup" },
    { 0: "canada-maple", 1: "canoe-pines", 3: "canada-maple" },
    { 2: "canoe-pines" },
    { 1: "orange-shirt", 4: "maple-harvest" },
    { 1: "maple-harvest", 4: "maple-harvest" },
    { 0: "remembrance-candle", 3: "maple-syrup", 5: "memorial-poppies" },
    { 4: "boxing-day-gift" },
  ];
  const combinedArtwork = [
    { 4: "ice-skates" }, {}, {}, {}, { 2: "victoria-crown" }, { 2: "canoe-pines" },
    { 1: "canada-maple", 4: "canoe-pines" }, { 2: "canoe-pines" }, { 1: "orange-shirt" },
    { 1: "maple-harvest" }, { 1: "remembrance-candle" }, { 4: "boxing-day-gift" },
  ];
  const placements = [[13, 9.3, 9, -5], [87, 9.3, 9, 5], [15, 90.3, 9.8, -6], [38, 90.3, 9.8, 3], [62, 90.3, 9.8, -3], [85, 90.3, 9.8, 6]];
  const chineseDate = new Intl.DateTimeFormat("en-US", { calendar: "chinese", timeZone: "UTC", month: "numeric", day: "numeric" });
  const hebrewDate = new Intl.DateTimeFormat("en-US", { calendar: "hebrew", timeZone: "UTC", month: "long", day: "numeric" });

  function nthWeekday(year, month, weekday, occurrence) {
    const firstWeekday = new Date(year, month, 1).getDay();
    return 1 + (weekday - firstWeekday + 7) % 7 + 7 * (occurrence - 1);
  }

  function mondayOnOrBefore(year, month, day) {
    return day - (new Date(year, month, day).getDay() + 6) % 7;
  }

  // Oudin's Gregorian computus, as documented by the U.S. Naval Observatory.
  function easter(year) {
    const floor = Math.floor;
    const century = floor(year / 100);
    const goldenNumber = year % 19;
    const leapCorrection = floor((century - 17) / 25);
    let moon = (century - floor(century / 4) - floor((century - leapCorrection) / 3) + 19 * goldenNumber + 15) % 30;
    moon -= floor(moon / 28) * (1 - floor(moon / 28) * floor(29 / (moon + 1)) * floor((21 - goldenNumber) / 11));
    const weekday = (year + floor(year / 4) + moon + 2 - century + floor(century / 4)) % 7;
    const offset = moon - weekday;
    const month = 3 + floor((offset + 40) / 44);
    return { month: month - 1, day: offset + 28 - 31 * floor(month / 4) };
  }

  function findDay(year, month, formatter, wantedMonth, wantedDay) {
    const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    for (let day = 1; day <= days; day++) {
      const parts = formatter.formatToParts(new Date(Date.UTC(year, month, day)));
      if (parts.some(part => part.type === "month" && part.value === wantedMonth) &&
          parts.some(part => part.type === "day" && part.value === wantedDay)) return day;
    }
    return null;
  }

  function holidays(year, month, region = "us") {
    region = model.holidayRegion(region);
    const labor = { us: "Labor Day", ca: "Labour Day", both: "Labor / Labour Day" };
    const dates = [
      [[1, "New Year’s Day"]],
      [[14, "Valentine’s Day"]],
      [[17, "St. Patrick’s Day"]],
      [[22, "Earth Day"]],
      [[nthWeekday(year, 4, 0, 2), "Mother’s Day"]],
      [[nthWeekday(year, 5, 0, 3), "Father’s Day"]],
      [],
      [],
      [[nthWeekday(year, 8, 1, 1), labor[region]]],
      [[31, "Halloween"]],
      [],
      [[24, "Christmas Eve"], [25, "Christmas Day"], [31, "New Year’s Eve"]],
    ][month];
    if (region !== "ca") {
      dates.push(...[
        [[nthWeekday(year, 0, 1, 3), "Martin Luther King Jr. Day"]],
        [[nthWeekday(year, 1, 1, 3), "Presidents’ Day"]],
        [], [], [[mondayOnOrBefore(year, 4, 31), "Memorial Day"]],
        [[14, "Flag Day"], [19, "Juneteenth"]],
        [[4, "Independence Day"]], [], [],
        [[nthWeekday(year, 9, 1, 2), "Columbus Day / Indigenous Peoples’ Day"]],
        [[11, "Veterans Day"], [nthWeekday(year, 10, 4, 4), region === "both" ? "Thanksgiving (U.S.)" : "Thanksgiving"]],
        [],
      ][month]);
    }
    const sunday = easter(year);
    if (sunday.month === month) dates.push([sunday.day, "Easter Sunday", "easter-bunny"]);
    if (region !== "us") {
      dates.unshift(...[
        [], [], [], [], [[mondayOnOrBefore(year, 4, 24), "Victoria Day"]], [],
        [[1, "Canada Day"]], [], [[30, "National Day for Truth and Reconciliation"]],
        [[nthWeekday(year, 9, 1, 2), region === "both" ? "Thanksgiving (Canada)" : "Thanksgiving"]],
        [[11, "Remembrance Day"]], [[26, "Boxing Day"]],
      ][month]);
      const friday = new Date(Date.UTC(year, sunday.month, sunday.day - 2));
      if (friday.getUTCMonth() === month) dates.push([friday.getUTCDate(), "Good Friday", "good-friday-lilies"]);
    }
    if (month <= 1) {
      const lunar = findDay(year, month, chineseDate, "1", "1");
      if (lunar) dates.push([lunar, "Lunar New Year", "lunar-lanterns"]);
    }
    if (month >= 10) {
      const firstNight = findDay(year, month, hebrewDate, "Kislev", "24");
      if (firstNight) dates.push([firstNight, "Hanukkah begins at sundown", "hanukkah-dreidel"]);
    }
    return dates.sort(([left], [right]) => left - right);
  }

  function stickersForMonth(year, month, region = "us", events = holidays(year, month, region)) {
    const stickers = artwork[month].slice();
    const replacements = region === "ca" ? canadaArtwork[month] : region === "both" ? combinedArtwork[month] : {};
    for (const [slot, sticker] of Object.entries(replacements)) stickers[slot] = sticker;
    const movingHolidays = events.flatMap(([, , sticker]) => sticker ? [sticker] : []);
    movingHolidays.forEach((sticker, index) => { stickers[3 - index] = sticker; });
    return stickers;
  }

  function create(year, month, name = "", region = "us") {
    const calendar = model.createCalendar(year, month, model.monthThemes[month], name);
    calendar.holidayRegion = model.holidayRegion(region);
    const events = holidays(year, month, calendar.holidayRegion);
    for (const [day, name] of events) {
      const key = model.dateKey(year, month, day);
      const text = calendar.notes[key] ? `${calendar.notes[key].text}\n${name}` : name;
      calendar.notes[key] = { text, accent: true };
    }
    calendar.objects = stickersForMonth(year, month, calendar.holidayRegion, events).map((sticker, index) => {
      const [x, y, size, rotation] = placements[index];
      return model.pageObject("sticker", { sticker, x, y, size, rotation, preset: true });
    });
    return calendar;
  }

  function nextMonth(year, month) {
    if (month < 11) return { year, month: month + 1 };
    if (year < model.years.last) return { year: year + 1, month: 0 };
    return { year, month };
  }

  return { create, holidays, stickersForMonth, nextMonth };
})();
