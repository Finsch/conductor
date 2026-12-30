// conductor. — volume égalisé entre albums (normalisation)
//
// Certains albums sont mixés bien plus fort que d'autres. Chaque album est mesuré une fois
// (sonie intégrée de l'album entier, en LUFS, méthode de la norme EBU R128 / ITU-R BS.1770 :
// pondération K, blocs de 400 ms, portes absolue -70 et relative -10), puis joué ramené vers
// TARGET. Ça ne fait que BAISSER les albums trop forts (le lecteur ne peut pas dépasser 100 %) :
// les albums plus calmes que TARGET restent tels quels. Les écarts entre les morceaux d'un
// même album sont gardés (c'est le niveau de l'album qui est corrigé, pas celui de chaque titre).
//
// - Mesure : les fichiers de l'album (Navidrome ou stockage local) sont lus un par un, décodés
//   et analysés en arrière-plan. Résultat gardé dans la fiche : album.loudness = { lufs, v, at },
//   donc mesuré une seule fois (et envoyé à l'A12 avec la collection).
// - Quand : l'album lancé (s'il n'est pas encore mesuré ; la correction arrive en douceur à la
//   fin de la mesure), le suivant de la file, et sur le PC, peu à peu, le reste de la collection.
// - Aperçus Deezer : pas mesurés, pas corrigés.
// - Désactivable : localStorage « conductor01.normalize » = "0" (bouton ≈ du volume).
// Tourne dans l'enveloppe (conductor.html), utilisé par js/playback.js.

