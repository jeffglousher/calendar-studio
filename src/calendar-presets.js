/* Ready-to-edit monthly pages and recurring U.S. observances. */
globalThis.CalendarPresets = (() => {
  const model = CalendarModel;
  const artwork = [
    ["new-year-clock", "peace-dove", "socks", "christmas-cottage", "christmas-snowman", "peace-dove"],
    ["valentine-hearts", "patriotic-rosette", "mothers-day", "valentine-hearts", "valentine-hearts", "peace-dove"],
    ["shamrock", "spring-butterfly", "shamrock", "spring-bouquet", "spring-butterfly", "shamrock"],
    ["earth-day", "spring-bouquet", "spring-butterfly", "spring-bouquet", "earth-day", "spring-butterfly"],
    ["mothers-day", "memorial-poppies", "spring-bouquet", "mothers-day", "memorial-poppies", "spring-butterfly"],
    ["fathers-day", "juneteenth-star", "summer-beach", "patriotic-rosette", "juneteenth-star", "summer-melon"],
    ["independence-fireworks", "patriotic-rosette", "summer-beach", "independence-fireworks", "summer-melon", "summer-beach"],
    ["summer-melon", "school-backpack", "summer-beach", "summer-melon", "school-backpack", "summer-beach"],
    ["labor-day", "leaves", "school-backpack", "acorns", "labor-day", "squirrel"],
    ["halloween-cat", "leaves", "pumpkin", "halloween-cat", "wreath", "pumpkin"],
    ["veterans-day", "acorns", "leaves", "turkey", "pumpkin", "memorial-poppies"],
    ["christmas-holly", "christmas-bells", "christmas-tree", "christmas-presents", "christmas-cottage", "new-year-clock"],
  ];
  const placements = [[13, 9.3, 9, -5], [87, 9.3, 9, 5], [15, 90.3, 9.8, -6], [38, 90.3, 9.8, 3], [62, 90.3, 9.8, -3], [85, 90.3, 9.8, 6]];
  const chineseDate = new Intl.DateTimeFormat("en-US", { calendar: "chinese", timeZone: "UTC", month: "numeric", day: "numeric" });
  const hebrewDate = new Intl.DateTimeFormat("en-US", { calendar: "hebrew", timeZone: "UTC", month: "long", day: "numeric" });

  function nthWeekday(year, month, weekday, occurrence) {
    const firstWeekday = new Date(year, month, 1).getDay();
    return 1 + (weekday - firstWeekday + 7) % 7 + 7 * (occurrence - 1);
  }

  function lastMonday(year, month) {
    const last = new Date(year, month + 1, 0);
    return last.getDate() - (last.getDay() + 6) % 7;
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

  function holidays(year, month) {
    const dates = [
      [[1, "New Year’s Day"], [nthWeekday(year, 0, 1, 3), "Martin Luther King Jr. Day"]],
      [[14, "Valentine’s Day"], [nthWeekday(year, 1, 1, 3), "Presidents’ Day"]],
      [[17, "St. Patrick’s Day"]],
      [[22, "Earth Day"]],
      [[nthWeekday(year, 4, 0, 2), "Mother’s Day"], [lastMonday(year, 4), "Memorial Day"]],
      [[14, "Flag Day"], [19, "Juneteenth"], [nthWeekday(year, 5, 0, 3), "Father’s Day"]],
      [[4, "Independence Day"]],
      [],
      [[nthWeekday(year, 8, 1, 1), "Labor Day"]],
      [[nthWeekday(year, 9, 1, 2), "Columbus Day / Indigenous Peoples’ Day"], [31, "Halloween"]],
      [[11, "Veterans Day"], [nthWeekday(year, 10, 4, 4), "Thanksgiving"]],
      [[24, "Christmas Eve"], [25, "Christmas Day"], [31, "New Year’s Eve"]],
    ][month];
    const sunday = easter(year);
    if (sunday.month === month) dates.push([sunday.day, "Easter Sunday", "easter-bunny"]);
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

  function stickersForMonth(year, month, events = holidays(year, month)) {
    const stickers = artwork[month].slice();
    const movingHoliday = events.find(([, , sticker]) => sticker)?.[2];
    if (movingHoliday) stickers[3] = movingHoliday;
    return stickers;
  }

  function create(year, month, name = "") {
    const calendar = model.createCalendar(year, month, model.monthThemes[month], name);
    const events = holidays(year, month);
    for (const [day, name] of events) {
      const key = model.dateKey(year, month, day);
      const text = calendar.notes[key] ? `${calendar.notes[key].text}\n${name}` : name;
      calendar.notes[key] = { text, accent: true };
    }
    calendar.objects = stickersForMonth(year, month, events).map((sticker, index) => {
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
