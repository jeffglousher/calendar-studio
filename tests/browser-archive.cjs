// End-to-end check through the same local HTML and files used by the editor.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { existsSync } = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { execFile, spawn } = require("node:child_process");
const { setTimeout: pause } = require("node:timers/promises");
const { promisify } = require("node:util");

require("../src/calendar.js");
require("../src/calendar-designs.js");
require("../src/calendar-presets.js");
const model = globalThis.CalendarModel;
const presets = globalThis.CalendarPresets;
const designs = globalThis.CalendarDesigns;
const root = path.resolve(__dirname, "..");
const url = pathToFileURL(path.join(root, "index.html")).href;
const picture = path.join(root, "assets", "pumpkin.png");
const runFile = promisify(execFile);
const managedOrigin = "https://calendar-studio.test";
const fixedWorkspace = { id: "84685c65-8eaf-409b-83e6-4154624a8e49", path: "C:\\Test Documents\\Calendar Files" };
const browserPath = [
  process.env.CALENDAR_BROWSER_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find(candidate => candidate && existsSync(candidate));

async function until(label, action) {
  const end = Date.now() + 10000;
  let lastError;
  while (Date.now() < end) {
    try {
      const value = await action();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await pause(80);
  }
  throw new Error(`Timed out waiting for ${label}`, { cause: lastError });
}

async function connect(endpoint) {
  const socket = new WebSocket(endpoint);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const pending = new Map();
  const listeners = new Map();
  let sequence = 0;
  socket.onclose = () => {
    for (const { reject } of pending.values()) reject(new Error("Browser connection closed"));
  };
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (!message.id) {
      listeners.get(message.method)?.(message.params);
      return;
    }
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    pending.set(++sequence, { resolve, reject });
    socket.send(JSON.stringify({ id: sequence, method, params }));
  });
  const evaluate = async expression => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  };
  const on = (event, listener) => listeners.set(event, listener);
  return { socket, send, evaluate, on };
}

// Chromium blocks origin-private file handles on file://. Fulfill a secure test
// origin from these same local files so the test can use real browser handles.
async function interceptLocalAssets({ send, on }) {
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
  on("Fetch.requestPaused", async ({ requestId, request }) => {
    const target = new URL(request.url);
    const file = path.resolve(root, `.${decodeURIComponent(target.pathname)}`);
    const contentType = types[path.extname(file)];
    if (target.origin !== managedOrigin || !file.startsWith(root + path.sep)) {
      await send("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" });
      return;
    }
    const bytes = contentType && await fs.readFile(file).catch(() => undefined);
    await send("Fetch.fulfillRequest", bytes ? {
      requestId, responseCode: 200, body: bytes.toString("base64"),
      responseHeaders: [{ name: "Content-Type", value: contentType }],
    } : { requestId, responseCode: 404 });
  });
  await send("Fetch.enable", { patterns: [{ urlPattern: "http*://*" }] });
}