const Loudness = (function () {
  const KEY = "conductor01.normalize";
  const TARGET = -16;          // LUFS visés
  const MAX_CUT = 14;          // dB : baisse au plus
  const VERSION = 1;
  const RATE = 44100;          // Hz : décodage
  const MAX_TRACK = 25 * 60;   // s : morceaux plus longs ignorés (mémoire)
  const CRAWL_EVERY = 25000;   // ms : collection, un album à la fois

  const enabled = () => { try { return localStorage.getItem(KEY) !== "0"; } catch (e) { return true; } };
  // Mesures faites en parcourant la collection : enregistrées par paquets (pas un enregistrement de
  // datastorage, ni un envoi vers l'A12, à chaque album)
  const pendingRes = new Map();
  const valueOf = a => a && (pendingRes.get(a.id) || a.loudness);
  const measured = a => { const l = valueOf(a); return !!(l && l.v === VERSION && Number.isFinite(l.lufs)); };
  function flush() {
    if (!pendingRes.size || typeof Store === "undefined") return;
    pendingRes.forEach((l, id) => Store.update(id, { loudness: l }));
    pendingRes.clear();
  }
  setInterval(flush, 10 * 60 * 1000);
  window.addEventListener("pagehide", flush);

  // Coefficient de volume pour un album (1 = inchangé)
  function factor(albumId) {
    if (!enabled() || typeof Store === "undefined") return 1;
    const a = Store.get(albumId);
    if (!measured(a)) return 1;
    const db = Math.max(-MAX_CUT, Math.min(0, TARGET - valueOf(a).lufs));
    return Math.pow(10, db / 20);
  }

  // ---------- Mesure ----------
  const pause = () => new Promise(r => setTimeout(r, 0));
  const lufsOf = p => -0.691 + 10 * Math.log10(p);

  // Puissance (pondérée K) de chaque bloc de 400 ms (pas de 100 ms) d'un morceau
  async function trackBlocks(src) {
    const res = await fetch(src);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.arrayBuffer();
    const decoded = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(data);
    if (decoded.duration > MAX_TRACK || decoded.length < RATE) return [];
    const ch = Math.min(2, decoded.numberOfChannels);
    const ctx = new OfflineAudioContext(ch, decoded.length, decoded.sampleRate);
    const source = ctx.createBufferSource();
    source.buffer = decoded;
    // Pondération K : étage « tête » (plateau +4 dB dans les aigus) puis passe-haut (RLB)
    const shelf = ctx.createBiquadFilter();
    shelf.type = "highshelf"; shelf.frequency.value = 1500; shelf.gain.value = 4;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass"; hp.frequency.value = 38; hp.Q.value = 0.5;
    source.connect(shelf).connect(hp).connect(ctx.destination);
    source.start();
    const out = await ctx.startRendering();
    const step = Math.round(out.sampleRate * 0.1);
    const n = Math.floor(out.length / step);
    const sub = new Float64Array(n);
    for (let c = 0; c < ch; c++) {
      const d = out.getChannelData(c);
      for (let i = 0; i < n; i++) {
        let s = 0;
        for (let k = i * step, end = k + step; k < end; k++) s += d[k] * d[k];
        sub[i] += s / step;
        if (i % 600 === 599) await pause();   // laisse respirer la page
      }
    }
    const blocks = [];
    for (let i = 0; i + 3 < n; i++) blocks.push((sub[i] + sub[i + 1] + sub[i + 2] + sub[i + 3]) / 4);
    return blocks;
  }

  function integrated(blocks) {
    let g = blocks.filter(p => p > 0 && lufsOf(p) > -70);
    if (!g.length) return null;
    const rel = lufsOf(g.reduce((s, p) => s + p, 0) / g.length) - 10;
    g = g.filter(p => lufsOf(p) > rel);
    return g.length ? lufsOf(g.reduce((s, p) => s + p, 0) / g.length) : null;
  }

  // ---------- File des mesures ----------
  // job : { id, get } — get() renvoie une promesse de liste d'adresses de fichiers ("" = ignoré)
  const jobs = [];
  const failed = new Set();     // pas mesurables pendant cette session (aperçus, fichier illisible…)
  let busy = null;

  function request(id, get, first, bg) {
    if (!id || failed.has(id) || (busy && busy.id === id)) return;
    const a = typeof Store !== "undefined" && Store.get(id);
    if (!a || measured(a)) return;
    const i = jobs.findIndex(j => j.id === id);
    if (i >= 0) jobs.splice(i, 1);
    first ? jobs.unshift({ id, get, bg }) : jobs.push({ id, get, bg });
    run();
  }

  async function run() {
    if (busy || !jobs.length) return;
    busy = jobs.shift();
    const { id, get, bg } = busy;
    try {
      const srcs = ((await get()) || []).filter(Boolean);
      if (!srcs.length) throw new Error("pas de fichiers");
      let all = [];
      for (const src of srcs) {
        try { all = all.concat(await trackBlocks(src)); }
        catch (e) { if (!all.length && src === srcs[0]) throw e; }   // premier morceau illisible : on arrête
      }
      const lufs = integrated(all);
      if (lufs == null) throw new Error("silence");
      const val = { lufs: Math.round(lufs * 10) / 10, v: VERSION, at: new Date().toISOString() };
      if (bg) { pendingRes.set(id, val); if (pendingRes.size >= 15) flush(); }
      else { pendingRes.delete(id); Store.update(id, { loudness: val }); }
      document.dispatchEvent(new CustomEvent("loudness:measured", { detail: { id } }));
    } catch (e) {
      failed.add(id);
    } finally {
      busy = null;
      setTimeout(run, 500);
    }
  }

  // ---------- Le reste de la collection, peu à peu (PC seulement) ----------
  let crawlGet = null;   // fourni par js/playback.js : id → promesse d'adresses
  function crawl(get) { crawlGet = get; }
  const onPhone = () => /^\/app\//.test(location.pathname);
  setInterval(() => {
    if (!crawlGet || busy || jobs.length || !enabled() || onPhone() || typeof Store === "undefined") return;
    if (typeof Server === "undefined" || !Server.isConfigured()) return;
    const todo = Store.all().filter(a => !measured(a) && !failed.has(a.id) && Server.matchFor(a));
    if (!todo.length) return;
    const a = todo[Math.floor(Math.random() * todo.length)];
    request(a.id, () => crawlGet(a.id), false, true);
  }, CRAWL_EVERY);

  return {
    factor, request, crawl, enabled, flush, TARGET,
    setEnabled(on) { try { on ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, "0"); } catch (e) {} },
    status: () => {
      const all = typeof Store !== "undefined" ? Store.all() : [];
      return { measured: all.filter(measured).length, total: all.length, busy: busy && busy.id };
    }
  };
})();
