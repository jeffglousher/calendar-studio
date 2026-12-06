/* The calendar fragment is rendered locally and swapped by HTMX. Photo layers use DOM nodes. */
globalThis.CalendarView = (() => {
  const model = CalendarModel;
  const paper = document.getElementById("paper");
  const paperLabel = document.getElementById("paper-label");
  const pageSize = document.getElementById("print-page-size");
  const content = document.querySelector(".paper-content");
  const dates = document.getElementById("calendar-dates");
  const objects = document.getElementById("calendar-objects");
  const asset = sticker => `assets/${sticker}.png`;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function itemLabel(item) {
    if (item.type === "text") return item.text.replace(/\s+/g, " ").slice(0, 45) || "Text";
    return item.type === "photo" ? item.label || "Photo" : model.stickers[item.sticker];
  }

  function position(node, item) {
    node.style.left = `${item.x}%`;
    node.style.top = `${item.y}%`;
    node.style.width = `${item.size}%`;
    node.style.setProperty("--object-size", item.size);
    node.style.setProperty("--rotation", `${item.rotation}deg`);
  }

  function setColor(key, color) {
    content.style.setProperty(`--page-${key}`, color);
  }

  function holidayLabel(mark) {
    return `${mark.label}, federal holiday in ${mark.countries.map(code => model.countries[code]).join(" and ")}`;
  }

  function holidayLine(tag, mark) {
    const node = element(tag, "holiday-line", mark.label);
    node.dataset.countries = mark.countries.join("·");
    node.setAttribute("aria-label", holidayLabel(mark));
    return node;
  }

  function headingFor(calendar) {
    const heading = element("div", calendar.name ? "calendar-heading has-name" : "calendar-heading");
    const design = CalendarDesigns[calendar.monthlyLayout];
    if (design) {
      const [left, right, align] = design.title;
      heading.style.left = `${left}%`;
      heading.style.right = `${right}%`;
      heading.style.textAlign = align;
    }
    const title = element("h2", "paper-title", `${model.months[calendar.month]} `);
    title.append(element("span", "", calendar.year));
    const name = element("div", "page-name", calendar.name);
    if (calendar.name) {
      const length = calendar.name.length;
      const size = length <= 12 ? 4.8 : Math.min(3, 128 / length);
      name.style.setProperty("--name-size", `${size}cqw`);
    }
    heading.append(name, title);
    return heading;
  }

  function gridFor(calendar) {
    const grid = element("div", "calendar");
    const design = CalendarDesigns[calendar.monthlyLayout];
    if (design) {
      grid.style.inset = design.grid.map(inset => `${inset}%`).join(" ");
      grid.dataset.border = design.border;
    }
    const { dates, weeks, labels } = model.monthGrid(calendar.year, calendar.month, calendar.weekStart);
    grid.style.setProperty("--weeks", weeks);
    grid.style.setProperty("--note-lines", weeks === 6 ? 2 : 3);
    const weekdayRow = element("div", "weekdays");
    for (const label of labels) weekdayRow.append(element("div", "weekday", label));
    const dateGrid = element("div", "dates");
    for (const day of dates) {
      if (!day) {
        dateGrid.append(element("div", "day"));
        continue;
      }
      const date = model.dateKey(calendar.year, calendar.month, day);
      const note = calendar.notes[date];
      const marks = new Map(model.federalMarks(note).map(mark => [mark.label, mark]));
      const button = element("button", "day");
      button.type = "button";
      button.dataset.date = date;
      button.setAttribute("aria-haspopup", "dialog");
      const description = marks.size ? note.text.split(/\r?\n/).map(line => {
        const mark = marks.get(line);
        return mark ? holidayLabel(mark) : line;
      }).join("\n") : note?.text;
      button.setAttribute("aria-label", `${model.months[calendar.month]} ${day}${description ? `, ${description}` : ""}`);
      if (description) button.title = description;
      button.append(element("span", "day-number", day));
      if (note?.text) {
        const text = element("span", `date-note${note.accent ? " accent" : ""}`);
        if (marks.size) {
          text.classList.add("has-federal");
          note.text.split(/\r?\n/).forEach((line, index) => {
            if (index) text.append("\n");
            const mark = marks.get(line);
            text.append(mark ? holidayLine("span", mark) : line);
          });
        } else {
          text.textContent = note.text;
        }
        button.append(text);
      }
      dateGrid.append(button);
    }
    grid.append(weekdayRow, dateGrid);
    return grid;
  }

  function objectNode(item, selectedId) {
    const selected = item.id === selectedId;
    const node = element("button", `page-object${selected ? " selected" : ""}${item.type === "text" ? " text-object" : ""}`);
    node.type = "button";
    node.dataset.id = item.id;
    node.setAttribute("aria-label", itemLabel(item));
    node.setAttribute("aria-pressed", String(selected));
    position(node, item);
    if (item.type === "text") {
      node.textContent = item.text;
      node.style.color = item.color;
    } else {
      const image = element("img");
      image.src = item.type === "sticker" ? asset(item.sticker) : item.src;
      image.alt = "";
      image.draggable = false;
      node.append(image);
    }
    return node;
  }

  function renderDates(calendar) {
    content.dataset.theme = calendar.theme;
    for (const [key, color] of Object.entries(model.colorsFor(calendar))) setColor(key, color);
    // Building and serializing DOM nodes escapes notes and titles before HTMX parses the fragment.
    htmx.swap(dates, headingFor(calendar).outerHTML + gridFor(calendar).outerHTML, {
      swapStyle: "innerHTML", swapDelay: 0, settleDelay: 0, ignoreTitle: true,
    });
  }

  function render(calendar, selectedId) {
    const { paperSize, orientation, width, height, label } = model.pageFormat(calendar);
    const ratio = width / height;
    const printWidth = Math.min(width - .6, (height - .46) * ratio);
    const printRule = `@page { size: ${paperSize} ${orientation}; }`;
    if (pageSize.textContent !== printRule) pageSize.textContent = printRule;
    paper.style.setProperty("--page-ratio", ratio);
    paper.style.setProperty("--print-width", `${printWidth}in`);
    paper.dataset.orientation = orientation;
    paperLabel.textContent = label;
    renderDates(calendar);
    objects.replaceChildren(...calendar.objects.map(item => objectNode(item, selectedId)));
  }

  return { asset, element, itemLabel, holidayLine, position, setColor, renderDates, render };
})();
