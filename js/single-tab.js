// conductor. — une seule page active à la fois sur un appareil
//
// Deux pages conductor. ouvertes (deux onglets, Chrome et l'appli installée…) liraient et
// écriraient les mêmes données chacune de leur côté : une page restée ancienne peut écraser ce
// que l'autre a fait. Une seule est donc active : elle signale sa présence toutes les 2 s
// (localStorage, partagé par les pages du même appareil). Une page qui s'ouvre pendant qu'une
// autre est active se met en pause, sans rien charger, avec « Utiliser ici » : l'autre page
// écrit ce qui lui reste, se met en pause à son tour, et celle-ci démarre avec les données à jour.
// Les écritures (datastorage, synchro A12, reprise) vérifient SingleTab.active() juste avant.
// Tourne dans l'enveloppe (conductor.html), tout en haut, avant le reste.

(function () {
  if (window.top !== window) return;
  const KEY = "conductor01.tab";            // { id, at } : la page active et son dernier signe
  const MSG = "conductor01.tab.msg";        // { type: "take" | "released", from, at }
  const CLAIM = "conductor01.tab.claim";    // (session) cette page prend la main en démarrant
  const PAUSED = "conductor01.tab.paused";  // (session) cette page a cédé la main
  const STALE = 6000;
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const sess = (k, v) => { try { if (v === undefined) { const x = sessionStorage.getItem(k); sessionStorage.removeItem(k); return x; } sessionStorage.setItem(k, v); } catch (e) { return null; } };

  const claim = sess(CLAIM) === "1";
  const paused = sess(PAUSED) === "1";
  const cur = read();
  const other = cur && cur.id !== id && Date.now() - cur.at < STALE;
  let active = false, releasing = false;

  window.SingleTab = {
    // Cette page est-elle (toujours) la page active ? Lu à chaque fois : une autre a pu prendre la main
    active: () => active && !releasing && (read() || {}).id === id,
    releasing: () => releasing,
    id
  };

  if (paused || (other && !claim)) { pause(paused ? "taken" : "busy"); return; }

  // ---------- Page active ----------
  active = true;
  write(KEY, { id, at: Date.now() });   // prise de main (au démarrage, ou après « Utiliser ici »)
  function beat() {
    if (!active || releasing) return;
    const c = read();
    // Une autre page a pris la main (cette page était gelée, en arrière-plan…) : pause
    if (c && c.id !== id && Date.now() - c.at < STALE) { goPaused(); return; }
    write(KEY, { id, at: Date.now() });
  }
  beat();
  setInterval(beat, 2000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) beat(); });
  window.addEventListener("focus", beat);
  window.addEventListener("storage", e => {
    if (e.key !== MSG || !e.newValue || releasing) return;
    let m = null; try { m = JSON.parse(e.newValue); } catch (x) {}
    if (m && m.type === "take" && m.from !== id) release(m.from);
  });
  // Fermeture : la place est libre tout de suite
  window.addEventListener("pagehide", () => { const c = read(); if (c && c.id === id && !releasing) { try { localStorage.removeItem(KEY); } catch (e) {} } });

  async function release(to) {
    releasing = true;
    // Ce qui reste à écrire part d'abord (3 s au plus)
    try {
      if (typeof Disk !== "undefined" && Disk.dirty && Disk.dirty() && Disk.state() === "ready") {
        releasing = false; active = true;   // l'écriture vérifie SingleTab.active()
        await Promise.race([Disk.writeNow(), new Promise(r => setTimeout(r, 3000))]);
        releasing = true;
      }
    } catch (e) {}
    try { if (window.Playback && Playback.audio) Playback.audio.pause(); } catch (e) {}
    write(KEY, { id: to, at: Date.now() });
    write(MSG, { type: "released", from: id, to, at: Date.now() });
    goPaused();
  }
  function goPaused() {
    releasing = true;
    active = false;
    sess(PAUSED, "1");
    location.reload();
  }

  // ---------- Page en pause : rien d'autre ne se charge ----------
  function pause(why) {
    try { window.stop(); } catch (e) {}
    const frame = document.getElementById("page");
    if (frame) frame.remove();
    const box = document.createElement("div");
    box.className = "st-pause";
    box.innerHTML =
      '<div class="st-card"><p class="st-brand">conductor.</p>' +
      '<p class="st-text">' + (why === "taken"
        ? "conductor. a été ouvert dans une autre page. Celle-ci est en pause pour que les deux ne s'écrasent pas."
        : "conductor. est déjà ouvert dans une autre page (onglet, fenêtre ou appli). Une seule page est active à la fois, pour que les deux ne s'écrasent pas.") +
      '</p><button class="st-btn" type="button">Utiliser ici</button><p class="st-wait" hidden>L\'autre page enregistre ce qui lui reste…</p></div>';
    const css = document.createElement("style");
    css.textContent =
      ".st-pause{position:fixed;inset:0;display:grid;place-items:center;padding:24px;background:#161616;color:#eee;font:16px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;z-index:99999}" +
      ".st-card{max-width:420px;text-align:center}.st-brand{margin:0 0 12px;font-size:28px;font-weight:800}" +
      ".st-text{margin:0 0 22px;color:#b8b8b8}.st-btn{height:46px;padding:0 24px;font:inherit;font-weight:700;color:#161616;background:#eee;border:0;border-radius:23px;cursor:pointer}" +
      ".st-wait{margin:14px 0 0;font-size:14px;color:#8b9096}";
    (document.head || document.documentElement).appendChild(css);
    (document.body || document.documentElement).appendChild(box);
    document.title = "conductor. (en pause)";
    const btn = box.querySelector(".st-btn"), wait = box.querySelector(".st-wait");
    btn.addEventListener("click", () => {
      btn.disabled = true;
      wait.hidden = false;
      const start = Date.now();
      const go = () => { sess(CLAIM, "1"); location.reload(); };
      const c = read();
      if (!c || Date.now() - c.at >= STALE) { go(); return; }   // l'autre page n'est plus là
      write(MSG, { type: "take", from: id, at: Date.now() });
      window.addEventListener("storage", e => {
        if (e.key !== MSG || !e.newValue) return;
        let m = null; try { m = JSON.parse(e.newValue); } catch (x) {}
        if (m && m.type === "released") go();
      });
      // L'autre page ne répond pas (gelée, en arrière-plan) : on prend la main quand même
      const t = setInterval(() => {
        const k = read();
        if (Date.now() - start > 8000 || !k || Date.now() - k.at >= STALE) { clearInterval(t); go(); }
      }, 500);
    });
  }
})();
