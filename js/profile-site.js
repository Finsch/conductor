// conductor. — le site du profil public (lecture seule), tel qu'il est publié
//
// Ce fichier n'est pas utilisé par conductor. lui-même : js/profile-publish.js le recopie dans le
// dossier publié (site.js et site.css), avec les données (data.js) et les pochettes (covers/).
// Le site tient sur une page (index.html) : #/ collection, #/album/<id>, #/bacs, #/bac/<id>,
// #/critiques. Il s'ouvre aussi bien sur GitHub Pages que depuis le disque (file://).

const PROFILE_SITE_CSS = `
:root {
  color-scheme: dark;
  --bg: #222222;
  --surface: #2a2a2a;
  --text: #ecf0f0;
  --text-muted: #9a9a9a;
  --border: #3a3a3a;
  --hover: #333333;
  --cover: #2e2e2e;
  --font: "Helvetica Neue", Helvetica, Arial, sans-serif;
}
*, *::before, *::after { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { background: var(--bg); color: var(--text); font: 15px/1.4 var(--font); -webkit-font-smoothing: antialiased; }
a { color: inherit; text-decoration: none; }
button, input, select { font: inherit; color: inherit; }
.wrap { max-width: 1200px; margin: 0 auto; padding: 0 24px; }

.top { border-bottom: 1px solid var(--border); }
.top .wrap { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; padding-top: 36px; }
.brand h1 { margin: 0; font-size: 30px; font-weight: 700; letter-spacing: -0.01em; }
.brand p { margin: 6px 0 0; color: var(--text-muted); max-width: 640px; white-space: pre-line; }
.brand .facts { font-size: 13px; }
.nav { display: flex; gap: 22px; margin-top: 22px; }
.nav a { padding: 10px 0; color: var(--text-muted); border-bottom: 2px solid transparent; }
.nav a:hover { color: var(--text); }
.nav a.is-on { color: var(--text); border-bottom-color: var(--text); }
.now { display: flex; gap: 10px; align-items: center; padding-bottom: 14px; font-size: 13px; min-width: 0; }
.now img, .now .ph { width: 44px; height: 44px; object-fit: cover; background: var(--cover); flex-shrink: 0; }
.now small { display: block; color: var(--text-muted); font-size: 11px; text-transform: uppercase; letter-spacing: .06em; }
.now b { display: block; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 220px; }
.now span { color: var(--text-muted); }

main { padding: 28px 0 64px; min-height: 60vh; }
.tools { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 14px; }
.tools input[type=search] { flex: 1; min-width: 200px; height: 36px; padding: 0 12px; background: var(--surface); border: 1px solid var(--border); border-radius: 2px; outline: none; }
.tools input[type=search]:focus { border-color: var(--text-muted); }
.tools select { height: 36px; padding: 0 8px; background: var(--surface); border: 1px solid var(--border); border-radius: 2px; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 22px; }
.chip, .btn { height: 30px; padding: 0 12px; background: transparent; border: 1px solid var(--border); border-radius: 2px; cursor: pointer; font-size: 13px; display: inline-flex; align-items: center; gap: 6px; }
.chip:hover, .btn:hover { border-color: var(--text-muted); }
.chips-break { flex-basis: 100%; height: 0; }
.chip.is-on { background: var(--text); color: var(--bg); border-color: var(--text); }
.btn-main { height: 36px; padding: 0 16px; font-size: 15px; font-weight: 600; background: var(--text); color: var(--bg); border-color: var(--text); }
.btn-main:hover { background: transparent; color: var(--text); }
.count { color: var(--text-muted); font-size: 13px; margin: 0 0 14px; }

.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 28px 22px; }
.card { min-width: 0; position: relative; }
.card .cv { display: block; aspect-ratio: 1; background: var(--cover); position: relative; overflow: hidden; }
.card .cv img { width: 100%; height: 100%; object-fit: cover; display: block; }
.card .cv .note { position: absolute; left: 6px; top: 6px; display: flex; gap: 4px; }
.badge { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; padding: 0 5px; font-size: 11px; font-weight: 700; background: rgba(20,20,20,.82); color: var(--text); border-radius: 2px; }
.badge.tier-S { background: #e5c07b; color: #222; }
.card .t { margin: 8px 0 0; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.card .t a:hover, .card .m a:hover { text-decoration: underline; }
.card .m { margin: 2px 0 0; color: var(--text-muted); font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-right: 30px; }
.copy { position: absolute; right: 0; bottom: -2px; width: 26px; height: 26px; display: inline-flex; align-items: center; justify-content: center; background: transparent; border: 1px solid transparent; border-radius: 2px; color: var(--text-muted); cursor: pointer; }
.copy:hover { color: var(--text); border-color: var(--border); }
.copy svg, .btn svg { width: 15px; height: 15px; }
.ph { display: flex; align-items: center; justify-content: center; color: #555; font-size: 34px; width: 100%; height: 100%; }

.album { display: grid; grid-template-columns: minmax(0, 360px) minmax(0, 1fr); gap: 40px; }
.album .cv { aspect-ratio: 1; background: var(--cover); }
.album .cv img { width: 100%; height: 100%; object-fit: cover; display: block; }
.album h2 { margin: 0; font-size: 32px; line-height: 1.15; }
.album .by { margin: 6px 0 0; font-size: 19px; }
.album .by a:hover { text-decoration: underline; }
.album .meta { margin: 10px 0 0; color: var(--text-muted); }
.album .row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-top: 18px; }
.tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.tags a { font-size: 12px; padding: 3px 8px; border: 1px solid var(--border); border-radius: 2px; color: var(--text-muted); }
.tags a:hover { color: var(--text); border-color: var(--text-muted); }
.facts2 { display: flex; flex-wrap: wrap; gap: 28px; margin-top: 22px; }
.facts2 b { display: block; font-size: 22px; }
.facts2 span { color: var(--text-muted); font-size: 13px; }
h3.h { margin: 34px 0 10px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; color: var(--text-muted); }
.tracks { list-style: none; margin: 0; padding: 0; }
.tracks li { display: grid; grid-template-columns: 30px 1fr 22px auto; gap: 8px; padding: 7px 0; border-bottom: 1px solid #2c2c2c; font-size: 14px; }
.tracks .n, .tracks .d { color: var(--text-muted); font-variant-numeric: tabular-nums; }
.tracks .s { color: #e5c07b; text-align: center; }
.thought { padding: 14px 0; border-bottom: 1px solid #2c2c2c; }
.thought p { margin: 0; white-space: pre-line; font-size: 16px; line-height: 1.5; }
.thought small { display: block; margin-top: 6px; color: var(--text-muted); font-size: 12px; }
.thought .who { display: flex; gap: 12px; align-items: center; margin-bottom: 8px; }
.thought .who img, .thought .who .ph { width: 40px; height: 40px; object-fit: cover; background: var(--cover); font-size: 18px; }
.thought .who b a:hover { text-decoration: underline; }
.thought .who span { color: var(--text-muted); font-size: 13px; display: block; }
.inbacs a { text-decoration: underline; text-decoration-color: #555; }
.back { display: inline-block; margin-bottom: 18px; color: var(--text-muted); font-size: 13px; }
.back:hover { color: var(--text); }

.bacs { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 28px 22px; }
.mosaic { display: grid; grid-template-columns: 1fr 1fr; aspect-ratio: 1; background: var(--cover); overflow: hidden; }
.mosaic img { width: 100%; height: 100%; object-fit: cover; display: block; }
.mosaic.one { grid-template-columns: 1fr; }
.bac-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 18px; margin-bottom: 22px; flex-wrap: wrap; }
.bac-head h2 { margin: 0; font-size: 30px; }
.bac-head p { margin: 4px 0 0; color: var(--text-muted); }
.bac-head .bac-desc { margin-top: 12px; max-width: 680px; color: var(--text); font-size: 16px; line-height: 1.5; white-space: pre-line; }
.bdesc { margin: 6px 0 0; color: var(--text-muted); font-size: 13px; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

.empty { color: var(--text-muted); padding: 40px 0; }
.foot { border-top: 1px solid var(--border); color: var(--text-muted); font-size: 12px; }
.foot .wrap { padding-top: 18px; padding-bottom: 28px; display: flex; justify-content: space-between; gap: 18px; flex-wrap: wrap; }
.foot a:hover { color: var(--text); }
.toast { position: fixed; left: 50%; bottom: 26px; transform: translateX(-50%); background: var(--text); color: var(--bg); padding: 9px 16px; border-radius: 2px; font-size: 14px; font-weight: 600; opacity: 0; transition: opacity .15s; pointer-events: none; max-width: 90vw; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.toast.is-on { opacity: 1; }

@media (max-width: 760px) {
  .top .wrap { flex-direction: column; align-items: stretch; padding-top: 24px; }
  .now { padding-bottom: 0; }
  .album { grid-template-columns: 1fr; gap: 22px; }
  .album .cv { max-width: 360px; }
  .grid { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 22px 14px; }
  .wrap { padding: 0 16px; }
}
`;

