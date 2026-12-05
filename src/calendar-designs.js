/* Monthly compositions. Insets are percentages in top, right, bottom, left order.
   Sticker coordinates are the center, width as a page percentage, and rotation. */
globalThis.CalendarDesigns = [
  {
    label: "Snow Day", grid: [19, 6, 17, 6], title: [22, 22, "center"], border: "soft",
    art: [["winter-snowflake", 13, 9.5, 10, -5], ["winter-cocoa", 87, 10, 10.5, 4],
      ["ice-skates", 25, 92, 10, -7], ["new-year-clock", 50, 92, 9.5, 0], ["peace-dove", 75, 92, 10, 6]],
  },
  {
    label: "Love Notes", grid: [21, 15, 11, 6], title: [6, 28, "left"], border: "banded",
    art: [["valentine-hearts", 84, 10, 12, -7], ["lunar-lanterns", 92, 42, 9, 0],
      ["patriotic-rosette", 92, 68, 8.8, -6], ["socks", 26, 94.5, 5.5, -10], ["love-letter", 65, 94.4, 7.7, 4]],
  },
  {
    label: "Spring Showers", grid: [18, 6, 8, 17], title: [28, 6, "right"], border: "dotted",
    art: [["spring-rain-boots", 13, 9.1, 10.4, -4], ["shamrock", 8.1, 35, 9.2, -9],
      ["gnome", 8.5, 59, 8.7, 4], ["maple-syrup", 8.5, 81, 8.8, -5]],
  },
  {
    label: "Earth & Easter", grid: [18, 7, 19, 7], title: [20, 20, "center"], border: "banded",
    art: [["earth-day", 13.5, 9, 10.5, -4], ["spring-butterfly", 86.5, 9.2, 10, 6],
      ["easter-bunny", 29, 90.3, 11, -4], ["good-friday-lilies", 71, 90.3, 10.5, 5]],
  },
  {
    label: "Garden in Bloom", grid: [22, 7, 9, 7], title: [28, 27, "center"], border: "soft",
    art: [["mothers-day", 12, 11, 11.5, -7], ["victoria-crown", 23, 12, 7, 5],
      ["garden-watering-can", 80, 13, 8, -6], ["spring-bouquet", 92, 9.5, 8.8, 6],
      ["memorial-poppies", 50, 95.4, 5.6, 0]],
  },
  {
    label: "Garden Evenings", grid: [19, 16, 16, 6], title: [6, 29, "left"], border: "square",
    art: [["june-strawberries", 83, 9.2, 12, 5], ["june-fireflies", 92, 43, 8.6, 0],
      ["juneteenth-star", 29, 91.8, 11.7, -4], ["fathers-day", 66, 92, 10, 5]],
  },
  {
    label: "Summer Celebration", grid: [22, 6, 20, 6], title: [26, 26, "center"], border: "banded",
    art: [["independence-fireworks", 16, 10.4, 13, -5], ["canada-maple", 84, 10.4, 13, 5],
      ["picnic-basket", 18, 90.3, 10.5, -6], ["parade-bunting", 50, 90.3, 19, 0],
      ["july-lemonade", 82, 90.2, 10, 6]],
  },
  {
    label: "Lake Days", grid: [18, 5, 14, 17], title: [29, 6, "right"], border: "soft",
    art: [["summer-melon", 12, 9, 10, -7], ["canoe-pines", 8.4, 38, 11.5, -7],
      ["summer-beach", 8.4, 65, 10.4, 5], ["august-sandcastle", 55, 93.1, 9.2, 0]],
  },
  {
    label: "Fresh Start", grid: [19, 13, 15, 13], title: [23, 23, "center"], border: "square",
    art: [["september-sunflower", 13, 9.4, 10, -6], ["leaves", 86.5, 9.2, 9.3, 7],
      ["labor-day", 6.5, 44, 8.5, -6], ["orange-shirt", 93.5, 55, 8.5, 6],
      ["school-backpack", 50, 92.2, 9.2, 0]],
  },
  {
    label: "Pumpkin Patch", grid: [20, 6, 20, 6], title: [37, 6, "right"], border: "dotted",
    art: [["halloween-cat", 13, 10, 10, -4], ["halloween-moon", 28, 9, 10, 5],
      ["maple-harvest", 17, 90, 11, -6], ["pumpkin", 50, 90, 11, 0], ["acorns", 83, 90.7, 10, 6]],
  },
  {
    label: "Gather & Remember", grid: [20, 8, 19, 8], title: [22, 22, "center"], border: "square",
    art: [["veterans-day", 14, 9.7, 11, -5], ["remembrance-candle", 86, 9.7, 10, 4],
      ["november-pie", 19, 90.2, 10.5, -4], ["turkey", 50, 90.2, 11, 0], ["hedgehog", 81, 90.2, 10.4, 6]],
  },
  {
    label: "Christmas Village", grid: [20, 6, 21, 6], title: [23, 23, "center"], border: "soft",
    art: [["christmas-holly", 14, 9.6, 14, -8], ["christmas-bells", 86, 9.2, 11, 7],
      ["christmas-cottage", 16, 90.4, 12, -2], ["christmas-tree", 38, 89.8, 12, -2],
      ["christmas-presents", 62, 91, 12, 4], ["christmas-wreath", 84, 90.3, 11.5, 4]],
  },
];
