/* Keep editable releases in a user-picked data folder, separate from the app files. */
globalThis.CalendarFiles = (() => {
  const folderName = "Calendar Files";
  const folderMarker = ".calendar-studio-folder";
  const displayDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });

  async function checkForStudio(directory) {
    try {
      const index = await (await directory.getFileHandle("index.html")).getFile();
      const header = await index.slice(0, 32 * 1024).text();
      const isStudio = header.includes('name="calendar-studio-app"') ||
        (header.includes("<title>Calendar Studio</title>") && header.includes('id="workspace"'));
      if (isStudio) throw new Error("That folder contains the Studio app. Choose a separate location, such as Documents.");
    } catch (error) {
      if (error.name !== "NotFoundError" && error.name !== "TypeMismatchError") throw error;
    }
  }

  async function confirmFolder(directory, fixed) {
    await checkForStudio(directory);
    if (!fixed) return;
    const marker = await directory.getFileHandle(folderMarker).catch(error => {
      if (error.name === "NotFoundError" || error.name === "TypeMismatchError") return null;
      throw error;
    });
    if (!marker || (await (await marker.getFile()).text()).trim() !== fixed.id) {
      throw new Error(`Connect the Calendar Files folder at ${fixed.path}.`);
    }
  }

  async function pickFolder(fixed) {
    const location = await window.showDirectoryPicker({ id: "calendar-studio-workspace", mode: "readwrite", startIn: "documents" });
    await checkForStudio(location);
    const existingWorkspace = location.name === folderName;
    let directory = location;
    if (!existingWorkspace) {
      try {
        directory = await location.getDirectoryHandle(folderName, { create: !fixed });
      } catch (error) {
        if (fixed && (error.name === "NotFoundError" || error.name === "TypeMismatchError")) {
          throw new Error(`Connect the Calendar Files folder at ${fixed.path}.`);
        }
        throw error;
      }
    }
    await confirmFolder(directory, fixed);
    await directory.getDirectoryHandle("Photos", { create: true });
    return { directory, folderId: fixed?.id, label: fixed || existingWorkspace ? folderName : `${location.name} / ${folderName}` };
  }

  async function writeRelease(directory, release, fixed) {
    const mode = { mode: "readwrite" };
    if (await directory.queryPermission(mode) !== "granted" && await directory.requestPermission(mode) !== "granted") {
      throw new Error("Folder access was declined. Open Library to reconnect Calendar Files.");
    }
    await confirmFolder(directory, fixed);
    const filename = release.filename.replace(/\.calendar$/, `-${crypto.randomUUID().slice(0, 8)}.calendar`);
    const handle = await directory.getFileHandle(filename, { create: true });
    try {
      const writer = await handle.createWritable();
      try {
        await writer.write(release.contents);
        await writer.close();
      } catch (error) {
        await writer.abort().catch(() => {});
        throw error;
      }
    } catch (error) {
      const file = await handle.getFile().catch(() => null);
      if (file?.size === 0) await directory.removeEntry(filename).catch(() => {});
      throw error;
    }
  }

  function download(release) {
    const blob = new Blob([release.contents], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = release.filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function releaseLabel(filename) {
    const stem = filename.replace(/\.calendar$/i, "");
    const timestamp = stem.match(/_(\d{4}-\d\d-\d\d)_(\d\d)-(\d\d)-(\d\d)-(\d{3})Z(?:-[\da-f]+)?$/i);
    if (!timestamp) return { title: stem, time: 0 };
    const time = Date.parse(`${timestamp[1]}T${timestamp[2]}:${timestamp[3]}:${timestamp[4]}.${timestamp[5]}Z`);
    return { title: stem.slice(0, timestamp.index).replaceAll("-", " "), time: Number.isFinite(time) ? time : 0 };
  }

  function connect({ library, current, addCalendar }) {
    const byId = id => document.getElementById(id);
    const folderButton = byId("choose-folder");
    const openButton = byId("open-file");
    const saveButton = byId("save-file");
    const importButton = byId("import-file");
    const downloadButton = byId("download-copy");
    const input = byId("file-input");
    const status = byId("folder-status");
    const dialog = byId("library-dialog");
    const libraryStatus = byId("library-status");
    const files = byId("calendar-files");
    const fixed = CalendarWindowsWorkspace;
    const canPickFolder = typeof window.showDirectoryPicker === "function";
    const remembered = canPickFolder ? library?.folder : undefined;
    let workspace = !fixed || remembered?.folderId === fixed.id ? remembered : undefined;
    let pendingRelease;
    let busy = false;

    function show(message, error = false) {
      const target = dialog.open ? libraryStatus : status;
      target.textContent = message;
      target.dataset.error = String(error);
    }

    async function chooseWorkspace() {
      if (workspace && await workspace.directory.requestPermission({ mode: "readwrite" }) === "granted") {
        await confirmFolder(workspace.directory, fixed);
        return;
      }
      workspace = await pickFolder(fixed);
      const remembered = library && await library.setFolder(workspace).then(() => true, () => false);
      if (!remembered) show("Calendar Files is connected for this session.");
    }

    async function run(action) {
      if (busy) return;
      busy = true;
      for (const button of [folderButton, openButton, saveButton, importButton, downloadButton]) button.disabled = true;
      try {
        await action();
      } catch (error) {
        if (error.name === "SyntaxError") show("That file could not be read as a Calendar Studio file.", true);
        else if (error.name !== "AbortError") show(error.message, true);
      } finally {
        busy = false;
        for (const button of [folderButton, openButton, saveButton, importButton, downloadButton]) button.disabled = false;
      }
    }

    async function loadFile(file) {
      addCalendar(CalendarModel.readCalendar(await file.text()));
      dialog.close();
      show(`Opened an editable copy of ${file.name}`);
    }

    async function showFiles() {
      byId("library-location").textContent = fixed?.path || workspace?.label || "Documents / Calendar Files";
      files.replaceChildren();
      folderButton.hidden = !canPickFolder;
      if (!canPickFolder) {
        show("This browser saves copies to Downloads. Use Import file to reopen a saved calendar.");
        return;
      }
      if (!workspace || await workspace.directory.queryPermission({ mode: "read" }) !== "granted") {
        show("Connect this folder once to see and save copies here.");
        return;
      }

      try {
        await confirmFolder(workspace.directory, fixed);
      } catch (error) {
        workspace = undefined;
        throw error;
      }
      folderButton.hidden = true;
      const entries = [];
      for await (const handle of workspace.directory.values()) {
        if (handle.kind === "file" && /\.calendar$/i.test(handle.name)) entries.push({ handle, ...releaseLabel(handle.name) });
      }
      entries.sort((left, right) => right.time - left.time || left.title.localeCompare(right.title));
      for (const entry of entries) {
        const row = document.createElement("li");
        const button = document.createElement("button");
        const title = document.createElement("span");
        button.type = "button";
        button.className = "button";
        button.title = entry.handle.name;
        title.textContent = entry.title;
        button.append(title);
        if (entry.time) {
          const time = document.createElement("small");
          time.textContent = displayDate.format(entry.time);
          button.append(time);
        }
        button.addEventListener("click", () => run(async () => loadFile(await entry.handle.getFile())));
        row.append(button);
        files.append(row);
      }
      show(entries.length ? "" : "No saved copies yet. Use Save copy to add one.");
    }

    openButton.addEventListener("click", () => {
      dialog.showModal();
      run(showFiles);
    });
    dialog.addEventListener("close", () => { pendingRelease = undefined; });
    folderButton.addEventListener("click", () => run(async () => {
      await chooseWorkspace();
      if (pendingRelease) {
        await writeRelease(workspace.directory, pendingRelease, fixed);
        dialog.close();
        show(`Saved a calendar copy in ${workspace.label}`);
        return;
      }
      await showFiles();
    }));
    importButton.addEventListener("click", () => input.click());
    downloadButton.addEventListener("click", () => {
      if (current()) {
        download(pendingRelease || CalendarModel.writeCalendar(current()));
        dialog.close();
        show("Downloaded a calendar copy.");
      }
    });

    input.addEventListener("change", () => {
      const file = input.files[0];
      input.value = "";
      if (file) run(() => loadFile(file));
    });

    saveButton.addEventListener("click", () => run(async () => {
      const calendar = current();
      if (!calendar) return;
      const release = CalendarModel.writeCalendar(calendar);
      if (!canPickFolder) {
        download(release);
        show("Downloaded a calendar copy.");
        return;
      }
      if (fixed && !workspace) {
        pendingRelease = release;
        dialog.showModal();
        await showFiles();
        show("Connect Calendar Files once to save this copy there.");
        return;
      }
      if (!workspace) {
        try {
          await chooseWorkspace();
        } catch (error) {
          if (error.name !== "SecurityError") throw error;
          download(release);
          show("Folder access is unavailable. Move the downloaded copy to your calendar folder.");
          return;
        }
      }
      await writeRelease(workspace.directory, release, fixed);
      show(`Saved a calendar copy in ${workspace.label}`);
    }));
  }

  return { connect };
})();
