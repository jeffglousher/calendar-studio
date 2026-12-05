/* Keep editable releases in a user-picked data folder, separate from the app files. */
globalThis.CalendarFiles = (() => {
  const folderName = "Calendar Files";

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

  async function pickFolder() {
    const location = await window.showDirectoryPicker({ id: "calendar-studio-workspace", mode: "readwrite", startIn: "documents" });
    await checkForStudio(location);
    const existingWorkspace = location.name === folderName;
    const directory = existingWorkspace ? location : await location.getDirectoryHandle(folderName, { create: true });
    if (!existingWorkspace) await checkForStudio(directory);
    await directory.getDirectoryHandle("Photos", { create: true });
    return { directory, label: existingWorkspace ? folderName : `${location.name} / ${folderName}` };
  }

  async function writeRelease(directory, release) {
    const mode = { mode: "readwrite" };
    if (await directory.queryPermission(mode) !== "granted" && await directory.requestPermission(mode) !== "granted") {
      throw new Error("Folder access was declined. Choose Calendar folder to select a writable location.");
    }
    await checkForStudio(directory);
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

  function connect({ library, current, addCalendar }) {
    const byId = id => document.getElementById(id);
    const folderButton = byId("choose-folder");
    const openButton = byId("open-file");
    const saveButton = byId("save-file");
    const input = byId("file-input");
    const status = byId("folder-status");
    const canPickFolder = typeof window.showDirectoryPicker === "function";
    let workspace = canPickFolder ? library?.folder : undefined;
    let busy = false;

    function show(message, error = false) {
      status.textContent = message;
      status.dataset.error = String(error);
    }

    async function chooseWorkspace() {
      workspace = await pickFolder();
      const remembered = library && await library.setFolder(workspace).then(() => true, () => false);
      show(`Calendar files · ${workspace.label}${remembered ? "" : " (this session)"}`);
    }

    async function run(action) {
      if (busy) return;
      busy = true;
      for (const button of [folderButton, openButton, saveButton]) button.disabled = true;
      try {
        await action();
      } catch (error) {
        if (error.name === "SyntaxError") show("That file could not be read as a Calendar Studio file.", true);
        else if (error.name !== "AbortError") show(error.message, true);
      } finally {
        busy = false;
        for (const button of [folderButton, openButton, saveButton]) button.disabled = false;
      }
    }

    async function loadFile(file) {
      addCalendar(CalendarModel.readCalendar(await file.text()));
      show(`Opened an editable copy of ${file.name}`);
    }

    folderButton.hidden = !canPickFolder;
    if (workspace) show(`Calendar files · ${workspace.label}`);
    else if (canPickFolder) show("Choose a separate folder for your calendar files.");
    else show("Saved copies use your browser’s download location.");
    folderButton.addEventListener("click", () => run(chooseWorkspace));

    openButton.addEventListener("click", () => {
      if (!workspace || typeof window.showOpenFilePicker !== "function") {
        input.click();
        return;
      }
      run(async () => {
        const [handle] = await window.showOpenFilePicker({
          startIn: workspace.directory,
          types: [{ description: "Calendar Studio files", accept: { "application/json": [".calendar", ".json"] } }],
        });
        await loadFile(await handle.getFile());
      });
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
      await writeRelease(workspace.directory, release);
      show(`Saved a calendar copy in ${workspace.label}`);
    }));
  }

  return { connect };
})();
