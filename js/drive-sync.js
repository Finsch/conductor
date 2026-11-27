// conductor. — sauvegarde de datastorage dans Google Drive (pied de page, icône nuage)
//
// Google Drive pour ordinateur affiche votre Drive comme un dossier du PC (G:\Mon Drive…). On y
// choisit une fois un dossier (par exemple « Mon Drive\conductor ») ; conductor. y tient une copie
// de datastorage à jour : seuls les fichiers nouveaux ou modifiés sont recopiés, ceux supprimés
// de datastorage sont retirés de la copie. Drive envoie ensuite en ligne (tout de suite, ou au
// retour d'internet).
//
// Quand : à l'ouverture, ~1 min après chaque enregistrement de datastorage, et toutes les 15 min
// (au cas où des pochettes ou paroles auraient été ajoutées). Bouton « Synchroniser maintenant ».
// Comme pour datastorage, Chrome redemande l'accès au dossier à chaque session : au premier clic
// (après celui de datastorage), ou avec le bouton « Autoriser ».
// Tourne dans l'enveloppe (conductor.html), seule à accéder aux dossiers.

const DRIVE_LAST_KEY = "conductor01.drive.last";     // date ISO de la dernière synchro réussie
const DRIVE_ERROR_KEY = "conductor01.drive.error";   // dernière erreur (vide si tout va bien)

