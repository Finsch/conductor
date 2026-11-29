// conductor. — les récaps : la session, la semaine, le mois
//
// Session : les écoutes qui se suivent sans pause de plus de 3 h, jusqu'à la dernière : début → fin,
// albums écoutés (PC ou A12), temps d'écoute, genres, intensité moyenne, thoughts, bacs, ajouts.
// Semaine (lundi → dimanche) et mois : temps d'écoute et albums comparés à la période d'avant, album et
// artiste les plus écoutés, top 5, découvertes (albums écoutés pour la première fois), genres qui
// montent ou descendent, intensité, jour le plus actif, moments de la journée, PC / A12, thoughts, bacs,
// ajouts. ‹ › pour remonter dans le temps. Un intermédiaire entre la session et le Wrapped.
// Fenêtre : Maj + R (ou la carte proposée). Cartes proposées, une fois chacune :
//  - au retour de l'A12 (synchro qui rapporte des écoutes) : « De retour de l'A12 » ;
//  - en fin de soirée (après 20 h, 30 min sans musique, au moins 2 albums) : « Récap de ta soirée » ;
//  - le lundi : la semaine passée ; en début de mois : le mois passé.
// Tourne dans l'enveloppe (conductor.html).

const SessionRecap = (function () {
  if (window.top !== window || typeof Store === "undefined") return { open() {}, compute: () => null };
  const GAP = 3 * 3600000, DAY = 86400000;
  const SHOWN_KEY = "conductor01.recap.shown";       // début de la dernière session proposée
  const PERIOD_KEY = "conductor01.recap.periods";    // { week: "AAAA-MM-JJ", month: "AAAA-MM" } déjà proposés
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const hm = d => String(d.getHours()).padStart(2, "0") + "h" + String(d.getMinutes()).padStart(2, "0");
  const dur = s => { const m = Math.round(s / 60); return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0"); };
  const plural = (n, w) => n + " " + w + (n > 1 ? "s" : "");
  const dayKey = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const durationOf = a => (typeof CollectionCore !== "undefined" ? CollectionCore.durationOf(a) : 0) || (a.tracks || []).reduce((s, t) => s + (t.duration || 0), 0);
  const familyName = a => typeof familyOf === "function" && a.genre ? familyOf(a) : a.genre || "";
  const coverOf = a => a.cover ? (typeof localUrl === "function" ? localUrl(a.cover) : a.cover) : "";

  // Toutes les écoutes : { a, p, start, end, sec, dev }
  function allPlays() {
    const out = [];
    Store.raw().forEach(a => (a.plays || []).forEach(p => {
      if (!p || !p.at) return;
      const end = new Date(p.at);
      const start = p.startedAt ? new Date(p.startedAt) : new Date(end - durationOf(a) * 1000);
      out.push({ a, p, start, end, sec: p.seconds || durationOf(a), dev: p.device === "a12" ? "A12" : "PC" });
    }));
    return out.sort((x, y) => x.start - y.start);
  }
  // Ce qui s'est passé d'autre entre deux dates : thoughts, bacs, ajouts
  function extras(from, to) {
    const inside = iso => { const t = Date.parse(iso || ""); return t >= from && t <= to; };
    const albums = Store.raw();
    const thoughts = [];
    albums.forEach(a => (a.thoughts || []).forEach(t => { if (inside(t.at)) thoughts.push({ a, t }); }));
    const bacs = Store.bacs ? Store.bacs() : [];
    const newBacs = bacs.filter(b => inside(b.createdAt));
    const filed = [];
    bacs.forEach(b => Object.entries(b.added || {}).forEach(([id, at]) => {
      if (inside(at) && !inside(b.createdAt)) { const a = albums.find(x => x.id === id); if (a) filed.push({ a, b }); }
    }));
    return { thoughts, newBacs, filed, added: albums.filter(a => inside(a.addedAt)) };
  }
  function families(list) {
    const fam = {};
    list.forEach(x => { const f = familyName(x.a); if (f) fam[f] = (fam[f] || 0) + x.sec; });
    return fam;
  }
  const avgInt = list => { const v = list.map(x => x.a.aggressivity).filter(Boolean); return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length * 10) / 10 : null; };

  // ---------- La dernière session ----------
  function compute() {
    const plays = allPlays();
    if (!plays.length) return null;
    let k = plays.length - 1;
    while (k > 0 && plays[k].start - plays[k - 1].end < GAP) k--;
    const list = plays.slice(k);
    const from = list[0].start, to = list.reduce((m, x) => x.end > m ? x.end : m, list[0].end);
    const fam = families(list);
    return Object.assign({
      from, to, plays: list, seconds: list.reduce((s, x) => s + x.sec, 0),
      families: Object.entries(fam).sort((x, y) => y[1] - x[1]).map(x => x[0]),
      intensity: avgInt(list), a12: list.filter(x => x.dev === "A12").length
    }, extras(from.getTime() - 60000, Math.max(to.getTime(), Date.now()) + 60000));
  }

  // ---------- Semaine, mois ----------
  // offset 0 : la semaine (le mois) en cours ; -1 : la précédente…
  function periodRange(kind, offset) {
    const now = new Date();
    if (kind === "week") {
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + offset * 7);
      return { from: monday, to: new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 7) };
    }
    const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    return { from: first, to: new Date(first.getFullYear(), first.getMonth() + 1, 1) };
  }
  function listeningIn(from, to) {
    const l = Store.listening ? Store.listening() : {};
    let s = 0;
    for (let d = new Date(from); d < to; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) s += l[dayKey(d)] || 0;
    return s;
  }
  function period(kind, offset) {
    const all = allPlays();
    const r = periodRange(kind, offset), prev = periodRange(kind, offset - 1);
    const inR = (x, g) => x.start >= g.from && x.start < g.to;
    const list = all.filter(x => inR(x, r)), before = all.filter(x => inR(x, prev));
    // Temps d'écoute : le compteur de chaque jour (écoutes partielles comprises), sinon la somme des écoutes
    const secs = listeningIn(r.from, r.to) || list.reduce((s, x) => s + x.sec, 0);
    const secsBefore = listeningIn(prev.from, prev.to) || before.reduce((s, x) => s + x.sec, 0);
    const count = new Map();
    list.forEach(x => { const c = count.get(x.a.id) || { a: x.a, n: 0, sec: 0 }; c.n++; c.sec += x.sec; count.set(x.a.id, c); });
    const top = [...count.values()].sort((x, y) => y.n - x.n || y.sec - x.sec);
    const artists = new Map();
    list.forEach(x => artists.set(x.a.artist, (artists.get(x.a.artist) || 0) + x.sec));
    const topArtist = [...artists.entries()].sort((x, y) => y[1] - x[1])[0];
    // Découvertes : première écoute de l'album dans la période
    const firstOf = new Map();
    all.forEach(x => { if (!firstOf.has(x.a.id)) firstOf.set(x.a.id, x.start); });
    const discoveries = [...count.values()].filter(c => { const f = firstOf.get(c.a.id); return f >= r.from && f < r.to; });
    // Genres : part du temps, comparée à la période d'avant
    const fam = families(list), famB = families(before);
    const tot = Object.values(fam).reduce((s, x) => s + x, 0) || 1, totB = Object.values(famB).reduce((s, x) => s + x, 0) || 1;
    const genres = Object.entries(fam).sort((x, y) => y[1] - x[1]).slice(0, 6)
      .map(([f, s]) => ({ f, share: s / tot, delta: before.length ? s / tot - (famB[f] || 0) / totB : 0 }));
    // Jour le plus actif, moments de la journée
    const byDay = {};
    list.forEach(x => { const k = dayKey(x.start); byDay[k] = (byDay[k] || 0) + x.sec; });
    const bestDay = Object.entries(byDay).sort((x, y) => y[1] - x[1])[0];
    const moments = [["matin", 5, 12], ["après-midi", 12, 18], ["soir", 18, 23], ["nuit", 23, 5]].map(([n, a, b]) => ({
      n, s: list.filter(x => { const h = x.start.getHours(); return a < b ? h >= a && h < b : h >= a || h < b; }).reduce((t, x) => t + x.sec, 0)
    }));
    const msum = moments.reduce((t, m) => t + m.s, 0) || 1;
    return Object.assign({
      kind, offset, from: r.from, to: r.to, plays: list, secs, secsBefore, beforeCount: before.length,
      distinct: count.size, top, topArtist, discoveries, genres, bestDay,
      moments: moments.map(m => ({ n: m.n, share: m.s / msum })),
      intensity: avgInt(list), intensityBefore: avgInt(before), a12: list.filter(x => x.dev === "A12").length
    }, extras(r.from.getTime(), r.to.getTime()));
  }

  // ---------- Fenêtre ----------
  let dlg = null, mode = "session", offs = { week: 0, month: 0 };
  function open(m, offset) {
    if (!dlg) {
      dlg = el("dialog", "modal ds-dialog sr-dialog");
      dlg.innerHTML = '<div class="modal-head"><h2 class="modal-title">Récap</h2>' +
        '<button type="button" class="icon-btn sr-close" aria-label="Fermer">×</button></div>' +
        '<div class="sr-tabs" role="tablist"><button data-m="session">Session</button><button data-m="week">Semaine</button><button data-m="month">Mois</button></div>' +
        '<div class="modal-step sr-body"></div>';
      document.body.appendChild(dlg);
      dlg.querySelector(".sr-close").addEventListener("click", () => dlg.close());
      dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
      dlg.querySelectorAll(".sr-tabs button").forEach(b => b.addEventListener("click", () => { mode = b.dataset.m; draw(); }));
    }
    if (typeof m === "string") mode = m;
    if (mode !== "session" && typeof offset === "number") offs[mode] = offset;
    draw();
    if (!dlg.open) dlg.showModal();
    hideCard();
  }
  function draw() {
    dlg.querySelectorAll(".sr-tabs button").forEach(b => b.classList.toggle("is-on", b.dataset.m === mode));
    const box = dlg.querySelector(".sr-body");
    if (mode === "session") renderSession(box); else renderPeriod(box, period(mode, offs[mode]));
    box.scrollTop = 0;
  }
  function goAlbum(id) {
    if (dlg) dlg.close();
    const f = document.getElementById("page");
    if (f) f.src = "pages/album.html?id=" + encodeURIComponent(id);
  }
  function statsBox(items) {
    const stats = el("div", "sr-stats");
    items.forEach(([v, l, d]) => {
      const x = el("div", "sr-stat");
      x.append(el("b", null, v), el("span", null, l));
      if (d) x.append(el("small", "sr-delta " + (d.startsWith("+") ? "is-up" : d.startsWith("−") ? "is-down" : ""), d));
      stats.append(x);
    });
    return stats;
  }
  function albumRow(a, left, sub) {
    const li = el("li", "sr-row");
    const cov = el("span", "sr-cover");
    const src = coverOf(a);
    if (src) { const img = el("img"); img.src = src; img.alt = ""; img.onerror = () => img.remove(); cov.append(img); }
    const t = el("span", "sr-text");
    t.append(el("b", null, a.title), el("span", null, a.artist + (sub ? " · " + sub : "")));
    li.append(left, cov, t);
    li.addEventListener("click", () => goAlbum(a.id));
    return li;
  }
  function moreList(s) {
    const more = [];
    if (s.thoughts.length) more.push(plural(s.thoughts.length, "thought") + " (" + [...new Set(s.thoughts.map(x => x.a.title))].slice(0, 5).join(", ") + ")");
    if (s.newBacs.length) more.push(plural(s.newBacs.length, "bac") + " créé" + (s.newBacs.length > 1 ? "s" : "") + " : " + s.newBacs.map(b => b.name).join(", "));
    if (s.filed.length) more.push(plural(s.filed.length, "album") + " rangé" + (s.filed.length > 1 ? "s" : "") + " dans " + [...new Set(s.filed.map(x => x.b.name))].join(", "));
    if (s.added.length) more.push(plural(s.added.length, "album") + " ajouté" + (s.added.length > 1 ? "s" : "") + " à la collection");
    if (!more.length) return [];
    const m = el("ul", "sr-more");
    more.forEach(t => m.append(el("li", null, t)));
    return [el("h3", "sr-h", "Et aussi"), m];
  }
  function renderSession(box) {
    const s = compute();
    if (!s) { box.replaceChildren(el("p", "sr-empty", "Pas encore d'écoute enregistrée.")); return; }
    const day = s.from.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    const sameDay = s.from.toDateString() === s.to.toDateString();
    const out = [el("p", "sr-when", day + ", " + hm(s.from) + " → " + (sameDay ? "" : s.to.toLocaleDateString("fr-FR", { weekday: "long" }) + " ") + hm(s.to))];
    const st = [[String(s.plays.length), s.plays.length > 1 ? "albums" : "album"], [dur(s.seconds), "d'écoute"]];
    if (s.intensity != null) st.push([String(s.intensity).replace(".", ","), "intensité moy."]);
    if (s.a12) st.push([s.a12 + " / " + s.plays.length, "sur l'A12"]);
    out.push(statsBox(st));
    if (s.families.length) out.push(el("p", "sr-fam", s.families.slice(0, 4).join(" · ")));
    out.push(el("h3", "sr-h", "Albums écoutés"));
    const ul = el("ul", "sr-list");
    s.plays.forEach(x => {
      const when = el("span", "sr-time", hm(x.start));
      if (x.dev === "A12") when.append(el("em", null, "A12"));
      ul.append(albumRow(x.a, when, x.p.tracks && x.p.of ? x.p.tracks + "/" + x.p.of + " titres" : ""));
    });
    out.push(ul, ...moreList(s));
    box.replaceChildren(...out);
  }
  const pct = (a, b) => { if (!b) return ""; const v = Math.round((a - b) / b * 100); return v === 0 ? "=" : (v > 0 ? "+" : "−") + Math.abs(v) + " %"; };
  function renderPeriod(box, s) {
    const week = s.kind === "week";
    const last = new Date(s.to.getTime() - DAY);
    const title = week
      ? "Semaine du " + s.from.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) + " au " + last.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })
      : s.from.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    const nav = el("div", "sr-nav");
    const prev = el("button", "icon-btn", "‹"); prev.setAttribute("aria-label", week ? "Semaine précédente" : "Mois précédent");
    const next = el("button", "icon-btn", "›"); next.setAttribute("aria-label", week ? "Semaine suivante" : "Mois suivant");
    next.disabled = s.offset >= 0;
    prev.addEventListener("click", () => { offs[s.kind]--; draw(); });
    next.addEventListener("click", () => { if (offs[s.kind] < 0) { offs[s.kind]++; draw(); } });
    nav.append(prev, el("p", "sr-when", title + (s.offset === 0 ? (week ? " · en cours" : " · en cours") : "")), next);
    const out = [nav];
    if (!s.plays.length) { out.push(el("p", "sr-empty", "Aucune écoute " + (week ? "cette semaine-là." : "ce mois-là."))); box.replaceChildren(...out); return; }
    const vs = week ? "vs semaine d'avant" : "vs mois d'avant";
    const st = [[dur(s.secs), "d'écoute", s.secsBefore ? pct(s.secs, s.secsBefore) + " " + vs : ""],
      [String(s.plays.length), "albums écoutés", s.beforeCount ? pct(s.plays.length, s.beforeCount) + " " + vs : ""],
      [String(s.distinct), s.distinct > 1 ? "albums différents" : "album différent"]];
    if (s.intensity != null) {
      const d = s.intensityBefore != null ? Math.round((s.intensity - s.intensityBefore) * 10) / 10 : null;
      st.push([String(s.intensity).replace(".", ","), "intensité moy.", d ? (d > 0 ? "+" : "−") + String(Math.abs(d)).replace(".", ",") + " " + vs : ""]);
    }
    out.push(statsBox(st));
    // L'album le plus écouté
    const best = s.top[0];
    if (best) {
      out.push(el("h3", "sr-h", "L'album " + (week ? "de la semaine" : "du mois")));
      const hero = el("div", "sr-hero");
      const cov = el("span", "sr-hero-cover");
      const src = coverOf(best.a);
      if (src) { const img = el("img"); img.src = src; img.alt = ""; img.onerror = () => img.remove(); cov.append(img); }
      const t = el("div", "sr-text");
      t.append(el("b", null, best.a.title), el("span", null, best.a.artist), el("small", null, plural(best.n, "écoute") + " · " + dur(best.sec)));
      hero.append(cov, t);
      hero.addEventListener("click", () => goAlbum(best.a.id));
      out.push(hero);
      if (s.topArtist) out.push(el("p", "sr-fam", "Artiste " + (week ? "de la semaine" : "du mois") + " : " + s.topArtist[0] + " (" + dur(s.topArtist[1]) + ")"));
    }
    if (s.top.length > 1) {
      out.push(el("h3", "sr-h", "Top 5"));
      const ul = el("ul", "sr-list");
      s.top.slice(0, 5).forEach((c, i) => ul.append(albumRow(c.a, el("span", "sr-time", String(i + 1)), plural(c.n, "écoute"))));
      out.push(ul);
    }
    if (s.discoveries.length) {
      out.push(el("h3", "sr-h", "Découvertes · " + s.discoveries.length));
      const ul = el("ul", "sr-list");
      s.discoveries.slice(0, 12).forEach(c => ul.append(albumRow(c.a, el("span", "sr-time", "new"), c.n > 1 ? plural(c.n, "écoute") : "")));
      out.push(ul);
    }
    // Tendances
    out.push(el("h3", "sr-h", "Tendances"));
    const tr = el("div", "sr-trends");
    s.genres.forEach(g => {
      const row = el("div", "sr-bar");
      const fill = el("i"); fill.style.width = Math.round(g.share * 100) + "%";
      const d = g.delta && Math.abs(g.delta) >= 0.03 ? (g.delta > 0 ? " ↑" : " ↓") : "";
      row.append(el("span", null, g.f), el("span", "sr-bar-track"), el("span", "sr-bar-v", Math.round(g.share * 100) + " %" + d));
      row.querySelector(".sr-bar-track").append(fill);
      tr.append(row);
    });
    out.push(tr);
    const facts = [];
    if (s.bestDay) facts.push("Jour le plus actif : " + new Date(s.bestDay[0] + "T12:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) + " (" + dur(s.bestDay[1]) + ")");
    const mom = s.moments.filter(m => m.share > 0.005).sort((a, b) => b.share - a.share).map(m => m.n + " " + Math.round(m.share * 100) + " %");
    if (mom.length) facts.push("Moments : " + mom.join(" · "));
    if (s.a12) facts.push("Sur l'A12 : " + s.a12 + " / " + s.plays.length + " écoutes");
    const fu = el("ul", "sr-more");
    facts.forEach(f => fu.append(el("li", null, f)));
    out.push(fu, ...moreList(s));
    box.replaceChildren(...out);
  }

  // ---------- Cartes proposées ----------
  let card = null;
  function hideCard() { if (card) card.hidden = true; }
  function showCard(kicker, title, sub, onGo) {
    if (!card) {
      card = el("div", "ho-card sr-card");
      card.setAttribute("role", "status");
      (typeof NotifStack !== "undefined" ? NotifStack.add(card) : document.body.appendChild(card));
    }
    const text = el("div", "ho-text");
    text.append(el("span", "ho-kicker", kicker), el("b", null, title), el("span", "ho-where", sub || ""));
    const go = el("button", "btn btn-small ho-go", "Voir le récap");
    go.type = "button";
    go.addEventListener("click", onGo);
    const x = el("button", "icon-btn ho-close", "×");
    x.type = "button"; x.setAttribute("aria-label", "Fermer");
    x.addEventListener("click", hideCard);
    card.replaceChildren(text, go, x);
    card.hidden = false;
  }
  function offer(kicker) {
    const s = compute();
    if (!s) return;
    const key = s.from.toISOString();
    let shown = ""; try { shown = localStorage.getItem(SHOWN_KEY) || ""; } catch (e) {}
    if (shown === key) return;
    try { localStorage.setItem(SHOWN_KEY, key); } catch (e) {}
    showCard(kicker, plural(s.plays.length, "album") + " · " + dur(s.seconds), s.families.slice(0, 3).join(" · "), () => open("session"));
  }
  // Le lundi : la semaine passée ; les 3 premiers jours du mois : le mois passé (une fois chacun)
  function offerPeriods() {
    if (window.SingleTab && !SingleTab.active()) return;
    let seen = {}; try { seen = JSON.parse(localStorage.getItem(PERIOD_KEY)) || {}; } catch (e) {}
    const save = () => { try { localStorage.setItem(PERIOD_KEY, JSON.stringify(seen)); } catch (e) {} };
    const now = new Date();
    if (now.getDate() <= 3) {
      const m = period("month", -1), k = dayKey(m.from).slice(0, 7);
      if (seen.month !== k) {
        seen.month = k; save();
        if (m.plays.length) {
          showCard("Ton mois de " + m.from.toLocaleDateString("fr-FR", { month: "long" }), dur(m.secs) + " · " + plural(m.distinct, "album"),
            m.top[0] ? "Album du mois : " + m.top[0].a.title : "", () => open("month", -1));
          return;
        }
      }
    }
    if (now.getDay() === 1 || now.getDay() === 2) {
      const w = period("week", -1), k = dayKey(w.from);
      if (seen.week !== k) {
        seen.week = k; save();
        if (w.plays.length) showCard("Ta semaine passée", dur(w.secs) + " · " + plural(w.distinct, "album"),
          w.top[0] ? "Album de la semaine : " + w.top[0].a.title : "", () => open("week", -1));
      }
    }
  }
  setTimeout(offerPeriods, 8000);
  // Au retour de l'A12 : la synchro a rapporté des écoutes
  document.addEventListener("phone:merged", e => { if (e.detail && e.detail.plays) setTimeout(() => offer("De retour de l'A12"), 1500); });
  // Fin de soirée : après 20 h (ou la nuit), 30 min sans musique, au moins 2 albums
  setInterval(() => {
    if (window.SingleTab && !SingleTab.active()) return;
    const h = new Date().getHours();
    if (!(h >= 20 || h < 5)) return;
    if (typeof Playback !== "undefined" && Playback.state() && !Playback.audio.paused) return;
    const s = compute();
    if (!s || s.plays.length < 2 || Date.now() - s.to.getTime() < 30 * 60000 || Date.now() - s.to.getTime() > 6 * 3600000) return;
    offer("Récap de ta soirée");
  }, 60000);

  return { open, compute, period };
})();
