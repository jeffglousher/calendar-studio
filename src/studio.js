(() => {
  const model = CalendarModel;
  const presets = CalendarPresets;
  const view = CalendarView;
  const { asset, element, itemLabel, position } = view;
  const byId = id => document.getElementById(id);
  const paper = byId("paper");
  const historyByCalendar = new Map();
  const themeButtons = Object.entries(model.themes).map(([id, name]) => {
    const button = element("button", "style-choice", name);
    button.type = "button";
    button.dataset.theme = id;
    const swatch = element("span", `style-preview ${id}`);
    swatch.setAttribute("aria-hidden", "true");
    const colors = model.colorsFor({ theme: id });
    swatch.style.setProperty("--swatch-line", colors.grid);
    swatch.style.setProperty("--swatch-fill", colors.weekdays);
    button.prepend(swatch);
    byId("theme-choices").append(button);
    return button;
  });
  const colorInputs = new Map();
  const releaseDate = new Intl.DateTimeFormat(undefined, {
    year: "2-digit", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit", fractionalSecondDigits: 3,
  });
  let library;
  let calendars = [];
  let activeId;
  let selectedId = "";
  let activeDay;
  let editingTextId;
  let drag;
  let saveNumber = 0;

  const current = () => calendars.find(calendar => calendar.id === activeId);
  const selected = () => current()?.objects.find(item => item.id === selectedId);

  function status(message, error = false) {
    byId("save-status").textContent = message;
    byId("save-status").dataset.error = error;
  }

  async function persist(changed = [], addOnly = false) {
    const number = ++saveNumber;
    if (library) status("Autosaving draft…");
    try {
      if (!library) throw new Error("Local storage is unavailable.");
      const { recoveredCopy } = await library.save(activeId, changed, { addOnly });
      if (number === saveNumber) {
        status(recoveredCopy ? "Recovered draft saved in this browser after an edit in another tab." : "Draft autosaved in this browser");
      }
    } catch {
      if (number === saveNumber) status("Draft autosave unavailable. Use Save version to keep your work.", true);
    }
  }

  function history() {
    if (!historyByCalendar.has(activeId)) historyByCalendar.set(activeId, { undo: [], redo: [] });
    return historyByCalendar.get(activeId);
  }

  function commit(edit, refresh = render) {
    if (!current()) return;
    const changes = history();
    changes.undo.push(structuredClone(current()));
    if (changes.undo.length > 30) changes.undo.shift();
    changes.redo.length = 0;
    edit(current());
    refresh();
    renderHistory();
    persist([current()]);
  }

  function travel(direction) {
    if (!current()) return;
    const changes = history();
    const previous = changes[direction].pop();
    if (!previous) return;
    changes[direction === "undo" ? "redo" : "undo"].push(current());
    calendars[calendars.findIndex(calendar => calendar.id === activeId)] = previous;
    render();
    persist([current()]);
  }

  function renderHistory() {
    const changes = history();
    byId("undo").disabled = !changes.undo.length;
    byId("redo").disabled = !changes.redo.length;
  }

  function calendarLabel(calendar) {
    const date = `${model.months[calendar.month]} ${calendar.year}`;
    const label = `${date} · ${calendar.name || model.themes[calendar.theme]}`;
    const region = model.legacyEditions[calendar.holidayRegion];
    const edition = region ? ` · ${region}` : "";
    const release = calendar.releaseSavedAt ? ` · ${releaseDate.format(new Date(calendar.releaseSavedAt))}` : "";
    return label + edition + release + (calendar.recoveredCopy ? " · Recovered draft" : "");
  }

  function renderSelection() {
    const items = current().objects;
    const item = selected();
    byId("add-tools").hidden = Boolean(item);
    byId("item-browser").hidden = Boolean(item);
    byId("object-controls").hidden = !item;
    if (!item) {
      selectedId = "";
      byId("empty-items").hidden = Boolean(items.length);
      byId("layers").replaceChildren(...items.slice().reverse().map((layer, index) => {
        const row = element("li");
        const button = element("button", "layer-item", itemLabel(layer));
        button.type = "button";
        button.dataset.layerId = layer.id;
        if (items.length > 1) {
          const order = index === 0 ? "Front" : index === items.length - 1 ? "Back" : `${index + 1} of ${items.length}`;
          button.append(element("small", "", order));
        }
        row.append(button);
        return row;
      }));
      return;
    }
    byId("selected-item").textContent = itemLabel(item);
    byId("size").value = item.size;
    byId("rotation").value = item.rotation;
    byId("size-value").value = `${Math.round(item.size)}%`;
    byId("rotation-value").value = `${Math.round(item.rotation)}°`;
    byId("edit-text").hidden = item.type !== "text";
    byId("object-color-field").hidden = item.type !== "text";
    if (item.type === "text") byId("object-color").value = item.color;
    byId("raise").disabled = items.at(-1) === item;
    byId("lower").disabled = items[0] === item;
  }

  function showEditor(items) {
    byId("calendar-settings").hidden = items;
    byId("page-items").hidden = !items;
    byId("settings-mode").setAttribute("aria-pressed", String(!items));
    byId("items-mode").setAttribute("aria-pressed", String(items));
  }

  function selectItem(id) {
    if (id) showEditor(true);
    if (selectedId === id) return;
    selectedId = id;
    for (const node of paper.querySelectorAll(".page-object")) {
      const isSelected = node.dataset.id === id;
      node.classList.toggle("selected", isSelected);
      node.setAttribute("aria-pressed", String(isSelected));
    }
    renderSelection();
  }

  function render() {
    const calendar = current();
    byId("documents").replaceChildren(...calendars.map(saved => new Option(calendarLabel(saved), saved.id)));
    byId("documents").value = activeId;
    byId("documents").title = calendarLabel(calendar);
    byId("month").value = calendar.month;
    byId("year").value = calendar.year;
    byId("name").value = calendar.name;
    byId("week-start").value = calendar.weekStart;
    const format = model.pageFormat(calendar);
    byId("paper-size").value = format.paperSize;
    byId("orientation").value = format.orientation;
    for (const button of themeButtons) button.setAttribute("aria-pressed", String(button.dataset.theme === calendar.theme));
    byId("scheme").value = calendar.scheme || "default";
    byId("theme-summary").textContent = `Theme · ${CalendarDesigns[calendar.monthlyLayout]?.label || model.themes[calendar.theme]}`;
    byId("colors-summary").textContent = `Colors · ${model.schemes[calendar.scheme] || model.schemes.default}`;
    byId("custom-colors").hidden = calendar.scheme !== "custom";
    const colors = model.colorsFor(calendar);
    for (const [key, input] of colorInputs) input.value = colors[key];
    renderSelection();
    view.render(calendar, selectedId);
    renderHistory();
  }

  function activate(calendar, changed) {
    activeId = calendar.id;
    selectedId = "";
    showEditor(false);
    render();
    persist(changed, true);
  }

  function addCalendar(calendar) {
    calendars.push(calendar);
    activate(calendar, [calendar]);
  }

  function addObjects(items) {
    selectedId = items.at(-1).id;
    showEditor(true);
    commit(calendar => calendar.objects.push(...items));
    byId("selected-item").focus();
  }

  function editObject(values, refresh = render) {
    if (!selected()) return;
    commit(() => Object.assign(selected(), { ...values, preset: false }), refresh);
  }

  function openDay(date) {
    activeDay = date;
    const calendar = current();
    const number = Number(date.slice(-2));
    const note = calendar.notes[date];
    byId("day-title").textContent = new Intl.DateTimeFormat("en-US", { dateStyle: "full" }).format(new Date(calendar.year, calendar.month, number));
    byId("day-note").value = note?.text || "";
    byId("day-accent").checked = note?.accent || false;
    const marks = model.federalMarks(note);
    byId("day-holidays").replaceChildren(...marks.map(mark => view.holidayLine("li", mark)));
    byId("day-holidays").hidden = !marks.length;
    byId("day-dialog").showModal();
    byId("day-note").focus();
  }

  async function encodePhoto(file) {
    if (!/^image\/(png|jpeg|webp|avif|gif|bmp|x-ms-bmp)$/.test(file.type)) throw new Error("Unsupported image type");
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = element("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      const size = Math.min(21, 23 * canvas.width / canvas.height);
      return model.pageObject("photo", { src: canvas.toDataURL("image/webp", .89), label: file.name.slice(0, 90), size: Math.max(5, size), x: 50, y: 87 });
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function ready() {
    try {
      library = await CalendarLibrary.open();
      const saved = library.initial;
      if (saved?.calendars?.length) {
        calendars = saved.calendars;
        activeId = saved.activeId;
      }
    } catch {
      library = undefined;
    }
    let additions = [];
    if (!calendars.length) {
      calendars = model.starterCalendars();
      additions = calendars;
    } else if (!calendars.some(calendar => calendar.id === model.christmasId)) {
      const christmas = model.christmasCalendar();
      calendars.push(christmas);
      additions.push(christmas);
    }
    const requestedId = new URLSearchParams(location.hash.slice(1)).get("calendar");
    const requested = calendars.find(calendar => calendar.id === requestedId);
    activate(requested || current() || calendars[0], additions);
    if (requested) window.history.replaceState(null, "", location.href.split("#")[0]);
    CalendarFiles.connect({ library, current, addCalendar });
    const loadingScreen = byId("loading-screen");
    const animations = loadingScreen.getAnimations?.({ subtree: true }) || [];
    await Promise.allSettled(animations.map(animation => animation.finished));
    loadingScreen.hidden = true;
    document.querySelector(".topbar").inert = false;
    byId("workspace").inert = false;
  }

  for (const id of ["month", "new-month"]) byId(id).append(...model.months.map((month, index) => new Option(month, index)));
  const suggestedTheme = new Option("", "");
  byId("new-theme").append(suggestedTheme, ...Object.entries(model.themes).map(([id, label]) => new Option(label, id)));
  byId("scheme").append(...Object.entries(model.schemes).map(([id, label]) => new Option(label, id)));
  byId("paper-size").append(...Object.entries(model.paperSizes).map(([id, size]) => new Option(size.name, id)));
  byId("orientation").append(...Object.entries(model.orientations).map(([id, label]) => new Option(label, id)));
  for (const [key, name] of Object.entries(model.colorFields)) {
    const label = element("label", "page-color", name);
    const input = element("input");
    input.id = `page-${key}`;
    input.type = "color";
    input.addEventListener("input", () => {
      view.setColor(key, input.value);
    });
    input.addEventListener("change", () => commit(calendar => {
      calendar.colors = { ...model.colorsFor(calendar), [key]: input.value };
      calendar.scheme = "custom";
    }));
    colorInputs.set(key, input);
    label.append(input);
    byId("page-colors").append(label);
  }

  byId("documents").addEventListener("change", event => {
    activate(calendars.find(calendar => calendar.id === event.target.value));
    byId("library-dialog").close();
  });
  byId("month").addEventListener("change", event => commit(calendar => { calendar.month = Number(event.target.value); }));
  byId("year").addEventListener("change", event => {
    const input = event.target;
    if (!input.checkValidity()) {
      input.reportValidity();
      input.value = current().year;
      return;
    }
    commit(calendar => { calendar.year = input.valueAsNumber; });
  });
  byId("name").addEventListener("change", event => commit(calendar => { calendar.name = event.target.value.trim(); }));
  byId("week-start").addEventListener("change", event => commit(calendar => { calendar.weekStart = Number(event.target.value); }));
  byId("paper-size").addEventListener("change", event => commit(calendar => { calendar.paperSize = event.target.value; }));
  byId("orientation").addEventListener("change", event => commit(calendar => { calendar.orientation = event.target.value; }));
  byId("scheme").addEventListener("change", event => commit(calendar => {
    const scheme = event.target.value;
      if (scheme === "custom" && !calendar.colors) calendar.colors = { ...model.colorsFor(calendar) };
    calendar.scheme = scheme;
  }));
  for (const button of themeButtons) {
    button.addEventListener("click", () => {
      const theme = button.dataset.theme;
      if (!current() || current().theme === theme) return;
      commit(calendar => {
        calendar.theme = theme;
        delete calendar.monthlyLayout;
        calendar.objects = [...model.themeObjects(theme), ...calendar.objects.filter(item => !item.preset)];
      });
    });
  }

  function updateSuggestedTheme() {
    const month = Number(byId("new-month").value);
    suggestedTheme.textContent = `Monthly preset · ${CalendarDesigns[month].label}`;
    const customTheme = byId("new-theme").value !== "";
    byId("preset-hint").hidden = customTheme;
  }

  byId("new-month").addEventListener("change", updateSuggestedTheme);
  byId("new-theme").addEventListener("change", updateSuggestedTheme);
  byId("new-calendar").addEventListener("click", () => {
    if (!current()) return;
    const { year, month } = presets.nextMonth(current().year, current().month);
    byId("new-month").value = month;
    byId("new-year").value = year;
    byId("new-name").value = "";
    byId("new-theme").value = "";
    updateSuggestedTheme();
    byId("reuse-layout").checked = false;
    byId("new-theme-field").hidden = false;
    byId("new-dialog").showModal();
  });
  byId("reuse-layout").addEventListener("change", event => { byId("new-theme-field").hidden = event.target.checked; });
  byId("new-form").addEventListener("submit", event => {
    event.preventDefault();
    const reuse = byId("reuse-layout").checked;
    const month = Number(byId("new-month").value);
    const year = byId("new-year").valueAsNumber;
    const name = byId("new-name").value.trim();
    const theme = reuse ? current().theme : byId("new-theme").value;
    const calendar = reuse ? model.createCalendar(year, month, theme, name) : presets.create(year, month, name, theme);
    if (reuse) {
      calendar.objects = structuredClone(current().objects);
      calendar.weekStart = current().weekStart;
      calendar.scheme = current().scheme || "default";
      const { paperSize, orientation } = model.pageFormat(current());
      Object.assign(calendar, { paperSize, orientation });
      if (current().colors) calendar.colors = { ...current().colors };
      if (Number.isInteger(current().monthlyLayout)) calendar.monthlyLayout = current().monthlyLayout;
    }
    byId("new-dialog").close();
    addCalendar(calendar);
  });

  function monthPreset(year, month) {
    return `unified:${model.dateKey(year, month, 1)}`;
  }

  function monthDraft(year, month) {
    const key = monthPreset(year, month);
    return calendars.find(calendar => calendar.monthPreset === key && calendar.year === year && calendar.month === month);
  }

  const browseYear = byId("browse-year");
  const monthGallery = byId("month-gallery");
  const monthsDialog = byId("months-dialog");

  function showMonths() {
    if (!browseYear.checkValidity()) return;
    const year = browseYear.valueAsNumber;
    monthGallery.replaceChildren(...model.months.map((name, month) => {
      const theme = model.monthThemes[month];
      const design = CalendarDesigns[month];
      const [[sticker]] = design.art;
      const colors = model.colorsFor({ theme, monthlyLayout: month });
      const button = element("button", "month-card");
      button.type = "button";
      button.dataset.month = month;
      button.style.setProperty("--month-tint", colors.weekdays);
      button.style.setProperty("--month-ink", colors.ink);
      const picture = element("img", "month-art");
      picture.src = asset(sticker);
      picture.alt = "";
      const label = element("span", "month-label");
      label.append(element("strong", "", name), element("small", "", monthDraft(year, month) ? "Continue draft" : design.label));
      button.append(picture, label);
      return button;
    }));
  }

  byId("browse-months").addEventListener("click", () => {
    if (!current()) return;
    browseYear.value = current().year;
    showMonths();
    monthsDialog.showModal();
  });
  browseYear.addEventListener("input", showMonths);
  monthGallery.addEventListener("click", event => {
    const button = event.target.closest("[data-month]");
    if (!button || !browseYear.reportValidity()) return;
    const year = browseYear.valueAsNumber;
    const month = Number(button.dataset.month);
    const draft = monthDraft(year, month);
    monthsDialog.close();
    if (draft) {
      activate(draft);
    } else {
      const calendar = presets.create(year, month);
      calendar.monthPreset = monthPreset(year, month);
      addCalendar(calendar);
    }
  });
  byId("day-form").addEventListener("submit", event => {
    event.preventDefault();
    const text = byId("day-note").value.trim();
    const accent = byId("day-accent").checked;
    byId("day-dialog").close();
    commit(calendar => {
      if (!text) {
        delete calendar.notes[activeDay];
        return;
      }
      const federal = model.federalMarks(calendar.notes[activeDay], text);
      calendar.notes[activeDay] = federal.length ? { text, accent, federal } : { text, accent };
    }, () => view.renderDates(current()));
    paper.querySelector(`[data-date="${activeDay}"]`)?.focus();
  });
  for (const button of document.querySelectorAll("[data-close]")) {
    button.addEventListener("click", () => button.closest("dialog").close());
  }

  function stickerButton(sticker) {
    const button = element("button", "", model.stickers[sticker]);
    button.type = "button";
    const image = element("img");
    image.src = asset(sticker);
    image.alt = "";
    button.prepend(image);
    button.addEventListener("click", () => {
      byId("sticker-dialog").close();
      addObjects([model.pageObject("sticker", { sticker })]);
    });
    return button;
  }
  byId("add-sticker").addEventListener("click", () => {
    const { month, theme, monthlyLayout } = current();
    const design = CalendarDesigns[monthlyLayout ?? month];
    const stickers = new Set(theme === "construction" ? Object.keys(model.constructionStickers) : design.art.map(([sticker]) => sticker));
    byId("sticker-list").replaceChildren(...[...stickers].map(stickerButton));
    byId("regional-sticker-list").replaceChildren(...Object.keys(model.regionalStickers).filter(sticker => !stickers.has(sticker)).map(stickerButton));
    byId("construction-sticker-list").replaceChildren(...Object.keys(model.constructionStickers).filter(sticker => !stickers.has(sticker)).map(stickerButton));
    byId("more-stickers").replaceChildren(...Object.keys(model.stickers).filter(sticker =>
      !stickers.has(sticker) && !Object.hasOwn(model.regionalStickers, sticker) && !Object.hasOwn(model.constructionStickers, sticker)).map(stickerButton));
    byId("regional-stickers").open = false;
    byId("construction-stickers").hidden = theme === "construction";
    byId("construction-stickers").open = false;
    byId("all-stickers").open = false;
    byId("sticker-dialog").showModal();
  });
  function openTextEditor(item) {
    editingTextId = item?.id;
    byId("text-title").textContent = item ? "Edit text" : "Add text";
    byId("text-submit").textContent = item ? "Apply text" : "Add to page";
    byId("text-value").value = item?.text || "";
    byId("text-dialog").showModal();
  }
  byId("add-text").addEventListener("click", () => openTextEditor());
  byId("edit-text").addEventListener("click", () => {
    if (selected()?.type === "text") openTextEditor(selected());
  });
  byId("text-form").addEventListener("submit", event => {
    event.preventDefault();
    const text = byId("text-value").value.trim();
    if (!text) return;
    byId("text-dialog").close();
    if (editingTextId) {
      if (selectedId === editingTextId && selected()?.text !== text) editObject({ text });
    } else {
      addObjects([model.pageObject("text", { text, color: "#945035", size: 18 })]);
    }
  });

  byId("add-photo").addEventListener("click", () => byId("photo-input").click());
  byId("photo-input").addEventListener("change", async event => {
    const calendarId = activeId;
    const files = [...event.target.files];
    event.target.value = "";
    const items = [];
    const failures = [];
    for (const file of files) {
      try {
        const item = await encodePhoto(file);
        item.x += Math.min(items.length * 3, 36);
        items.push(item);
      } catch {
        failures.push(file.name);
      }
    }
    if (calendarId !== activeId) {
      status("Calendar changed during import. Select it again and add the photos.", true);
      return;
    }
    if (items.length) addObjects(items);
    if (failures.length) {
      window.alert(`Could not add ${failures.join(", ")}. Try a PNG, JPEG, or WebP image.`);
    }
  });

  byId("settings-mode").addEventListener("click", () => {
    selectItem("");
    showEditor(false);
  });
  byId("items-mode").addEventListener("click", () => showEditor(true));
  byId("layers").addEventListener("click", event => {
    const layer = event.target.closest("[data-layer-id]");
    if (!layer) return;
    selectItem(layer.dataset.layerId);
    byId("selected-item").focus();
  });
  byId("deselect").addEventListener("click", () => {
    const id = selectedId;
    selectItem("");
    byId("layers").querySelector(`[data-layer-id="${CSS.escape(id)}"]`)?.focus();
  });
  byId("object-color").addEventListener("change", event => editObject({ color: event.target.value }));
  for (const setting of ["size", "rotation"]) {
    const slider = byId(setting);
    slider.addEventListener("input", () => {
      if (!selected()) return;
      const value = Number(slider.value);
      const node = paper.querySelector(`.page-object[data-id="${selectedId}"]`);
      if (node) position(node, { ...selected(), [setting]: value });
      byId(`${setting}-value`).value = `${value}${setting === "size" ? "%" : "°"}`;
    });
    slider.addEventListener("change", () => editObject({ [setting]: Number(slider.value) }));
  }
  byId("remove").addEventListener("click", () => {
    if (!selected()) return;
    commit(calendar => { calendar.objects = calendar.objects.filter(item => item.id !== selectedId); });
    (byId("layers").querySelector("button") || byId("add-photo")).focus();
  });
  for (const [id, put, opposite] of [["raise", "push", "lower"], ["lower", "unshift", "raise"]]) {
    byId(id).addEventListener("click", () => {
      if (!selected()) return;
      commit(calendar => {
        const item = selected();
        calendar.objects.splice(calendar.objects.indexOf(item), 1);
        item.preset = false;
        calendar.objects[put](item);
      });
      if (byId(id).disabled) byId(opposite).focus();
    });
  }

  paper.addEventListener("click", event => {
    const node = event.target.closest(".page-object");
    if (node) {
      selectItem(node.dataset.id);
      if (event.detail === 0) byId("selected-item").focus();
      return;
    }
    selectItem("");
    const day = event.target.closest("[data-date]");
    if (day) openDay(day.dataset.date);
  });
  paper.addEventListener("pointerdown", event => {
    const node = event.target.closest(".page-object");
    if (!node || event.button !== 0 || !event.isPrimary) return;
    selectItem(node.dataset.id);
    drag = { node, id: event.pointerId, item: selected(), startX: event.clientX, startY: event.clientY, bounds: paper.getBoundingClientRect() };
    node.setPointerCapture(event.pointerId);
  });
  paper.addEventListener("pointermove", event => {
    if (!drag || drag.id !== event.pointerId || !drag.node.isConnected) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    drag.moved = true;
    drag.x = model.clamp(drag.item.x + 100 * dx / drag.bounds.width, 2, 98);
    drag.y = model.clamp(drag.item.y + 100 * dy / drag.bounds.height, 2, 98);
    position(drag.node, { ...drag.item, x: drag.x, y: drag.y });
  });
  function endDrag(event, canceled) {
    if (!drag || drag.id !== event.pointerId) return;
    const finished = drag;
    drag = undefined;
    if (selected() !== finished.item || !finished.moved) return;
    if (canceled) position(finished.node, finished.item);
    else editObject({ x: finished.x, y: finished.y }, renderSelection);
  }
  paper.addEventListener("pointerup", event => endDrag(event, false));
  paper.addEventListener("pointercancel", event => endDrag(event, true));
  paper.addEventListener("lostpointercapture", event => endDrag(event, true));
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  paper.addEventListener("keydown", event => {
    const node = event.target.closest(".page-object");
    if (!node || !Object.hasOwn(arrows, event.key)) return;
    event.preventDefault();
    selectItem(node.dataset.id);
    const item = selected();
    const step = event.shiftKey ? 3 : .5;
    const [x, y] = arrows[event.key];
    editObject({ x: model.clamp(item.x + x * step, 2, 98), y: model.clamp(item.y + y * step, 2, 98) }, () => {
      position(node, item);
      renderSelection();
    });
  });
  byId("undo").addEventListener("click", () => travel("undo"));
  byId("redo").addEventListener("click", () => travel("redo"));
  document.addEventListener("keydown", event => {
    if (!(event.ctrlKey || event.metaKey) || event.target.closest("input, textarea, select, dialog")) return;
    const key = event.key.toLowerCase();
    if (key !== "z" && key !== "y") return;
    event.preventDefault();
    travel(key === "y" || event.shiftKey ? "redo" : "undo");
  });

  byId("print").addEventListener("click", async () => {
    if (!current()) return;
    await Promise.allSettled([...paper.querySelectorAll("img")].map(image => image.decode()));
    window.print();
  });

  ready();
})();
