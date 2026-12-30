// conductor. — lecture continue + mini-lecteur + file d'attente
//
// Site sur une seule page : conductor.html (l'« enveloppe ») ne se recharge
// jamais ; les pages du site s'affichent dans un cadre plein écran à
// l'intérieur. Ce fichier a donc deux modes :
// - dans conductor.html : le vrai moteur (son, file d'attente, écoutes,
//   mini-lecteur) ;
// - dans une page (cadre) : un relais qui offre la même API (Playback.*) et
//   transmet les commandes au moteur par messages (postMessage) ; le moteur
//   renvoie l'état du lecteur.
//
// Un seul moteur de lecture pour tout le site (Playback.audio) :
// - la page album le pilote (son lecteur devient une télécommande) ;
// - l'état est sauvegardé en continu (localStorage) et repris automatiquement
//   à l'ouverture de chaque page, au même morceau et à la même seconde.
//   Si Chrome bloque la reprise du son, elle se fait au premier clic ou à la
//   première touche ;
// - le mini-lecteur (en bas à droite) n'apparaît que hors de la page de l'album
//   en cours ;
// - file d'attente d'albums : à la fin d'un album, le suivant démarre ;
// - écoutes comptées ici, même en changeant de page → Store.addPlay :
//   90 % de la durée de l'album réellement écoutée (pauses et sauts exclus) ET
//   90 % des morceaux écoutés (chacun au moins à moitié). Le dernier album de la
//   session (application fermée) compte dès 60 % / 60 %, pour laisser une trace ;
// - la progression d'un album vit le temps de la session : gardée si la page est
//   actualisée, remise à zéro quand l'application est fermée ;
// - temps d'écoute par jour (journal) → Store.addListening, enregistré après
//   chaque écoute d'album, à la pause, en changeant d'album ou en fermant.