const DriveSync = (function () {
  if (window.top !== window) {
    return { open() { parent.postMessage({ conductor: true, type: "cmd", name: "driveSync", args: [] }, "*"); } };
  }

  const supported = "showDirectoryPicker" in window;
  const MANIFEST_KEY = "conductor01.drive.manifest";  // { cible, fichiers: { chemin: "taille:date" } }
  const SUB = "datastorage";                          // dossier créé dans le dossier choisi
  const AFTER_WRITE_MS = 60 * 1000;
  const EVERY_MS = 15 * 60 * 1000;

  const hasDisk = () => typeof Disk !== "undefined";   // (const globale : pas sur window)
  let target = null;     // dossier choisi dans le Drive
  let state = supported ? "none" : "unsupported";   // none | needs-permission | ready | unsupported
  let running = null;
  let progress = "";
  let lastReport = "";
  let timer = 0;

  // ---------- Dossier choisi, gardé dans le navigateur ----------
  function idb(mode, fn) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open("conductor01-drive", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("handles");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction("handles", mode);
        const req = fn(tx.objectStore("handles"));
        tx.oncomplete = () => resolve(req && req.result);
        tx.onerror = () => reject(tx.error);
      };
    });
  }

  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  function setError(msg) {
    try { localStorage.setItem(DRIVE_ERROR_KEY, msg || ""); } catch (e) {}
    render();
  }

  // ---------- Copie ----------
  async function walk(dir, prefix, out) {
    for await (const [name, h] of dir.entries()) {
      if (name.startsWith(".")) continue;
      const path = prefix + name;
      if (h.kind === "directory") await walk(h, path + "/", out);
      else {
        const f = await h.getFile();
        out.set(path, { handle: h, sig: f.size + ":" + f.lastModified });
      }
    }
    return out;
  }

  async function dirFor(root, path, create) {
    const parts = path.split("/");
    parts.pop();
    let d = root;
    for (const p of parts) d = await d.getDirectoryHandle(p, { create });
    return d;
  }

  async function run(force) {
    if (running) return running;
    if (state !== "ready") return;
    const source = hasDisk() && Disk.state() === "ready" && Disk.dir();
    if (!source) return;
    running = (async () => {
      try {
        const root = await target.getDirectoryHandle(SUB, { create: true });
        const prev = ls.get(MANIFEST_KEY, {});
        const known = !force && prev.target === target.name ? prev.files || {} : {};
        progress = "Sauvegarde Drive : liste des fichiers…";
        render();
        const files = await walk(source, "", new Map());
        const todo = [...files].filter(([p, f]) => known[p] !== f.sig);
        const gone = Object.keys(known).filter(p => !files.has(p));
        const next = {};
        Object.keys(known).forEach(p => { if (files.has(p)) next[p] = known[p]; });
        let done = 0;
        for (const [path, f] of todo) {
          progress = "Sauvegarde Drive : " + (++done) + " / " + todo.length;
          if (done % 5 === 1 || done === todo.length) render();
          const file = await f.handle.getFile();
          const d = await dirFor(root, path, true);
          const w = await (await d.getFileHandle(path.split("/").pop(), { create: true })).createWritable();
          await w.write(file);
          await w.close();
          next[path] = f.sig;
          if (done % 25 === 0) ls.set(MANIFEST_KEY, { target: target.name, files: next });   // reprise si la page se ferme
        }
        // Fichiers supprimés de datastorage : retirés de la copie (sauf si datastorage paraît vide)
        if (files.size >= 3) {
          for (const path of gone) {
            try { await (await dirFor(root, path, false)).removeEntry(path.split("/").pop()); } catch (e) {}
          }
        }
        ls.set(MANIFEST_KEY, { target: target.name, files: next });
        try { localStorage.setItem(DRIVE_LAST_KEY, new Date().toISOString()); } catch (e) {}
        lastReport = todo.length || gone.length
          ? todo.length + " fichier" + (todo.length > 1 ? "s" : "") + " copié" + (todo.length > 1 ? "s" : "") +
            (gone.length ? ", " + gone.length + " retiré" + (gone.length > 1 ? "s" : "") : "")
          : "déjà à jour";
        setError("");
      } catch (e) {
        console.warn("Sauvegarde Drive :", e);
        if (e.name === "NotAllowedError" || e.name === "SecurityError") state = "needs-permission";
        setError(e.name === "NotFoundError" ? "Dossier du Drive introuvable (déplacé, ou Google Drive fermé ?)" : (e.message || e.name));
      } finally {
        progress = "";
        running = null;
        render();
      }
    })();
    return running;
  }

  let waiting = false;   // un envoi est prévu (fermeture de l'onglet : à faire avant)
  function schedule(ms) {
    clearTimeout(timer);
    waiting = true;
    timer = setTimeout(() => { waiting = false; run(); }, ms);
  }

  // ---------- Choisir / autoriser ----------
  async function choose() {
    try {
      const h = await window.showDirectoryPicker({ id: "conductor-drive", mode: "readwrite", startIn: "documents" });
      // Pas le dossier de conductor. (ni un dossier qui le contient, ni un de ses sous-dossiers)
      const ds = hasDisk() && Disk.dir();
      if (ds && (await ds.isSameEntry(h) || await h.resolve(ds) || await ds.resolve(h))) {
        setError("Choisissez un dossier de votre Google Drive, en dehors du dossier conductor.");
        return;
      }
      target = h;
      await idb("readwrite", s => s.put(h, "target"));
      state = "ready";
      setError("");
      run(true);
    } catch (e) {
      if (e.name !== "AbortError") setError("Choix du dossier impossible : " + (e.message || e.name));
    }
  }

  let asked = false;
  async function allow() {
    asked = true;
    if (!target) return;
    try {
      const perm = await target.requestPermission({ mode: "readwrite" });
      if (perm === "granted") { state = "ready"; render(); run(); }
    } catch (e) {
      setError("Accès refusé : " + (e.message || e.name));
    }
  }

  // Accès redemandé au premier geste de la session… après celui de datastorage (une demande par geste)
  function onGesture() {
    if (asked || state !== "needs-permission" || !target) return;
    if (hasDisk() && Disk.state() === "needs-permission") return;
    allow();
  }
  ["click", "keydown"].forEach(t => window.addEventListener(t, onGesture, true));
  window.addEventListener("message", e => { if (e.data && e.data.conductor && e.data.type === "disk-gesture") setTimeout(onGesture, 0); });

  async function init() {
    if (!supported) return;
    try { target = await idb("readonly", s => s.get("target")); } catch (e) { target = null; }
    if (!target) return render();
    const perm = await target.queryPermission({ mode: "readwrite" });
    state = perm === "granted" ? "ready" : "needs-permission";
    render();
    // Première synchro dès que datastorage est prêt
    const wait = setInterval(() => {
      if (state === "ready" && hasDisk() && Disk.state() === "ready") { clearInterval(wait); schedule(3000); }
    }, 2000);
    setInterval(() => run(), EVERY_MS);
  }

  document.addEventListener("disk:written", () => schedule(AFTER_WRITE_MS));

  // ---------- Fenêtre ----------
  let dlg = null;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function btn(text, fn, primary) {
    const b = el("button", "btn " + (primary ? "" : "btn-ghost ") + "btn-small", text);
    b.type = "button";
    b.addEventListener("click", fn);
    return b;
  }
  function ago(iso) {
    if (!iso) return "jamais";
    const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 1) return "à l'instant";
    if (m < 60) return "il y a " + m + " min";
    const h = Math.round(m / 60);
    if (h < 24) return "il y a " + h + " h";
    return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  }

  function render() {
    if (!dlg || !dlg.open) return;
    const body = dlg.querySelector("#ds-body");
    const rows = [];
    rows.push(el("p", "hint", "Une copie de datastorage, tenue à jour dans un dossier de votre Google Drive (avec Google Drive pour ordinateur installé, le Drive est un dossier du PC, par exemple G:\\Mon Drive). Seuls les changements sont recopiés."));
    const err = (() => { try { return localStorage.getItem(DRIVE_ERROR_KEY) || ""; } catch (e) { return ""; } })();
    const last = (() => { try { return localStorage.getItem(DRIVE_LAST_KEY) || ""; } catch (e) { return ""; } })();
    const facts = el("dl", "ds-facts");
    const fact = (k, v) => facts.append(el("dt", null, k), el("dd", null, v));
    if (state === "unsupported") rows.push(el("p", null, "Indisponible dans ce navigateur : utilisez Chrome ou Edge."));
    else {
      fact("Dossier", target ? target.name + " › " + SUB : "pas encore choisi");
      fact("Dernière synchro", ago(last) + (lastReport && last ? " · " + lastReport : ""));
      rows.push(facts);
      if (progress) rows.push(el("p", "ds-progress", progress));
      if (err) rows.push(el("p", "ds-error", err));
      if (hasDisk() && Disk.state() !== "ready") rows.push(el("p", "hint", "Autorisez d'abord le dossier datastorage (bandeau en bas de page)."));
      const actions = el("div", "ds-actions");
      if (state === "needs-permission") actions.append(btn("Autoriser l'accès au dossier", allow, true));
      if (state === "ready") actions.append(btn(running ? "Synchronisation…" : "Synchroniser maintenant", () => run(), true));
      actions.append(btn(target ? "Changer de dossier" : "Choisir le dossier du Drive", choose, !target));
      if (state === "ready") actions.append(btn("Tout recopier", () => run(true)));
      rows.push(actions);
    }
    body.replaceChildren(...rows);
    dlg.querySelectorAll(".ds-actions button").forEach(b => { if (running && /Synchro|recopier/.test(b.textContent)) b.disabled = true; });
  }

  function open() {
    if (!dlg) {
      dlg = el("dialog", "modal ds-dialog");
      dlg.setAttribute("aria-labelledby", "ds-title");
      dlg.innerHTML = '<div class="modal-head"><h2 class="modal-title" id="ds-title">Sauvegarde Google Drive</h2>' +
        '<button type="button" class="icon-btn" id="ds-close" aria-label="Fermer">×</button></div>' +
        '<div class="modal-step" id="ds-body"></div>';
      document.body.appendChild(dlg);
      dlg.querySelector("#ds-close").addEventListener("click", () => dlg.close());
      dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
    }
    if (!dlg.open) dlg.showModal();
    render();
  }

  init();
  return {
    open, run, choose, allow, state: () => state,
    // Fermeture de l'onglet : une copie vers le Drive est-elle prévue ou en cours ?
    pending: () => state === "ready" && (waiting || !!running),
    flush: () => { clearTimeout(timer); waiting = false; return run(); }
  };
})();
