// conductor. — reprendre la lecture d'un appareil à l'autre (PC ↔ A12)
//
// Chaque appareil note où il en est (album, morceau, position, file d'attente, progression
// d'écoute) et l'envoie au serveur de l'A12 (tools/remote/mobile.js, .resume.json), point de
// rencontre des deux : le PC par la synchro (jeton), l'A12 en local. Envoi tout de suite à la
// pause, au changement de morceau ou d'album, à la fermeture du lecteur ; toutes les 60 s pendant
// la lecture.
// En ouvrant conductor. sur l'autre appareil (ou en y revenant), s'il a été arrêté plus récemment
// là-bas qu'ici : une carte « Reprendre ici » en bas à droite. Reprendre recharge l'album avec les
// sources de cet appareil, au même morceau, à la même seconde, avec la file d'attente ; un album
// entamé là-bas et fini ici compte pour une seule écoute.
// Tourne dans l'enveloppe (conductor.html), là où joue le lecteur.

(function () {
  if (window.top !== window || typeof Playback === "undefined" || !Playback.handoffSnapshot) return;

  const ON_A12 = /^https?:$/.test(location.protocol) && /^\/app\//.test(location.pathname) && /Android/.test(navigator.userAgent);
  const ME = ON_A12 ? "a12" : "pc", OTHER = ON_A12 ? "pc" : "a12";
  const NAMES = { pc: "le PC", a12: "l'A12" };
  const MINE_KEY = "conductor01.resume.mine";        // dernier instantané d'ici
  const OTHER_KEY = "conductor01.resume.other";      // dernier instantané reçu de l'autre appareil
  const DISMISS_KEY = "conductor01.resume.dismissed"; // « at » de la dernière reprise proposée et traitée
  const MAX_AGE = 7 * 86400000;

  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  // ---------- Transport ----------
  async function fetchAll() {
    if (ON_A12) {
      try { return await (await fetch("/api/resume", { cache: "no-store" })).json(); } catch (e) { return null; }
    }
    return typeof PhoneSync !== "undefined" && PhoneSync.api ? PhoneSync.api("GET", "/api/sync/resume") : null;
  }
  async function send(snap) {
    const body = JSON.stringify(snap);
    if (ON_A12) {
      try { return (await fetch("/api/resume", { method: "PUT", body, cache: "no-store" })).ok; } catch (e) { return false; }
    }
    return !!(typeof PhoneSync !== "undefined" && PhoneSync.api && await PhoneSync.api("PUT", "/api/sync/resume", body));
  }

  // ---------- Où en est cet appareil ----------
  let lastSent = null, lastSentAt = 0, unsent = false;
  const sig = s => s ? [s.albumId, s.index, s.playing ? 1 : 0].join("|") : "ended";

  function current() {
    const s = Playback.handoffSnapshot();
    if (s) return Object.assign(s, { at: new Date().toISOString() });
    return null;
  }

  async function tick(force) {
    if (window.SingleTab && !SingleTab.active()) return;   // une autre page conductor. est active
    const s = current();
    const prev = ls.get(MINE_KEY, null);
    if (!s) {
      // Lecteur fermé (fin de l'album, ×) : l'autre appareil n'a rien à reprendre d'ici
      if (prev && !prev.ended) {
        const end = { ended: true, at: new Date().toISOString() };
        ls.set(MINE_KEY, end);
        unsent = true;
      }
    } else {
      // En pause : pas de nouvel horodatage tant que rien ne change (sinon « plus récent » à tort)
      const moved = !prev || prev.ended || sig(prev) !== sig(s) || Math.abs((prev.time || 0) - s.time) > 3;
      if (s.playing || moved) { ls.set(MINE_KEY, s); if (moved || s.playing) unsent = true; }
    }
    if (!unsent) return;
    const mine = ls.get(MINE_KEY, null);
    const changed = sig(mine && !mine.ended ? mine : null) !== lastSent;
    if (!force && !changed && Date.now() - lastSentAt < 60000) return;
    if (await send(mine)) {
      lastSent = sig(mine && !mine.ended ? mine : null);
      lastSentAt = Date.now();
      unsent = false;
    }
  }

  // ---------- Ce qu'a laissé l'autre appareil ----------
  async function refresh() {
    const all = await fetchAll();
    if (all && all[OTHER]) ls.set(OTHER_KEY, all[OTHER]);
    render();
  }

  // ---------- Carte « Reprendre ici » ----------
  let card = null;
  const ago = iso => {
    const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
    if (m < 1) return "à l'instant";
    if (m < 60) return "il y a " + m + " min";
    const h = Math.round(m / 60);
    return h < 24 ? "il y a " + h + " h" : "le " + new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  };
  const mmss = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

  function offer() {
    const o = ls.get(OTHER_KEY, null);
    if (!o || o.ended || !o.albumId || !o.at) return null;
    const at = Date.parse(o.at);
    if (!(at > 0) || Date.now() - at > MAX_AGE) return null;
    if (at <= Date.parse(ls.get(DISMISS_KEY, "") || 0)) return null;
    const mine = ls.get(MINE_KEY, null);
    if (mine && mine.at && Date.parse(mine.at) >= at) return null;    // joué ici depuis
    const st = Playback.state();
    if (st && !Playback.audio.paused) return null;                     // ça joue ici
    if (typeof Store === "undefined" || !Store.get(o.albumId)) return null;
    return o;
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function albumLink(a) {
    const label = a.title + " — " + a.artist;
    if (document.documentElement.classList.contains("a12-ui") || !Playback.openAlbum) return el("b", null, label);
    const b = el("a", "ho-album", label);
    b.href = "#pages/album.html?id=" + encodeURIComponent(a.id);
    b.title = "Ouvrir la page de l'album";
    b.addEventListener("click", e => { e.preventDefault(); Playback.openAlbum(a.id); });
    return b;
  }

  function render() {
    document.dispatchEvent(new CustomEvent("handoff:change"));
    const o = offer();
    if (!o) { if (card) card.hidden = true; return; }
    if (!card) {
      card = el("div", "ho-card");
      card.setAttribute("role", "status");
      (typeof NotifStack !== "undefined" ? NotifStack.add(card) : document.body.appendChild(card));
    }
    const a = Store.get(o.albumId);
    const live = o.playing && Date.now() - Date.parse(o.at) < 120000;
    const cover = el("span", "ho-cover");
    if (a.cover) { const img = el("img"); img.src = typeof localUrl === "function" ? localUrl(a.cover) : a.cover; img.alt = ""; img.onerror = () => img.remove(); cover.appendChild(img); }
    const text = el("div", "ho-text");
    text.append(
      el("span", "ho-kicker", (live ? "En cours sur " : "Arrêté sur ") + NAMES[OTHER] + " · " + ago(o.at)),
      albumLink(a),
      el("span", "ho-where", "Morceau " + ((o.index || 0) + 1) + (o.trackTitle ? " « " + o.trackTitle + " »" : "") + " à " + mmss(o.time || 0) +
        ((o.queue || []).length > 1 ? " · " + ((o.queue.length - 1) + " album" + (o.queue.length > 2 ? "s" : "") + " en file") : ""))
    );
    const go = el("button", "btn btn-small ho-go", "Reprendre ici");
    go.type = "button";
    go.addEventListener("click", () => {
      ls.set(DISMISS_KEY, o.at);
      card.hidden = true;
      Playback.resume(o);
    });
    const close = el("button", "icon-btn ho-close", "×");
    close.type = "button";
    close.title = "Ne pas reprendre";
    close.setAttribute("aria-label", "Ne pas reprendre");
    close.addEventListener("click", () => { ls.set(DISMISS_KEY, o.at); card.hidden = true; });
    // Pochette et nom de l'album : page de l'album (interface complète ; sur l'A12 en mode téléphone, rien)
    if (!document.documentElement.classList.contains("a12-ui")) {
      cover.classList.add("is-link");
      cover.title = "Ouvrir la page de l'album";
      cover.addEventListener("click", () => Playback.openAlbum(a.id));
    }
    card.replaceChildren(cover, text, go, close);
    card.hidden = false;
  }

  // ---------- Pour la télécommande (carte « Reprendre » de l'accueil iPhone) ----------
  function take(at) {
    const o = offer();
    if (!o || (at && o.at !== at)) return;
    ls.set(DISMISS_KEY, o.at);
    if (card) card.hidden = true;
    Playback.resume(o);
  }
  function dismiss(at) {
    const o = offer();
    if (!o || (at && o.at !== at)) return;
    ls.set(DISMISS_KEY, o.at);
    if (card) card.hidden = true;
    document.dispatchEvent(new CustomEvent("handoff:change"));
  }
  function publicOffer() {
    const o = offer();
    if (!o) return null;
    const a = Store.get(o.albumId);
    return { at: o.at, from: OTHER === "a12" ? "A12" : "PC", albumId: o.albumId, title: a.title, artist: a.artist,
      index: o.index || 0, trackTitle: o.trackTitle || "", time: o.time || 0,
      live: !!(o.playing && Date.now() - Date.parse(o.at) < 120000), queued: Math.max(0, (o.queue || []).length - 1) };
  }
  window.Handoff = { take, dismiss, offer: publicOffer };

  // ---------- Rythme ----------
  // Ici : toutes les 5 s (rien n'est envoyé si rien n'a changé, sinon au plus toutes les 60 s en lecture)
  setInterval(() => tick(false), 5000);
  Playback.audio.addEventListener("pause", () => setTimeout(() => tick(true), 300));
  Playback.audio.addEventListener("play", () => { setTimeout(() => tick(true), 1500); if (card) card.hidden = true; });
  // Là-bas : l'A12 lit son serveur local (léger) ; le PC passe par le réseau
  setTimeout(refresh, ON_A12 ? 1000 : 4000);
  setInterval(refresh, ON_A12 ? 10000 : 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  // Fermeture de l'onglet : dernière position envoyée
  window.addEventListener("pagehide", () => { tick(true); });
})();
