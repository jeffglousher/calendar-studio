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
const model = globalThis.CalendarModel;
const root = path.resolve(__dirname, "..");
const url = pathToFileURL(path.join(root, "index.html")).href;
const picture = path.join(root, "assets", "pumpkin.png");
const runFile = promisify(execFile);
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

async function withBrowser(directory, phase, check, fragment = "") {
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
      if (/^https?:/i.test(request.url)) networkRequests.push(request.url);
    });
    on("Runtime.exceptionThrown", ({ exceptionDetails }) => errors.push(exceptionDetails.exception?.description || exceptionDetails.text));
    await send("Network.enable");
    await send("Network.setBlockedURLs", { urls: ["http://*", "https://*"] });
    await send("Runtime.enable");
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1080, deviceScaleFactor: 1, mobile: false });
    await send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: directory });
    await send("Page.navigate", { url: url + fragment });
    const saved = () => until("browser autosave", () => evaluate(`document.querySelector('#save-status')?.textContent === 'Saved on this device'`));
    await saved();
    assert.equal(await evaluate("location.protocol"), "file:");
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

async function saveRelease(ui, directory) {
  const previous = new Set(await fs.readdir(directory));
  await ui.click("#save-file");
  return until("timestamped calendar download", async () => {
    const files = await fs.readdir(directory);
    const filename = files.find(file => file.endsWith(".calendar") && !previous.has(file));
    if (!filename) return undefined;
    assert.match(filename, /^November-2026-Woodland_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-\d{3}Z\.calendar$/);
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
  assert.throws(() => model.readCalendar(legacy.replace('"version":1', '"version":99')));
  console.log("PASS — November dates, Monday start, leap day, six weeks, and original file compatibility");

  const tempRoot = await fs.realpath(os.tmpdir());
  const directory = await fs.mkdtemp(path.join(tempRoot, "calendar-archive-test-"));
  let first;
  let second;
  try {
    await withBrowser(directory, "save-profile", async ui => {
      assert.equal(await ui.evaluate("document.querySelector('.paper-title').textContent"), "December 2026");
      assert.equal(await ui.evaluate("document.querySelector('.dates').children[2].dataset.date"), "2026-12-01");
      assert.equal(await ui.evaluate(`document.querySelector('[data-date="2026-12-25"] .date-note.accent').textContent`), "Christmas Day");
      const christmasImages = await ui.evaluate(`(async () => {
        const images = [...document.querySelectorAll('.paper-content img[src*="christmas-"]')];
        await Promise.all(images.map(image => image.decode()));
        return images.length;
      })()`);
      assert.equal(christmasImages, model.christmasCalendar().objects.length);
      assert.equal(await ui.evaluate(gridColor), "#849d85");
      await ui.fill("#scheme", "winter", true);
      assert.equal(await ui.evaluate(gridColor), "#82a7be");
      await ui.fill("#page-grid", "#123456", true);
      assert.equal(await ui.evaluate(gridColor), "#123456");
      assert.equal(await ui.evaluate("document.querySelector('#scheme').value"), "custom");
      await ui.click("#undo");
      assert.equal(await ui.evaluate(gridColor), "#82a7be");
      const sticker = await ui.evaluate("document.querySelector('#calendar-objects .page-object').dataset.id");
      await ui.click(`[data-id="${sticker}"]`);
      await ui.click("#raise");
      await ui.click('[data-theme="plain"]');
      assert.ok(await ui.evaluate(`document.querySelector('#calendar-objects [data-id="${sticker}"]')`));
      await ui.click("#undo");
      console.log("PASS — December deep link, Christmas Day, all Christmas illustrations, preset and custom colors, and color undo");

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
        const box = image.parentElement.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      })()`);
      await ui.send("Input.dispatchMouseEvent", { type: "mousePressed", button: "left", buttons: 1, clickCount: 1, ...start });
      const end = { x: start.x + 62, y: start.y - 96 };
      await ui.send("Input.dispatchMouseEvent", { type: "mouseMoved", buttons: 1, ...end });
      await ui.send("Input.dispatchMouseEvent", { type: "mouseReleased", button: "left", buttons: 0, clickCount: 1, ...end });
      const top = await ui.evaluate(`${photo}.parentElement.style.top`);
      assert.ok(parseFloat(top) < 80, `photo moved to ${top}`);
      await ui.fill("#size", "18", true);
      await ui.fill("#rotation", "16", true);
      await ui.fill("#page-grid", "#695a80", true);
      first = await saveRelease(ui, directory);
      assert.equal(first.calendar.notes[date].text, "Draft release\nBring pie");
      assert.equal(model.colorsFor(first.calendar).grid, "#695a80");

      await ui.evaluate(`window.photoNodeBeforeEdit = ${photo}; true`);
      await updateNote("Final release\nBring <b>cider</b>");
      assert.ok(await ui.evaluate(`window.photoNodeBeforeEdit === ${photo}`));
      assert.equal(await ui.evaluate(`document.querySelector('[data-date="${date}"] .date-note b') === null`), true);
      await ui.click('button.page-object:has(img[src^="data:image/"])');
      await ui.fill("#rotation", "-29", true);
      await ui.fill("#scheme", "winter", true);
      second = await saveRelease(ui, directory);
      assert.notEqual(first.filepath, second.filepath);
      assert.ok(first.calendar.releaseSavedAt < second.calendar.releaseSavedAt);
      assert.equal(second.calendar.notes[date].text, "Final release\nBring <b>cider</b>");
      await ui.saved();
      await ui.reload();
      assert.equal(await ui.evaluate(note), "Final release\nBring <b>cider</b>");
      console.log("PASS — offline HTMX swaps, date focus, literal note markup, unchanged photo nodes, new layering, and autosave after reload");
    }, `#calendar=${model.christmasId}`);

    const restored = await recoverFromGit(directory, [second, first]);
    console.log("PASS — Git stored both calendar downloads and the original picture byte for byte");
    await withBrowser(directory, "restore-profile", async ui => {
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
    });
  } finally {
    const owned = await fs.realpath(directory);
    if (owned !== directory || path.dirname(owned) !== tempRoot || !path.basename(owned).startsWith("calendar-archive-test-")) {
      throw new Error(`Unexpected temporary test directory: ${owned}`);
    }
    await fs.rm(owned, { force: true, recursive: true, maxRetries: 5, retryDelay: 200 });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
