/* Each browser tab keeps the revisions it has seen. A stale edit is saved as a copy. */
globalThis.CalendarLibrary = (() => {
  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("calendar-studio", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("library");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("The calendar library is busy."));
    });
  }

  function load(database, key) {
    return new Promise((resolve, reject) => {
      const request = database.transaction("library").objectStore("library").get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function storeFolder(database, folder) {
    return new Promise((resolve, reject) => {
      const transaction = database.transaction("library", "readwrite");
      transaction.objectStore("library").put(folder, "folder");
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error || new Error("Folder preference was not saved."));
    });
  }

  function write(database, revisions, copies, activeId, changes) {
    return new Promise((resolve, reject) => {
      const transaction = database.transaction("library", "readwrite");
      const store = transaction.objectStore("library");
      const request = store.get("calendars");
      const newCopies = new Map();
      const newRevisions = new Map();
      const storedId = id => newCopies.get(id) || copies.get(id) || id;

      request.onsuccess = () => {
        const saved = request.result;
        const calendars = new Map((saved?.calendars || []).map(calendar => [calendar.id, calendar]));
        const latest = new Map(Object.entries(saved?.revisions || {}));
        for (const { calendar, addOnly } of changes) {
          const existingId = storedId(calendar.id);
          if (addOnly && calendars.has(existingId)) continue;
          if (calendars.has(existingId) && revisions.get(existingId) !== latest.get(existingId)) {
            newCopies.set(calendar.id, crypto.randomUUID());
          }
          const id = storedId(calendar.id);
          const revision = crypto.randomUUID();
          const savedCalendar = id === calendar.id ? calendar : { ...calendar, id, recoveredCopy: true };
          calendars.set(id, savedCalendar);
          latest.set(id, revision);
          newRevisions.set(id, revision);
        }
        store.put({ calendars: [...calendars.values()], activeId: storedId(activeId), revisions: Object.fromEntries(latest) }, "calendars");
      };

      transaction.oncomplete = () => {
        for (const [id, copy] of newCopies) copies.set(id, copy);
        for (const [id, revision] of newRevisions) revisions.set(id, revision);
        resolve({ recoveredCopy: copies.has(activeId) });
      };
      transaction.onabort = () => reject(transaction.error || new Error("Calendar save was interrupted."));
    });
  }

  async function open() {
    const database = await openDatabase();
    database.onversionchange = () => database.close();
    const [initial, folder] = await Promise.all([load(database, "calendars"), load(database, "folder")]);
    const revisions = new Map(Object.entries(initial?.revisions || {}));
    const copies = new Map();
    const pending = new Map();
    let previous = Promise.resolve();

    return {
      initial,
      folder,
      setFolder: value => storeFolder(database, value),
      save(activeId, changed = [], { addOnly = false } = {}) {
        const changes = structuredClone(changed);
        const next = previous.then(async () => {
          for (const calendar of changes) pending.set(calendar.id, { calendar, addOnly });
          const saved = await write(database, revisions, copies, activeId, pending.values());
          pending.clear();
          return saved;
        });
        previous = next.catch(() => {});
        return next;
      },
    };
  }

  return { open };
})();