(function () {
  const FRAMED = window.top !== window;
  // Page ouverte seule : data.js la renvoie dans conductor.html, on ne fait rien
  if (!FRAMED && !window.CONDUCTOR_SHELL) return;
  if (FRAMED) { frameRelay(); return; }

  const STATE_KEY = "conductor01.playback";
  const QUEUE_KEY = "conductor01.queue";
  const RESUME_WITHIN = 12 * 3600 * 1000;    // au-delà de 12 h, on ne relance pas le son tout seul
  const TRACK_SHARE = 0.5, TRACK_MAX = 240;
  const ALBUM_SHARE = 0.9;      // 90 % de la durée ET 90 % des morceaux
  const LAST_SHARE = 0.6;       // dernier album de la session : 60 % / 60 %
  // Progression de l'album en cours (heard, done, startedAt) : gardée d'une session à l'autre tant
  // que l'album reste dans le lecteur (enregistrée avec l'état de lecture, STATE_KEY), jusqu'à ce
  // qu'il soit compté (90 %), qu'un autre album soit lancé ou que le lecteur soit fermé. Revenir
  // sur des morceaux ajoute du temps écouté ; une seule écoute, datée de son vrai début.
  // - PROGRESS_KEY (sessionStorage) : actualisation de la page ;
  // - LAST_KEY (localStorage) : dernier état connu ; lecteur fermé puis application quittée :
  //   l'album compte dès 60 % à l'ouverture suivante.
  const PROGRESS_KEY = "conductor01.progress";
  const LAST_KEY = "conductor01.lastAlbum";

  const ROOT = typeof APP_ROOT !== "undefined" ? APP_ROOT : "";
  // Page affichée dans le cadre (envoyée par la page elle-même)
  const frame = () => document.getElementById("page");
  let framePage = { path: "", albumId: null };

  // ---------- Deux platines : enchaînement sans blanc ----------
  // Le morceau suivant de l'album se charge sur la 2e platine pendant la fin
  // du morceau en cours, puis démarre pile à la fin de celui-ci.
  // « audio » est une façade : elle pilote la platine en cours et ne relaie
  // que ses événements, le reste du code ne voit qu'un seul lecteur.
  const PRELOAD_BEFORE = 30;   // s avant la fin : chargement du suivant
  const SWITCH_LEAD = 0.015;   // s : démarrage anticipé (latence de play())
  const decks = [new Audio(), new Audio()];
  decks.forEach(d => { d.preload = "auto"; });
  let cur = 0;
  const deck = () => decks[cur];
  const spare = () => decks[1 - cur];
  let spareIndex = -1;         // morceau chargé sur la platine de réserve
  let switchTimer = null;
  let lastSwap = 0;

  // Volume : celui choisi (pages, télécommande) × la correction de l'album (js/loudness.js)
  let userVol = 1, normF = 1, rampTimer = 0;
  const applyVol = () => decks.forEach(d => { d.volume = Math.max(0, Math.min(1, userVol * normF)); });
  function setNorm(f, ramp) {
    clearInterval(rampTimer);
    if (!ramp || Math.abs(f - normF) < 0.01) { normF = f; applyVol(); return; }
    const from = normF, t0 = Date.now();
    rampTimer = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / 3000);
      normF = from + (f - from) * k;
      applyVol();
      if (k >= 1) clearInterval(rampTimer);
    }, 50);
  }

  const audio = new EventTarget();
  Object.defineProperties(audio, {
    src: { get: () => deck().src, set: v => { deck().src = v; } },
    currentTime: { get: () => deck().currentTime, set: v => { deck().currentTime = v; } },
    duration: { get: () => deck().duration },
    paused: { get: () => deck().paused },
    seeking: { get: () => deck().seeking },
    readyState: { get: () => deck().readyState },
    volume: { get: () => userVol, set: v => { userVol = v; applyVol(); } },
    muted: { get: () => deck().muted, set: m => decks.forEach(d => { d.muted = m; }) }
  });
  audio.play = () => deck().play();
  audio.pause = () => { clearTimeout(switchTimer); switchTimer = null; deck().pause(); };
  audio.load = () => deck().load();
  audio.removeAttribute = name => deck().removeAttribute(name);
  ["play", "pause", "ended", "timeupdate", "seeking", "loadedmetadata", "error"].forEach(ev =>
    decks.forEach((d, i) => d.addEventListener(ev, () => { if (i === cur) audio.dispatchEvent(new Event(ev)); })));

  function resetSpare() {
    clearTimeout(switchTimer);
    switchTimer = null;
    spareIndex = -1;
    const d = spare();
    d.pause();
    if (d.getAttribute("src")) { d.removeAttribute("src"); d.load(); }
  }

  function nextIndex() {
    return state ? firstPlayable(state.index + 1, 1) : -1;
  }

  // Charge le morceau suivant à l'avance, et programme son démarrage
  function prepareNext() {
    if (!state || deck().paused || deck().seeking) { clearTimeout(switchTimer); switchTimer = null; return; }
    const dur = deck().duration;
    if (!isFinite(dur) || !dur) return;
    const left = dur - deck().currentTime;
    const i = nextIndex();
    if (i < 0) return;
    // (on attend que l'ancienne platine ait fini avant de la recharger)
    if (left <= PRELOAD_BEFORE && spareIndex !== i && Date.now() - lastSwap > 500) {
      spareIndex = i;
      const d = spare();
      d.src = srcOf(state.tracks[i]);
      d.currentTime = 0;
      d.load();
    }
    // Dernière seconde : démarrage précis au minuteur (timeupdate est trop espacé)
    if (left < 1.2 && spareIndex === i && spare().readyState >= 3 && !switchTimer) {
      switchTimer = setTimeout(() => { switchTimer = null; swapTo(i); }, Math.max(0, (left - SWITCH_LEAD) * 1000));
    }
  }

  // Passe sur la platine de réserve (déjà chargée avec le morceau i)
  function swapTo(i) {
    if (!state || spareIndex !== i) return false;
    clearTimeout(switchTimer);
    switchTimer = null;
    const old = deck();
    const d = spare();
    d.currentTime = 0;
    d.play().catch(() => {});
    cur = 1 - cur;
    spareIndex = -1;
    // L'ancienne platine finit ses dernières millisecondes, puis s'arrête
    lastSwap = Date.now();
    setTimeout(() => { if (old !== deck()) old.pause(); }, 400);
    state.index = i;
    state.time = 0;
    lastTime = null;
    save();
    emit();
    postTime("loadedmetadata");
    return true;
  }
  // Volume : réglé par les pages (js/volume.js) ; en attendant, le dernier choisi
  try {
    const v = JSON.parse(localStorage.getItem("conductor01.volume") || "null");
    if (v && Number.isFinite(v.level)) audio.volume = Math.pow(Math.max(0, Math.min(20, v.level)) / 20, 2);
  } catch (e) {}

  // ---------- État ----------
  // state = { albumId, title, artist, cover, serverCover, source,
  //           tracks: [{ title, duration, src }], index, time, playing,
  //           heard: { index: secondes }, done: [index…], savedAt }

  let state = null;
  let queue = [];
  let lastTime = null;   // comptage des écoutes
  let lastSave = 0;

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }

  function write(key, value) {
    try {
      if (value == null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }

  function save() {
    if (!mayWrite()) return;   // un autre onglet joue : on ne réécrit pas son état
    if (state) {
      state.time = audio.currentTime || state.time || 0;
      state.playing = !audio.paused;
      state.savedAt = Date.now();
    }
    write(STATE_KEY, state);
    saveProgress();
  }

  // ---------- Progression de l'album (session) ----------

  const stateLength = st => st.tracks.reduce((s, t) => s + (t.duration || 0), 0);
  const heardTotal = st => Object.values(st.heard || {}).reduce((s, x) => s + x, 0);

  // Assez écouté ? share = 0,9 (règle normale) ou 0,6 (dernier album de la session)
  function enough(p, share) {
    const n = p.n || 0;
    if (!n) return false;
    const tracksOk = (p.done || []).length >= Math.ceil(n * share);
    const timeOk = !p.total || p.heard >= p.total * share;   // durée inconnue : les morceaux suffisent
    return tracksOk && timeOk;
  }

  function progressOf(st) {
    return { albumId: st.albumId, heard: heardTotal(st), done: st.done || [], n: st.tracks.length,
      total: stateLength(st), source: st.source || "", startedAt: st.startedAt || null };
  }

  function saveProgress() {
    try {
      if (state) {
        sessionStorage.setItem(PROGRESS_KEY, JSON.stringify({ albumId: state.albumId, heard: state.heard, done: state.done, startedAt: state.startedAt }));
        if (heardTotal(state) > 0) write(LAST_KEY, Object.assign(progressOf(state), { heardBy: state.heard, savedAt: Date.now() }));
      } else {
        sessionStorage.setItem(PROGRESS_KEY, JSON.stringify(null));
      }
    } catch (e) {}
  }

  function saveQueue() {
    write(QUEUE_KEY, queue);
  }

  function emit() {
    document.dispatchEvent(new CustomEvent("playback:change"));
    broadcast();
    mediaSession();
  }

  // ---------- Touches multimédia du clavier, panneau de Windows (Media Session) ----------
  // Lecture / pause, morceau suivant / précédent : marchent même navigateur en arrière-plan.
  // Le panneau de son de Windows affiche titre, artiste, album et pochette.
  const MS = "mediaSession" in navigator ? navigator.mediaSession : null;
  let msKey = "";
  const msCovers = new Map();   // albumId → adresse blob: de la pochette locale

  function msArtwork(a) {
    const out = [];
    const add = src => { if (src && !out.some(x => x.src === src)) out.push({ src, sizes: "600x600", type: "image/jpeg" }); };
    add(msCovers.get(a.id));
    if (a.coverRemote && /^https?:/.test(a.coverRemote)) add(a.coverRemote);
    if (/^https?:/.test(a.cover || "")) add(a.cover);
    if (a.serverCover && typeof Server !== "undefined" && Server.isConfigured()) {
      try { add(new URL(Server.coverUrl(a.serverCover, 600), location.href).href); } catch (e) {}
    }
    return out;
  }

  function msMetadata() {
    const t = state.tracks[state.index] || {};
    const a = Object.assign({ id: state.albumId, cover: state.cover, serverCover: state.serverCover }, Store.get(state.albumId) || {});
    try {
      MS.metadata = new MediaMetadata({
        title: t.title || "",
        artist: state.artist || a.artist || "",
        album: a.title || state.title || "",
        artwork: msArtwork(a)
      });
    } catch (e) { /* navigateur sans MediaMetadata */ }
  }

  function mediaSession() {
    if (!MS) return;
    if (!state) { MS.metadata = null; MS.playbackState = "none"; msKey = ""; return; }
    MS.playbackState = audio.paused ? "paused" : "playing";
    const key = state.albumId + "|" + state.index;
    if (key === msKey) return;
    msKey = key;
    msMetadata();
    // Pochette locale : lue dans datastorage, puis le panneau est mis à jour
    const id = state.albumId;
    if (!msCovers.has(id) && typeof Disk !== "undefined" && Disk.coverBlob) {
      msCovers.set(id, "");
      const a = Store.get(id);
      Disk.coverBlob((a && a.cover) || state.cover).then(url => {
        if (!url) { msCovers.delete(id); return; }
        msCovers.set(id, url);
        if (state && state.albumId === id) msMetadata();
      });
    }
  }

  if (MS) {
    const on = (action, fn) => { try { MS.setActionHandler(action, fn); } catch (e) { /* action inconnue */ } };
    on("play", () => { if (state && audio.paused) toggle(); });
    on("pause", () => { if (state && !audio.paused) toggle(); });
    on("previoustrack", () => prev());
    on("nexttrack", () => next());
    on("seekto", d => { if (d && isFinite(d.seekTime)) seek(d.seekTime); });
    on("seekbackward", d => seek(audio.currentTime - ((d && d.seekOffset) || 10)));
    on("seekforward", d => seek(audio.currentTime + ((d && d.seekOffset) || 10)));
    on("stop", () => { if (state && !audio.paused) toggle(); });
    ["play", "pause"].forEach(ev => audio.addEventListener(ev, () => { if (state) MS.playbackState = audio.paused ? "paused" : "playing"; }));
    let lastPos = 0;
    audio.addEventListener("timeupdate", () => {
      const now = Date.now();
      if (now - lastPos < 1000 || !MS.setPositionState) return;
      lastPos = now;
      const dur = duration();
      if (!state || !dur || !isFinite(dur)) return;
      try { MS.setPositionState({ duration: dur, position: Math.min(audio.currentTime, dur), playbackRate: 1 }); } catch (e) {}
    });
  }

  // ---------- Échanges avec la page du cadre ----------

  function post(msg) {
    const f = frame();
    if (f && f.contentWindow) f.contentWindow.postMessage(Object.assign({ conductor: true }, msg), "*");
  }

  function snapshot() {
    return {
      state: state ? {
        albumId: state.albumId, title: state.title, artist: state.artist, source: state.source,
        index: state.index, tracks: state.tracks.map(t => ({ title: t.title, duration: t.duration }))
      } : null,
      queue: queue.slice(),
      time: { currentTime: audio.currentTime || 0, duration: duration(), paused: audio.paused, seeking: audio.seeking }
    };
  }

  function broadcast() {
    post(Object.assign({ type: "state" }, snapshot()));
    post({ type: "mini", visible: visible() });
  }

  function navigate(path) {
    const f = frame();
    if (f) f.src = path;
  }

  const COMMANDS = {
    playAlbum: (meta, tracks, index, keepQueue) => playAlbum(meta, tracks, index, !!keepQueue),
    toggle: () => toggle(),
    next: () => next(),
    prev: () => prev(),
    seek: sec => seek(sec),
    close: () => close(),
    togglePanel: () => togglePanel(),
    closeMini: () => closeMini(),
    fullscreen: () => fsOpen(!fsIsOpen()),
    archive: () => { if (typeof Archive !== "undefined") Archive.run(); },
    phoneSync: () => { if (typeof PhoneSync !== "undefined") PhoneSync.open(); },
    phoneSyncNow: () => { if (typeof PhoneSync !== "undefined" && PhoneSync.syncNow) PhoneSync.syncNow(); },
    profilePublish: () => { if (typeof ProfilePublish !== "undefined") ProfilePublish.open(); },
    profilePublishNow: () => { if (typeof ProfilePublish !== "undefined" && ProfilePublish.publishNow) ProfilePublish.publishNow(); },
    backups: () => { if (typeof Restore !== "undefined") { fsOpen(false); Restore.open(); } },
    sessionRecap: () => { if (typeof SessionRecap !== "undefined") { fsOpen(false); SessionRecap.open(); } },
    // Stockage local (js/sdcard.js) : demandes de la page audio-files
    "sd:add": () => { if (typeof SD !== "undefined") SD.add(); },
    "sd:rescan": id => { if (typeof SD !== "undefined") SD.rescan(id); },
    "sd:remove": id => { if (typeof SD !== "undefined") SD.remove(id); },
    "sd:allow": () => { if (typeof SD !== "undefined") SD.allow(); },
    addToQueue: id => addToQueue(id),
    playNext: id => playNext(id),
    star: () => starWithFlash(),
    removeFromQueue: id => removeFromQueue(id),
    moveInQueue: (a, b) => moveInQueue(a, b),
    clearQueue: () => clearQueue(),
    playId: (id, keep) => playId(id, keep),
    sleep: v => setSleep(v),
    volume: (v, m) => { audio.volume = Math.max(0, Math.min(1, v)); audio.muted = !!m; }
  };

  window.addEventListener("message", e => {
    const f = frame();
    if (!f || e.source !== f.contentWindow || !e.data || !e.data.conductor) return;
    const d = e.data;
    if (d.type === "cmd" && COMMANDS[d.name]) COMMANDS[d.name].apply(null, d.args || []);
    else if (d.type === "frame-click") panelOpen(false);   // clic dans la page : la file se ferme
    else if (d.type === "page") {
      framePage = { path: d.path || "", albumId: d.albumId || null };
      if (d.path) history.replaceState(null, "", "#" + d.path);
      if (d.title) document.title = d.title;
      render();
      broadcast();
    }
  });

  // ---------- Lecture ----------

  function playable(i) {
    return state && state.tracks[i] && state.tracks[i].src;
  }

  function firstPlayable(from, step) {
    if (!state) return -1;
    for (let i = from; i >= 0 && i < state.tracks.length; i += step) if (playable(i)) return i;
    return -1;
  }

  // Lancer la lecture (avec reprise au premier geste si Chrome refuse)
  let waitingGesture = false;
  function start() {
    return audio.play().then(() => { waitingGesture = false; }).catch(() => {
      if (waitingGesture) return;
      waitingGesture = true;
      const go = () => {
        document.removeEventListener("pointerdown", go, true);
        document.removeEventListener("keydown", go, true);
        if (waitingGesture && state) audio.play().catch(() => {});
        waitingGesture = false;
      };
      document.addEventListener("pointerdown", go, true);
      document.addEventListener("keydown", go, true);
      emit();
    });
  }

  // Adresse réelle d'un morceau : les fichiers du stockage local (« sd:… »)
  // sont ouverts par js/sdcard.js, qui renvoie une adresse blob:
  const hasSd = () => typeof SD !== "undefined" && SD.prepare;
  const isSd = src => /^sd:/.test(src || "");
  function srcOf(t) {
    if (!t) return "";
    if (isSd(t.src)) return hasSd() ? SD.urlFor(t.src) : "";
    // Téléphone (Navidrome) : adresse en cours (wifi, point d'accès, câble USB…)
    return typeof Server !== "undefined" && Server.rebase ? Server.rebase(t.src) : t.src;
  }

  function loadTrack(i, at, autoplay) {
    if (!playable(i)) return;
    // Stockage local pas encore ouvert : on ouvre les fichiers de l'album, puis on relance
    if (isSd(state.tracks[i].src) && !srcOf(state.tracks[i])) {
      if (!hasSd()) return;
      state.index = i;
      state.time = at || 0;
      save();
      emit();
      const albumId = state.albumId;
      const again = () => { if (state && state.albumId === albumId && state.index === i) loadTrack(i, at, true); };
      SD.prepare(state.tracks, again).then(ok => {
        if (ok && state && state.albumId === albumId && state.index === i && srcOf(state.tracks[i])) loadTrack(i, at, autoplay);
      }).catch(e => console.warn("Stockage local :", e));
      return;
    }
    if (!at && spareIndex === i && spare().readyState >= 2 && autoplay) { swapTo(i); return; }
    resetSpare();
    state.index = i;
    state.time = at || 0;
    audio.src = srcOf(state.tracks[i]);
    if (at) {
      const seek = () => { try { audio.currentTime = at; } catch (e) {} };
      audio.readyState >= 1 ? seek() : audio.addEventListener("loadedmetadata", seek, { once: true });
    }
    lastTime = null;
    if (autoplay) start();
    save();
    emit();
  }

  // meta : { albumId, title, artist, cover, serverCover, source }
  // tracks : [{ title, duration, src }]
  // fromQueue : album enchaîné depuis la file. Sinon (lancé à la main),
  // un nouvel album vide la file d'attente.
  // keepQueue : vrai depuis la file d'attente, ou quand on remplace l'album en cours (page album)
  // Reprise d'un autre appareil (js/handoff.js) : album rechargé ici (sources de cet appareil), puis
  // même morceau (par son titre, sinon sa place), même position, même progression d'écoute
  let resumeAt = null;
  function resume(snap) {
    if (!snap || !snap.albumId) return;
    resumeAt = snap;
    queue = [snap.albumId].concat((snap.queue || []).filter(id => id !== snap.albumId && Store.get(id)));
    saveQueue();
    playNextAlbum();
  }
  // Lance un morceau précis d'un album (télécommande iPhone) : même album, on saute au morceau ;
  // sinon l'album remplace celui en cours (la file est gardée). t : titre, pour retrouver le bon morceau.
  function playTrack(id, i, t) {
    const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
    const pick = list => {
      let k = t ? list.findIndex(x => norm(x.title) === norm(t)) : -1;
      if (k < 0) k = Math.max(0, Math.min(list.length - 1, i || 0));
      return list[k] && list[k].src ? k : -1;
    };
    if (state && state.albumId === id) {
      const k = pick(state.tracks);
      if (k >= 0) loadTrack(k, 0, true);
      return;
    }
    const a = Store.get(id);
    if (!a) return;
    albumTracks(a).then(res => {
      if (!res || !res.tracks.some(x => x.src)) return;
      const k = pick(res.tracks);
      playAlbum({
        albumId: a.id, title: a.title, artist: a.artist, cover: a.cover || "",
        serverCover: res.serverCover || a.serverCover || "", source: res.source
      }, res.tracks, k >= 0 ? k : Math.max(0, res.tracks.findIndex(x => x.src)), true);
    });
  }
  function handoffSnapshot() {
    if (!state) return null;
    const t = state.tracks[state.index] || {};
    return {
      albumId: state.albumId, title: state.title || "", artist: state.artist || "",
      index: state.index, trackTitle: t.title || "", of: state.tracks.length,
      time: Math.round(audio.currentTime || state.time || 0), playing: !audio.paused,
      queue: queue.slice(0, 50), heard: state.heard || {}, done: state.done || [], startedAt: state.startedAt || null
    };
  }

  // Album interrompu à la main (un autre lancé par-dessus) : sa progression est gardée 3 min.
  // Relancé dans ce délai (par mégarde…), il reprend au même morceau, à la même position, et
  // son écoute continue (même début, morceaux déjà entendus).
  const PARK_MS = 3 * 60 * 1000;
  let parked = null;   // { snap, until }

  function playAlbum(meta, tracks, index, fromQueue) {
    const same = state && state.albumId === meta.albumId;
    const back = !resumeAt && parked && parked.snap.albumId === meta.albumId && Date.now() < parked.until ? parked.snap : null;
    if (back || (parked && Date.now() >= parked.until)) parked = null;
    const r = resumeAt && resumeAt.albumId === meta.albumId ? resumeAt : back;
    resumeAt = null;
    // L'album en cours, entamé et pas fini, cède la place : gardé pour une reprise
    if (state && !same && !audio.ended && (state.startedAt || (audio.currentTime || 0) > 5)) {
      parked = { snap: handoffSnapshot(), until: Date.now() + PARK_MS };
    }
    if (!fromQueue && !same && queue.length) { queue = []; saveQueue(); }
    if (!same) flushTime();   // temps d'écoute de l'album précédent
    state = Object.assign({}, meta, {
      tracks: tracks.map(t => ({ title: t.title, duration: t.duration || 0, src: t.src || "" })),
      index: 0,
      time: 0,
      heard: same ? state.heard : {},
      done: same ? state.done : [],
      startedAt: same ? state.startedAt : null
    });
    // Volume égalisé : correction de cet album (mesuré une fois, en arrière-plan s'il ne l'est pas)
    setNorm(normOf(meta.albumId), same);
    measureLater(meta.albumId, state.tracks, meta.source);
    if (r) {
      const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
      let i = r.trackTitle ? state.tracks.findIndex(t => norm(t.title) === norm(r.trackTitle)) : -1;
      if (i < 0) i = Math.max(0, Math.min(state.tracks.length - 1, r.index || 0));
      // Progression : l'album entamé là-bas, fini ici, compte pour une seule écoute (même début)
      if (state.tracks.length === r.of) { state.heard = r.heard || {}; state.done = r.done || []; }
      state.startedAt = r.startedAt || null;
      loadTrack(i, r.time || 0, true);
      return;
    }
    loadTrack(index || 0, 0, true);
  }

  // ---------- Volume égalisé entre albums (js/loudness.js) ----------
  const normOf = id => typeof Loudness !== "undefined" ? Loudness.factor(id) : 1;
  const MEASURABLE = /^(fichiers|local)$/;
  function srcsOf(id) {
    const a = Store.get(id);
    if (!a) return Promise.resolve([]);
    return albumTracks(a).then(res => res && MEASURABLE.test(res.source) ? res.tracks.map(t => srcOf(t)) : []).catch(() => []);
  }
  function measureLater(id, tracks, source) {
    if (typeof Loudness === "undefined") return;
    if (MEASURABLE.test(source || "")) Loudness.request(id, () => Promise.resolve(tracks.map(t => srcOf(t))), true);
    const nx = queue[0];
    if (nx) Loudness.request(nx, () => srcsOf(nx));   // le suivant de la file
  }
  if (typeof Loudness !== "undefined") Loudness.crawl(srcsOf);
  document.addEventListener("loudness:measured", e => {
    if (state && e.detail && e.detail.id === state.albumId) setNorm(normOf(state.albumId), true);
  });
  window.addEventListener("storage", e => {
    if (e.key === "conductor01.normalize" && state) setNorm(normOf(state.albumId), true);
  });

  function toggle() {
    if (!state) return;
    if (audio.paused && adoptFromOtherTab()) return;
    if (!audio.src) { loadTrack(state.index, state.time, true); return; }
    audio.paused ? start() : audio.pause();
  }

  function next() {
    const i = firstPlayable((state ? state.index : -1) + 1, 1);
    if (i > -1) loadTrack(i, 0, true);
    else playNextAlbum();
  }

  function prev() {
    if (!state) return;
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    const i = firstPlayable(state.index - 1, -1);
    if (i > -1) loadTrack(i, 0, true);
  }

  function seek(sec) {
    if (!state || !isFinite(sec)) return;
    audio.currentTime = Math.max(0, sec);
  }

  function duration() {
    if (isFinite(audio.duration) && audio.duration > 0) return audio.duration;
    return (state && state.tracks[state.index] && state.tracks[state.index].duration) || 0;
  }

  function close() {
    flushTime();
    resetSpare();
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    state = null;
    queue = [];          // fermer le lecteur vide aussi la file
    saveQueue();
    save();
    emit();
  }

  audio.addEventListener("ended", () => {
    const i = firstPlayable(state ? state.index + 1 : 0, 1);
    if (i > -1 && swapTo(i)) return;
    if (i > -1) loadTrack(i, 0, true);
    else if (sleep && sleep.album) sleepNow();   // minuterie « fin de l'album » : on s'arrête là
    else playNextAlbum();
  });

  // ---------- Minuterie d'arrêt ----------
  // 15 / 30 / 45 / 60 min, ou « fin de l'album » (à la fin de son dernier titre, au lieu de passer à la
  // file). À l'heure dite : pause. Pour la session seulement (rien n'est gardé à la fermeture).
  let sleep = null;          // { until: horodatage } ou { album: true }
  let sleepTimer = 0;
  function setSleep(v) {
    clearTimeout(sleepTimer);
    sleep = null;
    if (v === "album") sleep = { album: true };
    else if (Number(v) > 0) {
      const ms = Number(v) * 60000;
      sleep = { until: Date.now() + ms };
      sleepTimer = setTimeout(sleepNow, ms);
    }
    sleepChanged();
  }
  function sleepNow() {
    clearTimeout(sleepTimer);
    sleep = null;
    if (!audio.paused) audio.pause();
    sleepChanged();
    sleepFlash("Minuterie d'arrêt : lecture en pause");
  }
  // { mode: "time", left: secondes } | { mode: "album" } | null
  function sleepState() {
    if (!sleep) return null;
    if (sleep.album) return { mode: "album" };
    return { mode: "time", left: Math.max(0, Math.round((sleep.until - Date.now()) / 1000)) };
  }
  function sleepChanged() {
    renderSleep();
    document.dispatchEvent(new CustomEvent("sleep:changed"));
  }
  function sleepFlash(text) {
    let box = document.getElementById("kb-flash");
    if (!box) {
      box = document.createElement("div");
      box.id = "kb-flash";
      box.className = "kb-flash";
      box.setAttribute("role", "status");
      document.body.appendChild(box);
    }
    box.textContent = text;
    box.classList.add("is-on");
    clearTimeout(sleepFlash.t);
    sleepFlash.t = setTimeout(() => box.classList.remove("is-on"), 3000);
  }

  // ---------- File d'attente ----------

  function albumTracks(a) {
    // 0. Stockage local : carte SD, clé USB, dossier du PC… (sans réseau)
    if (typeof SD !== "undefined") {
      const m = SD.matchFor(a);
      if (m) {
        const tracks = SD.tracksOf(m);
        // Durées inconnues dans les fichiers : celles de la fiche
        tracks.forEach((t, i) => { if (!t.duration && a.tracks && a.tracks[i]) t.duration = a.tracks[i].duration || 0; });
        // Pas de pochette : celle du dossier ou des fichiers
        if (SD.needsCover(a) && SD.coverToAlbum) SD.coverToAlbum(a.id, m.dir).catch(() => {});
        return Promise.resolve({ source: "local", serverCover: a.serverCover || "", tracks });
      }
    }
    // 1. Vos fichiers (Navidrome)
    if (typeof Server !== "undefined" && Server.isConfigured()) {
      const match = Server.matchFor(a);
      if (match) {
        return Server.getAlbum(match).then(full => ({
          source: "fichiers",
          serverCover: full.coverArt || a.serverCover || "",
          tracks: full.tracks.map(t => ({ title: t.title, duration: t.duration, src: t.src }))
        })).catch(() => deezerTracks(a));
      }
    }
    return deezerTracks(a);
  }

  // 2. Extraits Deezer
  let jsonpId = 0;
  function jsonp(url) {
    return new Promise((resolve, reject) => {
      const name = "conductorPb" + (++jsonpId);
      const s = document.createElement("script");
      const timer = setTimeout(() => { cleanup(); reject(new Error("délai")); }, 8000);
      function cleanup() { clearTimeout(timer); delete window[name]; s.remove(); }
      window[name] = data => { cleanup(); resolve(data); };
      s.onerror = () => { cleanup(); reject(new Error("réseau")); };
      s.src = url + (url.includes("?") ? "&" : "?") + "output=jsonp&callback=" + name;
      document.head.appendChild(s);
    });
  }

  function deezerTracks(a) {
    const direct = /^deezer-(\d+)$/.exec(a.id || "");
    const idP = direct ? Promise.resolve(direct[1])
      : jsonp("https://api.deezer.com/search/album?limit=5&q=" +
          encodeURIComponent('artist:"' + a.artist + '" album:"' + a.title + '"'))
          .then(d => (d.data && d.data[0] && d.data[0].id) || null);
    return idP.then(id => {
      if (!id) return null;
      return jsonp("https://api.deezer.com/album/" + id + "/tracks?limit=200").then(d => ({
        source: "extraits",
        tracks: (d.data || []).map(t => ({ title: t.title_short || t.title, duration: t.duration, src: t.preview }))
      }));
    }).catch(() => null);
  }

  function playNextAlbum() {
    if (!queue.length) {
      // fin de l'album, file vide : le lecteur se ferme
      closeMini();
      return;
    }
    const id = queue.shift();
    saveQueue();
    const a = Store.get(id);
    if (!a) { playNextAlbum(); return; }
    emit();
    albumTracks(a).then(res => {
      if (!res || !res.tracks.some(t => t.src)) { playNextAlbum(); return; }
      playAlbum({
        albumId: a.id, title: a.title, artist: a.artist, cover: a.cover || "",
        serverCover: res.serverCover || a.serverCover || "", source: res.source
      }, res.tracks, Math.max(0, res.tracks.findIndex(t => t.src)), true);
    });
  }

  // Un album peut être ajouté autant de fois qu'on veut (même celui en cours)
  function addToQueue(albumId) {
    if (!albumId) return false;
    queue.push(albumId);
    saveQueue();
    emit();
    return true;
  }

  // « Lire ensuite » : en tête de la file, juste après l'album en cours
  function playNext(albumId) {
    if (!albumId) return false;
    queue.unshift(albumId);
    saveQueue();
    emit();
    return true;
  }

  // Retire une place de la file (index) ; avec un id : toutes ses occurrences
  function removeFromQueue(albumId, index) {
    if (Number.isInteger(index) && queue[index] === albumId) queue.splice(index, 1);
    else queue = queue.filter(id => id !== albumId);
    saveQueue();
    emit();
  }

  function moveInQueue(from, to) {
    if (from === to || from < 0 || from >= queue.length) return;
    const [id] = queue.splice(from, 1);
    queue.splice(Math.max(0, Math.min(queue.length, to)), 0, id);
    saveQueue();
    emit();
  }

  // Lance un album par son id (titres chargés comme pour la file).
  // keepQueue : remplace l'album en cours sans toucher à la file ;
  // sinon (lancement manuel depuis rien) la file est remplacée.
  function playId(id, keepQueue) {
    if (!id) return;
    if (keepQueue) queue.unshift(id);
    else queue = [id];
    saveQueue();
    playNextAlbum();
  }

  function clearQueue() {
    queue = [];
    saveQueue();
    emit();
  }

  // ---------- Écoutes ----------

  // Temps réellement écouté, par jour, en attente d'enregistrement
  const pendingTime = {};
  function addTime(sec) {
    const d = new Date();
    const k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    pendingTime[k] = (pendingTime[k] || 0) + sec;
  }
  function flushTime() {
    const days = Object.keys(pendingTime).filter(k => pendingTime[k] >= 1);
    if (!days.length) return;
    const out = {};
    days.forEach(k => { out[k] = pendingTime[k]; delete pendingTime[k]; });
    Store.addListening(out);
  }

  function countListening() {
    if (!state || audio.paused || audio.seeking) { lastTime = null; return; }
    const t = audio.currentTime;
    if (lastTime != null) {
      const d = t - lastTime;
      if (d > 0 && d < 2) {
        state.heard[state.index] = (state.heard[state.index] || 0) + d;
        addTime(d);
        // Début de l'écoute (journal) : la première seconde réellement jouée
        if (!state.startedAt) state.startedAt = new Date(Date.now() - d * 1000).toISOString();
      }
    }
    lastTime = t;
    const i = state.index;
    const dur = (state.tracks[i] && state.tracks[i].duration) || duration();
    const need = dur ? Math.min(TRACK_MAX, dur * TRACK_SHARE) : Infinity;
    if (!state.done.includes(i) && (state.heard[i] || 0) >= need) state.done.push(i);
    const p = progressOf(state);
    if (enough(p, ALBUM_SHARE)) {
      Store.addPlay(state.albumId, { tracks: p.done.length, of: p.n, source: p.source,
        startedAt: p.startedAt, seconds: Math.round(p.heard) });
      state.heard = {};
      state.done = [];
      state.startedAt = null;
      write(LAST_KEY, null);   // compté : plus rien à rattraper à la fermeture
      flushTime();
      saveProgress();
    }
  }

  audio.addEventListener("seeking", () => { lastTime = null; clearTimeout(switchTimer); switchTimer = null; });
  audio.addEventListener("play", () => { lastTime = null; save(); emit(); });
  audio.addEventListener("pause", () => { flushTime(); save(); emit(); });
  function postTime(event) {
    post({ type: "time", event, time: { currentTime: audio.currentTime || 0, duration: duration(), paused: audio.paused, seeking: audio.seeking } });
  }

  audio.addEventListener("timeupdate", () => {
    countListening();
    prepareNext();
    if (Date.now() - lastSave > 1000) { lastSave = Date.now(); save(); }
    renderProgress();
    postTime("timeupdate");
  });
  audio.addEventListener("loadedmetadata", () => postTime("loadedmetadata"));

  // Le téléphone ne répond plus à son adresse (câble USB branché, wifi coupé…) :
  // on cherche l'adresse qui répond et on reprend le morceau au même endroit
  let rescueAt = 0;
  audio.addEventListener("error", () => {
    const t = state && state.tracks[state.index];
    if (!t || isSd(t.src) || !/\/rest\/stream\?/.test(t.src) || typeof Server === "undefined" || !Server.autoSelect) return;
    if (Date.now() - rescueAt < 10000) return;   // une tentative à la fois
    rescueAt = Date.now();
    const at = state.time || audio.currentTime || 0;
    const before = Server.config() && Server.config().url;
    Server.autoSelect().then(u => {
      if (u && u !== before && state && state.tracks[state.index] === t) loadTrack(state.index, at, true);
    });
  });

  // Au démarrage : l'adresse du téléphone qui répond (sans attendre)
  if (typeof Server !== "undefined" && Server.isConfigured() && Server.autoSelect) Server.autoSelect();
  window.addEventListener("pagehide", () => { flushTime(); save(); });

  // ---------- Plusieurs onglets ----------
  // Un seul onglet joue (et compte les écoutes) à la fois. Ouvrir conductor. dans un nouvel onglet
  // pendant qu'un album joue ne relance pas le son, ne compte rien, et laisse la progression à
  // l'onglet qui joue. Appuyer sur ▶ dans un autre onglet lui passe la main : il reprend au morceau
  // et à la seconde où en est l'autre (avec sa progression), et l'autre se met en pause.
  const TABS_KEY = "conductor01.tabs";      // { id: dernier signe de vie }
  const LEAD_KEY = "conductor01.player";    // { id } : l'onglet qui joue
  const BORN_KEY = "conductor01.tabsBorn";  // { id: ouverture }
  const TAB_ID = Math.random().toString(36).slice(2, 10);
  const ALIVE_MS = 6000;
  const BORN = Date.now();
  function heartbeat() {
    const tabs = read(TABS_KEY, {}), now = Date.now();
    Object.keys(tabs).forEach(k => { if (now - tabs[k] > ALIVE_MS * 3) delete tabs[k]; });
    tabs[TAB_ID] = now;
    write(TABS_KEY, tabs);
    const born = read(BORN_KEY, {});
    Object.keys(born).forEach(k => { if (!tabs[k]) delete born[k]; });
    born[TAB_ID] = BORN;
    write(BORN_KEY, born);
  }
  const alive = id => { const t = read(TABS_KEY, {})[id]; return !!t && Date.now() - t < ALIVE_MS; };
  const othersAlive = () => { const tabs = read(TABS_KEY, {}); return Object.keys(tabs).some(k => k !== TAB_ID && Date.now() - tabs[k] < ALIVE_MS); };
  const leadId = () => (read(LEAD_KEY, {}) || {}).id || null;
  // Peut écrire l'état de lecture : on joue, ou personne d'autre (vivant) ne joue
  function mayWrite() {
    try {
      if (!audio.paused) return true;
      const l = leadId();
      return !l || l === TAB_ID || !alive(l);
    } catch (e) { return true; }   // appelé avant l'initialisation de cette partie
  }
  // ▶ ici alors qu'un autre onglet avait la main : reprendre où il en est
  function adoptFromOtherTab() {
    const l = leadId();
    if (!l || l === TAB_ID) return false;
    const st = read(STATE_KEY, null);
    if (!st || !st.tracks || !st.tracks.length) return false;
    const last = read(LAST_KEY, null);
    const same = last && last.albumId === st.albumId;
    state = Object.assign(st, { heard: same ? last.heardBy || {} : {}, done: same ? last.done || [] : [], startedAt: same ? last.startedAt || null : null });
    claim();
    loadTrack(state.index, state.time || 0, true);
    emit();
    return true;
  }
  // L'onglet « principal » (celui que pilote la télécommande) : celui qui a la main ; si celui-là
  // est fermé, le plus ancien encore ouvert
  function isActiveTab() {
    const l = leadId();
    if (l && alive(l)) return l === TAB_ID;
    const tabs = read(TABS_KEY, {}), now = Date.now();
    const born = read(BORN_KEY, {});
    const live = Object.keys(tabs).filter(k => k === TAB_ID || now - tabs[k] < ALIVE_MS)
      .sort((a, b) => (born[a] || now) - (born[b] || now) || a.localeCompare(b));
    return !live.length || live[0] === TAB_ID;
  }
  function claim() { if (leadId() !== TAB_ID) write(LEAD_KEY, { id: TAB_ID }); }
  audio.addEventListener("play", claim);
  window.addEventListener("storage", e => {
    // Un autre onglet a lancé la lecture : pause ici
    if (e.key === LEAD_KEY && leadId() !== TAB_ID && !audio.paused) { lastTime = null; audio.pause(); }
  });
  heartbeat();
  setInterval(heartbeat, 2000);
  window.addEventListener("pagehide", () => {
    const tabs = read(TABS_KEY, {}); delete tabs[TAB_ID]; write(TABS_KEY, tabs);
    const born = read(BORN_KEY, {}); delete born[TAB_ID]; write(BORN_KEY, born);
  });
  const otherTabOpen = othersAlive();

  // ---------- Reprise à l'ouverture de la page ----------

  state = read(STATE_KEY, null);
  queue = read(QUEUE_KEY, []).filter(id => typeof id === "string");
  if (state && (!state.tracks || !state.tracks.length)) state = null;

  // Actualisation (même session) ou nouvelle ouverture ?
  let session = undefined;
  try { const raw = sessionStorage.getItem(PROGRESS_KEY); session = raw == null ? undefined : JSON.parse(raw); } catch (e) {}
  if (session === undefined && otherTabOpen) {
    // Nouvel onglet alors que conductor. est déjà ouvert : la session continue ailleurs, rien à compter
  } else if (session === undefined) {
    // Nouvelle session. Album toujours dans le lecteur : sa progression continue (rien à compter).
    // Sinon (lecteur fermé) : le dernier album de la session précédente compte dès 60 %
    const last = read(LAST_KEY, null);
    const continuing = !!(state && last && last.albumId === state.albumId);
    if (!continuing && last && last.albumId && enough(last, LAST_SHARE)) {
      Store.addPlay(last.albumId, { tracks: (last.done || []).length, of: last.n, source: last.source || "",
        startedAt: last.startedAt || null, seconds: Math.round(last.heard || 0), at: new Date(last.savedAt || Date.now()).toISOString(), endOfSession: true });
    }
    if (!continuing) write(LAST_KEY, null);
  }
  if (state) {
    // Progression : page actualisée → celle de la session ; nouvelle ouverture → celle enregistrée
    // avec l'album (elle continue) ; nouvel onglet alors qu'un autre joue → rien ici (pas de doublon)
    if (session !== undefined) {
      const keep = session && session.albumId === state.albumId;
      state.heard = keep ? session.heard || {} : {};
      state.done = keep ? session.done || [] : [];
      state.startedAt = keep ? session.startedAt || null : null;
    } else if (otherTabOpen) {
      state.heard = {};
      state.done = [];
      state.startedAt = null;
    } else {
      state.heard = state.heard || {};
      state.done = state.done || [];
      state.startedAt = state.startedAt || null;
    }
    const fresh = Date.now() - (state.savedAt || 0) < RESUME_WITHIN;
    if (playable(state.index) && isSd(state.tracks[state.index].src)) {
      // Stockage local : ouvert au premier ▶ (l'accès demande souvent un clic)
      if (state.playing && fresh && !otherTabOpen) loadTrack(state.index, state.time || 0, true);
    } else if (playable(state.index)) {
      audio.src = srcOf(state.tracks[state.index]);
      const at = state.time || 0;
      audio.addEventListener("loadedmetadata", () => { try { audio.currentTime = at; } catch (e) {} }, { once: true });
      if (state.playing && fresh && !otherTabOpen) start();
    }
  }

  // ---------- Mini-lecteur ----------

  const ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2.2v14H6zM19 5.5v13L9.5 12z" fill="currentColor"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.8 5H18v14h-2.2zM5 5.5v13l9.5-6.5z" fill="currentColor"/></svg>',
    album: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>',
    queue: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h12M4 11.5h12M4 16.5h7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M15.5 14.5v6l5-3z" fill="currentColor"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    expand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    // Micro de karaoké : tête ronde, manche conique, câble en S
    mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><g transform="translate(15.8 6.4) rotate(40)"><circle r="4.6" fill="currentColor"/><path d="M-3 4.7A5.6 5.6 0 0 0 3 4.7L1.2 12.2a1.2 1.2 0 0 1-2.4 0z" fill="currentColor"/></g><path d="M7 16.6c-1.7.8-2.8 1.9-2 2.9.8 1 2.7.3 3.4 1.2.6.8-.1 1.8-.8 2.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    shrink: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10h-6V4M4 14h6v6M14 10l6.5-6.5M10 14l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  let mp = null, panel = null;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function coverSrc(o, size) {
    const src = o.cover || (o.serverCover && typeof Server !== "undefined" && Server.isConfigured()
      ? Server.coverUrl(o.serverCover, size || 200) : "");
    return src ? localUrl(src) : "";
  }

  function albumUrl(id) {
    return "pages/album.html?id=" + encodeURIComponent(id);
  }

  // Liens du mini-lecteur : ouverts dans le cadre (la page ne se recharge pas)
  function frameLink(a, path) {
    a.href = "#" + path;
    a.onclick = e => { e.preventDefault(); navigate(path); };
  }

  function albumLength(a) {
    if (!a) return 0;
    if (a.duration) return a.duration;
    return (a.tracks || []).reduce((s, t) => s + (t.duration || 0), 0);
  }

  // "1 h 4 min", "41 min"
  function hm(sec) {
    sec = Math.round(sec || 0);
    if (sec < 3600) return formatLength(sec);   // "41 min 45 s"
    const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
    return h ? h + " h " + m + " min" : m + " min";
  }

  function mmss(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
  }

  function iconBtn(cls, label, icon) {
    const b = el("button", "mp-btn " + cls);
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.title = label;
    b.innerHTML = icon;
    return b;
  }

  // Menu de la minuterie (bouton lune du lecteur)
  let sleepMenuEl = null, sleepTick = 0;
  const SLEEP_CHOICES = [[15, "15 min"], [30, "30 min"], [45, "45 min"], [60, "1 h"], ["album", "fin de l'album"]];
  function sleepLabel() {
    const s = sleepState();
    if (!s) return "";
    if (s.mode === "album") return "à la fin de l'album";
    const m = Math.ceil(s.left / 60);
    return "dans " + (m >= 60 ? Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") : m + " min");
  }
  function sleepMenu(open) {
    if (!sleepMenuEl) {
      sleepMenuEl = el("div", "mp-sleep-menu");
      sleepMenuEl.setAttribute("role", "menu");
      document.body.appendChild(sleepMenuEl);
      document.addEventListener("click", e => {
        if (!sleepMenuEl.hidden && !e.composedPath().includes(sleepMenuEl)) sleepMenu(false);
      });
      document.addEventListener("keydown", e => { if (e.key === "Escape" && !sleepMenuEl.hidden) sleepMenu(false); });
    }
    sleepMenuEl.hidden = !open;
    if (!open) return;
    const s = sleepState();
    sleepMenuEl.replaceChildren(
      el("p", "mp-sleep-title", "Minuterie d'arrêt" + (s ? " · " + sleepLabel() : "")),
      ...SLEEP_CHOICES.map(([v, label]) => {
        const b = el("button", "mp-sleep-opt" + (s && ((v === "album" && s.mode === "album")) ? " is-on" : ""), label);
        b.type = "button";
        b.setAttribute("role", "menuitem");
        b.addEventListener("click", () => { setSleep(v); sleepMenu(false); });
        return b;
      }),
      ...(s ? [(() => { const b = el("button", "mp-sleep-opt mp-sleep-off", "désactiver"); b.type = "button";
        b.addEventListener("click", () => { setSleep(0); sleepMenu(false); }); return b; })()] : []));
    const r = mp.querySelector(".mp-sleep").getBoundingClientRect();
    sleepMenuEl.style.right = Math.max(8, innerWidth - r.right) + "px";
    sleepMenuEl.style.bottom = Math.max(8, innerHeight - r.top + 8) + "px";
  }
  // Bouton : allumé pendant la minuterie, minutes restantes (« ♪ » : fin de l'album)
  function renderSleep() {
    if (!mp) return;
    const btn = mp.querySelector(".mp-sleep");
    const s = sleepState();
    btn.classList.toggle("is-on", !!s);
    btn.title = "Minuterie d'arrêt" + (s ? " : " + sleepLabel() : "");
    const left = btn.querySelector(".mp-sleep-left");
    left.hidden = !s;
    left.textContent = !s ? "" : s.mode === "album" ? "♪" : String(Math.ceil(s.left / 60));
    clearInterval(sleepTick);
    if (s && s.mode === "time") sleepTick = setInterval(renderSleep, 15000);
  }

  function build() {
    mp = el("div", "mp");
    mp.hidden = true;
    mp.setAttribute("role", "region");
    mp.setAttribute("aria-label", "Lecture en cours");

    // Haut : pochette, ★ du morceau à côté (en bas), outils en haut à droite
    const cover = el("a", "mp-cover");
    const star = el("button", "mp-btn mp-star");
    star.type = "button";
    const tools = el("div", "mp-tools");
    const toAlbum = iconBtn("mp-goto", "Aller à la page de l'album", ICON.album);
    const qBtn = iconBtn("mp-queue", "File d'attente", ICON.queue);
    const badge = el("span", "mp-badge");
    qBtn.appendChild(badge);
    const fsBtn = iconBtn("mp-full", "Plein écran (P)", ICON.expand);
    const closeBtn = iconBtn("mp-close", "Fermer le lecteur", ICON.close);
    const sleepBtn = iconBtn("mp-sleep", "Minuterie d'arrêt", ICON.moon);
    const sleepLeft = el("span", "mp-sleep-left");
    sleepLeft.hidden = true;
    sleepBtn.appendChild(sleepLeft);
    tools.append(toAlbum, sleepBtn, qBtn, fsBtn, closeBtn);
    const head = el("div", "mp-head");
    head.append(cover, star, tools);

    // Milieu : artiste + titre, ⏮ ⏭ puis ▶ (rond)
    const meta = el("div", "mp-meta");
    meta.append(el("a", "mp-sub"), el("p", "mp-title"));
    const controls = el("div", "mp-controls");
    const prevBtn = iconBtn("mp-prev", "Titre précédent", ICON.prev);
    const nextBtn = iconBtn("mp-next", "Titre suivant", ICON.next);
    const playBtn = iconBtn("mp-play", "Lecture", ICON.play);
    controls.append(prevBtn, nextBtn, playBtn);
    const mid = el("div", "mp-mid");
    mid.append(meta, controls);

    // Bas : progression et temps
    const bar = el("div", "mp-bar");
    bar.setAttribute("role", "slider");
    bar.setAttribute("aria-label", "Position dans le morceau");
    bar.tabIndex = 0;
    bar.appendChild(el("span", "mp-fill"));
    const times = el("div", "mp-times");
    times.append(el("span", "mp-cur", "0:00"), el("span", "mp-dur", "0:00"));

    mp.append(head, mid, bar, times);

    playBtn.addEventListener("click", toggle);
    prevBtn.addEventListener("click", prev);
    nextBtn.addEventListener("click", next);
    toAlbum.addEventListener("click", () => { if (state) navigate(albumUrl(state.albumId)); });
    closeBtn.addEventListener("click", () => { panelOpen(false); close(); });
    qBtn.addEventListener("click", () => panelOpen(!(panel && !panel.hidden)));
    fsBtn.addEventListener("click", () => fsOpen(true));
    sleepBtn.addEventListener("click", e => { e.stopPropagation(); sleepMenu(!sleepMenuEl || sleepMenuEl.hidden); });
    star.addEventListener("click", toggleTrackStar);
    bar.addEventListener("click", e => {
      const r = bar.getBoundingClientRect();
      seek(((e.clientX - r.left) / r.width) * duration());
    });
    bar.addEventListener("keydown", e => {
      if (e.key === "ArrowRight") { e.preventDefault(); seek(audio.currentTime + 5); }
      if (e.key === "ArrowLeft") { e.preventDefault(); seek(audio.currentTime - 5); }
    });

    document.body.appendChild(mp);
    buildPanel();
    buildFs();
  }

  // Étoile du morceau en cours (même enregistrement que sur la page album)
  function currentTrackKey() {
    const t = state && state.tracks[state.index];
    return t ? trackKey(t.title) : "";
  }

  function toggleTrackStar() {
    if (!state) return;
    const a = Store.get(state.albumId);
    if (!a) return;
    const k = currentTrackKey();
    const favs = new Set(a.favorites || []);
    favs.has(k) ? favs.delete(k) : favs.add(k);
    Store.update(a.id, { favorites: [...favs] });
    render();
  }

  // Raccourcis L / C / Maj+F quand le clavier est dans l'enveloppe (plein écran…)
  let shellFlashTimer = 0;
  function shellFlash(text) {
    let box = document.getElementById("kb-flash");
    if (!box) {
      box = document.createElement("div");
      box.id = "kb-flash";
      box.className = "kb-flash";
      box.setAttribute("role", "status");
      document.body.appendChild(box);
    }
    box.textContent = text;
    box.classList.add("is-on");
    clearTimeout(shellFlashTimer);
    shellFlashTimer = setTimeout(() => box.classList.remove("is-on"), 1800);
  }
  function starWithFlash() {
    if (!state) return;
    toggleTrackStar();
    const a = Store.get(state.albumId);
    const t = state.tracks[state.index];
    const on = !!(a && (a.favorites || []).includes(currentTrackKey()));
    shellFlash((on ? "★ Morceau préféré : " : "★ retiré : ") + (t ? t.title : ""));
  }
  // Maj + F : l'album de la page album affichée
  function shellAlbumFav() {
    const a = Store.get(framePage.albumId);
    if (!a) return;
    const on = !a.favorite;
    Store.update(a.id, { favorite: on || null, favoriteAt: on ? new Date().toISOString() : null });
    shellFlash((on ? "♥ Album favori : " : "Retiré des favoris : ") + a.title);
  }
  function shellCopy() {
    const a = Store.get(state.albumId) || { artist: state.artist, title: state.title };
    const text = "[[" + a.artist + "]] - [[" + a.title + "]]";
    const ok = () => shellFlash("Copié : " + text);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, () => shellFlash("Copie impossible"));
  }

  function visible() {
    return !!state;   // affiché partout, y compris sur la page de l'album en cours
  }

  function render() {
    if (!mp) return;
    const show = visible();
    mp.hidden = !show;
    document.body.classList.toggle("has-mini-player", show);
    if (!show) { panelOpen(false); fsOpen(false); return; }

    const t = state.tracks[state.index] || {};
    const a = Store.get(state.albumId);
    const cover = mp.querySelector(".mp-cover");
    frameLink(cover, albumUrl(state.albumId));
    cover.title = state.title + " — " + state.artist;
    const src = coverSrc(a ? Object.assign({}, a, { serverCover: a.serverCover || state.serverCover }) : state, 200);
    const img = cover.querySelector("img");
    if (src && (!img || img.getAttribute("src") !== src)) {
      const i = el("img");
      i.alt = "";
      i.src = src;
      i.onerror = () => i.remove();
      cover.replaceChildren(i);
    } else if (!src) cover.replaceChildren();

    mp.querySelector(".mp-title").textContent = stripFeat(t.title) || state.title;
    mp.querySelector(".mp-title").title = t.title || "";   // titre complet (invités) au survol
    const sub = mp.querySelector(".mp-sub");
    sub.textContent = state.artist;
    sub.title = "Tous les albums de " + state.artist;
    frameLink(sub, "pages/artist.html?name=" + encodeURIComponent(state.artist || ""));

    const playing = !audio.paused;
    const play = mp.querySelector(".mp-play");
    play.innerHTML = playing ? ICON.pause : ICON.play;
    play.setAttribute("aria-label", playing ? "Pause" : "Lecture");
    play.title = waitingGesture ? "Cliquer pour reprendre la lecture" : (playing ? "Pause" : "Lecture");
    mp.classList.toggle("is-waiting", waitingGesture && !playing);

    const starred = !!(a && (a.favorites || []).includes(currentTrackKey()));
    const star = mp.querySelector(".mp-star");
    star.innerHTML = trackIcon(starred);
    star.classList.toggle("is-on", starred);
    star.title = starred ? "Morceau préféré (cliquer pour retirer)" : "Marquer le morceau comme préféré";
    star.setAttribute("aria-label", star.title);
    star.hidden = !a;

    const badge = mp.querySelector(".mp-badge");
    badge.textContent = queue.length || "";
    badge.hidden = !queue.length;
    mp.querySelector(".mp-queue").title = queue.length
      ? "File d'attente : " + queue.length + " album" + (queue.length > 1 ? "s" : "") + " à venir" : "File d'attente";

    renderProgress();
    if (panel && !panel.hidden) renderPanel();
    renderFs();
  }

  function renderProgress() {
    renderFsProgress();
    if (!mp || mp.hidden) return;
    const dur = duration();
    mp.querySelector(".mp-fill").style.width = (dur ? Math.min(100, audio.currentTime / dur * 100) : 0) + "%";
    mp.querySelector(".mp-bar").title = mmss(audio.currentTime) + " / " + mmss(dur);
    mp.querySelector(".mp-cur").textContent = mmss(audio.currentTime);
    mp.querySelector(".mp-dur").textContent = mmss(dur);
  }

  // ---------- Plein écran (P) ----------
  // Grande pochette, morceau en cours, commandes ; fond = pochette floutée.
  // Entrée : P ou le bouton du mini-lecteur. Sortie : Échap, P ou le bouton.

  let fs = null, fsIdleTimer = null;

  function buildFs() {
    fs = el("div", "fs");
    fs.hidden = true;
    fs.tabIndex = -1;
    fs.setAttribute("role", "dialog");
    fs.setAttribute("aria-label", "Lecture en plein écran");
    fs.innerHTML =
      '<div class="fs-bg"></div><div class="fs-veil"></div>' +
      '<div class="fs-top"><span class="fs-logo">conductor.</span><div class="fs-tools">' +
        '<button type="button" class="fs-tool fs-karaoke" title="Karaoké (K)" aria-label="Karaoké" aria-pressed="false">' + ICON.mic + '</button>' +
        '<button type="button" class="fs-tool fs-queue" title="File d\'attente (T)" aria-label="File d\'attente">' + ICON.queue + '</button>' +
        '<button type="button" class="fs-tool fs-exit" title="Quitter le plein écran (Échap)" aria-label="Quitter le plein écran">' + ICON.shrink + '</button>' +
      '</div></div>' +
      '<div class="fs-stage">' +
        '<div class="fs-art"></div>' +
        '<div class="fs-info">' +
          '<p class="fs-pos"></p>' +
          '<h1 class="fs-title"></h1>' +
          '<a class="fs-artist"></a>' +
          '<a class="fs-album"></a>' +
          '<div class="fs-bar" role="slider" aria-label="Position dans le morceau"><div class="fs-fill"></div><div class="fs-knob"></div></div>' +
          '<div class="fs-times"><span class="fs-cur">0:00</span><span class="fs-left"></span></div>' +
          '<div class="fs-ctrls">' +
            '<button type="button" class="fs-btn fs-prev" aria-label="Titre précédent" title="Titre précédent (←)">' + ICON.prev + '</button>' +
            '<button type="button" class="fs-btn fs-play" aria-label="Lecture"></button>' +
            '<button type="button" class="fs-btn fs-next" aria-label="Titre suivant" title="Titre suivant (→)">' + ICON.next + '</button>' +
            '<button type="button" class="fs-btn fs-star"></button>' +
          '</div>' +
          '<div class="fs-upnext"><p class="fs-next-track"></p><p class="fs-next-album"></p></div>' +
        '</div>' +
        '<div class="fs-lyrics" hidden><div class="fs-ly-scroll"></div><p class="fs-ly-src"></p></div>' +
      '</div>' +
      '<p class="fs-hint"><kbd>Espace</kbd> lecture · <kbd>← →</kbd> titres · <kbd>K</kbd> karaoké · <kbd>T</kbd> file · <kbd>Échap</kbd> quitter</p>';
    document.body.appendChild(fs);

    fs.querySelector(".fs-exit").addEventListener("click", () => fsOpen(false));
    fs.querySelector(".fs-karaoke").addEventListener("click", () => setKaraoke(!karaokeOn));
    // Molette dans les paroles : le défilement automatique attend 4 s
    fs.querySelector(".fs-ly-scroll").addEventListener("wheel", () => { lyUserScroll = Date.now(); }, { passive: true });
    fs.querySelector(".fs-queue").addEventListener("click", () => panelOpen(!(panel && !panel.hidden)));
    fs.querySelector(".fs-play").addEventListener("click", toggle);
    fs.querySelector(".fs-prev").addEventListener("click", prev);
    fs.querySelector(".fs-next").addEventListener("click", next);
    fs.querySelector(".fs-star").addEventListener("click", toggleTrackStar);
    // Barre de lecture : cliquer ou glisser pour avancer / reculer (le son suit au relâchement)
    const bar = fs.querySelector(".fs-bar");
    bar.tabIndex = 0;
    const ratioAt = e => { const r = bar.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };
    const showAt = ratio => {
      const dur = duration();
      const pct = ratio * 100 + "%";
      fs.querySelector(".fs-fill").style.width = pct;
      fs.querySelector(".fs-knob").style.left = pct;
      fs.querySelector(".fs-cur").textContent = mmss(ratio * dur);
      fs.querySelector(".fs-left").textContent = dur ? "−" + mmss(dur - ratio * dur) : "";
    };
    bar.addEventListener("pointerdown", e => {
      if (e.button !== 0 || !state) return;
      e.preventDefault();
      fsDrag = ratioAt(e);
      bar.setPointerCapture(e.pointerId);
      bar.classList.add("is-dragging");
      showAt(fsDrag);
    });
    bar.addEventListener("pointermove", e => {
      if (fsDrag == null) return;
      fsDrag = ratioAt(e);
      showAt(fsDrag);
    });
    const endDrag = e => {
      if (fsDrag == null) return;
      const ratio = e && e.type === "pointerup" ? ratioAt(e) : fsDrag;
      fsDrag = null;
      bar.classList.remove("is-dragging");
      if (e && e.type === "pointerup") seek(ratio * duration());
      renderFsProgress();
    };
    bar.addEventListener("pointerup", endDrag);
    bar.addEventListener("pointercancel", endDrag);
    bar.addEventListener("keydown", e => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      e.stopPropagation();   // ← → sur la barre : avance de 5 s (et non titre suivant)
      seek(Math.max(0, Math.min(duration(), (audio.currentTime || 0) + (e.key === "ArrowRight" ? 5 : -5))));
    });
    // Souris immobile 3 s : curseur et aides masqués
    fs.addEventListener("pointermove", wakeFs);
    // La page du cadre (derrière) ne doit pas prendre le clavier au plein écran
    const f = frame();
    if (f) f.addEventListener("focus", () => { if (fsIsOpen()) setTimeout(() => fs.focus(), 0); });
    document.addEventListener("fullscreenchange", () => {
      if (!document.fullscreenElement && fs && !fs.hidden) fsOpen(false);   // Échap du navigateur
    });
  }

  function wakeFs() {
    if (!fs) return;
    fs.classList.remove("is-idle");
    clearTimeout(fsIdleTimer);
    fsIdleTimer = setTimeout(() => fs.classList.add("is-idle"), 3000);
  }

  function fsIsOpen() {
    return !!(fs && !fs.hidden);
  }

  function fsOpen(open) {
    if (!fs) return;
    if (open && !state) return;
    if (open === fsIsOpen()) return;
    fs.hidden = !open;
    document.body.classList.toggle("has-fs", open);
    if (open) {
      renderFs();
      renderKaraoke();
      fs.focus();
      wakeFs();
      const root = document.documentElement;
      if (root.requestFullscreen && !document.fullscreenElement) root.requestFullscreen().catch(() => {});
    } else {
      clearTimeout(fsIdleTimer);
      stopLyricsLoop();
      panelOpen(false);
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
      const f = frame();
      if (f) f.focus();
    }
  }

  function fsLink(a, path) {
    a.href = "#" + path;
    a.onclick = e => { e.preventDefault(); fsOpen(false); navigate(path); };
  }

  function renderFs() {
    if (!fsIsOpen() || !state) return;
    const t = state.tracks[state.index] || {};
    const a = Store.get(state.albumId);
    const src = coverSrc(a ? Object.assign({}, a, { serverCover: a.serverCover || state.serverCover }) : state, 1000);
    const bg = src ? 'url("' + src.replace(/"/g, '\\"') + '")' : "none";
    const art = fs.querySelector(".fs-art");
    if (art.dataset.src !== src) {
      art.dataset.src = src;
      art.style.backgroundImage = bg;
      fs.querySelector(".fs-bg").style.backgroundImage = bg;
    }
    fs.querySelector(".fs-pos").textContent = "titre " + (state.index + 1) + " / " + state.tracks.length;
    fs.querySelector(".fs-title").textContent = stripFeat(t.title) || state.title;
    fs.querySelector(".fs-title").title = t.title || "";
    const artist = fs.querySelector(".fs-artist");
    artist.textContent = state.artist || "";
    fsLink(artist, "pages/artist.html?name=" + encodeURIComponent(state.artist || ""));
    const album = fs.querySelector(".fs-album");
    album.textContent = state.title + (a && a.year ? " · " + a.year : "");
    fsLink(album, albumUrl(state.albumId));

    const playing = !audio.paused;
    const play = fs.querySelector(".fs-play");
    play.innerHTML = playing ? ICON.pause : ICON.play;
    play.title = (playing ? "Pause" : "Lecture") + " (Espace)";
    play.setAttribute("aria-label", playing ? "Pause" : "Lecture");

    const starred = !!(a && (a.favorites || []).includes(currentTrackKey()));
    const star = fs.querySelector(".fs-star");
    star.innerHTML = trackIcon(starred);
    star.classList.toggle("is-on", starred);
    star.title = starred ? "Morceau préféré (cliquer pour retirer)" : "Marquer le morceau comme préféré";
    star.setAttribute("aria-label", star.title);
    star.hidden = !a;

    // En bas : morceau suivant, puis album suivant de la file
    const ni = firstPlayable(state.index + 1, 1);
    const nt = fs.querySelector(".fs-next-track");
    nt.hidden = ni < 0;
    nt.innerHTML = "";
    if (ni > -1) nt.append("next track : ", el("b", "", state.tracks[ni].title));
    const na = fs.querySelector(".fs-next-album");
    const nextAlbum = queue.length ? Store.get(queue[0]) : null;
    na.hidden = !nextAlbum;
    na.innerHTML = "";
    if (nextAlbum) na.append("next album : ", el("b", "", nextAlbum.title + " - " + nextAlbum.artist));
    fs.querySelector(".fs-upnext").hidden = nt.hidden && na.hidden;

    renderFsProgress();
    renderKaraoke();
  }

  // ---------- Karaoké (plein écran, touche K) ----------
  // Paroles synchronisées (js/karaoke.js) : la ligne en cours est mise en avant
  // et reste au milieu ; un clic sur une ligne y amène la lecture.

  const KARAOKE_KEY = "conductor01.fs.karaoke";
  let karaokeOn = read(KARAOKE_KEY, false) === true;
  let lyKey = "";          // morceau dont les paroles sont affichées
  let lyLines = null;      // [{ t, text }] ou null (pas synchronisées)
  let lyNow = -2;          // ligne mise en avant
  let lyRaf = 0;
  let lyUserScroll = 0;

  function setKaraoke(on) {
    karaokeOn = on;
    write(KARAOKE_KEY, on);
    renderKaraoke();
  }

  function stopLyricsLoop() {
    cancelAnimationFrame(lyRaf);
    lyRaf = 0;
  }

  // ---------- Affichage des paroles ----------

  let lyInfo = null;       // morceau affiché : { albumId, artist, album, title, duration, src }
  let lyPlain = null;      // paroles simples connues (pour le calage)
  let sync = null;         // calage en cours : { lines: [{ text, t }], next, pasted }
  let lyEdit = null;       // modification en cours : { lines: [{ t, text }], source, dirty }

  function lyBox() { return fs.querySelector(".fs-ly-scroll"); }

  // Pied du panneau : source + boutons
  function lyFooter(text, buttons) {
    const foot = fs.querySelector(".fs-ly-src");
    foot.replaceChildren(el("span", null, text || ""));
    (buttons || []).forEach(([label, fn, primary]) => {
      const b = el("button", "fs-ly-act" + (primary ? " is-primary" : ""), label);
      b.type = "button";
      b.addEventListener("click", e => { e.stopPropagation(); fn(); fs.focus(); });
      foot.appendChild(b);
    });
  }

  function lyricsMessage(text, buttons) {
    lyBox().replaceChildren(el("p", "fs-ly-empty", text));
    lyFooter("", buttons);
  }

  function showSynced(lines, source) {
    lyLines = lines;
    lyNow = -2;
    lyBox().replaceChildren(...lines.map((l, i) => {
      const p = el("p", "fs-ly-line" + (l.text ? "" : " is-gap"), l.text || "♪");
      p.addEventListener("click", () => { seek(l.t); lyUserScroll = 0; });
      p.dataset.i = i;
      return p;
    }));
    lyFooter("paroles : " + source, [
      ["modifier", () => startEdit(lines, source)],
      ["recaler", () => startSync(lines.filter(l => l.text).map(l => l.text).join("\n"))],
      // coller : la zone montre les paroles avec leurs horodatages ([00:12.40]…), gardés si on n'y touche pas
      ["coller", () => startPaste(Karaoke.toLrc(lines).replace(/^\[(ar|al|ti|by|length|offset):[^\]]*\]\s*\n/gim, "").trim())],
      ["Lyricsify ↗", openLyricsify],
      ["réessayer", retryLyrics]
    ]);
    lyBox().scrollTop = 0;
    startLyricsLoop();
  }

  function showPlain(text, source, retry) {
    lyBox().replaceChildren(...text.replace(/\r/g, "").split("\n").map(line =>
      el("p", "fs-ly-line is-plain" + (line.trim() ? "" : " is-gap"), line.trim() || " ")));
    lyFooter("paroles non synchronisées · " + source, [
      ...(retry ? [["réessayer LRCLIB", retryLyrics, true]] : []),
      ["caler les paroles", () => startSync(text), !retry],
      ["coller", () => startPaste(text)],
      ["Lyricsify ↗", openLyricsify],
      ...(retry ? [] : [["réessayer", retryLyrics]])
    ]);
    lyBox().scrollTop = 0;
  }

  function renderKaraoke() {
    if (!fs) return;
    const on = karaokeOn && fsIsOpen() && !!state;
    fs.classList.toggle("is-karaoke", on);
    const btn = fs.querySelector(".fs-karaoke");
    btn.classList.toggle("is-on", karaokeOn);
    btn.setAttribute("aria-pressed", String(karaokeOn));
    fs.querySelector(".fs-lyrics").hidden = !on;
    if (!on) { stopLyricsLoop(); return; }

    const t = state.tracks[state.index] || {};
    const key = state.albumId + "|" + state.index + "|" + (t.title || "");
    if (key === lyKey) { if (lyEdit) startEditLoop(); else if (!sync) startLyricsLoop(); return; }
    // Morceau fini pendant le calage : ce qui est calé est enregistré
    if (sync && sync.next > 0) { finishSync(); return; }
    // Morceau fini pendant une modification : les changements sont enregistrés
    if (lyEdit) { if (lyEdit.dirty) { saveEdit(); return; } endEdit(); }
    lyKey = key;
    lyLines = null;
    lyPlain = null;
    lyNow = -2;
    sync = null;
    fs.classList.remove("is-syncing");
    stopLyricsLoop();
    lyricsMessage("Recherche des paroles…");
    if (typeof Karaoke === "undefined") { lyricsMessage("Paroles indisponibles."); return; }
    const a = Store.get(state.albumId);
    lyInfo = {
      albumId: state.albumId, artist: state.artist, album: (a && a.title) || state.title,
      title: t.title, duration: t.duration || duration(), src: t.src
    };
    lyOffline = false;
    Karaoke.find(lyInfo).then(res => {
      if (key !== lyKey || sync) return;   // morceau changé, ou calage commencé entre-temps
      lyPlain = res && res.plain || null;
      if (res && res.lines && res.lines.length) showSynced(res.lines, res.source);
      else if (res && res.offline) {
        // LRCLIB n'a pas répondu : on le dit, « réessayer », et nouvel essai tout seul au retour d'internet
        lyOffline = true;
        if (res.plain) showPlain(res.plain, res.source + " · LRCLIB injoignable", true);
        else lyricsMessage("LRCLIB injoignable (connexion ?) : les paroles n'ont pas pu être cherchées.", [["réessayer", retryLyrics, true], ["coller des paroles", startPaste], ["Lyricsify ↗", openLyricsify]]);
      }
      else if (res && res.plain) showPlain(res.plain, res.source);
      else if (res && res.instrumental) lyricsMessage("Instrumental ♪", [["coller des paroles", startPaste], ["Lyricsify ↗", openLyricsify], ["réessayer", retryLyrics]]);
      else lyricsMessage("Pas de paroles trouvées pour ce morceau.", [["coller des paroles", startPaste, true], ["Lyricsify ↗", openLyricsify], ["réessayer", retryLyrics]]);
    }).catch(() => {
      if (key !== lyKey) return;
      lyOffline = true;
      lyricsMessage("Paroles indisponibles (hors ligne ?).", [["réessayer", retryLyrics, true], ["coller des paroles", startPaste], ["Lyricsify ↗", openLyricsify]]);
    });
  }

  // Relancer la recherche des paroles du morceau en cours (après une coupure)
  let lyOffline = false;
  function retryLyrics() {
    if (lyInfo && typeof Karaoke !== "undefined" && Karaoke.forget) Karaoke.forget(lyInfo);
    lyKey = "";
    renderKaraoke();
  }
  // Internet revenu : nouvel essai tout seul si la dernière recherche avait échoué
  window.addEventListener("online", () => { if (lyOffline && !sync && !lyEdit) setTimeout(retryLyrics, 1500); });

  // ---------- Calage à la main ----------
  // Les paroles défilent ; on appuie sur Entrée au moment où chaque ligne
  // commence. Le résultat est enregistré (datastorage/lyrics-synced/) : le
  // karaoké s'en sert ensuite pour toujours.

  function startPaste(empty) {
    stopLyricsLoop();
    lyLines = null;
    const area = el("textarea", "fs-ly-paste");
    area.placeholder = "Collez les paroles ici, une ligne par ligne chantée…\n\nContenu d'un fichier .lrc ([00:12.40]…) : les temps sont repris tels quels, sans calage.\n\nMorceau sans paroles : écrivez [Instrumental].";
    area.value = typeof empty === "string" ? empty : (lyPlain || "");
    lyBox().replaceChildren(area);
    // Texte avec horodatages (.lrc) : bouton « utiliser », sinon « caler »
    const footer = () => {
      const timed = isLrc(area.value);
      // « [Instrumental] » (ou « Instrumental », « ♪ ») seul : le morceau est marqué instrumental
      if (Karaoke.isInstrumentalText(area.value)) {
        lyFooter("morceau instrumental", [
          ["marquer instrumental", async () => { const info = lyInfo; await Karaoke.saveInstrumental(info).catch(() => false); lyKey = ""; renderKaraoke(); }, true],
          ["annuler", () => { lyKey = ""; renderKaraoke(); }]
        ]);
        return;
      }
      lyFooter(timed ? "paroles synchronisées (.lrc) reconnues" : "coller les paroles du morceau", [
        timed ? ["utiliser ces paroles", () => importSynced(area.value), true]
              : ["caler ces paroles", () => { if (area.value.trim()) startSync(area.value, true); }, true],
        ["annuler", () => { lyKey = ""; renderKaraoke(); }]
      ]);
    };
    let wasTimed = null;
    const kind = () => Karaoke.isInstrumentalText(area.value) ? "instr" : isLrc(area.value);
    area.addEventListener("input", () => { const t = kind(); if (t !== wasTimed) { wasTimed = t; footer(); } });
    wasTimed = kind();
    footer();
    setTimeout(() => area.focus(), 0);
  }

  // ---------- Paroles .lrc collées ou importées : utilisées telles quelles ----------

  const LRC_TIME = /^\s*\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/m;
  function isLrc(text) {
    const lines = LRC_TIME.test(text || "") && Karaoke.parseLrc(text);
    return !!(lines && lines.some(l => l.text));
  }

  async function importSynced(text) {
    const lines = Karaoke.parseLrc(text);
    if (!lines || !lines.some(l => l.text)) { lyricsMessage("Aucun horodatage reconnu dans ce fichier.", [["coller des paroles", startPaste], ["Lyricsify ↗", openLyricsify], ["réessayer", retryLyrics]]); return; }
    const info = lyInfo;
    stopLyricsLoop();
    const saved = await Karaoke.saveManual(info, lines, "fichier .lrc importé").catch(() => false);
    // Paroles simples de la page album : mises à jour si elles ne sont pas écrites à la main
    if (saved && typeof Disk !== "undefined" && Disk.readLyrics && info.albumId) {
      const data = Object.assign({}, (await Disk.readLyrics(info.albumId).catch(() => null)) || {});
      const k = Karaoke.key(info.title);
      if (!data[k] || !data[k].edited) {
        data[k] = { text: lines.map(l => l.text).filter(Boolean).join("\n"), source: "fichier .lrc" };
        Disk.writeLyrics(info.albumId, data);
      }
    }
    lyKey = "";
    renderKaraoke();
    if (!saved) setTimeout(() => {
      const foot = fs.querySelector(".fs-ly-src span");
      if (foot) foot.textContent += " · non enregistrées sur le disque (dossier datastorage non autorisé)";
    }, 300);
  }

  // Lyricsify : pas d'API (et sa recherche est protégée) → recherche web limitée au site,
  // dans un nouvel onglet ; le contenu du .lrc se colle ensuite avec « coller » (temps repris tels quels)
  function openLyricsify() {
    if (!lyInfo) return;
    const q = "site:lyricsify.com " + Karaoke.mainArtist(lyInfo.artist) + " " + Karaoke.cleanTitle(lyInfo.title);
    window.open("https://duckduckgo.com/?q=" + encodeURIComponent(q), "_blank", "noopener");
  }

  function pickLrc() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".lrc,.txt,text/plain";
    input.addEventListener("change", async () => {
      const file = input.files && input.files[0];
      if (!file || !state) return;
      const text = await file.text().catch(() => "");
      if (isLrc(text)) importSynced(text);
      else {   // fichier sans horodatage : paroles simples, à caler
        startPaste(text);
      }
    });
    input.click();
  }

  function startSync(text, pasted) {
    const lines = text.replace(/\r/g, "").split("\n").map(l => l.trim()).filter(l => l && !/^\[[^\]]*\]$/.test(l));
    if (!lines.length) return;
    stopLyricsLoop();
    lyLines = null;
    sync = { lines: lines.map(text => ({ text, t: null })), next: 0, pasted: !!pasted, text };
    fs.classList.add("is-syncing");
    lyBox().replaceChildren(...sync.lines.map(l => el("p", "fs-ly-line is-sync", l.text)));
    renderSync();
    seek(0);
    if (audio.paused) toggle();
    fs.focus();
  }

  function renderSync() {
    const box = lyBox();
    [...box.children].forEach((p, n) => {
      p.classList.toggle("is-past", n < sync.next);
      p.classList.toggle("is-next", n === sync.next);
    });
    const cur = box.children[Math.min(sync.next, box.children.length - 1)];
    if (cur) box.scrollTo({ top: cur.offsetTop - box.clientHeight * 0.4 + cur.offsetHeight / 2, behavior: "smooth" });
    lyFooter("calage : " + sync.next + " / " + sync.lines.length + " · Entrée au début de chaque ligne · ⌫ annuler la dernière · Échap abandonner", [
      ["terminer", finishSync, true],
      ["abandonner", cancelSync]
    ]);
  }

  // Entrée : la ligne suivante commence maintenant (petit retard de réaction retiré)
  function syncTap() {
    if (!sync || sync.next >= sync.lines.length) return;
    const prevT = sync.next ? sync.lines[sync.next - 1].t : 0;
    sync.lines[sync.next].t = Math.max(prevT, (audio.currentTime || 0) - 0.15);
    sync.next++;
    if (sync.next >= sync.lines.length) { finishSync(); return; }
    renderSync();
  }

  // Retour arrière : annule la dernière ligne et revient un peu avant
  function syncUndo() {
    if (!sync || !sync.next) return;
    sync.next--;
    sync.lines[sync.next].t = null;
    const back = sync.next ? sync.lines[sync.next - 1].t : 0;
    seek(Math.max(0, back - 1));
    renderSync();
  }

  function cancelSync() {
    sync = null;
    fs.classList.remove("is-syncing");
    lyKey = "";
    renderKaraoke();
  }

  async function finishSync() {
    if (!sync) return;
    const done = sync.lines.filter(l => l.t != null).map(l => ({ t: l.t, text: l.text }));
    const info = lyInfo, pasted = sync.pasted, text = sync.text;
    if (!done.length) { cancelSync(); return; }
    sync = null;
    fs.classList.remove("is-syncing");
    const saved = await Karaoke.saveManual(info, done).catch(() => false);
    // Paroles collées : gardées aussi pour la page album (« vous »)
    if (pasted && typeof Disk !== "undefined" && Disk.readLyrics && info.albumId) {
      const data = Object.assign({}, (await Disk.readLyrics(info.albumId).catch(() => null)) || {});
      data[Karaoke.key(info.title)] = { text: text.trim(), source: "vous", edited: true };
      Disk.writeLyrics(info.albumId, data);
    }
    lyKey = "";
    renderKaraoke();
    if (!saved) setTimeout(() => {
      const foot = fs.querySelector(".fs-ly-src span");
      if (foot) foot.textContent += " · non enregistrées sur le disque (dossier datastorage non autorisé)";
    }, 300);
  }

  // ---------- Modifier des paroles synchronisées ----------
  // Une ligne par rangée : horodatage (clic = écouter), ±0,1 s, « maintenant »,
  // texte modifiable, insérer / supprimer. Les horodatages restent en place.

  const fmtStamp = t => {
    const m = Math.floor(t / 60), sec = t - m * 60;
    return String(m).padStart(2, "0") + ":" + sec.toFixed(2).padStart(5, "0");
  };

  function startEdit(lines, source) {
    stopLyricsLoop();
    lyLines = null;
    lyEdit = { lines: lines.map(l => ({ t: l.t, text: l.text || "" })), source, dirty: false };
    fs.classList.add("is-editing");
    renderEdit();
    startEditLoop();
  }

  function editIcon(label, title, fn, cls) {
    const b = el("button", "fs-ed-btn" + (cls ? " " + cls : ""), label);
    b.type = "button";
    b.title = title;
    b.addEventListener("click", e => { e.stopPropagation(); fn(); });
    return b;
  }

  function editChanged() { lyEdit.dirty = true; editFooter(); }

  function editFocus(i) {
    const input = lyBox().querySelectorAll(".fs-ed-text")[i];
    if (input) { input.focus(); input.scrollIntoView({ block: "nearest" }); }
  }

  function renderEdit(focusIndex) {
    const box = lyBox();
    const keep = box.scrollTop;
    const list = el("div", "fs-ed");
    const shift = el("div", "fs-ed-shift");
    shift.append(el("span", null, "tout décaler"),
      editIcon("−0,5 s", "Toutes les lignes 0,5 s plus tôt", () => shiftAll(-0.5)),
      editIcon("−0,1 s", "Toutes les lignes 0,1 s plus tôt", () => shiftAll(-0.1)),
      editIcon("+0,1 s", "Toutes les lignes 0,1 s plus tard", () => shiftAll(0.1)),
      editIcon("+0,5 s", "Toutes les lignes 0,5 s plus tard", () => shiftAll(0.5)));
    list.appendChild(shift);
    lyEdit.lines.forEach((l, i) => {
      const row = el("div", "fs-ed-row");
      row.dataset.i = i;
      const time = editIcon(fmtStamp(l.t), "Écouter à partir d'ici", () => { seek(l.t); if (audio.paused) toggle(); }, "fs-ed-time");
      const input = el("input", "fs-ed-text");
      input.type = "text";
      input.value = l.text;
      input.placeholder = "♪ (pause instrumentale)";
      input.spellcheck = false;
      input.addEventListener("input", () => { l.text = input.value; editChanged(); });
      input.addEventListener("keydown", e => {
        if (e.key === "Enter") { e.preventDefault(); editFocus(i + 1); }
        else if (e.key === "ArrowDown") { e.preventDefault(); editFocus(i + 1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); editFocus(i - 1); }
        else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancelEdit(); }
      });
      row.append(time,
        editIcon("−", "0,1 s plus tôt", () => nudge(i, -0.1)),
        editIcon("+", "0,1 s plus tard", () => nudge(i, 0.1)),
        editIcon("⏱", "Commence maintenant (position de lecture)", () => nudge(i, null)),
        input,
        editIcon("↵", "Insérer une ligne en dessous", () => insertAfter(i)),
        editIcon("×", "Supprimer la ligne", () => removeLine(i), "is-del"));
      list.appendChild(row);
    });
    box.replaceChildren(list);
    box.scrollTop = keep;
    lyNow = -2;
    editFooter();
    if (focusIndex != null) editFocus(focusIndex);
  }

  function editFooter() {
    lyFooter("modifier les paroles" + (lyEdit.dirty ? " · modifiées" : ""), [
      ["enregistrer", saveEdit, true],
      ["annuler", cancelEdit]
    ]);
  }

  // Une ligne garde sa place entre ses voisines
  function nudge(i, delta) {
    const L = lyEdit.lines;
    const lo = i ? L[i - 1].t : 0;
    const hi = i < L.length - 1 ? L[i + 1].t : Math.max(duration() || 0, L[i].t + 1);
    const t = delta == null ? (audio.currentTime || 0) : L[i].t + delta;
    L[i].t = Math.round(Math.max(lo, Math.min(hi, Math.max(0, t))) * 100) / 100;
    lyEdit.dirty = true;
    renderEdit();
  }

  function shiftAll(delta) {
    lyEdit.lines.forEach(l => { l.t = Math.round(Math.max(0, l.t + delta) * 100) / 100; });
    lyEdit.dirty = true;
    renderEdit();
  }

  function insertAfter(i) {
    const L = lyEdit.lines;
    const next = L[i + 1];
    const t = next ? (L[i].t + next.t) / 2 : L[i].t + 2;
    L.splice(i + 1, 0, { t: Math.round(t * 100) / 100, text: "" });
    lyEdit.dirty = true;
    renderEdit(i + 1);
  }

  function removeLine(i) {
    if (lyEdit.lines.length <= 1) return;
    lyEdit.lines.splice(i, 1);
    lyEdit.dirty = true;
    renderEdit();
  }

  let edRaf = 0;
  function startEditLoop() {
    if (edRaf || !lyEdit) return;
    const tick = () => {
      edRaf = 0;
      if (!lyEdit || !fsIsOpen() || !karaokeOn) return;
      const i = Karaoke.lineAt(lyEdit.lines, (audio.currentTime || 0) + 0.2);
      if (i !== lyNow) {
        lyNow = i;
        lyBox().querySelectorAll(".fs-ed-row").forEach((r, n) => r.classList.toggle("is-now", n === i));
      }
      edRaf = requestAnimationFrame(tick);
    };
    edRaf = requestAnimationFrame(tick);
  }

  function endEdit() {
    cancelAnimationFrame(edRaf);
    edRaf = 0;
    lyEdit = null;
    fs.classList.remove("is-editing");
  }

  function cancelEdit() {
    endEdit();
    lyKey = "";
    renderKaraoke();
  }

  async function saveEdit() {
    if (!lyEdit) return;
    const lines = lyEdit.lines.map(l => ({ t: l.t, text: l.text.trim() })).sort((a, b) => a.t - b.t);
    const info = lyInfo;
    endEdit();
    const saved = await Karaoke.saveManual(info, lines, "modifiées à la main").catch(() => false);
    // Paroles simples de la page album trouvées en ligne : mises à jour aussi (pas celles écrites à la main)
    if (saved && typeof Disk !== "undefined" && Disk.readLyrics && info.albumId) {
      const data = Object.assign({}, (await Disk.readLyrics(info.albumId).catch(() => null)) || {});
      const k = Karaoke.key(info.title);
      if (data[k] && !data[k].edited) {
        data[k] = { text: lines.map(l => l.text).filter(Boolean).join("\n"), source: data[k].source };
        Disk.writeLyrics(info.albumId, data);
      }
    }
    lyKey = "";
    renderKaraoke();
    if (!saved) setTimeout(() => {
      const foot = fs.querySelector(".fs-ly-src span");
      if (foot) foot.textContent += " · non enregistrées sur le disque (dossier datastorage non autorisé)";
    }, 300);
  }

  function startLyricsLoop() {
    if (lyRaf || !lyLines) return;
    const tick = () => {
      lyRaf = 0;
      if (!lyLines || !fsIsOpen() || !karaokeOn) return;
      // Léger temps d'avance : la ligne s'allume au moment où elle est chantée
      const i = Karaoke.lineAt(lyLines, (audio.currentTime || 0) + 0.2);
      if (i !== lyNow) {
        lyNow = i;
        const box = fs.querySelector(".fs-ly-scroll");
        box.querySelectorAll(".fs-ly-line").forEach((p, n) => {
          p.classList.toggle("is-now", n === i);
          p.classList.toggle("is-past", n < i);
        });
        const cur = box.children[Math.max(0, i)];
        if (cur && Date.now() - lyUserScroll > 4000) {
          box.scrollTo({ top: cur.offsetTop - box.clientHeight * 0.4 + cur.offsetHeight / 2, behavior: "smooth" });
        }
      }
      lyRaf = requestAnimationFrame(tick);
    };
    lyRaf = requestAnimationFrame(tick);
  }

  var fsDrag = null;   // barre du plein écran en cours de glissement (0 → 1)
  function renderFsProgress() {
    if (!fsIsOpen() || fsDrag != null) return;
    const dur = duration();
    const cur = audio.currentTime || 0;
    const pct = (dur ? Math.min(100, cur / dur * 100) : 0) + "%";
    fs.querySelector(".fs-fill").style.width = pct;
    fs.querySelector(".fs-knob").style.left = pct;
    fs.querySelector(".fs-cur").textContent = mmss(cur);
    fs.querySelector(".fs-left").textContent = dur ? "−" + mmss(dur - cur) : "";
  }

  // ---------- Panneau « file d'attente » ----------

  function buildPanel() {
    panel = el("div", "mq");
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "File d'attente");
    panel.innerHTML =
      '<div class="mq-head"><span class="mq-title">File d\'attente</span>' +
      '<div class="mq-actions"><button type="button" class="mq-copy" title="Copier la file d\'attente (1. [[Artiste]] - [[Album]])" aria-label="Copier la file d\'attente">' +
      '<svg class="icon-copy" viewBox="0 0 20 20" aria-hidden="true"><rect x="6.5" y="6.5" width="10" height="10" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M13.5 4.5v-.7a1.8 1.8 0 0 0-1.8-1.8H5.3a1.8 1.8 0 0 0-1.8 1.8v6.4a1.8 1.8 0 0 0 1.8 1.8h.7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>' +
      '<svg class="icon-done" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '</button><button type="button" class="mq-clear">Vider</button></div></div>' +
      '<p class="mq-sum"></p><div class="mq-list"></div>';
    panel.querySelector(".mq-clear").addEventListener("click", clearQueue);
    panel.querySelector(".mq-copy").addEventListener("click", copyQueue);
    document.body.appendChild(panel);
    document.addEventListener("pointerdown", e => {
      if (!panel.hidden && !panel.contains(e.target) && !mp.querySelector(".mp-queue").contains(e.target) &&
        !(fs && fs.querySelector(".fs-queue").contains(e.target))) panelOpen(false);
    });
  }

  function panelOpen(open) {
    if (!panel) return;
    panel.hidden = !open;
    if (mp) mp.querySelector(".mp-queue").classList.toggle("is-on", open);
    if (open) renderPanel();
  }

  function row(a, opts) {
    const r = el("div", "mq-item" + (opts.current ? " is-current" : ""));
    if (!opts.current) {
      r.draggable = true;
      r.dataset.index = opts.index;
      r.appendChild(el("span", "mq-grip", "⋮⋮"));
    } else {
      r.appendChild(el("span", "mq-grip mq-eq"));
    }
    const img = el("span", "mq-thumb");
    const src = coverSrc(a, 100);
    if (src) { const i = el("img"); i.src = src; i.alt = ""; i.onerror = () => i.remove(); img.appendChild(i); }
    const text = el("a", "mq-text");
    frameLink(text, albumUrl(a.id || a.albumId));
    text.append(el("span", "mq-name", a.title), el("span", "mq-art", a.artist));
    r.append(img, text, el("span", "mq-dur", opts.time));
    if (!opts.current) {
      const x = el("button", "mq-x", "×");
      x.type = "button";
      x.title = "Retirer de la file";
      x.setAttribute("aria-label", "Retirer " + a.title + " de la file");
      x.addEventListener("click", () => removeFromQueue(a.id, opts.index));
      r.appendChild(x);
    }
    return r;
  }

  // Copier la file : l'album en cours puis la suite, au format du journal
  function copyQueue() {
    const ids = (state ? [state.albumId] : []).concat(queue);
    const lines = ids.map(id => Store.get(id)).filter(Boolean)
      .map((a, i) => (i + 1) + ". [[" + a.artist + "]] - [[" + a.title + "]]");
    if (!lines.length) return;
    const btn = panel.querySelector(".mq-copy");
    const done = () => {
      btn.classList.add("is-done");
      setTimeout(() => btn.classList.remove("is-done"), 1500);
      shellFlash("File d'attente copiée : " + lines.length + " album" + (lines.length > 1 ? "s" : ""));
    };
    navigator.clipboard.writeText(lines.join("\n")).then(done, () => shellFlash("Copie impossible"));
  }

  let dragFrom = -1;

  // Heure de fin : « 21h40 » (dans secondes)
  const endAt = sec => { const d = new Date(Date.now() + sec * 1000); return d.getHours() + "h" + String(d.getMinutes()).padStart(2, "0"); };
  function renderPanel() {
    const list = panel.querySelector(".mq-list");
    const items = [];
    let remaining = 0, total = 0;

    if (state) {
      const curLen = state.tracks.reduce((s, t) => s + (t.duration || 0), 0);
      const done = state.tracks.slice(0, state.index).reduce((s, t) => s + (t.duration || 0), 0) + (audio.currentTime || 0);
      const left = Math.max(0, curLen - done);
      total += curLen;
      remaining += left;
      // « En cours (6/11) » : morceau en cours / nombre de morceaux
      items.push(el("p", "mq-label", "En cours (" + (state.index + 1) + "/" + state.tracks.length + ")"));
      items.push(row(Store.get(state.albumId) || state, { current: true, time: "reste " + hm(left) }));
    }

    items.push(el("p", "mq-label", "Suite"));
    const albums = queue.map((id, i) => ({ a: Store.get(id), i })).filter(x => x.a);
    if (!albums.length) {
      items.push(el("p", "mq-empty", "Ajoutez des albums avec « + file d'attente » sur leur page."));
    }
    albums.forEach(({ a, i }) => {
      const len = albumLength(a);
      total += len;
      remaining += len;
      items.push(row(a, { index: i, time: len ? hm(len) : "" }));
    });

    list.replaceChildren(...items);
    panel.querySelector(".mq-sum").textContent = "Total " + hm(total) + " · restant " + hm(remaining) + (remaining ? " · fin vers " + endAt(remaining) : "");
    panel.querySelector(".mq-clear").hidden = !albums.length;
    panel.querySelector(".mq-copy").hidden = !state && !albums.length;

    // Glisser-déposer pour réordonner
    list.querySelectorAll(".mq-item[draggable]").forEach(r => {
      r.addEventListener("dragstart", e => {
        dragFrom = Number(r.dataset.index);
        r.classList.add("is-dragging");
        e.dataTransfer.effectAllowed = "move";
        try { e.dataTransfer.setData("text/plain", String(dragFrom)); } catch (err) {}
      });
      r.addEventListener("dragend", () => r.classList.remove("is-dragging"));
      r.addEventListener("dragover", e => { e.preventDefault(); r.classList.add("is-over"); });
      r.addEventListener("dragleave", () => r.classList.remove("is-over"));
      r.addEventListener("drop", e => {
        e.preventDefault();
        r.classList.remove("is-over");
        moveInQueue(dragFrom, Number(r.dataset.index));
      });
    });
  }

  document.addEventListener("playback:change", render);
  document.addEventListener("albums:changed", () => { if (mp && !mp.hidden) render(); });
  window.addEventListener("storage", e => { if (e.key === "conductor01.albums" && mp && !mp.hidden) render(); });
  // T : file d'attente ouverte / fermée · Q : fermer le mini-lecteur
  function togglePanel() {
    if (state) panelOpen(!(panel && !panel.hidden));
  }
  function closeMini() {
    if (!state) return;
    panelOpen(false);
    fsOpen(false);
    close();
  }
  // Mêmes touches quand le focus est dans l'enveloppe (après un clic sur le mini-lecteur)
  const ALT_PAGES = { b: "pages/bacs.html", i: "pages/insights.html", j: "pages/journal.html", u: "pages/nextup.html", a: "pages/library.html",
    c: "pages/complete.html", m: "pages/manuals.html", h: "pages/journal.html#historique", g: "index.html",
    t: "pages/journal.html?note=today" };
  document.addEventListener("keydown", e => {
    const t = e.target;
    if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))) return;
    // Alt + I / J / U / A : insights, journal, next up, audio-files
    // Alt + R : fenêtre « Télécommande » (js/remote-link.js)
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.key.toLowerCase() === "r" && window.RemotePanel) {
      e.preventDefault();
      fsOpen(false);
      RemotePanel.open();
      return;
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && ALT_PAGES[e.key.toLowerCase()] && !sync) {
      e.preventDefault();
      const dest = ALT_PAGES[e.key.toLowerCase()];
      fsOpen(false);
      if (!framePage.path.startsWith(dest.split("#")[0]) || /[#?]/.test(dest)) navigate(dest);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Maj + W : le bilan de l'année (wrapped)
    // Maj + A : synchro PC ↔ A12 ; Maj + P : publier le profil ; Maj + Z : archive .zip
    if (e.shiftKey && e.key.toLowerCase() === "p" && !sync) {
      e.preventDefault();
      COMMANDS.profilePublishNow();
      return;
    }
    if (e.shiftKey && e.key.toLowerCase() === "r" && !sync) {
      e.preventDefault();
      COMMANDS.sessionRecap();
      return;
    }
    if (e.shiftKey && e.key.toLowerCase() === "a" && !sync) {
      e.preventDefault();
      COMMANDS.phoneSyncNow();
      return;
    }
    if (e.shiftKey && e.key.toLowerCase() === "z" && !sync) {
      e.preventDefault();
      if (typeof Archive !== "undefined") Archive.run();
      return;
    }
    if (e.shiftKey && e.key.toLowerCase() === "w" && !sync) {
      e.preventDefault();
      fsOpen(false);
      if (!framePage.path.startsWith("pages/wrapped.html")) navigate("pages/wrapped.html");
      return;
    }
    if (e.shiftKey && e.key.toLowerCase() === "f" && framePage.albumId) { e.preventDefault(); shellAlbumFav(); return; }
    if (e.shiftKey && e.key === "Delete") {
      e.preventDefault();
      if (queue.length) { clearQueue(); shellFlash("File d'attente vidée"); } else shellFlash("La file d'attente est déjà vide");
      return;
    }
    if (e.shiftKey) return;
    const k = e.key.toLowerCase();
    if (k === "l" && state && !sync) { e.preventDefault(); starWithFlash(); return; }
    if (k === "c" && state && !sync) { e.preventDefault(); shellCopy(); return; }
    if (k === "t") { e.preventDefault(); togglePanel(); }
    else if (k === "q") { e.preventDefault(); closeMini(); }
    else if (k === "p") { e.preventDefault(); fsOpen(!fsIsOpen()); }
    else if (k === "o" && state && !sync) {
      // O : page de l'album en cours (quitte le plein écran)
      e.preventDefault();
      fsOpen(false);
      if (framePage.albumId !== state.albumId) navigate(albumUrl(state.albumId));
    }
    else if (fsIsOpen() && lyEdit && fs.classList.contains("is-karaoke")) {
      // Modification des paroles : Échap = annuler, Espace = lecture / pause
      if (e.key === "Escape") { e.preventDefault(); cancelEdit(); }
      else if (e.code === "Space") { if (/^(button|a)$/i.test(t.tagName)) return; e.preventDefault(); if (!e.repeat) toggle(); }
    }
    else if (fsIsOpen() && sync) {
      // Calage des paroles : Entrée = la ligne commence, ⌫ = annuler, Échap = abandonner
      if (e.key === "Enter") { if (/^(button|a)$/i.test(t.tagName)) return; e.preventDefault(); syncTap(); }
      else if (e.key === "Backspace") { e.preventDefault(); syncUndo(); }
      else if (e.key === "Escape") { e.preventDefault(); cancelSync(); }
      else if (e.code === "Space") { e.preventDefault(); if (!e.repeat) toggle(); }
    }
    else if (fsIsOpen()) {
      // Plein écran : le focus est ici, pas dans la page du cadre
      if (e.key === "Escape") { e.preventDefault(); if (panel && !panel.hidden) panelOpen(false); else fsOpen(false); }
      else if (e.code === "Space") { if (/^(button|a)$/i.test(t.tagName)) return; e.preventDefault(); if (!e.repeat) toggle(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
      else if (e.key.toLowerCase() === "k") { e.preventDefault(); setKaraoke(!karaokeOn); }
    }
  });

  document.addEventListener("DOMContentLoaded", () => { build(); render(); });

  // Après un clic sur le mini-lecteur, le clavier revient à la page (raccourcis)
  let refocusAt = 0;
  document.addEventListener("click", e => {
    if (fsIsOpen()) return;   // plein écran : le clavier reste ici
    // Fenêtre de l'enveloppe (Écouter dehors, Sauvegarde Drive, Télécommande…) ou champ de saisie : le clavier y reste
    if (e.target && e.target.closest && e.target.closest("dialog[open], input, textarea, select, [contenteditable]")) return;
    const f = frame();
    if (f) setTimeout(() => { refocusAt = Date.now(); try { f.contentWindow.focus(); } catch (e) {} }, 0);
  });

  // Clic dans la page (le cadre prend le focus) : la file d'attente se ferme.
  // (en plus du message « frame-click » envoyé par la page)
  window.addEventListener("blur", () => {
    if (Date.now() - refocusAt < 300) return;   // focus rendu à la page par le code ci-dessus
    setTimeout(() => { if (document.activeElement === frame()) panelOpen(false); }, 0);
  });

  window.Playback = {
    audio,
    playAlbum, toggle, next, prev, seek, duration, close,
    openAlbum: id => navigate(albumUrl(id)),
    // Album interrompu dont la progression est gardée (id), ou null
    parked: () => parked && Date.now() < parked.until ? parked.snap.albumId : null,
    addToQueue, playNext, removeFromQueue, moveInQueue, clearQueue, playId, resume, handoffSnapshot, playTrack,
    queue: () => queue.slice(),
    inQueue: id => queue.includes(id),
    state: () => state,
    star: () => toggleTrackStar(),
    starred: () => {
      const a = state && Store.get(state.albumId);
      return !!a && (a.favorites || []).includes(currentTrackKey());
    },
    isAlbum: id => !!state && state.albumId === id,
    index: () => (state ? state.index : -1),
    sleep: v => setSleep(v),          // 15 / 30 / 45 / 60 (minutes), "album", 0 = désactiver
    sleepState: () => sleepState(),
    activeTab: () => isActiveTab()   // l'onglet que pilote la télécommande (plusieurs onglets ouverts)
  };

  // =====================================================================
  // Relais dans une page du cadre : même API, commandes envoyées au moteur
  // =====================================================================

  function frameRelay() {
    let mirror = { state: null, queue: [], time: { currentTime: 0, duration: 0, paused: true, seeking: false } };

    function cmd(name) {
      const args = Array.prototype.slice.call(arguments, 1);
      parent.postMessage({ conductor: true, type: "cmd", name, args }, "*");
    }

    // Faux élément audio : les pages lisent currentTime / paused et écoutent
    // timeupdate, play, pause, loadedmetadata comme avant.
    const audio = new EventTarget();
    let vol = 1, muted = false;
    Object.defineProperties(audio, {
      currentTime: { get: () => mirror.time.currentTime },
      duration: { get: () => mirror.time.duration || NaN },
      paused: { get: () => mirror.time.paused },
      seeking: { get: () => mirror.time.seeking },
      volume: { get: () => vol, set: v => { vol = v; cmd("volume", vol, muted); } },
      muted: { get: () => muted, set: m => { muted = !!m; cmd("volume", vol, muted); } }
    });

    window.addEventListener("message", e => {
      if (e.source !== parent || !e.data || !e.data.conductor) return;
      const d = e.data;
      if (d.type === "state") {
        const wasPaused = mirror.time.paused;
        mirror = { state: d.state, queue: d.queue || [], time: d.time };
        if (wasPaused !== d.time.paused) audio.dispatchEvent(new Event(d.time.paused ? "pause" : "play"));
        audio.dispatchEvent(new Event("timeupdate"));
        document.dispatchEvent(new CustomEvent("playback:change"));
      } else if (d.type === "time") {
        const wasPaused = mirror.time.paused;
        mirror.time = d.time;
        if (wasPaused !== d.time.paused) {
          audio.dispatchEvent(new Event(d.time.paused ? "pause" : "play"));
          document.dispatchEvent(new CustomEvent("playback:change"));
        }
        audio.dispatchEvent(new Event(d.event || "timeupdate"));
      } else if (d.type === "mini") {
        const apply = () => document.body && document.body.classList.toggle("has-mini-player", !!d.visible);
        document.body ? apply() : document.addEventListener("DOMContentLoaded", apply);
      }
    });

    // Signale la page affichée (adresse, titre, album) à l'enveloppe
    function announce() {
      const root = new URL(ROOT_OF_PAGE(), location.href).href;
      const path = location.href.split("#")[0].slice(root.length) || "index.html";
      const albumId = /\/pages\/album\.html$/.test(location.pathname)
        ? new URLSearchParams(location.search).get("id") : null;
      parent.postMessage({ conductor: true, type: "page", path, albumId, title: document.title }, "*");
    }
    function ROOT_OF_PAGE() {
      return (typeof APP_ROOT !== "undefined" && APP_ROOT) || "./";
    }
    announce();
    // Clic dans la page : l'enveloppe ferme le panneau « file d'attente »
    document.addEventListener("pointerdown", () => parent.postMessage({ conductor: true, type: "frame-click" }, "*"), true);
    document.addEventListener("DOMContentLoaded", () => {
      announce();
      const t = document.querySelector("title");
      if (t) new MutationObserver(announce).observe(t, { childList: true, characterData: true, subtree: true });
    });
    // Adresse modifiée sans recharger (pagination, recherche…)
    ["pushState", "replaceState"].forEach(k => {
      const orig = history[k];
      history[k] = function () { const r = orig.apply(this, arguments); announce(); return r; };
    });

    if (window.Volume) Volume.attach(audio);

    const api = {
      audio,
      playAlbum: (meta, tracks, index, keepQueue) => cmd("playAlbum", meta, tracks, index, !!keepQueue),
      toggle: () => cmd("toggle"),
      next: () => cmd("next"),
      prev: () => cmd("prev"),
      seek: sec => cmd("seek", sec),
      duration: () => mirror.time.duration || 0,
      close: () => cmd("close"),
      togglePanel: () => cmd("togglePanel"),
      closeMini: () => cmd("closeMini"),
      fullscreen: () => cmd("fullscreen"),
      star: () => cmd("star"),
      addToQueue: id => { mirror.queue.push(id); cmd("addToQueue", id); },
      playNext: id => { mirror.queue.unshift(id); cmd("playNext", id); },
      removeFromQueue: (id, index) => { mirror.queue = mirror.queue.filter(x => x !== id); cmd("removeFromQueue", id, index); },
      moveInQueue: (a, b) => cmd("moveInQueue", a, b),
      clearQueue: () => cmd("clearQueue"),
      playId: (id, keep) => cmd("playId", id, !!keep),
      queue: () => mirror.queue.slice(),
      inQueue: id => mirror.queue.includes(id),
      state: () => mirror.state,
      isAlbum: id => !!mirror.state && mirror.state.albumId === id,
      index: () => (mirror.state ? mirror.state.index : -1)
    };
    window.Playback = api;

    // Raccourcis clavier hors page album (Espace, ← →) : le mini-lecteur
    if (!window.Player) {
      window.Player = {
        toggle: api.toggle, next: api.next, prev: api.prev,
        active: () => !!mirror.state,
        hasAudio: () => !!mirror.state
      };
    }
  }
})();
