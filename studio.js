(() => {
  const model = CalendarModel;
  const byId = id => document.getElementById(id);
  const paper = byId("paper");
  const historyByCalendar = new Map();
  const themeButtons = [...document.querySelectorAll("[data-theme]")];
  const colorInputs = new Map();
  const releaseDate = new Intl.DateTimeFormat(undefined, {
    year: "2-digit", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit", fractionalSecondDigits: 3,
  });
  let database;
  let calendars = [];
  let activeId;
  let selectedId = "";
  let activeDay;
  let drag;
  let saveNumber = 0;

  const current = () => calendars.find(calendar => calendar.id === activeId);
  const selected = () => current()?.objects.find(item => item.id === selectedId);
  const asset = sticker => `assets/${sticker}.png`;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function status(message, error = false) {
    byId("save-status").textContent = message;
    byId("save-status").dataset.error = error;
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("calendar-studio", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("library");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("The calendar library is busy."));
    });
  }

  function loadLibrary() {
    return new Promise((resolve, reject) => {
      const request = database.transaction("library").objectStore("library").get("calendars");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function persist(changed = []) {
    const number = ++saveNumber;
    const unavailable = () => {
      if (number === saveNumber) status("Autosave unavailable. Use Save file to keep your work.", true);
    };
    if (!database) return unavailable();
    try {
      const changedCalendars = structuredClone(changed);
      const active = activeId;
      const transaction = database.transaction("library", "readwrite");
      const store = transaction.objectStore("library");
      const request = store.get("calendars");
      request.onsuccess = () => {
        const library = new Map((request.result?.calendars || []).map(calendar => [calendar.id, calendar]));
        for (const calendar of changedCalendars) library.set(calendar.id, calendar);
        store.put({ calendars: [...library.values()], activeId: active }, "calendars");
      };
      status("Saving on this device…");
      transaction.oncomplete = () => { if (number === saveNumber) status("Saved on this device"); };
      transaction.onabort = unavailable;
    } catch {
      unavailable();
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
    return calendar.releaseSavedAt ? `${label} · ${releaseDate.format(new Date(calendar.releaseSavedAt))}` : label;
  }

  function itemLabel(item) {
    if (item.type === "text") return item.text.replace(/\s+/g, " ").slice(0, 45) || "Text";
    return item.type === "photo" ? item.label || "Photo" : model.stickers[item.sticker];
  }

  function renderSelection() {
    const items = current().objects;
    if (!selected()) selectedId = "";
    const item = selected();
    byId("selection").hidden = !items.length;
    byId("layers").replaceChildren(new Option("Choose an item", ""), ...items.slice().reverse().map(layer => new Option(itemLabel(layer), layer.id)));
    byId("layers").value = selectedId;
    byId("object-controls").hidden = !item;
    if (!item) return;
    byId("size").value = item.size;
    byId("rotation").value = item.rotation;
    byId("size-value").value = `${Math.round(item.size)}%`;
    byId("rotation-value").value = `${Math.round(item.rotation)}°`;
    byId("object-text-field").hidden = item.type !== "text";
    byId("object-color-field").hidden = item.type !== "text";
    if (item.type === "text") {
      byId("object-text").value = item.text;
      byId("object-color").value = item.color;
    }
    byId("raise").disabled = items.at(-1) === item;
    byId("lower").disabled = items[0] === item;
  }

  function selectItem(id) {
    selectedId = id;
    for (const node of paper.querySelectorAll(".page-object")) {
      const isSelected = node.dataset.id === id;
      node.classList.toggle("selected", isSelected);
      node.setAttribute("aria-pressed", String(isSelected));
    }
    renderSelection();
  }

  function position(node, item) {
    node.style.left = `${item.x}%`;
    node.style.top = `${item.y}%`;
    node.style.width = `${item.size}%`;
    node.style.setProperty("--object-size", item.size);
    node.style.setProperty("--rotation", `${item.rotation}deg`);
  }

  function applyColors(content, colors) {
    for (const [key, color] of Object.entries(colors)) content.style.setProperty(`--page-${key}`, color);
  }

  function renderPaper() {
    const calendar = current();
    const content = element("div", "paper-content");
    content.dataset.theme = calendar.theme;
    applyColors(content, model.colorsFor(calendar));
    const heading = element("div", "calendar-heading");
    const title = element("h2", "paper-title", `${model.months[calendar.month]} `);
    title.append(element("span", "", calendar.year));
    heading.append(element("div", "page-name", calendar.name), title);

    const grid = element("div", "calendar");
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
      const button = element("button", "day");
      button.type = "button";
      button.dataset.date = date;
      const label = `${model.months[calendar.month]} ${day}${note ? `, ${note.text}` : ""}`;
      button.setAttribute("aria-label", label);
      if (note) button.title = note.text;
      button.append(element("span", "day-number", day));
      if (note?.text) button.append(element("span", `date-note${note.accent ? " accent" : ""}`, note.text));
      dateGrid.append(button);
    }
    grid.append(weekdayRow, dateGrid);

    const objects = element("div", "objects");
    for (const item of calendar.objects) {
      const isSelected = item.id === selectedId;
      const node = element("button", `page-object${isSelected ? " selected" : ""}${item.type === "text" ? " text-object" : ""}`);
      node.type = "button";
      node.dataset.id = item.id;
      node.setAttribute("aria-label", itemLabel(item));
      node.setAttribute("aria-pressed", String(isSelected));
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
      objects.append(node);
    }
    content.append(heading, grid, objects);
    paper.replaceChildren(content);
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
    for (const button of themeButtons) button.setAttribute("aria-pressed", String(button.dataset.theme === calendar.theme));
    byId("scheme").value = calendar.scheme || "default";
    const colors = model.colorsFor(calendar);
    for (const [key, input] of colorInputs) input.value = colors[key];
    renderSelection();
    renderPaper();
    renderHistory();
  }

  function activate(calendar, changed) {
    activeId = calendar.id;
    selectedId = "";
    render();
    persist(changed);
  }

  function addCalendar(calendar) {
    calendars.push(calendar);
    activate(calendar, [calendar]);
  }

  function addObjects(items) {
    selectedId = items.at(-1).id;
    commit(calendar => calendar.objects.push(...items));
  }

  function editObject(values, refresh = render) {
    if (!selected()) return;
    commit(() => Object.assign(selected(), { ...values, preset: false }), refresh);
  }

  function openDay(date) {
    activeDay = date;
    const calendar = current();
    const number = Number(date.slice(-2));
    byId("day-title").textContent = new Intl.DateTimeFormat("en-US", { dateStyle: "full" }).format(new Date(calendar.year, calendar.month, number));
    byId("day-note").value = calendar.notes[date]?.text || "";
    byId("day-accent").checked = calendar.notes[date]?.accent || false;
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
      database = await openDatabase();
      const saved = await loadLibrary();
      if (saved?.calendars?.length) {
        calendars = saved.calendars;
        activeId = saved.activeId;
      }
    } catch {
      database = undefined;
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
    document.querySelector(".topbar").inert = false;
    byId("workspace").inert = false;
  }

  for (const id of ["month", "new-month"]) byId(id).append(...model.months.map((month, index) => new Option(month, index)));
  byId("new-theme").append(...Object.entries(model.themes).map(([id, label]) => new Option(label, id)));
  byId("scheme").append(...Object.entries(model.schemes).map(([id, label]) => new Option(label, id)));
  for (const [key, name] of Object.entries(model.colorFields)) {
    const label = element("label", "page-color", name);
    const input = element("input");
    input.id = `page-${key}`;
    input.type = "color";
    input.addEventListener("input", () => {
      const content = paper.querySelector(".paper-content");
      if (content) content.style.setProperty(`--page-${key}`, input.value);
    });
    input.addEventListener("change", () => commit(calendar => {
      calendar.colors = { ...model.colorsFor(calendar), [key]: input.value };
      calendar.scheme = "custom";
    }));
    colorInputs.set(key, input);
    label.append(input);
    byId("page-colors").append(label);
  }

  byId("documents").addEventListener("change", event => activate(calendars.find(calendar => calendar.id === event.target.value)));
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
  byId("scheme").addEventListener("change", event => commit(calendar => {
    const scheme = event.target.value;
    if (scheme === "custom") calendar.colors = { ...model.colorsFor(calendar) };
    else delete calendar.colors;
    calendar.scheme = scheme;
  }));
  for (const button of themeButtons) {
    button.addEventListener("click", () => {
      const theme = button.dataset.theme;
      if (!current() || current().theme === theme) return;
      commit(calendar => {
        calendar.theme = theme;
        calendar.objects = [...model.themeObjects(theme), ...calendar.objects.filter(item => !item.preset)];
      });
    });
  }

  byId("new-calendar").addEventListener("click", () => {
    if (!current()) return;
    const now = new Date();
    byId("new-month").value = now.getMonth();
    byId("new-year").value = now.getFullYear();
    byId("new-name").value = "";
    byId("new-theme").value = "plain";
    byId("reuse-layout").checked = false;
    byId("new-theme-field").hidden = false;
    byId("new-dialog").showModal();
  });
  byId("reuse-layout").addEventListener("change", event => { byId("new-theme-field").hidden = event.target.checked; });
  byId("new-form").addEventListener("submit", event => {
    event.preventDefault();
    const reuse = byId("reuse-layout").checked;
    const theme = reuse ? current().theme : byId("new-theme").value;
    const calendar = model.createCalendar(byId("new-year").valueAsNumber, Number(byId("new-month").value), theme, byId("new-name").value.trim());
    if (reuse) {
      calendar.objects = structuredClone(current().objects);
      calendar.weekStart = current().weekStart;
      calendar.scheme = current().scheme || "default";
      if (current().colors) calendar.colors = { ...current().colors };
    }
    byId("new-dialog").close();
    addCalendar(calendar);
  });
  byId("day-form").addEventListener("submit", event => {
    event.preventDefault();
    const text = byId("day-note").value.trim();
    const accent = byId("day-accent").checked;
    byId("day-dialog").close();
    commit(calendar => {
      if (text) calendar.notes[activeDay] = { text, accent };
      else delete calendar.notes[activeDay];
    });
    paper.querySelector(`[data-date="${activeDay}"]`)?.focus();
  });
  for (const button of document.querySelectorAll("[data-close]")) {
    button.addEventListener("click", () => button.closest("dialog").close());
  }

  byId("add-sticker").addEventListener("click", () => byId("sticker-dialog").showModal());
  for (const [sticker, label] of Object.entries(model.stickers)) {
    const button = element("button", "", label);
    button.type = "button";
    const image = element("img");
    image.src = asset(sticker);
    image.alt = "";
    button.prepend(image);
    button.addEventListener("click", () => {
      byId("sticker-dialog").close();
      addObjects([model.pageObject("sticker", { sticker })]);
    });
    byId("sticker-list").append(button);
  }
  byId("add-text").addEventListener("click", () => {
    byId("text-value").value = "";
    byId("text-dialog").showModal();
  });
  byId("text-form").addEventListener("submit", event => {
    event.preventDefault();
    const text = byId("text-value").value.trim();
    if (!text) return;
    byId("text-dialog").close();
    addObjects([model.pageObject("text", { text, color: "#945035", size: 18 })]);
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

  byId("layers").addEventListener("change", event => selectItem(event.target.value));
  byId("object-text").addEventListener("change", event => {
    const text = event.target.value.trim();
    if (text) editObject({ text });
    else renderSelection();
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
  });
  for (const [id, put] of [["raise", "push"], ["lower", "unshift"]]) {
    byId(id).addEventListener("click", () => {
      if (!selected()) return;
      commit(calendar => {
        const item = selected();
        calendar.objects.splice(calendar.objects.indexOf(item), 1);
        calendar.objects[put](item);
      });
    });
  }

  paper.addEventListener("click", event => {
    const node = event.target.closest(".page-object");
    if (node) return selectItem(node.dataset.id);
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

  byId("open-file").addEventListener("click", () => byId("file-input").click());
  byId("file-input").addEventListener("change", async event => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    try {
      addCalendar(model.readCalendar(await file.text()));
    } catch (error) {
      status(error instanceof SyntaxError ? "That file could not be read as a Calendar Studio file." : error.message, true);
    }
  });
  byId("save-file").addEventListener("click", () => {
    const calendar = current();
    if (!calendar) return;
    const release = model.writeCalendar(calendar);
    const blob = new Blob([release.contents], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = element("a");
    link.href = url;
    link.download = release.filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  });
  byId("print").addEventListener("click", async () => {
    if (!current()) return;
    await Promise.allSettled([...paper.querySelectorAll("img")].map(image => image.decode()));
    window.print();
  });

  ready();
})();
