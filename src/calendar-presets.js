/* Ready-to-edit monthly pages with a shared U.S. and Canadian holiday schedule. */
globalThis.CalendarPresets = (() => {
  const model = CalendarModel;
  const chineseDate = new Intl.DateTimeFormat("en-US", { calendar: "chinese", timeZone: "UTC", month: "numeric", day: "numeric" });
  const hebrewDate = new Intl.DateTimeFormat("en-US", { calendar: "hebrew", timeZone: "UTC", month: "long", day: "numeric" });
  const us = ["US"];
  const ca = ["CA"];
  const both = ["US", "CA"];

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

  function holidays(year, month) {
    const dates = [
      [[1, "New Year’s Day", both], [nthWeekday(year, 0, 1, 3), "Martin Luther King Jr. Day", us]],
      [[14, "Valentine’s Day"], [nthWeekday(year, 1, 1, 3), "Presidents’ Day", us]],
      [[17, "St. Patrick’s Day"]],
      [[22, "Earth Day"]],
      [[nthWeekday(year, 4, 0, 2), "Mother’s Day"], [mondayOnOrBefore(year, 4, 24), "Victoria Day", ca], [mondayOnOrBefore(year, 4, 31), "Memorial Day", us]],
      [[14, "Flag Day"], [19, "Juneteenth", us], [nthWeekday(year, 5, 0, 3), "Father’s Day"]],
      [[1, "Canada Day", ca], [4, "Independence Day", us]],
      [],
      [[nthWeekday(year, 8, 1, 1), "Labor Day", both], [30, "National Day for Truth and Reconciliation", ca]],
      [[nthWeekday(year, 9, 1, 2), "Thanksgiving", ca], [nthWeekday(year, 9, 1, 2), "Columbus Day", us], [31, "Halloween"]],
      [[11, "Remembrance Day", ca], [11, "Veterans Day", us], [nthWeekday(year, 10, 4, 4), "Thanksgiving", us]],
      [[24, "Christmas Eve"], [25, "Christmas Day", both], [26, "Boxing Day", ca], [31, "New Year’s Eve"]],
    ][month];
    const sunday = easter(year);
    if (sunday.month === month) dates.push([sunday.day, "Easter Sunday"]);
    const friday = new Date(Date.UTC(year, sunday.month, sunday.day - 2));
    if (friday.getUTCMonth() === month) dates.push([friday.getUTCDate(), "Good Friday", ca]);
    if (month <= 1) {
      const lunar = findDay(year, month, chineseDate, "1", "1");
      if (lunar) dates.push([lunar, "Lunar New Year"]);
    }
    if (month >= 10) {
      const firstNight = findDay(year, month, hebrewDate, "Kislev", "24");
      if (firstNight) dates.push([firstNight, "Hanukkah begins at sundown"]);
    }
    return dates.sort(([left], [right]) => left - right);
  }

  function create(year, month, name = "", theme) {
    const calendar = model.createCalendar(year, month, theme || model.monthThemes[month], name);
    if (!theme) {
      calendar.monthlyLayout = month;
      calendar.objects = CalendarDesigns[month].art.map(([sticker, x, y, size, rotation]) =>
        model.pageObject("sticker", { sticker, x, y, size, rotation, preset: true }));
    }
    if (theme === "plain") return calendar;
    for (const [day, label, countries] of holidays(year, month)) {
      const key = model.dateKey(year, month, day);
      const note = calendar.notes[key] ||= { text: "", accent: true };
      note.text = note.text ? `${note.text}\n${label}` : label;
      if (countries) (note.federal ||= []).push({ label, countries });
    }
    return calendar;
  }

  function nextMonth(year, month) {
    if (month < 11) return { year, month: month + 1 };
    if (year < model.years.last) return { year: year + 1, month: 0 };
    return { year, month };
  }

  return { create, holidays, nextMonth };
})();
