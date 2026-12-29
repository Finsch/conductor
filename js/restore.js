// conductor. — les sauvegardes : comparer et restaurer
//
// Liste les copies de datastorage/backups/ (du jour, avant synchro avec l'A12, avant correction…).
// Une copie choisie est comparée à la collection d'aujourd'hui : ce qui n'existe plus que dans la
// copie (bacs, albums rangés, ★, thoughts, écoutes, albums), et ce qui a été fait depuis.
//  - « Récupérer ce qui manque » : remet seulement ce qui a disparu, sans rien enlever de ce qui a été
//    fait depuis (même fusion que pour l'A12, en ajout seul) ;
//  - « Tout remplacer » (deux touchers) : la collection redevient exactement la copie.
// Avant l'un ou l'autre, la collection d'aujourd'hui est copiée (collection-avant-restauration-…).
// Fenêtre : icône « sauvegardes » en bas de page. Tourne dans l'enveloppe (conductor.html).

const Restore = (function () {
  if (window.top !== window) return { open() {} };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const plural = (n, w) => n + " " + w + (n > 1 ? "s" : "");
  const parse = t => { try { return JSON.parse(t.replace(/^[\s\S]*?window\.CONDUCTOR_DATA\s*=\s*/, "").replace(/;\s*$/, "")); } catch (e) { return null; } };
  const KINDS = [
    [/^collection-avant-synchro-/, "avant synchro A12"],
    [/^collection-avant-restauration-/, "avant restauration"],
    [/^collection-avant-correction-/, "avant correction"],
    [/^collection-\d{4}-\d\d-\d\d\.js$/, "du jour"]
  ];
  const kindOf = n => (KINDS.find(k => k[0].test(n)) || [0, "copie"])[1];
  let dlg = null, files = [], pick = null, data = null;

  async function backupsDir() {
    if (typeof Disk === "undefined" || Disk.state() !== "ready" || !Disk.dir()) return null;
    try { return await Disk.dir().getDirectoryHandle("backups", { create: true }); } catch (e) { return null; }
  }
  async function list() {
    const dir = await backupsDir();
    if (!dir) return null;
    const out = [];
    for await (const [name, h] of dir.entries()) {
      if (h.kind !== "file" || !/^collection-.*\.js$/.test(name)) continue;
      const f = await h.getFile();
      out.push({ name, h, at: f.lastModified, size: f.size });
    }
    return out.sort((a, b) => b.at - a.at);
  }

  // ---------- Comparaison : la copie / aujourd'hui ----------
  const playKey = p => p.startedAt || p.at;
  function diff(old) {
    const now = { albums: Store.raw(), bacs: Store.bacs() };
    const nowA = new Map(now.albums.map(a => [a.id, a])), oldA = new Map((old.albums || []).map(a => [a.id, a]));
    const nowB = new Map(now.bacs.map(b => [b.id, b])), oldB = new Map((old.bacs || []).map(b => [b.id, b]));
    const lost = { albums: [], bacs: [], filed: 0, filedIn: new Set(), stars: 0, starsIn: new Set(), thoughts: 0, plays: 0 };
    const since = { albums: 0, bacs: 0, filed: 0, stars: 0, thoughts: 0, plays: 0 };
    for (const [id, o] of oldA) {
      const n = nowA.get(id);
      if (!n) { lost.albums.push(o.title); continue; }
      const nf = new Set(n.favorites || []), of = new Set(o.favorites || []);
      const ls = [...of].filter(k => !nf.has(k)).length; if (ls) { lost.stars += ls; lost.starsIn.add(o.title); }
      since.stars += [...nf].filter(k => !of.has(k)).length;
      const nt = new Set((n.thoughts || []).map(t => t.id || t.at)), ot = new Set((o.thoughts || []).map(t => t.id || t.at));
      lost.thoughts += [...ot].filter(k => !nt.has(k)).length; since.thoughts += [...nt].filter(k => !ot.has(k)).length;
      const np = new Set((n.plays || []).map(playKey)), op = new Set((o.plays || []).map(playKey));
      lost.plays += [...op].filter(k => !np.has(k)).length; since.plays += [...np].filter(k => !op.has(k)).length;
    }
    for (const [id, n] of nowA) if (!oldA.has(id)) { since.albums++; since.plays += (n.plays || []).length; }
    for (const [id, o] of oldB) {
      const n = nowB.get(id);
      if (!n) { lost.bacs.push(o.name); continue; }
      const miss = (o.albums || []).filter(x => !(n.albums || []).includes(x) && nowA.has(x));
      if (miss.length) { lost.filed += miss.length; lost.filedIn.add(o.name); }
      since.filed += (n.albums || []).filter(x => !(o.albums || []).includes(x)).length;
    }
    for (const id of nowB.keys()) if (!oldB.has(id)) since.bacs++;
    lost.any = lost.albums.length || lost.bacs.length || lost.filed || lost.stars || lost.thoughts || lost.plays;
    return { lost, since };
  }

  // ---------- Fenêtre ----------
  async function open() {
    if (!dlg) {
      dlg = el("dialog", "modal ds-dialog rs-dialog");
      dlg.innerHTML = '<div class="modal-head"><h2 class="modal-title">Sauvegardes</h2>' +
        '<button type="button" class="icon-btn rs-close" aria-label="Fermer">×</button></div><div class="modal-step rs-body"></div>';
      document.body.appendChild(dlg);
      dlg.querySelector(".rs-close").addEventListener("click", () => dlg.close());
      dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
    }
    pick = null; data = null;
    if (!dlg.open) dlg.showModal();
    const body = dlg.querySelector(".rs-body");
    body.replaceChildren(el("p", "rs-note", "Lecture de datastorage/backups…"));
    files = await list();
    render();
  }
  function render(msg) {
    const body = dlg.querySelector(".rs-body");
    if (!files) {
      body.replaceChildren(el("p", "rs-note", "datastorage n'est pas autorisé : cliquez sur le bandeau « Autoriser l'accès » (ou n'importe où dans la page), puis rouvrez cette fenêtre."));
      return;
    }
    if (!files.length) { body.replaceChildren(el("p", "rs-note", "Pas encore de sauvegarde dans datastorage/backups.")); return; }
    const out = [el("p", "rs-note", "Copies de votre collection : une par jour (les 7 dernières), une avant chaque synchro avec l'A12 (les 10 dernières), et celles faites avant une correction ou une restauration. Choisissez-en une pour la comparer à aujourd'hui.")];
    const ul = el("ul", "rs-list");
    files.forEach(f => {
      const li = el("li", "rs-row" + (pick === f ? " is-on" : ""));
      const d = new Date(f.at);
      li.append(el("b", null, d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) + " · " +
        String(d.getHours()).padStart(2, "0") + "h" + String(d.getMinutes()).padStart(2, "0")),
        el("span", "rs-kind", kindOf(f.name)), el("span", "rs-size", Math.round(f.size / 1024) + " Ko"));
      li.title = f.name;
      li.addEventListener("click", () => choose(f));
      ul.append(li);
    });
    out.push(ul);
    if (pick && data) out.push(details());
    if (msg) out.push(el("p", "rs-msg", msg));
    body.replaceChildren(...out);
  }
  async function choose(f) {
    pick = f;
    data = parse(await (await f.h.getFile()).text());
    render(data ? "" : "Copie illisible.");
  }
  function details() {
    const box = el("div", "rs-detail");
    const { lost, since } = diff(data);
    box.append(el("h3", "sr-h", "Dans cette copie, mais plus aujourd'hui"));
    const ul = el("ul", "sr-more");
    if (lost.bacs.length) ul.append(el("li", null, plural(lost.bacs.length, "bac") + " : " + lost.bacs.join(", ")));
    if (lost.filed) ul.append(el("li", null, plural(lost.filed, "album") + " rangé" + (lost.filed > 1 ? "s" : "") + " dans " + [...lost.filedIn].join(", ")));
    if (lost.stars) ul.append(el("li", null, lost.stars + " ★ (" + [...lost.starsIn].slice(0, 6).join(", ") + ")"));
    if (lost.thoughts) ul.append(el("li", null, plural(lost.thoughts, "thought")));
    if (lost.plays) ul.append(el("li", null, plural(lost.plays, "spin")));
    if (lost.albums.length) ul.append(el("li", null, plural(lost.albums.length, "album") + " : " + lost.albums.slice(0, 6).join(", ") + (lost.albums.length > 6 ? "…" : "")));
    if (!lost.any) ul.append(el("li", null, "Rien : tout ce qui est dans cette copie existe encore aujourd'hui."));
    box.append(ul);
    const s = [];
    if (since.plays) s.push(plural(since.plays, "spin"));
    if (since.albums) s.push(plural(since.albums, "album"));
    if (since.bacs) s.push(plural(since.bacs, "bac"));
    if (since.filed) s.push(plural(since.filed, "album") + " rangé" + (since.filed > 1 ? "s" : ""));
    if (since.stars) s.push(since.stars + " ★");
    if (since.thoughts) s.push(plural(since.thoughts, "thought"));
    box.append(el("h3", "sr-h", "Fait depuis"), el("p", "rs-note", s.length ? s.join(" · ") : "Rien."));
    const acts = el("div", "rs-acts");
    const add = el("button", "btn", "Récupérer ce qui manque");
    add.disabled = !lost.any;
    add.addEventListener("click", () => run("add"));
    const all = el("button", "btn btn-ghost rs-danger", "Tout remplacer par cette copie");
    all.addEventListener("click", () => {
      if (!all.dataset.armed) { all.dataset.armed = "1"; all.textContent = "Vraiment ? Ce qui a été fait depuis sera perdu"; setTimeout(() => { delete all.dataset.armed; all.textContent = "Tout remplacer par cette copie"; }, 4000); return; }
      run("all");
    });
    acts.append(add, all);
    box.append(acts, el("p", "rs-note", "« Récupérer ce qui manque » remet seulement ce qui a disparu, sans rien enlever de ce qui a été fait depuis. Avant l'un ou l'autre, la collection d'aujourd'hui est copiée dans backups/ (« avant restauration »)."));
    return box;
  }
  async function safetyCopy() {
    const dir = await backupsDir();
    if (!dir) return false;
    const d = new Date(), p2 = n => String(n).padStart(2, "0");
    const name = "collection-avant-restauration-" + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + "-" + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds()) + ".js";
    const content = "// conductor. — votre collection. Fichier écrit par le site : ne pas modifier à la main.\n" +
      "window.CONDUCTOR_DATA = " + JSON.stringify({ version: 1, savedAt: Store.savedAt(), albums: Store.raw(), notes: Store.notes(), bacs: Store.bacs(), listening: Store.listening(), deleted: Store.deleted() }, null, 1) + ";\n";
    const fh = await dir.getFileHandle(name, { create: true });
    const w = await fh.createWritable(); await w.write(content); await w.close();
    return true;
  }
  async function run(how) {
    if (!data || (window.SingleTab && !SingleTab.active())) return;
    if (!(await safetyCopy())) { render("Copie de sécurité impossible : rien n'a été changé."); return; }
    let msg;
    if (how === "add") {
      const st = Store.mergePhone(null, data, { addOnly: true, restore: true });
      msg = "Récupéré : " + [st.albums && plural(st.albums, "album"), st.plays && plural(st.plays, "spin"), st.bacs && "bacs", st.changed && "★, thoughts…"].filter(Boolean).join(", ") + ".";
      ["albums:changed", "bacs:changed"].forEach(t => document.dispatchEvent(new CustomEvent(t)));
    } else {
      const copy = Object.assign({}, data, { savedAt: new Date().toISOString() });
      Store.adoptData(copy);
      msg = "Collection remplacée par la copie.";
    }
    if (typeof Disk !== "undefined") { Disk.changed(); await Disk.writeNow(); }
    const f = document.getElementById("page");
    if (f) try { f.contentWindow.location.reload(); } catch (e) {}
    files = await list();
    pick = null; data = null;
    render(msg + " Enregistré dans datastorage.");
  }
  return { open };
})();