function profileSiteApp() {
  const P = window.PROFILE || { albums: [], bacs: [] };
  const byId = new Map(P.albums.map(a => [a.id, a]));
  const root = document.getElementById("app");
  const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const TIERS = { S: "Masterpiece", A: "Excellent work", B: "Very good job" };
  const COPY_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="12" height="12" rx="1.5"/><path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5"/></svg>';

  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const plural = (n, w, pw) => n + " " + (n > 1 ? (pw || w + "s") : w);
  const date = iso => { const d = new Date(iso); return isNaN(d) ? "" : d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear(); };
  const mmss = s => Math.floor(s / 60) + ":" + String(Math.round(s % 60)).padStart(2, "0");
  const hm = s => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? h + " h " + String(m).padStart(2, "0") : m + " min"; };
  const label = a => a.ar + " - " + a.t + (a.y ? " (" + a.y + ")" : "");
  const albumHref = a => "#/album/" + encodeURIComponent(a.id);
  const img = (a, cls) => a.cv ? '<img src="' + esc(a.cv) + '" alt="" loading="lazy"' + (cls ? ' class="' + cls + '"' : "") + ' onerror="this.remove()">' : '<span class="ph">♪</span>';

  // ---------- Copier « Artiste - Album (Année) » ----------
  let toastTimer = 0;
  function toast(text) {
    let t = document.querySelector(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
    t.textContent = text;
    t.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("is-on"), 1600);
  }
  function copy(text, what) {
    const done = () => toast("Copié : " + (what || text));
    const fallback = () => {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { toast("Copie impossible"); }
      ta.remove();
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-copy]");
    if (!b) return;
    e.preventDefault();
    if (b.dataset.copy === "bac") {
      const bac = P.bacs.find(x => x.id === b.dataset.id);
      if (bac) copy(bac.albums.map(id => byId.get(id)).filter(Boolean).map(label).join("\n"), plural(bac.albums.length, "album") + " de « " + bac.name + " »");
    } else {
      const a = byId.get(b.dataset.id);
      if (a) copy(label(a));
    }
  });

  // ---------- En-tête ----------
  const plays = P.albums.reduce((s, a) => s + (a.pl || 0), 0);
  const thoughts = P.albums.reduce((s, a) => s + (a.th ? a.th.length : 0), 0);
  function header(route) {
    const tabs = [["collection", "#/", "Collection"]];
    if (P.bacs.length) tabs.push(["bacs", "#/bacs", "Bacs · " + P.bacs.length]);
    if (thoughts) tabs.push(["critiques", "#/critiques", "Thoughts · " + thoughts]);
    const now = P.now && byId.get(P.now.id);
    const facts = [plural(P.albums.length, "album")];
    if (P.show.plays && plays) facts.push(plural(plays, "écoute"));
    facts.push("mis à jour le " + date(P.generatedAt));
    return '<header class="top"><div class="wrap"><div class="brand">' +
      '<h1><a href="#/">' + esc(P.title || "conductor.") + '</a></h1>' +
      (P.bio ? '<p>' + esc(P.bio) + '</p>' : "") +
      '<p class="facts">' + esc(facts.join(" · ")) + '</p>' +
      '<nav class="nav">' + tabs.map(([k, h, t]) => '<a href="' + h + '"' + (route === k ? ' class="is-on"' : "") + '>' + esc(t) + '</a>').join("") + '</nav></div>' +
      (now ? '<a class="now" href="' + albumHref(now) + '">' + img(now) + '<div><small>Dernière écoute</small><b>' + esc(now.t) + '</b><span>' + esc(now.ar) + '</span></div></a>' : "") +
      '</div></header>';
  }
  const footer = () => '<footer class="foot"><div class="wrap"><span>' + esc(P.title || "conductor.") + ' · catalogue en lecture seule</span>' +
    '<a href="https://github.com/Finsch/conductor" target="_blank" rel="noopener">fait avec conductor.</a></div></footer>';

  function card(a) {
    const notes = (a.tier && P.show.tiers ? '<span class="badge tier-' + a.tier + '" title="' + esc(TIERS[a.tier] || "") + '">' + a.tier + '</span>' : "") +
      (a.fav ? '<span class="badge" title="Album favori">♥</span>' : "");
    return '<div class="card"><a class="cv" href="' + albumHref(a) + '">' + img(a) + (notes ? '<span class="note">' + notes + '</span>' : "") + '</a>' +
      '<p class="t"><a href="' + albumHref(a) + '" title="' + esc(a.t) + '">' + esc(a.t) + '</a></p>' +
      '<p class="m"><a href="#/?q=' + encodeURIComponent(a.ar) + '">' + esc(a.ar) + '</a>' + (a.y ? " · " + a.y : "") + '</p>' +
      '<button type="button" class="copy" data-id="' + esc(a.id) + '" data-copy="album" title="Copier « ' + esc(label(a)) + ' »" aria-label="Copier « ' + esc(label(a)) + ' »">' + COPY_ICON + '</button></div>';
  }

  // ---------- Collection ----------
  const state = { q: "", sort: "added", fam: "", fav: false, tier: "" };
  const SORTS = [["added", "Ajoutés récemment"], ["artist", "Artiste A → Z"], ["title", "Titre A → Z"], ["year", "Année (récents)"], ["yearOld", "Année (anciens)"]];
  if (P.show.tiers) SORTS.push(["tier", "Classement"]);
  if (P.show.plays) SORTS.splice(1, 0, ["plays", "Les plus écoutés"], ["last", "Écoutés récemment"]);
  const TIER_RANK = { S: 3, A: 2, B: 1 };
  const families = [...P.albums.reduce((m, a) => (a.fam && m.set(a.fam, (m.get(a.fam) || 0) + 1), m), new Map())].sort((x, y) => y[1] - x[1]).map(([f]) => f);

  function filtered() {
    const words = norm(state.q).split(/\s+/).filter(Boolean);
    let list = P.albums.filter(a => {
      if (state.fav && !a.fav) return false;
      if (state.fam && a.fam !== state.fam) return false;
      if (state.tier && a.tier !== state.tier) return false;
      if (!words.length) return true;
      const hay = norm([a.t, a.ar, a.g, a.lb, a.y, (a.st || []).join(" ")].join(" "));
      return words.every(w => hay.includes(w));
    });
    const by = {
      added: (x, y) => String(y.ad || "").localeCompare(String(x.ad || "")),
      plays: (x, y) => (y.pl || 0) - (x.pl || 0) || String(y.ls || "").localeCompare(String(x.ls || "")),
      last: (x, y) => String(y.ls || "").localeCompare(String(x.ls || "")),
      artist: (x, y) => norm(x.ar).localeCompare(norm(y.ar)) || (x.y || 0) - (y.y || 0),
      title: (x, y) => norm(x.t).localeCompare(norm(y.t)),
      year: (x, y) => (y.y || 0) - (x.y || 0),
      yearOld: (x, y) => (x.y || 9999) - (y.y || 9999),
      tier: (x, y) => (TIER_RANK[y.tier] || 0) - (TIER_RANK[x.tier] || 0) || norm(x.ar).localeCompare(norm(y.ar))
    }[state.sort] || (() => 0);
    return list.slice().sort(by);
  }

  function collection(params) {
    if (params.has("q")) state.q = params.get("q");
    root.innerHTML = header("collection") + '<main><div class="wrap">' +
      '<div class="tools"><input type="search" id="q" placeholder="Rechercher un album, un artiste, un genre…" value="' + esc(state.q) + '">' +
      '<select id="sort" aria-label="Trier">' + SORTS.map(([k, t]) => '<option value="' + k + '"' + (state.sort === k ? " selected" : "") + '>' + t + '</option>').join("") + '</select></div>' +
      '<div class="chips" id="chips"></div><p class="count" id="count"></p><div class="grid" id="grid"></div></div></main>' + footer();
    const chips = document.getElementById("chips");
    const chip = (text, on, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = "chip" + (on ? " is-on" : ""); b.textContent = text; b.onclick = fn; chips.appendChild(b); };
    function drawChips() {
      chips.replaceChildren();
      chip("Tous", !state.fam && !state.fav && !state.tier, () => { state.fam = ""; state.fav = false; state.tier = ""; draw(); });
      if (P.albums.some(a => a.fav)) chip("♥ Favoris", state.fav, () => { state.fav = !state.fav; draw(); });
      if (P.show.tiers) ["S", "A", "B"].forEach(t => { if (P.albums.some(a => a.tier === t)) chip(t + " · " + TIERS[t], state.tier === t, () => { state.tier = state.tier === t ? "" : t; draw(); }); });
      chips.appendChild(Object.assign(document.createElement("span"), { className: "chips-break" }));   // familles : ligne suivante
      families.forEach(f => chip(f, state.fam === f, () => { state.fam = state.fam === f ? "" : f; draw(); }));
    }
    function draw() {
      drawChips();
      const list = filtered();
      document.getElementById("count").textContent = list.length === P.albums.length ? plural(list.length, "album") : list.length + " / " + plural(P.albums.length, "album");
      document.getElementById("grid").innerHTML = list.length ? list.map(card).join("") : '<p class="empty">Aucun album ne correspond.</p>';
    }
    const q = document.getElementById("q");
    q.addEventListener("input", () => { state.q = q.value; draw(); });
    document.getElementById("sort").addEventListener("change", e => { state.sort = e.target.value; draw(); });
    draw();
  }

  // ---------- Album ----------
  function album(id) {
    const a = byId.get(id);
    if (!a) { root.innerHTML = header("") + '<main><div class="wrap"><p class="empty">Album introuvable.</p></div></main>' + footer(); return; }
    document.title = label(a) + " · " + (P.title || "conductor.");
    const meta = [a.y, a.lb, a.g, a.du ? hm(a.du) : ""].filter(Boolean).join(" · ");
    const links = [];
    links.push('<a class="btn" href="https://www.google.com/search?q=' + encodeURIComponent(a.ar + " " + a.t + " album") + '" target="_blank" rel="noopener">Google ↗</a>');
    links.push('<a class="btn" href="' + (a.mb ? "https://musicbrainz.org/release-group/" + encodeURIComponent(a.mb)
      : "https://musicbrainz.org/search?type=release_group&query=" + encodeURIComponent(a.ar + " " + a.t)) + '" target="_blank" rel="noopener">MusicBrainz ↗</a>');
    const facts = [];
    if (P.show.tiers && a.tier) facts.push([a.tier, TIERS[a.tier]]);
    if (P.show.plays) facts.push([String(a.pl || 0), (a.pl || 0) > 1 ? "écoutes" : "écoute"]);
    if (P.show.plays && a.ls) facts.push([date(a.ls), "dernière écoute"]);
    if (a.ad) facts.push([date(a.ad), "dans la collection depuis"]);
    const bacs = P.bacs.filter(b => b.albums.includes(a.id));
    const tracks = (a.tr || []).map((t, i) => '<li><span class="n">' + (t.n || i + 1) + '</span><span>' + esc(t.t) + '</span><span class="s">' + (t.f ? "★" : "") + '</span><span class="d">' + (t.d ? mmss(t.d) : "") + '</span></li>').join("");
    const th = (a.th || []).slice().sort((x, y) => String(y.at).localeCompare(String(x.at))).map(t =>
      '<div class="thought"><p>' + esc(t.text) + '</p><small>' + date(t.at) + (t.mo ? " · " + esc(t.mo) : "") + '</small></div>').join("");
    root.innerHTML = header("") + '<main><div class="wrap"><a class="back" href="#/" onclick="if (history.length > 1) { history.back(); return false; }">← Retour</a>' +
      '<div class="album"><div><div class="cv">' + img(a) + '</div></div><div>' +
      '<h2>' + esc(a.t) + (a.fav ? ' <span title="Album favori" style="font-size:22px">♥</span>' : "") + '</h2>' +
      '<p class="by"><a href="#/?q=' + encodeURIComponent(a.ar) + '">' + esc(a.ar) + '</a></p>' +
      (meta ? '<p class="meta">' + esc(meta) + '</p>' : "") +
      '<div class="row"><button type="button" class="btn btn-main" data-copy="album" data-id="' + esc(a.id) + '" title="Copier « ' + esc(label(a)) + ' »">' + COPY_ICON + ' Copier</button>' + links.join("") + '</div>' +
      (facts.length ? '<div class="facts2">' + facts.map(([v, l]) => '<div><b>' + esc(v) + '</b><span>' + esc(l) + '</span></div>').join("") + '</div>' : "") +
      ((a.st || []).length ? '<div class="tags">' + a.st.map(s => '<a href="#/?q=' + encodeURIComponent(s) + '">' + esc(s) + '</a>').join("") + '</div>' : "") +
      (bacs.length ? '<h3 class="h">Dans les bacs</h3><p class="inbacs">' + bacs.map(b => '<a href="#/bac/' + encodeURIComponent(b.id) + '">' + esc(b.name) + '</a>').join(" · ") + '</p>' : "") +
      (th ? '<h3 class="h">Thoughts</h3>' + th : "") +
      (tracks ? '<h3 class="h">Morceaux' + ((a.tr || []).some(t => t.f) ? ' · ★ préférés' : "") + '</h3><ol class="tracks">' + tracks + '</ol>' : "") +
      '</div></div></div></main>' + footer();
  }

  // ---------- Bacs ----------
  function mosaic(b) {
    if (b.img) return '<span class="mosaic one"><img src="' + esc(b.img) + '" alt="" loading="lazy"></span>';
    const chosen = b.ca && byId.get(b.ca);
    if (chosen && chosen.cv) return '<span class="mosaic one">' + img(chosen) + '</span>';
    const list = b.albums.map(id => byId.get(id)).filter(a => a && a.cv);
    if (!list.length) return '<span class="mosaic one"><span class="ph">♪</span></span>';
    if (list.length < 4) return '<span class="mosaic one">' + img(list[0]) + '</span>';
    return '<span class="mosaic">' + list.slice(0, 4).map(a => img(a)).join("") + '</span>';
  }
  function bacsPage() {
    document.title = "Bacs · " + (P.title || "conductor.");
    root.innerHTML = header("bacs") + '<main><div class="wrap"><div class="bacs">' + P.bacs.map(b =>
      '<div class="card"><a class="cv" href="#/bac/' + encodeURIComponent(b.id) + '">' + mosaic(b) + '</a>' +
      '<p class="t"><a href="#/bac/' + encodeURIComponent(b.id) + '">' + esc(b.name) + '</a></p><p class="m">' + plural(b.albums.length, "album") + '</p>' +
      (b.desc ? '<p class="bdesc">' + esc(b.desc) + '</p>' : "") + '</div>').join("") +
      '</div></div></main>' + footer();
  }
  function bacPage(id) {
    const b = P.bacs.find(x => x.id === id);
    if (!b) { root.innerHTML = header("bacs") + '<main><div class="wrap"><p class="empty">Bac introuvable.</p></div></main>' + footer(); return; }
    document.title = b.name + " · " + (P.title || "conductor.");
    const list = b.albums.map(x => byId.get(x)).filter(Boolean);
    root.innerHTML = header("bacs") + '<main><div class="wrap"><a class="back" href="#/bacs">← Tous les bacs</a>' +
      '<div class="bac-head"><div><h2>' + esc(b.name) + '</h2><p>' + plural(list.length, "album") + '</p>' +
      (b.desc ? '<p class="bac-desc">' + esc(b.desc) + '</p>' : "") + '</div>' +
      '<button type="button" class="btn" data-copy="bac" data-id="' + esc(b.id) + '" title="Une ligne « Artiste - Album (Année) » par album">' + COPY_ICON + ' Copier la liste</button></div>' +
      '<div class="grid">' + list.map(card).join("") + '</div></div></main>' + footer();
  }

  // ---------- Thoughts ----------
  function thoughtsPage() {
    document.title = "Thoughts · " + (P.title || "conductor.");
    const all = [];
    P.albums.forEach(a => (a.th || []).forEach(t => all.push({ a, t })));
    all.sort((x, y) => String(y.t.at).localeCompare(String(x.t.at)));
    root.innerHTML = header("critiques") + '<main><div class="wrap" style="max-width:820px">' + (all.length ? all.map(({ a, t }) =>
      '<div class="thought"><div class="who"><a href="' + albumHref(a) + '">' + img(a) + '</a><div><b><a href="' + albumHref(a) + '">' + esc(a.t) + '</a></b><span>' + esc(a.ar) + (a.y ? " · " + a.y : "") + '</span></div></div>' +
      '<p>' + esc(t.text) + '</p><small>' + date(t.at) + (t.mo ? " · " + esc(t.mo) : "") + '</small></div>').join("") : '<p class="empty">Pas encore de thoughts.</p>') +
      '</div></main>' + footer();
  }

  // ---------- Navigation ----------
  const scrolls = {};
  let current = "";
  function route() {
    if (current) scrolls[current] = window.scrollY;
    const h = location.hash.replace(/^#\/?/, "");
    const [path, query] = h.split("?");
    const parts = path.split("/").map(decodeURIComponent);
    const params = new URLSearchParams(query || "");
    document.title = P.title || "conductor.";
    if (parts[0] === "album" && parts[1]) album(parts[1]);
    else if (parts[0] === "bacs") bacsPage();
    else if (parts[0] === "bac" && parts[1]) bacPage(parts[1]);
    else if (parts[0] === "critiques") thoughtsPage();
    else collection(params);
    current = location.hash || "#/";
    window.scrollTo(0, scrolls[current] || 0);
  }
  window.addEventListener("hashchange", route);
  route();
}
