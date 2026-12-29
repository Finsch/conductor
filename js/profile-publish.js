// conductor. — profil public : un petit site en lecture seule (collection, bacs, thoughts), à
// héberger sur GitHub Pages (pied de page, icône globe).
//
// On choisit une fois un dossier, en général le dossier local du dépôt GitHub (git clone). « Publier » y écrit :
//   index.html, site.css, site.js   le site (js/profile-site.js)
//   data.js                         ce que vous choisissez de montrer (rien d'autre ne sort)
//   covers/…                        les pochettes, réduites à 500 px (seules les nouvelles sont écrites)
//   .nojekyll                       GitHub Pages sert les fichiers tels quels
// Ensuite : git add -A, git commit, git push (PowerShell) ; le site est en ligne 1 à 2 min après.
// Tourne dans l'enveloppe (conductor.html), seule à accéder aux dossiers.

const ProfilePublish = (function () {
  if (window.top !== window) {
    return {
      open() { parent.postMessage({ conductor: true, type: "cmd", name: "profilePublish", args: [] }, "*"); },
      publishNow() { parent.postMessage({ conductor: true, type: "cmd", name: "profilePublishNow", args: [] }, "*"); }
    };
  }

  const supported = "showDirectoryPicker" in window;
  const OPTS_KEY = "conductor01.profile.opts";
  const LAST_KEY = "conductor01.profile.last";       // { at, report }
  const COVERS_KEY = "conductor01.profile.covers";   // { cible, pochettes: { fichier: version } }
  const COVER_SIZE = 500;
  const DEFAULTS = { title: "conductor.", bio: "", url: "", plays: true, thoughts: true, tiers: true, favTracks: true, nextUp: false, hiddenBacs: [] };

  const hasDisk = () => typeof Disk !== "undefined";
  let target = null;
  let state = supported ? "none" : "unsupported";   // none | needs-permission | ready | unsupported
  let running = null, progress = "", error = "";

  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const opts = () => Object.assign({}, DEFAULTS, ls.get(OPTS_KEY, {}));
  const setOpt = (k, v) => { const o = opts(); o[k] = v; ls.set(OPTS_KEY, o); };

  function idb(mode, fn) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open("conductor01-profile", 1);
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

  // ---------- Données publiées ----------
  const coverFile = a => {
    const m = /^\.\.\/datastorage\/covers\/([^?#]+)(?:\?v=([^#]*))?/.exec(a.cover || "");
    return m ? { name: decodeURIComponent(m[1]), v: m[2] || "" } : null;
  };
  const outName = a => "covers/" + String(a.id).replace(/[^a-zA-Z0-9_-]/g, "_") + ".jpg";
  const yearOf = a => (a.releaseDate ? Number(String(a.releaseDate).slice(0, 4)) : a.year) || null;
  const clean = o => { Object.keys(o).forEach(k => { const v = o[k]; if (v == null || v === "" || v === false || (Array.isArray(v) && !v.length)) delete o[k]; }); return o; };

  function build(o) {
    const all = Store.raw().filter(a => o.nextUp || !a.nextUp);
    const ids = new Set(all.map(a => a.id));
    let lastPlay = null;
    const albums = all.map(a => {
      const plays = (a.plays || []).filter(p => p && p.at);
      const last = plays.reduce((m, p) => (!m || p.at > m ? p.at : m), "");
      if (last && (!lastPlay || last > lastPlay.at)) lastPlay = { id: a.id, at: last };
      const favs = new Set(a.favorites || []);
      const local = coverFile(a);
      const moment = t => t.moment && (t.moment.title || t.moment.time != null)
        ? [t.moment.title, t.moment.time != null ? "à " + Math.floor(t.moment.time / 60) + ":" + String(Math.round(t.moment.time % 60)).padStart(2, "0") : ""].filter(Boolean).join(" ")
        : "";
      return clean({
        id: a.id, t: a.title || "", ar: a.artist || "", y: yearOf(a), g: a.genre, fam: typeof familyOf === "function" ? familyOf(a) : "",
        lb: a.label, st: (a.styles || []).slice(0, 8), du: a.duration,
        ad: a.addedAt || (a.logs && a.logs[0] && a.logs[0].loggedAt) || "",
        dz: a.deezerId, mb: a.mbid, fav: !!a.favorite,
        tier: o.tiers ? a.tier : null,
        pl: o.plays ? plays.length : null, ls: o.plays ? last : null,
        tr: (a.tracks || []).map(t => clean({ n: t.track, t: t.title, d: t.duration, f: o.favTracks && typeof trackKey === "function" && favs.has(trackKey(t.title)) })),
        th: o.thoughts ? (a.thoughts || []).filter(t => t && t.text).map(t => clean({ at: t.at, text: t.text, mo: moment(t) })) : null,
        cv: local ? outName(a) : (a.coverRemote || "")
      });
    });
    const hidden = new Set(o.hiddenBacs || []);
    const bacs = Store.bacs().filter(b => !hidden.has(b.id)).map(b => clean({
      id: b.id, name: b.name || "bac", desc: b.description, ca: b.coverAlbum, albums: (b.albums || []).filter(id => ids.has(id))
    })).filter(b => b.albums && b.albums.length);
    return {
      title: o.title || "conductor.", bio: o.bio || "", generatedAt: new Date().toISOString(),
      show: { plays: !!o.plays, tiers: !!o.tiers },
      now: o.plays ? lastPlay : null, albums, bacs
    };
  }

  // ---------- Écriture ----------
  async function write(dir, path, data) {
    const parts = path.split("/");
    const name = parts.pop();
    let d = dir;
    for (const p of parts) d = await d.getDirectoryHandle(p, { create: true });
    const w = await (await d.getFileHandle(name, { create: true })).createWritable();
    await w.write(data);
    await w.close();
  }
  async function exists(dir, name) {
    try { await dir.getFileHandle(name); return true; } catch (e) { return false; }
  }

  async function shrink(file) {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, COVER_SIZE / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d").drawImage(bmp, 0, 0, w, h);
    bmp.close && bmp.close();
    return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error("pochette illisible"))), "image/jpeg", 0.85));
  }

  const FAVICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#9a9a9a"/><circle cx="12" cy="12" r="6" fill="#6b6b6b"/><circle cx="12" cy="12" r="1.8" fill="#222"/></svg>');
  const escHtml = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function indexHtml(P, stamp) {
    return '<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + escHtml(P.title) + '</title>\n' +
      '<meta name="description" content="' + escHtml(P.bio || (P.albums.length + " albums, catalogués avec conductor.")) + '">\n' +
      '<link rel="icon" href="' + FAVICON + '">\n' +
      '<link rel="stylesheet" href="site.css?v=' + stamp + '">\n</head>\n<body>\n<div id="app"></div>\n' +
      '<script src="data.js?v=' + stamp + '"></script>\n<script src="site.js?v=' + stamp + '"></script>\n</body>\n</html>\n';
  }

  async function publish() {
    if (running) return running;
    running = (async () => {
      error = "";
      try {
        if (!target) throw new Error("Choisissez d'abord le dossier du site.");
        if (await target.queryPermission({ mode: "readwrite" }) !== "granted" &&
            await target.requestPermission({ mode: "readwrite" }) !== "granted") { state = "needs-permission"; throw new Error("Accès au dossier refusé."); }
        state = "ready";
        const source = hasDisk() && Disk.state() === "ready" ? Disk.dir() : null;
        const o = opts();
        const P = build(o);
        const stamp = Date.now().toString(36);

        // Pochettes : seules les nouvelles ou changées
        progress = "Pochettes…"; render();
        const coversDir = await target.getDirectoryHandle("covers", { create: true });
        const prev = ls.get(COVERS_KEY, {});
        const known = prev.target === target.name ? prev.covers || {} : {};
        const next = {};
        const wanted = new Set();
        const srcCovers = source ? await source.getDirectoryHandle("covers").catch(() => null) : null;
        const locals = Store.raw().filter(a => (o.nextUp || !a.nextUp) && coverFile(a));
        let done = 0, written = 0, missing = 0;
        for (const a of locals) {
          const out = outName(a).slice("covers/".length);
          const cf = coverFile(a);
          wanted.add(out);
          done++;
          if (done % 10 === 0) { progress = "Pochettes : " + done + " / " + locals.length; render(); }
          if (known[out] === cf.v && await exists(coversDir, out)) { next[out] = cf.v; continue; }
          if (!srcCovers) { missing++; continue; }
          try {
            const file = await (await srcCovers.getFileHandle(cf.name)).getFile();
            await write(coversDir, out, await shrink(file));
            next[out] = cf.v;
            written++;
          } catch (e) { missing++; }
          if (written % 20 === 0) ls.set(COVERS_KEY, { target: target.name, covers: next });
        }
        // Pochette locale pas copiée : celle en ligne s'il y en a une, sinon aucune (plutôt qu'une image cassée)
        const remote = new Map(Store.raw().map(a => [a.id, a.coverRemote || ""]));
        P.albums.forEach(a => {
          if (!a.cv || !a.cv.startsWith("covers/") || next[a.cv.slice(7)]) return;
          if (remote.get(a.id)) a.cv = remote.get(a.id); else delete a.cv;
        });
        // Pochettes des bacs choisies à la main (image gardée dans la collection)
        const rawBacs = new Map(Store.bacs().map(b => [b.id, b]));
        for (const b of P.bacs) {
          const raw = rawBacs.get(b.id);
          if (!raw || !/^data:image\//.test(raw.cover || "")) continue;
          const name = "bac-" + String(b.id).replace(/[^a-zA-Z0-9_-]/g, "_") + ".jpg";
          const sig = String(raw.cover.length) + ":" + raw.cover.slice(-24);
          wanted.add(name);
          try {
            if (!(known[name] === sig && await exists(coversDir, name))) {
              await write(coversDir, name, await shrink(await (await fetch(raw.cover)).blob()));
              written++;
            }
            next[name] = sig;
            b.img = "covers/" + name;
          } catch (e) { missing++; }
        }
        // Pochettes qui ne servent plus : retirées
        let removed = 0;
        for await (const [name, h] of coversDir.entries()) {
          if (h.kind === "file" && !wanted.has(name)) { try { await coversDir.removeEntry(name); removed++; } catch (e) {} }
        }
        ls.set(COVERS_KEY, { target: target.name, covers: next });

        progress = "Pages…"; render();
        await write(target, "data.js", "// conductor. — profil public, généré le " + P.generatedAt + ". Ne pas modifier : republiez depuis conductor.\n" +
          "window.PROFILE = " + JSON.stringify(P) + ";\n");
        await write(target, "site.css", PROFILE_SITE_CSS.trim() + "\n");
        await write(target, "site.js", "// conductor. — profil public (lecture seule)\n" + profileSiteApp.toString() + "\nprofileSiteApp();\n");
        await write(target, "index.html", indexHtml(P, stamp));
        await write(target, ".nojekyll", "");

        const report = P.albums.length + " albums, " + P.bacs.length + " bacs" +
          (written ? ", " + written + " pochette" + (written > 1 ? "s" : "") + " ajoutée" + (written > 1 ? "s" : "") : "") +
          (removed ? ", " + removed + " retirée" + (removed > 1 ? "s" : "") : "") +
          (missing ? " · " + missing + " pochette" + (missing > 1 ? "s" : "") + " introuvable" + (missing > 1 ? "s" : "") + (srcCovers ? "" : " (autorisez datastorage)") : "");
        ls.set(LAST_KEY, { at: new Date().toISOString(), report });
      } catch (e) {
        console.warn("Profil public :", e);
        error = e.name === "NotFoundError" ? "Dossier du site introuvable (déplacé ou supprimé ?)" : (e.message || e.name);
      } finally {
        progress = "";
        running = null;
        render();
      }
    })();
    render();
    return running;
  }

  // ---------- Dossier ----------
  async function choose() {
    try {
      const h = await window.showDirectoryPicker({ id: "conductor-profile", mode: "readwrite", startIn: "documents" });
      const ds = hasDisk() && Disk.dir && Disk.dir();
      if (ds && (await ds.isSameEntry(h) || await h.resolve(ds) || await ds.resolve(h))) {
        error = "Choisissez le dossier du dépôt GitHub, en dehors de datastorage.";
        return render();
      }
      target = h;
      await idb("readwrite", s => s.put(h, "target"));
      state = "ready";
      error = "";
      render();
    } catch (e) {
      if (e.name !== "AbortError") { error = "Choix du dossier impossible : " + (e.message || e.name); render(); }
    }
  }

  async function init() {
    if (!supported) return;
    try { target = await idb("readonly", s => s.get("target")); } catch (e) { target = null; }
    if (target) state = await target.queryPermission({ mode: "readwrite" }) === "granted" ? "ready" : "needs-permission";
  }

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
  function check(key, text, hint) {
    const o = opts();
    const lab = el("label", "pp-check");
    const box = el("input");
    box.type = "checkbox";
    box.checked = !!o[key];
    box.addEventListener("change", () => setOpt(key, box.checked));
    lab.append(box, el("span", null, text));
    if (hint) lab.appendChild(el("small", null, hint));
    return lab;
  }
  function field(key, text, placeholder, multi) {
    const lab = el("label", "pp-field");
    lab.appendChild(el("span", null, text));
    const inp = el(multi ? "textarea" : "input");
    if (!multi) inp.type = "text";
    if (multi) inp.rows = 2;
    inp.placeholder = placeholder || "";
    inp.value = opts()[key] || "";
    inp.addEventListener("input", () => setOpt(key, inp.value));
    lab.appendChild(inp);
    return lab;
  }

  function render() {
    if (!dlg || !dlg.open) return;
    const body = dlg.querySelector("#pp-body");
    const o = opts();
    const rows = [];
    rows.push(el("p", "hint", "Un petit site en lecture seule, façon page Bandcamp : votre collection, vos bacs et vos thoughts. Seul ce que vous cochez est publié. À héberger sur GitHub Pages (guide dans les manuels)."));
    if (state === "unsupported") { rows.push(el("p", null, "Indisponible dans ce navigateur : utilisez Chrome ou Edge.")); body.replaceChildren(...rows); return; }

    const who = el("div", "pp-grid");
    who.append(field("title", "Titre", "conductor."), field("url", "Adresse du site (GitHub Pages)", "https://pseudo.github.io/discotheque/"));
    rows.push(who, field("bio", "Présentation", "Quelques mots en tête de page (facultatif)", true));

    rows.push(el("h3", "pp-h", "Ce qui est publié"));
    const checks = el("div", "pp-checks");
    checks.append(
      check("plays", "Spins", "nombre de spins, dernier spin, « dernier spin » en tête de page"),
      check("thoughts", "Thoughts", "vos réflexions sur les albums"),
      check("tiers", "Classement", "S · A · B"),
      check("favTracks", "Morceaux préférés", "★ dans la liste des morceaux"),
      check("nextUp", "Albums « next up »", "pas encore dans la collection"));
    rows.push(checks);
    rows.push(el("p", "hint pp-note", "Jamais publiés : notes du journal, temps d'écoute, fichiers audio, paroles."));

    const bacs = Store.bacs();
    if (bacs.length) {
      rows.push(el("h3", "pp-h", "Bacs publiés"));
      const list = el("div", "pp-bacs");
      const hidden = new Set(o.hiddenBacs || []);
      bacs.forEach(b => {
        const lab = el("label", "pp-check");
        const box = el("input");
        box.type = "checkbox";
        box.checked = !hidden.has(b.id);
        box.addEventListener("change", () => {
          const h = new Set(opts().hiddenBacs || []);
          if (box.checked) h.delete(b.id); else h.add(b.id);
          setOpt("hiddenBacs", [...h]);
        });
        lab.append(box, el("span", null, b.name + " (" + (b.albums || []).length + ")"));
        list.appendChild(lab);
      });
      rows.push(list);
    }

    const last = ls.get(LAST_KEY, null);
    const facts = el("dl", "ds-facts");
    const fact = (k, v) => facts.append(el("dt", null, k), el("dd", null, v));
    fact("Dossier", target ? target.name : "pas encore choisi");
    fact("Dernière publication", last ? ago(last.at) + " · " + last.report : "jamais");
    rows.push(facts);
    if (progress) rows.push(el("p", "ds-progress", progress));
    if (error) rows.push(el("p", "ds-error", error));
    if (hasDisk() && Disk.state() !== "ready") rows.push(el("p", "hint", "Autorisez d'abord le dossier datastorage (bandeau en bas de page) : les pochettes en viennent."));
    if (last && !running && !error && target) {
      rows.push(el("p", "hint", "Pour mettre en ligne, dans PowerShell (le site est à jour 1 à 2 min après) :"));
      // Une ligne par commande, chacune sélectionnable et avec son bouton « copier »
      const box = el("div", "pp-cmd");
      // Chemin complet du dossier : Chrome ne le donne pas ; celui du guide par défaut, modifiable
      const path = (opts().repoPath || "").trim() || "D:\\GOLF\\" + target.name;
      [(/\s/.test(path) ? 'cd "' + path + '"' : "cd " + path), "git add -A", 'git commit -m "profil"', "git push"].forEach(cmd => {
        const line = el("div", "pp-cmd-line");
        const code = el("code", null, cmd);
        const copy = el("button", "pp-cmd-copy", "copier");
        copy.type = "button";
        copy.addEventListener("click", async () => {
          let ok = false;
          try { await navigator.clipboard.writeText(cmd); ok = true; } catch (e) {}
          copy.textContent = ok ? "copié ✓" : "impossible";
          setTimeout(() => { copy.textContent = "copier"; }, 1400);
        });
        line.append(code, copy);
        box.appendChild(line);
      });
      const pf = field("repoPath", "Chemin du dossier (pour la commande cd)", "D:\\GOLF\\" + target.name);
      pf.querySelector("input").addEventListener("change", render);
      rows.push(box, pf);
    }

    const actions = el("div", "ds-actions");
    if (target) {
      const pub = btn(running ? "Publication…" : "Publier", publish, true);
      pub.disabled = !!running;
      actions.append(pub);
    }
    actions.append(btn(target ? "Changer de dossier" : "Choisir le dossier du site", choose, !target));
    if (o.url && /^https?:\/\//.test(o.url)) {
      const a = el("a", "btn btn-ghost btn-small", "Voir le site ↗");
      a.href = o.url; a.target = "_blank"; a.rel = "noopener";
      actions.append(a);
    }
    rows.push(actions);
    body.replaceChildren(...rows);
  }

  function open() {
    if (!dlg) {
      dlg = el("dialog", "modal ds-dialog pp-dialog");
      dlg.setAttribute("aria-labelledby", "pp-title");
      dlg.innerHTML = '<div class="modal-head"><h2 class="modal-title" id="pp-title">Profil public</h2>' +
        '<button type="button" class="icon-btn" id="pp-close" aria-label="Fermer">×</button></div>' +
        '<div class="modal-step" id="pp-body"></div>';
      document.body.appendChild(dlg);
      dlg.querySelector("#pp-close").addEventListener("click", () => dlg.close());
      dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
    }
    if (!dlg.open) dlg.showModal();
    render();
  }

  // Maj + P : publier tout de suite, avec un message (fenêtre ouverte s'il manque le dossier)
  let noteEl = null, noteTimer = 0;
  function note(text, ms) {
    if (!noteEl) {
      noteEl = el("div", "ps-toast");
      noteEl.setAttribute("role", "status");
      typeof NotifStack !== "undefined" ? NotifStack.add(noteEl) : document.body.appendChild(noteEl);
    }
    noteEl.textContent = text;
    noteEl.hidden = false;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { noteEl.hidden = true; }, ms || 8000);
  }
  async function publishNow() {
    if (state === "unsupported") { note("Profil public : indisponible dans ce navigateur (Chrome ou Edge)."); return; }
    if (!target) { open(); return; }
    if (hasDisk() && Disk.state() !== "ready") note("Profil public : datastorage pas autorisé, les nouvelles pochettes ne seront pas copiées.", 4000);
    note("Publication du profil…", 60000);
    await publish();
    if (error) { note("Profil public : " + error); return; }
    const last = ls.get(LAST_KEY, null);
    note("Profil publié : " + (last ? last.report : "") + ".");
  }

  init();
  return { open, publish, publishNow, choose, build, state: () => state };
})();