async function withBrowser(directory, phase, check, { fragment = "", managedFiles = false, reducedMotion = false, blockedFolder = false } = {}) {
  const profile = path.join(directory, phase);
  const browser = spawn(browserPath, [
    "--headless=new", "--disable-gpu", "--disable-background-networking", "--no-first-run",
    "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank",
  ], { stdio: "ignore", windowsHide: true });
  const stopped = new Promise(resolve => { browser.once("exit", resolve); browser.once("error", resolve); });
  let connection;
  try {
    const endpoint = await until("local browser control", async () => {
      const [port] = (await fs.readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split(/\r?\n/);
      const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      return tabs.find(tab => tab.type === "page")?.webSocketDebuggerUrl;
    });
    connection = await connect(endpoint);
    const { send, evaluate, on } = connection;
    const networkRequests = [];
    const errors = [];
    on("Network.requestWillBeSent", ({ request }) => {
      if (/^https?:/i.test(request.url) && !(managedFiles && request.url.startsWith(`${managedOrigin}/`))) networkRequests.push(request.url);
    });
    on("Runtime.exceptionThrown", ({ exceptionDetails }) => errors.push(exceptionDetails.exception?.description || exceptionDetails.text));
    await send("Network.enable");
    if (managedFiles) await interceptLocalAssets(connection);
    else await send("Network.setBlockedURLs", { urls: ["http://*", "https://*"] });
    await send("Runtime.enable");
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1080, deviceScaleFactor: 1, mobile: false });
    if (reducedMotion) {
      await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    }
    const pickerSetup = blockedFolder ? `window.showDirectoryPicker = async () => { throw new DOMException('Test permission block', 'SecurityError'); };` : "window.showDirectoryPicker = undefined;";
    await send("Page.addScriptToEvaluateOnNewDocument", { source: `
      ${managedFiles ? "" : pickerSetup}
      ${managedFiles ? `Object.defineProperty(window, 'CalendarWindowsWorkspace', { value: ${JSON.stringify(fixedWorkspace)} });` : ""}
      document.addEventListener('DOMContentLoaded', () => {
        const loading = document.getElementById('loading-screen');
        window.loaderAtStartup = {
          visible: !loading.hidden,
          cells: loading.querySelectorAll('.loading-piece i').length,
          animations: loading.getAnimations({ subtree: true }).length,
          editorInert: document.getElementById('workspace').inert,
        };
      }, { once: true });
    ` });
    await send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: directory });
    await send("Page.navigate", { url: (managedFiles ? `${managedOrigin}/index.html` : url) + fragment });
    const saved = () => until("browser autosave", () => evaluate(`document.querySelector('#save-status')?.textContent === 'Draft autosaved in this browser'`));
    const ready = () => until("editor ready", () => evaluate("document.getElementById('loading-screen')?.hidden && !document.getElementById('workspace').inert"));
    await saved();
    await ready();
    assert.equal(await evaluate("location.protocol"), managedFiles ? "https:" : "file:");
    assert.equal(await evaluate("htmx.version"), "2.0.11");
    assert.equal(await evaluate("htmx.config.allowEval"), false);

    const selector = value => `document.querySelector(${JSON.stringify(value)})`;
    const click = value => evaluate(`${selector(value)}.click()`);
    const fill = (value, text, change = false) => evaluate(`(() => {
      const input = ${selector(value)};
      input.value = ${JSON.stringify(text)};
      if (${change}) input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    const loadFile = async (value, filepath) => {
      const { root: document } = await send("DOM.getDocument");
      const { nodeId } = await send("DOM.querySelector", { nodeId: document.nodeId, selector: value });
      await send("DOM.setFileInputFiles", { nodeId, files: [filepath] });
    };
    const reload = async () => {
      const loaded = new Promise(resolve => on("Page.loadEventFired", resolve));
      await send("Page.reload");
      await Promise.race([loaded, pause(10000, undefined, { ref: false }).then(() => { throw new Error("Browser reload timed out"); })]);
      await saved();
      await ready();
    };
    await check({ send, evaluate, click, fill, loadFile, saved, reload });
    assert.deepEqual(networkRequests, []);
    assert.deepEqual(errors, []);
  } finally {
    if (connection) {
      try { await Promise.race([connection.send("Browser.close"), pause(1500)]); } catch {}
      connection.socket.close();
    }
    await Promise.race([stopped, pause(1500)]);
    if (browser.exitCode === null && browser.signalCode === null) browser.kill();
  }
}

const date = "2026-11-12";
const note = `document.querySelector('[data-date="${date}"] .date-note')?.textContent`;
const photo = "document.querySelector('img[src^=\"data:image/\"]')";
const gridColor = "document.querySelector('.paper-content').style.getPropertyValue('--page-grid')";

async function saveRelease(ui, directory, stem = "November-2026-Woodland") {
  const previous = new Set(await fs.readdir(directory));
  await ui.click("#save-file");
  return until("timestamped calendar download", async () => {
    const files = await fs.readdir(directory);
    const filename = files.find(file => file.endsWith(".calendar") && !previous.has(file));
    if (!filename) return undefined;
    assert.ok(filename.startsWith(`${stem}_`), filename);
    assert.match(filename.slice(stem.length), /^_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-\d{3}Z\.calendar$/);
    const filepath = path.join(directory, filename);
    return { filepath, calendar: model.readCalendar(await fs.readFile(filepath, "utf8")) };
  });
}

async function recoverFromGit(directory, releases) {
  const repo = path.join(directory, "git-archive");
  const archive = path.join(repo, "releases");
  const photos = path.join(repo, "assets", "photos");
  await fs.mkdir(archive, { recursive: true });
  await fs.mkdir(photos, { recursive: true });
  await fs.copyFile(path.join(root, ".gitignore"), path.join(repo, ".gitignore"));
  await fs.copyFile(picture, path.join(photos, "pumpkin.png"));
  for (const release of releases) await fs.copyFile(release.filepath, path.join(archive, path.basename(release.filepath)));
  const git = async (...args) => (await runFile("git", args, { cwd: repo, encoding: "buffer" })).stdout;
  await git("init", "-q");
  await git("add", "--", ".gitignore", "releases/", "assets/photos/");
  await git("-c", "user.name=Calendar Test", "-c", "user.email=test@localhost", "-c", "commit.gpgsign=false", "commit", "-qm", "Archive calendar drafts and original photo");
  assert.deepEqual(await git("show", "HEAD:assets/photos/pumpkin.png"), await fs.readFile(picture));

  const restored = path.join(directory, "restored");
  await fs.mkdir(restored);
  return Promise.all(releases.map(async release => {
    const filename = path.basename(release.filepath);
    const contents = await git("show", `HEAD:releases/${filename}`);
    assert.deepEqual(contents, await fs.readFile(release.filepath));
    const filepath = path.join(restored, filename);
    await fs.writeFile(filepath, contents);
    return { ...release, filepath };
  }));
}

async function main() {
  assert.ok(browserPath, "Install Chrome or Edge or set CALENDAR_BROWSER_PATH.");
  const november = model.monthGrid(2026, 10, 0);
  assert.deepEqual(november.dates.slice(0, 7), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(model.monthGrid(2026, 10, 1).dates[6], 1);
  assert.equal(model.monthGrid(2024, 1, 0).dates.filter(Boolean).length, 29);
  assert.equal(model.monthGrid(2026, 7, 0).weeks, 6);
  const starters = model.starterCalendars();
  const original = starters[0];
  delete original.scheme;
  const legacy = JSON.stringify({ format: "calendar-studio", version: 1, calendar: original });
  assert.equal(model.readCalendar(legacy).notes["2026-11-26"].text, "Thanksgiving");
  assert.equal(model.readCalendar(legacy).scheme, "default");
  assert.equal(model.readCalendar(legacy).monthlyLayout, undefined);
  assert.equal(model.pageFormat(model.readCalendar(legacy)).label, "US Letter · Landscape");
  assert.equal(model.monthThemes.length, 12);
  assert.ok(model.monthThemes.every(theme => model.themeObjects(theme).length > 0));
  assert.deepEqual(presets.nextMonth(2026, 11), { year: 2027, month: 0 });
  assert.deepEqual(presets.nextMonth(2199, 11), { year: 2199, month: 11 });
  assert.equal(presets.create(2024, 2).notes["2024-03-31"].text, "Easter Sunday");
  assert.equal(presets.create(2026, 3).notes["2026-04-05"].text, "Easter Sunday");
  assert.equal(presets.create(2026, 4).notes["2026-05-25"].text, "Memorial Day");
  assert.equal(presets.create(2026, 1).notes["2026-02-17"].text, "Lunar New Year");
  assert.equal(presets.create(2026, 10).notes["2026-11-26"].text, "Thanksgiving");
  assert.equal(presets.create(2026, 11).notes["2026-12-04"].text, "Hanukkah begins at sundown");
  assert.match(presets.create(2027, 11).notes["2027-12-24"].text, /Christmas Eve\nHanukkah/);
  const july = presets.create(2026, 6);
  assert.deepEqual(july.notes["2026-07-01"].federal, [{ label: "Canada Day", countries: ["CA"] }]);
  assert.deepEqual(july.notes["2026-07-04"].federal, [{ label: "Independence Day", countries: ["US"] }]);
  assert.equal(presets.create(2024, 2).notes["2024-03-29"].text, "Good Friday");
  assert.equal(presets.create(2026, 4).notes["2026-05-18"].text, "Victoria Day");
  assert.equal(presets.create(2027, 4).notes["2027-05-24"].text, "Victoria Day");
  assert.match(presets.create(2026, 8).notes["2026-09-30"].text, /Truth and Reconciliation/);
  assert.deepEqual(presets.create(2026, 9).notes["2026-10-12"].federal, [
    { label: "Thanksgiving", countries: ["CA"] }, { label: "Columbus Day", countries: ["US"] },
  ]);
  assert.deepEqual(presets.create(2026, 10).notes["2026-11-26"].federal, [{ label: "Thanksgiving", countries: ["US"] }]);
  assert.equal(presets.create(2026, 10).notes["2026-11-11"].text, "Remembrance Day\nVeterans Day");
  assert.deepEqual(presets.create(2026, 11).notes["2026-12-25"].federal, [{ label: "Christmas Day", countries: ["US", "CA"] }]);
  assert.equal(presets.create(2026, 11).notes["2026-12-26"].text, "Boxing Day");
  assert.equal(presets.create(2026, 1).notes["2026-02-14"].federal, undefined);
  assert.equal(new Set(designs.map(design => design.grid.join(","))).size, 12);
  const usedStickers = new Set();
  for (let month = 0; month < 12; month++) {
    const template = presets.create(2026, month);
    assert.ok(template.objects.length >= 4);
    for (const item of template.objects) {
      assert.ok(!usedStickers.has(item.sticker), `Repeated monthly sticker: ${item.sticker}`);
      assert.ok(existsSync(path.join(root, "assets", `${item.sticker}.png`)));
      usedStickers.add(item.sticker);
    }
    const reopened = model.readCalendar(model.writeCalendar(template).contents);
    assert.equal(reopened.monthlyLayout, month);
    assert.deepEqual({ ...reopened.notes }, template.notes);
  }
  assert.throws(() => model.readCalendar(legacy.replace('"version":1', '"version":99')));
  const savedPreset = { ...original, scheme: "winter", colors: { grid: "#695a80" } };
  const reopenedPreset = model.readCalendar(model.writeCalendar(savedPreset).contents);
  assert.equal(model.colorsFor(reopenedPreset).grid, "#82a7be");
  assert.equal(model.colorsFor({ ...reopenedPreset, scheme: "custom" }).grid, "#695a80");
  console.log("PASS — November dates, Monday start, leap day, six weeks, and original file compatibility");

  const tempRoot = await fs.realpath(os.tmpdir());
  const directory = await fs.mkdtemp(path.join(tempRoot, "calendar-archive-test-"));
  let first;
  let second;
  try {
    await withBrowser(directory, "save-profile", async ui => {
      assert.deepEqual(await ui.evaluate("window.loaderAtStartup"), { visible: true, cells: 24, animations: 6, editorInert: true });
      assert.equal(await ui.evaluate("document.querySelector('.paper-title').textContent"), "December 2026");
      await ui.click("#new-calendar");
      assert.equal(await ui.evaluate("document.getElementById('new-month').value"), "0");
      assert.equal(await ui.evaluate("document.getElementById('new-year').value"), "2027");
      await ui.click("#new-dialog [data-close]");
      assert.equal(await ui.evaluate("document.getElementById('new-calendar').getAttribute('aria-haspopup')"), "dialog");
      assert.equal(await ui.evaluate("document.getElementById('items-mode').hasAttribute('aria-haspopup')"), false);
      assert.equal(await ui.evaluate("document.querySelector('.dates').children[2].dataset.date"), "2026-12-01");
      assert.equal(await ui.evaluate(`document.querySelector('[data-date="2026-12-25"] .date-note.accent').textContent`), "Christmas Day");
      const christmasImages = await ui.evaluate(`(async () => {
        const images = [...document.querySelectorAll('.paper-content img[src*="christmas-"]')];
        await Promise.all(images.map(image => image.decode()));
        return images.length;
      })()`);
      assert.equal(christmasImages, model.christmasCalendar().objects.length);
      assert.equal(await ui.evaluate(gridColor), "#849d85");
      const visible = selector => ui.evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)})?.checkVisibility())`);
      assert.deepEqual(await ui.evaluate("[...document.querySelectorAll('.top-actions [role=group]')].map(group => [...group.querySelectorAll('button')].map(button => button.id))"),
        [["browse-months", "new-calendar", "open-file"], ["save-file", "print"]]);
      assert.deepEqual(await ui.evaluate("[...document.querySelectorAll('.top-actions .primary')].map(button => button.id)"), ["print"]);
      assert.equal(await ui.evaluate("document.querySelectorAll('#add-tools .add-icon').length"), 3);
      assert.equal(await visible("#add-photo"), true);
      assert.equal(await visible("#week-start"), true);
      assert.equal(await visible("#scheme"), false);
      await ui.click("#appearance-panel summary");
      assert.equal(await visible('#appearance-panel [data-theme="christmas"]'), true);
      assert.equal(await visible("#scheme"), false);
      await ui.click("#appearance-panel summary");
      await ui.click("#colors-panel summary");
      assert.equal(await visible('#appearance-panel [data-theme="christmas"]'), false);
      assert.equal(await visible("#scheme"), true);
      await ui.fill("#scheme", "winter", true);
      assert.equal(await ui.evaluate(gridColor), "#82a7be");
      assert.equal(await visible("#page-grid"), false);
      await ui.fill("#scheme", "custom", true);
      assert.equal(await visible("#page-grid"), true);
      await ui.fill("#page-grid", "#123456", true);
      assert.equal(await ui.evaluate(gridColor), "#123456");
      await ui.fill("#scheme", "winter", true);
      assert.equal(await visible("#page-grid"), false);
      await ui.fill("#scheme", "custom", true);
      assert.equal(await ui.evaluate(gridColor), "#123456");
      await ui.click("#undo");
      assert.equal(await ui.evaluate(gridColor), "#82a7be");
      await ui.fill("#name", "Rosie", true);
      await ui.send("Emulation.setEmulatedMedia", { media: "print" });
      assert.equal(await visible("#add-photo"), false);
      assert.equal(await visible("#save-file"), false);
      assert.equal(await visible(".workspace-status"), false);
      const heading = await ui.evaluate(`(() => {
        const name = document.querySelector('.page-name');
        const month = document.querySelector('.paper-title');
        const grid = document.querySelector('.calendar');
        return { name: name.textContent, month: month.textContent,
          nameSize: parseFloat(getComputedStyle(name).fontSize), dateSize: parseFloat(getComputedStyle(month).fontSize),
          stacked: name.getBoundingClientRect().bottom <= month.getBoundingClientRect().top && month.getBoundingClientRect().bottom < grid.getBoundingClientRect().top };
      })()`);
      assert.equal(heading.name, "Rosie");
      assert.equal(heading.month, "December 2026");
      assert.ok(heading.nameSize > heading.dateSize && heading.stacked, JSON.stringify(heading));
      await ui.fill("#name", "Rosie, Abe, and the whole family celebrating together", true);
      const longHeading = await ui.evaluate(`(() => {
        const name = document.querySelector('.page-name');
        const date = document.querySelector('.paper-title');
        const grid = document.querySelector('.calendar');
        return { textHeight: name.scrollHeight, boxHeight: name.clientHeight,
          dateBottom: date.getBoundingClientRect().bottom, gridTop: grid.getBoundingClientRect().top };
      })()`);
      assert.ok(longHeading.textHeight <= longHeading.boxHeight + 1 && longHeading.dateBottom < longHeading.gridTop, JSON.stringify(longHeading));
      await ui.send("Emulation.setEmulatedMedia", { media: "screen" });
      const sticker = await ui.evaluate("document.querySelector('#calendar-objects .page-object').dataset.id");
      await ui.send("Emulation.setDeviceMetricsOverride", { width: 320, height: 850, deviceScaleFactor: 1, mobile: false });
      assert.ok(await ui.evaluate("document.documentElement.scrollWidth <= innerWidth"));
      assert.equal(await ui.evaluate("document.getElementById('add-photo').offsetTop"), await ui.evaluate("document.getElementById('add-text').offsetTop"));
      await ui.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 850, deviceScaleFactor: 1, mobile: false });
      assert.ok(await ui.evaluate("document.documentElement.scrollWidth <= innerWidth"));
      const pageTop = "document.getElementById('paper').getBoundingClientRect().top + window.scrollY";
      const paperTop = await ui.evaluate(pageTop);
      await ui.click(`[data-id="${sticker}"]`);
      assert.equal(await ui.evaluate(pageTop), paperTop);
      assert.equal(await ui.evaluate("document.querySelector('.preview-footer button')"), null);
      assert.equal(await visible("#size"), true);
      assert.equal(await visible("#add-photo"), false);
      assert.equal(await visible("#month"), false);
      assert.equal(await ui.evaluate("document.getElementById('items-mode').getAttribute('aria-pressed')"), "true");
      assert.equal(await ui.evaluate("document.activeElement.id"), "selected-item");
      await ui.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1080, deviceScaleFactor: 1, mobile: false });
      await ui.click("#deselect");
      assert.equal(await visible("#layers button"), true);
      assert.equal(await visible("#size"), false);
      assert.equal(await visible("#add-photo"), true);
      assert.equal(await ui.evaluate("document.activeElement.dataset.layerId"), sticker);
      await ui.click(`#layers [data-layer-id="${sticker}"]`);
      assert.equal(await visible("#size"), true);
      assert.equal(await visible("#layers button"), false);
      await ui.click("#raise");
      await ui.click("#settings-mode");
      assert.equal(await visible("#month"), true);
      assert.equal(await visible("#size"), false);
      assert.equal(await ui.evaluate("document.querySelector('.page-object.selected')"), null);
      await ui.click("#items-mode");
      assert.equal(await visible("#add-photo"), true);
      assert.equal(await visible("#month"), false);
      await ui.click("#settings-mode");
      console.log("PASS — grouped toolbar, stable narrow preview, visible add tools in settings, and a focused item inspector");
      await ui.click("#appearance-panel summary");
      await ui.click('#appearance-panel [data-theme="plain"]');
      assert.ok(await ui.evaluate(`document.querySelector('#calendar-objects [data-id="${sticker}"]')`));
      await ui.click("#undo");
      for (const text of ["First label", "Second label"]) {
        await ui.click("#add-text");
        await ui.fill("#text-value", text);
        await ui.click("#text-submit");
        await ui.click("#deselect");
      }
      const [firstText, secondText] = await ui.evaluate("[...document.querySelectorAll('.text-object')].map(node => node.dataset.id)");
      await ui.click(`[data-id="${firstText}"]`);
      await ui.click("#edit-text");
      assert.equal(await ui.evaluate("document.activeElement.id"), "text-value");
      await ui.fill("#text-value", "Edited first label");
      await ui.click("#text-submit");
      await ui.click(`[data-id="${secondText}"]`);
      assert.equal(await ui.evaluate(`document.querySelector('[data-id="${firstText}"]').textContent`), "Edited first label");
      assert.equal(await ui.evaluate(`document.querySelector('[data-id="${secondText}"]').textContent`), "Second label");
      for (let i = 0; i < 3; i++) await ui.click("#undo");
      assert.equal(await ui.evaluate("document.querySelectorAll('.text-object').length"), 0);
      console.log("PASS — December layout, theme, custom palette restoration, and text edits scoped to the selected item");

      await ui.evaluate(`window.calendarSwaps = 0;
        document.getElementById('calendar-dates').addEventListener('htmx:afterSwap', () => window.calendarSwaps++); true`);
      const updateNote = async text => {
        await ui.click(`[data-date="${date}"]`);
        await ui.fill("#day-note", text);
        await ui.click("#day-form .primary");
        assert.equal(await ui.evaluate(note), text);
        assert.equal(await ui.evaluate("document.activeElement.dataset.date"), date);
      };
      await ui.fill("#documents", original.id, true);
      assert.equal(await ui.evaluate("document.querySelectorAll('button.day').length"), 30);
      await ui.fill("#documents", await ui.evaluate("document.querySelector('#documents').options[1].value"), true);
      assert.equal(await ui.evaluate("document.querySelector('.paper-content').dataset.theme"), "dotted");
      await ui.fill("#documents", await ui.evaluate("document.querySelector('#documents').options[0].value"), true);
      const swapsBeforeNote = await ui.evaluate("window.calendarSwaps");
      await updateNote("Draft release\nBring pie");
      assert.equal(await ui.evaluate("window.calendarSwaps"), swapsBeforeNote + 1);
      await ui.click("#undo");
      assert.equal(await ui.evaluate(note), undefined);
      await ui.click("#redo");
      assert.equal(await ui.evaluate(note), "Draft release\nBring pie");

      await ui.loadFile("#photo-input", picture);
      await until("imported image", () => ui.evaluate(`Boolean(${photo})`));
      const start = await ui.evaluate(`(async () => {
        const image = ${photo};
        await image.decode();
        const item = image.parentElement;
        item.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        await new Promise(requestAnimationFrame);
        const box = item.getBoundingClientRect();
        const x = box.x + box.width / 2;
        const y = box.y + box.height / 2;
        if (document.elementFromPoint(x, y)?.closest('.page-object') !== item) throw new Error('Photo drag origin is outside the visible page');
        return { x, y };
      })()`);
      await ui.send("Input.dispatchMouseEvent", { type: "mouseMoved", buttons: 0, ...start });
      await ui.send("Input.dispatchMouseEvent", { type: "mousePressed", button: "left", buttons: 1, clickCount: 1, ...start });
      const end = { x: start.x + 62, y: start.y - 96 };
      await ui.send("Input.dispatchMouseEvent", { type: "mouseMoved", buttons: 1, ...end });
      await until("photo motion", () => ui.evaluate(`parseFloat(${photo}.parentElement.style.top) < 80`));
      await ui.send("Input.dispatchMouseEvent", { type: "mouseReleased", button: "left", buttons: 0, clickCount: 1, ...end });
      const top = await ui.evaluate(`${photo}.parentElement.style.top`);
      assert.ok(parseFloat(top) < 80, `photo moved to ${top}`);
      await ui.fill("#size", "18", true);
      await ui.fill("#rotation", "16", true);
      await ui.click("#settings-mode");
      await ui.fill("#scheme", "custom", true);
      await ui.fill("#page-grid", "#695a80", true);
      first = await saveRelease(ui, directory);
      assert.equal(first.calendar.notes[date].text, "Draft release\nBring pie");
      assert.equal(model.colorsFor(first.calendar).grid, "#695a80");
      assert.ok(await ui.evaluate("document.getElementById('folder-status').textContent.includes('Folder access is unavailable')"));

      await ui.evaluate(`window.photoNodeBeforeEdit = ${photo}; true`);
      await updateNote("Final release\nBring <b>cider</b>");
      assert.ok(await ui.evaluate(`window.photoNodeBeforeEdit === ${photo}`));
      assert.equal(await ui.evaluate(`document.querySelector('[data-date="${date}"] .date-note b') === null`), true);
      await ui.click('button.page-object:has(img[src^="data:image/"])');
      await ui.fill("#rotation", "-29", true);
      await ui.click("#settings-mode");
      await ui.fill("#scheme", "winter", true);
      second = await saveRelease(ui, directory);
      assert.notEqual(first.filepath, second.filepath);
      assert.ok(first.calendar.releaseSavedAt < second.calendar.releaseSavedAt);
      assert.equal(second.calendar.notes[date].text, "Final release\nBring <b>cider</b>");
      await ui.saved();
      await ui.reload();
      assert.equal(await ui.evaluate(note), "Final release\nBring <b>cider</b>");
      console.log("PASS — offline HTMX swaps, date focus, literal note markup, unchanged photo nodes, new layering, and autosave after reload");
    }, { fragment: `#calendar=${model.christmasId}`, blockedFolder: true });

    const restored = await recoverFromGit(directory, [second, first]);
    console.log("PASS — Git stored both calendar downloads and the original picture byte for byte");
    await withBrowser(directory, "restore-profile", async ui => {
      assert.equal(await ui.evaluate("window.loaderAtStartup.animations"), 0);
      assert.equal(await ui.evaluate("document.getElementById('choose-folder').hidden"), true);
      assert.equal(await ui.evaluate(note), undefined);
      for (const [index, release] of restored.entries()) {
        const expectedPhoto = release.calendar.objects.find(item => item.type === "photo");
        const copies = starters.length + 1 + index;
        await ui.loadFile("#file-input", release.filepath);
        await until("separate imported copy", () => ui.evaluate(`document.querySelector('#documents').options.length === ${copies}`));
        assert.equal(await ui.evaluate(note), release.calendar.notes[date].text);
        assert.equal(await ui.evaluate(gridColor), index ? "#695a80" : "#82a7be");
        const [src, left, top, width, rotation] = await ui.evaluate(`(() => {
          const image = ${photo};
          const { left, top, width } = image.parentElement.style;
          return [image.src, left, top, width, image.parentElement.style.getPropertyValue('--rotation')];
        })()`);
        assert.equal(src, expectedPhoto.src);
        assert.ok(Math.abs(parseFloat(left) - expectedPhoto.x) < .001);
        assert.ok(Math.abs(parseFloat(top) - expectedPhoto.y) < .001);
        assert.equal(width, "18%");
        assert.equal(rotation, `${expectedPhoto.rotation}deg`);
        assert.equal(expectedPhoto.rotation, index ? 16 : -29);
      }
      const labels = await ui.evaluate("Array.from(document.querySelector('#documents').options).slice(-2).map(option => option.text)");
      assert.notEqual(labels[0], labels[1]);
      const finalId = await ui.evaluate(`document.querySelector('#documents').options[${starters.length}].value`);
      await ui.fill("#documents", finalId, true);
      await ui.saved();
      await ui.reload();
      assert.equal(await ui.evaluate(note), "Final release\nBring <b>cider</b>");
      assert.equal(await ui.evaluate("document.querySelector('#documents').options.length"), starters.length + 2);
      console.log("PASS — both releases in a fresh profile with their original notes, colors, embedded photo, placement, size, and rotation");

      await ui.click("#new-calendar");
      await ui.fill("#new-month", "7");
      await ui.fill("#new-year", "2026");
      await ui.click("#reuse-layout");
      await ui.click("#new-form .primary");
      assert.equal(await ui.evaluate("document.querySelectorAll('button.day').length"), 31);
      assert.equal(await ui.evaluate("document.querySelector('.calendar').style.getPropertyValue('--weeks')"), "6");
      assert.equal(await ui.evaluate("document.querySelectorAll('.date-note').length"), 0);
      assert.ok(await ui.evaluate(`Boolean(${photo})`));
      assert.equal(await ui.evaluate(gridColor), "#82a7be");
      const { data } = await ui.send("Page.printToPDF", { preferCSSPageSize: true, printBackground: true });
      const pdf = Buffer.from(data, "base64").toString("latin1");
      assert.equal((pdf.match(/\/Type\s*\/Page\b/g) || []).length, 1);
      assert.match(pdf, /\/MediaBox\s*\[0 0 792 612\]/);
      console.log("PASS — layout reuse for a six-week month with fresh dates and one landscape Letter PDF page");

      const conflict = await ui.evaluate(`(async () => {
        const [firstTab, secondTab] = await Promise.all([CalendarLibrary.open(), CalendarLibrary.open()]);
        const id = firstTab.initial.activeId;
        const baseline = firstTab.initial.calendars.find(calendar => calendar.id === id);
        await firstTab.save(id, [{ ...baseline, name: 'First tab edit' }]);
        await secondTab.save(id, [{ ...baseline, name: 'Second tab edit' }]);
        await secondTab.save(id, [{ ...baseline, name: 'Second tab follow-up' }]);
        const { initial } = await CalendarLibrary.open();
        const original = initial.calendars.find(calendar => calendar.id === id);
        const copies = initial.calendars.filter(calendar => calendar.recoveredCopy);
        return [original.name, copies.length, copies[0].name, initial.activeId === copies[0].id];
      })()`);
      assert.deepEqual(conflict, ["First tab edit", 1, "Second tab follow-up", true]);
      console.log("PASS — conflicting calendar edits survive in both the original and one recovered copy");

      const afterRetry = await ui.evaluate(`(async () => {
        const tab = await CalendarLibrary.open();
        const id = tab.initial.activeId;
        const active = tab.initial.calendars.find(calendar => calendar.id === id);
        const other = tab.initial.calendars.find(calendar => calendar.id !== id).id;
        const put = IDBObjectStore.prototype.put;
        let failed = false;
        IDBObjectStore.prototype.put = function () { this.transaction.abort(); };
        try {
          await tab.save(id, [{ ...active, name: 'Edit preserved after a failed save' }]);
        } catch {
          failed = true;
        } finally {
          IDBObjectStore.prototype.put = put;
        }
        await tab.save(other);
        const { initial } = await CalendarLibrary.open();
        return [failed, initial.activeId === other, initial.calendars.find(calendar => calendar.id === id).name];
      })()`);
      assert.deepEqual(afterRetry, [true, true, "Edit preserved after a failed save"]);
      console.log("PASS — switching calendars retries an interrupted autosave before reporting success");

      await ui.click("#new-calendar");
      await ui.fill("#new-month", "9", true);
      assert.equal(await ui.evaluate("document.getElementById('new-theme').selectedOptions[0].textContent"), "Monthly preset · Pumpkin Patch");
      await ui.click("#new-form .primary");
      assert.equal(await ui.evaluate("document.querySelector('.paper-content').dataset.theme"), "halloween");
      await ui.click("#format-panel summary");
      await ui.fill("#paper-size", "a4", true);
      await ui.click("#appearance-panel summary");
      for (const theme of ["winter", "hearts", "spring", "summer", "construction", "halloween"]) {
        await ui.click(`#appearance-panel [data-theme="${theme}"]`);
        const fits = await ui.evaluate(`(async () => {
          const paper = document.getElementById("paper");
          await Promise.all([...paper.querySelectorAll("img")].map(image => image.decode()));
          const bounds = paper.getBoundingClientRect();
          const grid = paper.querySelector(".calendar").getBoundingClientRect();
          return [...paper.querySelectorAll(".page-object")].every(item => {
            const box = item.getBoundingClientRect();
            return box.left >= bounds.left && box.right <= bounds.right && box.top >= bounds.top && box.bottom <= bounds.bottom &&
              (box.bottom <= grid.top || box.top >= grid.bottom);
          });
        })()`);
        assert.ok(fits, `${theme} artwork should fit the widest layout and clear the date grid`);
      }
      await ui.click("#appearance-panel summary");
      for (const [size, orientation, width, height] of [
        ["a4", "landscape", 841.89, 595.28], ["a4", "portrait", 595.28, 841.89], ["letter", "portrait", 612, 792],
      ]) {
        await ui.fill("#paper-size", size, true);
        await ui.fill("#orientation", orientation, true);
        const ratio = await ui.evaluate("(() => { const page = document.getElementById('paper'); return page.offsetWidth / page.offsetHeight; })()");
        assert.ok(Math.abs(ratio - width / height) < .005);
        const { data } = await ui.send("Page.printToPDF", { preferCSSPageSize: true, printBackground: true });
        const pdf = Buffer.from(data, "base64").toString("latin1");
        assert.equal((pdf.match(/\/Type\s*\/Page\b/g) || []).length, 1);
        const box = pdf.match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/);
        assert.ok(box && Math.abs(Number(box[1]) - width) < 2 && Math.abs(Number(box[2]) - height) < 2, String(box));
      }
      await ui.fill("#paper-size", "a4", true);
      const release = await saveRelease(ui, directory, "October-2026-Halloween");
      assert.equal(release.calendar.theme, "halloween");
      assert.equal(model.pageFormat(release.calendar).label, "A4 · Portrait");
      await ui.loadFile("#file-input", release.filepath);
      await until("saved format reopened", () => ui.evaluate("document.getElementById('paper-label').textContent === 'A4 · Portrait'"));
      console.log("PASS — October suggestion, seasonal artwork, four single-page PDF formats, and saved format reopening");

      await ui.click("#browse-months");
      await ui.fill("#browse-year", "2027");
      await ui.evaluate("document.getElementById('browse-year').dispatchEvent(new Event('input'))");
      assert.equal(await ui.evaluate("document.querySelectorAll('#month-gallery button').length"), 12);
      await ui.click('#month-gallery [data-month="8"]');
      assert.equal(await ui.evaluate("document.querySelector('.paper-title').textContent"), "September 2027");
      assert.equal(await ui.evaluate("document.querySelector('[data-date=\"2027-09-06\"] .date-note').textContent"), "Labor Day");
      await ui.fill("#name", "My September", true);
      await ui.saved();
      await ui.reload();
      await ui.click("#browse-months");
      assert.match(await ui.evaluate("document.querySelector('#month-gallery [data-month=\"8\"]').textContent"), /Continue draft/);
      await ui.click('#month-gallery [data-month="8"]');
      assert.equal(await ui.evaluate("document.getElementById('name').value"), "My September");
      await ui.evaluate("document.getElementById('add-sticker').focus()");
      await ui.click("#add-sticker");
      assert.match(await ui.evaluate("document.getElementById('sticker-list').textContent"), /Labor Day tools/);
      assert.match(await ui.evaluate("document.getElementById('regional-sticker-list').textContent"), /Canada Day maple leaf/);
      assert.match(await ui.evaluate("document.getElementById('more-stickers').textContent"), /Hanukkah dreidel/);
      await ui.click("#sticker-dialog [data-close]");
      assert.equal(await ui.evaluate("document.activeElement.id"), "add-sticker");
      assert.equal(await ui.evaluate("document.getElementById('settings-mode').getAttribute('aria-pressed')"), "true");
      console.log("PASS — year gallery, editable holiday dates, draft reopening, and grouped sticker picker");

      const july4 = "document.querySelector('[data-date=\"2027-07-04\"] .date-note')?.textContent";
      const july1 = "document.querySelector('[data-date=\"2027-07-01\"] .date-note')?.textContent";
      const july = '#month-gallery [data-month="6"]';
      await ui.click("#browse-months");
      assert.equal(await ui.evaluate("document.querySelector('#months-dialog select')"), null);
      await ui.click(july);
      assert.equal(await ui.evaluate(july1), "Canada Day");
      assert.equal(await ui.evaluate(july4), "Independence Day");
      assert.equal(await ui.evaluate("document.querySelector('[data-date=\"2027-07-01\"] .holiday-line').dataset.countries"), "CA");
      assert.equal(await ui.evaluate("document.querySelector('[data-date=\"2027-07-04\"] .holiday-line').dataset.countries"), "US");
      await ui.click('[data-date="2027-07-01"]');
      assert.equal(await ui.evaluate("document.querySelector('#day-holidays li').dataset.countries"), "CA");
      await ui.fill("#day-note", "Canada Day\nFamily picnic");
      await ui.click("#day-form .primary");
      await ui.fill("#name", "Our July", true);
      const dualFile = await saveRelease(ui, directory, "July-2027-Our-July");
      assert.equal(dualFile.calendar.monthlyLayout, 6);
      assert.equal(dualFile.calendar.notes["2027-07-01"].text, "Canada Day\nFamily picnic");
      assert.equal(dualFile.calendar.notes["2027-07-01"].federal[0].countries[0], "CA");
      await ui.click("#browse-months");
      await ui.click(july);
      assert.equal(await ui.evaluate("document.getElementById('name').value"), "Our July");
      await ui.click("#add-sticker");
      await ui.click("#construction-stickers summary");
      assert.equal(await ui.evaluate("document.querySelectorAll('#construction-sticker-list button').length"), 8);
      await ui.click('#construction-sticker-list button:has(img[src$="construction-crane.png"])');
      assert.equal(await ui.evaluate("document.activeElement.id"), "selected-item");
      assert.equal(await ui.evaluate("document.getElementById('items-mode').getAttribute('aria-pressed')"), "true");
      assert.equal(await ui.evaluate('document.querySelector(\'.paper .page-object.selected img[src$="construction-crane.png"]\').decode().then(() => true)'), true);
      await ui.click("#new-calendar");
      assert.equal(await ui.evaluate("document.getElementById('new-month').value"), "7");
      assert.equal(await ui.evaluate("document.querySelector('#new-holidays')"), null);
      await ui.fill("#new-month", "11", true);
      await ui.fill("#new-theme", "construction", true);
      await ui.click("#new-form .primary");
      assert.equal(await ui.evaluate("document.querySelectorAll('.paper img[src*=\"construction-\"]').length"), 8);
      assert.equal(await ui.evaluate("document.querySelector('[data-date=\"2027-12-25\"] .holiday-line').dataset.countries"), "US·CA");
      console.log("PASS — one shared calendar, federal badges, editable and saved notes, and Christmas Construction");
    }, { reducedMotion: true });

    await withBrowser(directory, "working-folder-profile", async ui => {
      assert.equal(await ui.evaluate("typeof window.showDirectoryPicker"), "function");
      // Substitute only the OS pickers. The file handles, writes, and IndexedDB are real browser storage.
      await ui.evaluate(`(async () => {
        const root = await navigator.storage.getDirectory();
        window.studioFolder = await root.getDirectoryHandle('Studio application', { create: true });
        const index = await studioFolder.getFileHandle('index.html', { create: true });
        const writer = await index.createWritable();
        await writer.write('<meta name="calendar-studio-app" content="1">');
        await writer.close();
        window.showDirectoryPicker = async () => studioFolder;
      })()`);
      await ui.click("#save-file");
      await until("save connection prompt shown", () => ui.evaluate(`document.getElementById('connect-save-dialog').open && document.getElementById('connect-save-location').textContent === ${JSON.stringify(fixedWorkspace.path)} && !document.getElementById('connect-and-save').disabled`));
      assert.equal(await ui.evaluate("document.getElementById('library-dialog').open"), false);
      await ui.click("#connect-and-save");
      await until("Studio folder rejected", () => ui.evaluate("document.getElementById('connect-save-status').textContent.includes('contains the Studio app')"));
      assert.deepEqual(await ui.evaluate(`(async () => {
        const names = [];
        for await (const name of studioFolder.keys()) names.push(name);
        return names;
      })()`), ["index.html"]);

      await ui.evaluate(`(async () => {
        const root = await navigator.storage.getDirectory();
        const documents = await root.getDirectoryHandle('Documents test', { create: true });
        const working = await documents.getDirectoryHandle('Calendar Files', { create: true });
        const mark = await working.getFileHandle('.calendar-studio-folder', { create: true });
        const writer = await mark.createWritable();
        await writer.write(${JSON.stringify(fixedWorkspace.id)});
        await writer.close();
        window.showDirectoryPicker = async () => documents;
      })()`);
      await ui.click("#connect-and-save");
      await until("first working-folder save", () => ui.evaluate("document.getElementById('folder-status').textContent === 'Saved a version in Calendar Files.'"));
      await ui.reload();
      await ui.evaluate("window.showDirectoryPicker = async () => { throw new Error('Should reuse the saved permission'); }");
      await ui.click("#save-file");
      await until("second working-folder save", () => ui.evaluate("document.getElementById('folder-status').textContent === 'Saved a version in Calendar Files.'"));
      const written = await ui.evaluate(`(async () => {
        const { folder } = await CalendarLibrary.open();
        const { directory } = folder;
        const files = [];
        for await (const [name, entry] of directory.entries()) {
          if (entry.kind === 'file' && name.endsWith('.calendar')) files.push([name, await (await entry.getFile()).text()]);
        }
        await directory.getDirectoryHandle('Photos');
        return files;
      })()`);
      assert.equal(written.length, 2);
      assert.notEqual(written[0][0], written[1][0]);
      assert.equal(model.readCalendar(written[0][1]).notes["2026-11-26"].text, "Thanksgiving");
      await ui.click("#open-file");
      await until("both on-disk copies listed", () => ui.evaluate("document.querySelectorAll('#calendar-files button').length === 2"));
      assert.equal(await ui.evaluate("document.getElementById('choose-folder').hidden"), true);
      assert.equal(await ui.evaluate("document.getElementById('workspace-location').textContent"), `Local folder · ${fixedWorkspace.path}`);
      assert.equal(await ui.evaluate("document.getElementById('file-options').open"), false);
      await ui.click("#calendar-files button");
      await until("editable copy opened", () => ui.evaluate(`document.getElementById('documents').options.length === ${starters.length + 1}`));
      assert.equal(await ui.evaluate("document.getElementById('library-dialog').open"), false);
      await ui.evaluate(`(async () => {
        const root = await navigator.storage.getDirectory();
        const outside = await root.getDirectoryHandle('Another folder', { create: true });
        const file = await outside.getFileHandle('Calendar saved elsewhere.calendar', { create: true });
        window.showSaveFilePicker = async options => {
          window.suggestedCalendarName = options.suggestedName;
          return file;
        };
        window.readOutsideCopy = async () => (await file.getFile()).text();
      })()`);
      await ui.click("#open-file");
      await until("history ready", () => ui.evaluate("!document.getElementById('save-elsewhere').disabled"));
      await ui.click("#file-options summary");
      await ui.click("#save-elsewhere");
      await until("save as completed", () => ui.evaluate("document.getElementById('folder-status').textContent === 'Saved a copy as Calendar saved elsewhere.calendar.'"));
      assert.match(await ui.evaluate("window.suggestedCalendarName"), /\.calendar$/);
      assert.equal(model.readCalendar(await ui.evaluate("window.readOutsideCopy()")).notes["2026-11-26"].text, "Thanksgiving");
      await ui.click("#open-file");
      await until("save as did not add a history entry", () => ui.evaluate("document.querySelectorAll('#calendar-files button').length === 2"));
      await ui.click("#library-dialog [data-close]");
      await ui.evaluate(`(async () => {
        const { folder } = await CalendarLibrary.open();
        const mark = await folder.directory.getFileHandle('.calendar-studio-folder');
        const writer = await mark.createWritable();
        await writer.write('No longer the connected folder');
        await writer.close();
      })()`);
      await ui.click("#save-file");
      await until("stale folder routes to connect", () => ui.evaluate("document.getElementById('connect-save-dialog').open"));
      await ui.click("#connect-save-dialog [data-close]");
      console.log("PASS — local folder, version history, open as draft, and Save As to another folder");
    }, { managedFiles: true });
  } finally {
    const owned = await fs.realpath(directory);
    if (owned !== directory || path.dirname(owned) !== tempRoot || !path.basename(owned).startsWith("calendar-archive-test-")) {
      throw new Error(`Unexpected temporary test directory: ${owned}`);
    }
    await fs.rm(owned, { force: true, recursive: true, maxRetries: 5, retryDelay: 200 });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
