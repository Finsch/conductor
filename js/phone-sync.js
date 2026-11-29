// conductor. — « Téléphone (A12) » : préparer le téléphone pour écouter sans le PC
//
// Fenêtre du pied de page (icône téléphone avec une flèche), dans l'enveloppe :
//  1. Installation (une fois) : la commande à taper dans Termux, qui télécharge le serveur depuis
//     le relais de ce PC (tools/mobile/install.sh).
//  2. Appairage (une fois) : adresse du téléphone (celle de Navidrome par défaut) et code affiché
//     par Termux → jeton gardé dans le navigateur.
//  3. Synchro, automatique dès que l'A12 répond (voir « Synchro A12 ↔ PC » plus bas) : d'abord
//     A12 → PC (fusion de ce qui a été fait dehors), puis PC → A12 (datastorage, seulement ce qui
//     a changé, au fil de l'eau). Le bouton « Synchroniser maintenant » envoie aussi le code de
//     l'app (le téléphone le télécharge depuis le relais du PC) et la connexion à Navidrome.

const PhoneSync = (function () {
  if (window.top !== window) {
    return {
      open() { parent.postMessage({ conductor: true, type: "cmd", name: "phoneSync", args: [] }, "*"); },
      syncNow() { parent.postMessage({ conductor: true, type: "cmd", name: "phoneSyncNow", args: [] }, "*"); }
    };
  }

  const CONF_KEY = "conductor01.phone.sync";   // { addr, token, last, report }
  const SKIP = /^(\.|Thumbs\.db$|desktop\.ini$)/i;
  const SKIP_APP_DIR = /^(\.git|node_modules|Albums)$/i;
  const SKIP_APP_FILE = /\.(mp3|flac|m4a|ogg|opus|wav|aac|webm|zip|part|log)$/i;
  const SKIP_DATA_DIR = /^backups$/i;
  // Réglages du navigateur utiles au téléphone
  const SETTING_KEYS = ["conductor01.server", "conductor01.server.index", "conductor01.prefs", "conductor01.home",
    "conductor01.bacs.sort", "conductor01.bacContentSort", "conductor01.fs.karaoke", "conductor01.volume"];

  const conf = () => { try { return JSON.parse(localStorage.getItem(CONF_KEY)) || {}; } catch (e) { return {}; } };
  const saveConf = c => { try { localStorage.setItem(CONF_KEY, JSON.stringify(c)); } catch (e) {} };

  let dlg = null, running = false, progress = "", error = "";

  // ---------- Adresses ----------
  // Adresse du téléphone : celle de Navidrome (câble USB, wifi) sans le port
  function navidromeHost() {
    try {
      const c = typeof Server !== "undefined" && Server.config && Server.config();
      if (!c || !c.url) return "";
      return new URL(c.url).hostname.replace(/^\[|\]$/g, "");
    } catch (e) { return ""; }
  }
  // « 192.168.42.129 » → http://192.168.42.129:8765 ; IPv6 entre crochets ; port gardé s'il est donné
  function phoneUrl(addr) {
    let host = String(addr || "").trim().replace(/\/+$/, "").replace(/^https?:\/\//i, "");
    if (!host) return "";
    if (!host.startsWith("[") && (host.match(/:/g) || []).length >= 2) host = "[" + host + "]";
    if (!/\]:\d+$|^[^\[\]:]+:\d+$/.test(host)) host += ":8765";
    return "http://" + host;
  }
  // Adresse du PC vue du téléphone : celle du même réseau que le téléphone
  function pcAddresses() {
    const info = window.RemotePanel && RemotePanel.info && RemotePanel.info();
    if (!info || !info.addresses) return null;
    const host = navidromeHost();
    const same = a => !!host && a.ip.split(".").slice(0, 3).join(".") === host.split(".").slice(0, 3).join(".");
    // Même réseau que Navidrome d'abord, puis le câble USB (partage de connexion USB : « Ethernet »), wifi, Tailscale
    const rank = a => same(a) ? 0 : a.kind === "autre" ? 1 : a.kind === "wifi" ? 2 : a.kind === "hotspot" ? 3 : 4;
    return info.addresses.slice().sort((a, b) => rank(a) - rank(b));
  }

  async function req(method, path, body, token, timeout) {
    const c = conf();
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeout || 20000);
    try {
      const r = await fetch(phoneUrl(c.addr) + path, {
        method, body, signal: ctrl.signal, cache: "no-store",
        headers: token ? { "X-Conductor-Sync": token } : {}
      });
      let j = null;
      try { j = await r.json(); } catch (e) {}
      return { status: r.status, json: j || {} };
    } finally { clearTimeout(t); }
  }

  // ---------- Appairage ----------
  async function pair(addr, pin) {
    const c = conf();
    c.addr = addr;
    saveConf(c);
    error = "";
    try {
      const hello = await req("GET", "/api/sync/hello", null, null, 5000);
      if (!hello.json.mobile) throw new Error("ce n'est pas le serveur de conductor. sur le téléphone");
      const r = await req("POST", "/api/sync/pair", JSON.stringify({ pin, device: "PC" }), null, 8000);
      if (r.status !== 200) throw new Error(r.json.error || "HTTP " + r.status);
      c.token = r.json.token;
      saveConf(c);
    } catch (e) {
      error = e.name === "AbortError" || e instanceof TypeError
        ? "Le téléphone ne répond pas à " + phoneUrl(addr) + " : serveur lancé dans Termux, câble ou même wifi ?"
        : "Appairage impossible : " + e.message;
    }
    render();
  }

  // ---------- Envoi ----------
  async function walk(dir, prefix, out, kind) {
    for await (const [name, h] of dir.entries()) {
      if (SKIP.test(name)) continue;
      if (h.kind === "directory") {
        if (kind === "app" && SKIP_APP_DIR.test(name)) continue;
        if (kind === "data" && !prefix && SKIP_DATA_DIR.test(name)) continue;
        await walk(h, prefix + name + "/", out, kind);
      } else {
        if (kind === "app" && SKIP_APP_FILE.test(name)) continue;
        const f = await h.getFile();
        out.set(prefix + name, { handle: h, sig: f.size + ":" + f.lastModified });
      }
    }
    return out;
  }

  async function sendRoot(root, dir, token, force) {
    progress = "Téléphone : liste des fichiers (" + (root === "app" ? "app" : "datastorage") + ")…";
    render();
    const files = await walk(dir, "", new Map(), root);
    const m = await req("GET", "/api/sync/manifest?root=" + root, null, token);
    if (m.status === 401) throw Object.assign(new Error("Jeton refusé : refaites l'appairage."), { unpaired: true });
    if (m.status !== 200) throw new Error(m.json.error || "HTTP " + m.status);
    const known = m.json.files || {};
    const todo = [...files].filter(([p, f]) => known[p] !== f.sig);
    let sent = 0, i = 0;
    for (const [p, f] of todo) {
      i++;
      if (i % 3 === 1 || i === todo.length) { progress = "Téléphone : " + (root === "app" ? "app" : "datastorage") + " " + i + " / " + todo.length; render(); }
      const file = await f.handle.getFile();
      const q = "?root=" + root + "&p=" + encodeURIComponent(p) + "&sig=" + encodeURIComponent(f.sig) + (force ? "&force=1" : "");
      const r = await req("PUT", "/api/sync/file" + q, file, token, 120000);
      if (r.status === 409) continue;   // modifié sur le téléphone (sans force) : gardé là-bas
      if (r.status !== 200) throw new Error(p + " : " + (r.json.error || "HTTP " + r.status));
      sent++;
    }
    // Retirés du PC : retirés du téléphone (seulement ce qu'il a reçu du PC)
    for (const p of Object.keys(known)) {
      if (!files.has(p)) await req("POST", "/api/sync/delete?root=" + root + "&p=" + encodeURIComponent(p), "", token);
    }
    return { sent, total: files.size };
  }

  // Code de l'app : le téléphone le télécharge depuis le relais de ce PC (qui a accès au dossier app).
  // On essaie les adresses du PC, celle du même réseau que le téléphone d'abord.
  async function pullApp(c) {
    const pcs = pcAddresses();
    if (!pcs) throw new Error("Démarrez d'abord la télécommande du PC (icône téléphone) : le téléphone y prend le code de l'app.");
    let host = "";
    try { host = new URL(phoneUrl(c.addr)).hostname; } catch (e) {}
    const net = h => h.split(".").slice(0, 3).join(".");
    const list = pcs.slice().sort((x, y) => (net(y.ip) === net(host)) - (net(x.ip) === net(host)));
    let last = "";
    for (const pc of list) {
      progress = "Téléphone : code de l'app (depuis " + pc.ip + ")…";
      render();
      const r = await req("POST", "/api/sync/pull-app", JSON.stringify({ from: pc.url }), c.token, 180000);
      if (r.status === 401) throw Object.assign(new Error("Jeton refusé : refaites l'appairage."), { unpaired: true });
      if (r.status === 404) throw new Error("Serveur du téléphone trop ancien : relancez la commande d'installation dans Termux (étape 1).");
      if (r.status === 200) return { sent: r.json.sent || 0, total: r.json.total || 0 };
      last = r.json.error || "HTTP " + r.status;
      if (r.status !== 502) break;
    }
    throw new Error(last || "Le téléphone ne joint pas le relais du PC.");
  }

  function settings() {
    const local = {};
    SETTING_KEYS.forEach(k => {
      const v = localStorage.getItem(k);
      if (v == null) return;
      try { local[k] = JSON.parse(v); } catch (e) { local[k] = v; }
    });
    return { sentAt: new Date().toISOString(), local };
  }

  // ---------- Synchro A12 ↔ PC ----------
  // À l'ouverture de conductor. (et toutes les minutes ensuite), si l'A12 répond (câble, wifi) :
  //  1. A12 → PC d'abord : ce qui a changé sur le téléphone depuis le dernier envoi (écoutes,
  //     temps d'écoute, thoughts, notes, bacs, ★…) est fusionné ici (Store.mergePhone), puis les
  //     fichiers nouveaux du téléphone (paroles, pochettes) sont copiés dans datastorage ;
  //  2. PC → A12 : datastorage à jour repart vers le téléphone (seulement ce qui a changé).
  // Ensuite, au fil de l'eau : ~20 s après chaque enregistrement de datastorage, même échange.
  let reachable = false;     // l'A12 a répondu au dernier essai
  let pending = false;       // datastorage a changé depuis le dernier envoi à l'A12
  let syncing = null;
  let pendingFiles = [];     // fichiers du téléphone à copier ici (quand datastorage est autorisé)
  let lastStats = null;

  // Signature d'un texte (pour ne pas fusionner deux fois la même collection du téléphone)
  function hash(t) {
    let h = 2166136261;
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return t.length + ":" + h.toString(36);
  }
  const parseCollection = t => {
    if (!t) return null;
    try { return JSON.parse(t.replace(/^[\s\S]*?window\.CONDUCTOR_DATA\s*=\s*/, "").replace(/;\s*$/, "")); } catch (e) { return null; }
  };

  // L'A12 répond-il ? Essaie son adresse connue, puis celles de Navidrome (câble, wifi…)
  async function findPhone() {
    const c = conf();
    if (!c.token) return false;
    // Adresses de Navidrome (sauf « localhost » : Navidrome par adb, pas l'A12 sur le réseau)
    const hosts = [navidromeHost()];
    try {
      const sc = typeof Server !== "undefined" && Server.config && Server.config();
      ((sc && sc.urls) || []).forEach(u => { try { hosts.push(new URL(u).hostname.replace(/^\[|\]$/g, "")); } catch (e) {} });
    } catch (e) {}
    const list = [...new Set([c.addr].concat(hosts.filter(h => h && h !== "127.0.0.1" && h !== "localhost")).filter(Boolean))];
    const tries = list.map(h => (async () => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 2500);
      try {
        const r = await fetch(phoneUrl(h) + "/api/sync/hello", { signal: ctrl.signal, cache: "no-store" });
        const j = await r.json();
        if (j.mobile) return h;
      } finally { clearTimeout(t); }
      throw new Error("non");
    })());
    try {
      const h = await Promise.any(tries);
      if (h !== c.addr) { const cc = conf(); cc.addr = h; saveConf(cc); }
      reachable = true;
    } catch (e) { reachable = false; }
    return reachable;
  }

  // 1. A12 → PC
  async function pullPhone(token) {
    progress = "A12 → PC : changements du téléphone…";
    render();
    const r = await req("GET", "/api/sync/changes", null, token, 30000);
    if (r.status === 401) throw Object.assign(new Error("Jeton refusé : refaites l'appairage."), { unpaired: true });
    if (r.status === 404) throw new Error("Serveur du téléphone trop ancien : relancez la commande d'installation dans Termux (étape 1).");
    if (r.status !== 200) throw new Error(r.json.error || "HTTP " + r.status);
    const { base, current, files } = r.json;
    let stats = null;
    if (current) {
      const sig = hash(current);
      const c = conf();
      const same = base && hash(base) === sig;   // rien de changé sur le téléphone
      if (!same && c.mergedSig !== sig) {
        // Copie de la collection d'ici juste avant la fusion (backups/collection-avant-synchro-…)
        if (typeof Disk !== "undefined" && Disk.syncBackup) await Disk.syncBackup();
        // L'A12 ne fait qu'ajouter : jamais rien de retiré ou d'effacé dans les données du PC
        stats = Store.mergePhone(parseCollection(base), parseCollection(current), { addOnly: true });
        document.dispatchEvent(new CustomEvent("phone:merged", { detail: stats }));   // récap de la session (js/session-recap.js)
        const cc = conf(); cc.mergedSig = sig; saveConf(cc);
      }
    }
    pendingFiles = (files || []).map(f => f.p);
    return stats;
  }

  async function dirFor(root, p, create) {
    const parts = p.split("/");
    parts.pop();
    let d = root;
    for (const x of parts) d = await d.getDirectoryHandle(x, { create });
    return d;
  }
  async function pullFiles(token) {
    if (!pendingFiles.length) return 0;
    const root = Disk.dir();
    const acks = {};
    let n = 0;
    for (const p of pendingFiles) {
      progress = "A12 → PC : fichiers " + (++n) + " / " + pendingFiles.length;
      render();
      const c = conf();
      const r = await fetch(phoneUrl(c.addr) + "/api/sync/pull-file?p=" + encodeURIComponent(p), { headers: { "X-Conductor-Sync": token }, cache: "no-store" });
      if (!r.ok) continue;
      const blob = await r.blob();
      const d = await dirFor(root, p, true);
      const fh = await d.getFileHandle(p.split("/").pop(), { create: true });
      const w = await fh.createWritable();
      await w.write(blob);
      await w.close();
      const f = await fh.getFile();
      acks[p] = f.size + ":" + f.lastModified;
    }
    await req("POST", "/api/sync/ack-files", JSON.stringify({ files: acks }), token);
    pendingFiles = [];
    return Object.keys(acks).length;
  }

  function statsText(st, files) {
    if (!st && !files) return "";
    const parts = [];
    if (st) {
      if (st.plays) parts.push(st.plays + " écoute" + (st.plays > 1 ? "s" : ""));
      if (st.seconds >= 60) { const m = Math.round(st.seconds / 60); parts.push((m >= 60 ? Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") : m + " min") + " d'écoute"); }
      if (st.thoughts) parts.push(st.thoughts + " album" + (st.thoughts > 1 ? "s" : "") + " avec thoughts");
      if (st.albums) parts.push(st.albums + " album" + (st.albums > 1 ? "s" : "") + " ajouté" + (st.albums > 1 ? "s" : ""));
      if (st.notes) parts.push(st.notes + " note" + (st.notes > 1 ? "s" : "") + " du journal");
      if (st.bacs) parts.push(st.bacs + " bac" + (st.bacs > 1 ? "s" : ""));
      if (!parts.length && st.changed) parts.push(st.changed + " modification" + (st.changed > 1 ? "s" : ""));
    }
    if (files) parts.push(files + " fichier" + (files > 1 ? "s" : "") + " (paroles, pochettes)");
    return parts.join(", ");
  }

  // Petit message en bas à droite (ce qui est revenu de l'A12)
  let toastEl = null, toastTimer = 0;
  function toast(text) {
    if (!toastEl) { toastEl = el("div", "ps-toast"); toastEl.setAttribute("role", "status"); (typeof NotifStack !== "undefined" ? NotifStack.add(toastEl) : document.body.appendChild(toastEl)); }
    toastEl.textContent = text;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 8000);
  }

  // Échange complet. opts.app : aussi le code de l'app et les réglages (bouton « Synchroniser »)
  function syncAll(opts) {
    if (window.SingleTab && !SingleTab.active()) return Promise.resolve(null);   // une autre page est active
    if (syncing) return syncing;
    syncing = (async () => {
      const c = conf();
      if (!c.token) return;
      error = "";
      running = true;
      render();
      try {
        if (!(await findPhone())) {
          if (opts && opts.manual) error = "L'A12 ne répond pas : serveur lancé dans Termux (conductor-ON), câble ou même wifi ?";
          return;
        }
        // 1. A12 → PC
        const stats = await pullPhone(c.token);
        const diskReady = typeof Disk !== "undefined" && Disk.state() === "ready" && Disk.dir();
        if (!diskReady) {
          // Fusion faite dans le navigateur ; fichiers et envoi dès que datastorage est autorisé
          if (stats) { lastStats = stats; const t = statsText(stats, 0); if (t) toast("A12 → PC : " + t + "."); }
          pending = true;
          return;
        }
        const files = await pullFiles(c.token);
        const t = statsText(stats || lastStats, files);
        lastStats = null;
        if (t) toast("A12 → PC : " + t + ".");
        // 2. PC → A12 : datastorage à jour (la fusion vient d'être écrite)
        if (Disk.dirty && Disk.dirty()) await Disk.writeNow();
        if (opts && opts.app) {
          const s = await req("PUT", "/api/sync/settings", JSON.stringify(settings()), c.token);
          if (s.status !== 200) throw new Error(s.json.error || "HTTP " + s.status);
          await pullApp(c);
        }
        pending = false;
        const d = await sendRoot("data", Disk.dir(), c.token, true);
        await req("POST", "/api/sync/done", JSON.stringify({ sent: d.sent, conflicts: 0 }), c.token).catch(() => {});
        const cc = conf();
        cc.last = new Date().toISOString();
        cc.report = (t ? "reçu : " + t + " · " : "") + (d.sent ? d.sent + " fichier" + (d.sent > 1 ? "s" : "") + " envoyé" + (d.sent > 1 ? "s" : "") : "à jour");
        saveConf(cc);
      } catch (e) {
        if (e.unpaired) { const cc = conf(); delete cc.token; saveConf(cc); }
        error = e.name === "AbortError" || e instanceof TypeError
          ? "L'A12 ne répond plus (serveur arrêté, câble débranché ?)." : e.message;
        pending = true;
      } finally {
        running = false;
        progress = "";
        syncing = null;
        render();
      }
    })();
    return syncing;
  }
  const send = () => syncAll({ app: true, manual: true });
  // Maj + A : synchro PC ↔ A12 tout de suite (collection, écoutes, paroles, pochettes ; pas le code
  // de l'app : bouton « Synchroniser maintenant »), avec un message
  async function syncNow() {
    if (onPhone) return;
    if (!conf().token) { open(); return; }
    toast("Synchro PC ↔ A12…");
    if (syncing) await syncing;
    const before = conf().last || "";
    await syncAll({ manual: true });
    const c = conf();
    if (error) toast("Synchro PC ↔ A12 : " + error);
    else if (c.last && c.last !== before) toast("Synchro PC ↔ A12 : " + (c.report || "à jour") + ".");
    else if (pending) toast("Synchro PC ↔ A12 : reçu ; envoi vers l'A12 dès que datastorage est autorisé.");
  }

  // Automatique : PC seulement (pas sur le téléphone lui-même), une fois appairé
  const onPhone = typeof PhoneDir !== "undefined" && PhoneDir.likely;
  let pushTimer = 0;
  if (!onPhone) {
    // À l'ouverture : A12 → PC avant tout
    setTimeout(() => syncAll(), 300);
    // Ensuite : l'A12 branché plus tard, ou des changements à envoyer
    setInterval(() => {
      if (syncing || !conf().token) return;
      if (!reachable || pending) syncAll();
    }, 60000);
    // A12 branché et qui continue à jouer : du nouveau là-bas ? (requête légère toutes les 30 s)
    setInterval(async () => {
      const c = conf();
      if (syncing || !c.token || !reachable) return;
      try {
        const r = await req("GET", "/api/sync/status", null, c.token, 8000);
        if (r.status === 200 && (r.json.collection || r.json.files)) syncAll();
        else if (r.status !== 200 && r.status !== 404) reachable = false;
      } catch (e) { reachable = false; }
    }, 30000);
    // datastorage autorisé après coup : on termine l'échange
    let wasReady = false;
    setInterval(() => {
      const ready = typeof Disk !== "undefined" && Disk.state() === "ready";
      if (ready && !wasReady && pending && reachable) syncAll();
      wasReady = ready;
    }, 2000);
    // Fermeture de l'onglet : tout doit être à jour partout (datastorage, A12).
    // S'il reste quelque chose, Chrome demande confirmation et l'envoi part tout de suite.
    window.addEventListener("beforeunload", e => {
      if (window.SingleTab && !SingleTab.active()) return;   // page qui cède la main : rien à demander
      const disk = typeof Disk !== "undefined" && Disk.state() === "ready" && Disk.dirty && Disk.dirty();
      const phone = !!conf().token && reachable && (pending || !!syncing);
      if (!disk && !phone) return;
      const what = [disk && "datastorage", phone && "A12"].filter(Boolean).join(", ");
      toast("Synchronisation en cours (" + what + ") : fermez l'onglet dans quelques secondes.");
      (async () => {
        if (disk) await Disk.writeNow();
        const jobs = [];
        if (phone || disk) jobs.push(syncAll());
        await Promise.allSettled(jobs);
        toast("Tout est synchronisé : vous pouvez fermer l'onglet.");
      })();
      e.preventDefault();
      e.returnValue = "";
    });
    // Au fil de l'eau
    document.addEventListener("disk:written", () => {
      if (syncing) { pending = true; return; }
      pending = true;
      clearTimeout(pushTimer);
      pushTimer = setTimeout(() => { if (reachable) syncAll(); }, 20000);
    });
  }

  // ---------- Fenêtre ----------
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
    const c = conf();
    const rows = [];
    rows.push(el("p", "hint", "Pour écouter sans le PC : conductor. tourne sur l'A12 (Termux), la musique sort de ses écouteurs, l'iPhone pilote avec la télécommande. Une installation, puis un envoi de temps en temps."));

    // 1. Installation
    rows.push(el("h3", "ps-step", "1. Installer sur le téléphone (une fois)"));
    const pcs = pcAddresses();
    if (!pcs) {
      rows.push(el("p", "hint", "Démarrez d'abord la télécommande du PC : le téléphone y télécharge le serveur."));
      rows.push(btn("Ouvrir la télécommande", () => { dlg.close(); window.RemotePanel && RemotePanel.open(); }));
    } else if (!pcs.length) {
      rows.push(el("p", "hint", "Le PC n'est sur aucun réseau : branchez le téléphone en USB avec le partage de connexion USB activé."));
    } else {
      rows.push(el("p", "hint", "Téléphone relié au PC (câble USB + partage de connexion, ou même wifi), Navidrome installé. Dans Termux, tapez :"));
      const cmd = "curl -fsSL " + pcs[0].url + "/mobile/install.sh | bash";
      const code = el("code", "ps-cmd", cmd);
      rows.push(code);
      if (pcs.length > 1) rows.push(el("p", "hint", "Ne répond pas ? Autres adresses du PC : " + pcs.slice(1).map(a => a.ip).join(", ")));
    }

    // 2. Appairage
    rows.push(el("h3", "ps-step", "2. Relier ce PC au téléphone (une fois)"));
    if (c.token) {
      const p = el("p", "ps-line");
      p.append("Relié à " + phoneUrl(c.addr) + " · ", btn("changer", () => { const cc = conf(); delete cc.token; saveConf(cc); render(); }));
      rows.push(p);
    } else {
      const form = el("form", "ps-pair");
      const addr = el("input", "field");
      addr.placeholder = "adresse du téléphone";
      addr.value = c.addr || navidromeHost() || "";
      addr.setAttribute("aria-label", "Adresse du téléphone");
      const pin = el("input", "field ps-pin");
      pin.placeholder = "code";
      pin.inputMode = "numeric";
      pin.maxLength = 4;
      pin.setAttribute("aria-label", "Code affiché dans Termux");
      const go = el("button", "btn btn-small", "Relier");
      go.type = "submit";
      form.append(addr, pin, go);
      form.addEventListener("submit", e => { e.preventDefault(); if (addr.value.trim() && /^\d{4}$/.test(pin.value.trim())) pair(addr.value.trim(), pin.value.trim()); });
      rows.push(el("p", "hint", "Adresse du téléphone (celle de Navidrome, sans le port) et code à 4 chiffres affiché à la fin de l'installation."));
      rows.push(form);
    }

    // 3. Synchro
    rows.push(el("h3", "ps-step", "3. Synchroniser"));
    rows.push(el("p", "hint", "Automatique quand l'A12 répond (câble USB ou même wifi, conductor-ON lancé) : à l'ouverture de conductor., ce qui a été fait sur le téléphone (écoutes, temps d'écoute, thoughts, notes, paroles…) revient ici d'abord ; ensuite, chaque changement repart vers le téléphone. Le bouton envoie aussi le code de l'app et la connexion à Navidrome (après une mise à jour de conductor.)."));
    const state = c.token ? (reachable ? "A12 connecté" : "A12 injoignable pour l'instant") : "pas encore relié";
    rows.push(el("p", "ps-line", state + " · dernière synchro : " + ago(c.last) + (c.report && c.last ? " · " + c.report : "")));
    if (progress) rows.push(el("p", "ds-progress", progress));
    if (error) rows.push(el("p", "ds-error", error));
    const actions = el("div", "ds-actions");
    const s = btn(running ? "Synchronisation…" : "Synchroniser maintenant", () => send(), true);
    s.disabled = running || !c.token;
    actions.append(s);
    rows.push(actions);

    dlg.querySelector("#ps-body").replaceChildren(...rows);
  }

  function open() {
    if (!dlg) {
      dlg = el("dialog", "modal ds-dialog ps-dialog");
      dlg.setAttribute("aria-labelledby", "ps-title");
      dlg.innerHTML = '<div class="modal-head"><h2 class="modal-title" id="ps-title">Écouter dehors (A12)</h2>' +
        '<button type="button" class="icon-btn" id="ps-close" aria-label="Fermer">×</button></div>' +
        '<div class="modal-step" id="ps-body"></div>';
      document.body.appendChild(dlg);
      dlg.querySelector("#ps-close").addEventListener("click", () => dlg.close());
      dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
    }
    if (!dlg.open) dlg.showModal();
    render();
  }

  // Requête vers l'A12 avec le jeton (js/handoff.js) : null si pas appairé ou injoignable
  async function api(method, path, body) {
    const c = conf();
    if (onPhone || !c.token || !c.addr) return null;
    try {
      const r = await req(method, path, body, c.token, 6000);
      return r.status === 200 ? r.json : null;
    } catch (e) { return null; }
  }

  return {
    open, send, syncAll, api, syncNow,
    // Fermeture de l'onglet : reste-t-il quelque chose à envoyer à l'A12 ?
    pending: () => !onPhone && !!conf().token && reachable && (pending || !!syncing)
  };
})();
