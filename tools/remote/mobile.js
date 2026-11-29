// conductor. — mode « téléphone » du relais (node relay.js --mobile), pour l'A12 dans Termux
//
// Sur le téléphone, le relais fait en plus serveur pour conductor. lui-même :
//   /app/…           le code de l'app (conductor.html…), pour Chrome sur le téléphone
//   /datastorage/…   la copie de datastorage gardée dans le téléphone (lecture)
//   /api/…           lecture / écriture de datastorage pour conductor. (js/disk.js)
//   /api/sync/…      réception de l'envoi depuis le PC (bouton « Envoyer vers le téléphone »)
//
// /app, /datastorage et /api (hors /api/sync) ne répondent qu'au téléphone lui-même (127.0.0.1) :
// l'iPhone qui pilote n'a accès qu'à la télécommande. /api/sync exige un jeton, obtenu une fois
// avec le code d'appairage de la télécommande (affiché dans Termux).
//
// Emplacements : ce fichier est dans conductor/app/tools/remote ; les données dans
// conductor/datastorage (créé au besoin).

"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

module.exports = function mobile({ APP, ROOT, HERE, getPin, log }) {
  const DATA = path.join(ROOT, "datastorage");
  const SYNC_FILE = path.join(HERE, ".mobile-sync.json");      // jetons du PC + fichiers reçus
  const SETTINGS_FILE = path.join(ROOT, ".mobile-settings.json"); // réglages envoyés par le PC (Navidrome…)
  const ROOTS = { app: APP, data: DATA };
  // Collection telle que le PC l'a envoyée la dernière fois : la « base » qui permet de savoir ce qui
  // a changé ici depuis (écoutes faites dehors…), pour la fusion côté PC
  const BASE_FILE = path.join(ROOT, ".sync-base-collection.js");
  // Fichiers refaits à chaque enregistrement à partir de la collection : jamais « changés ici »
  const GENERATED = /^(collection\.(js|prev\.js|csv)|backups\/.*|journal-entries\/.*)$/;
  // Collection du téléphone telle que le PC l'a lue à sa dernière synchro : en reprenant la
  // collection renvoyée par le PC, la page du téléphone réapplique ce qu'elle a fait depuis
  const PULLED_FILE = path.join(ROOT, ".sync-pulled-collection.js");
  // Reprise de la lecture d'un appareil à l'autre (js/handoff.js) : { pc: {...}, a12: {...} }, où
  // chacun en était (album, morceau, position, file d'attente). Le PC écrit « pc », l'A12 « a12 ».
  const RESUME_FILE = path.join(ROOT, ".resume.json");
  const readResume = () => { try { return JSON.parse(fs.readFileSync(RESUME_FILE, "utf8")) || {}; } catch (e) { return {}; } };
  async function putResume(device, body) {
    const snap = JSON.parse(body.toString("utf8") || "null");
    if (!snap || typeof snap !== "object") throw Object.assign(new Error("reprise illisible"), { code: "EINVAL" });
    const all = readResume();
    all[device] = Object.assign(snap, { device, received: new Date().toISOString() });
    await writeFile(RESUME_FILE, JSON.stringify(all));
    return all;
  }
  // Change à chaque collection reçue du PC : la page du téléphone la recharge alors
  let stamp = Date.now();
  try { fs.mkdirSync(DATA, { recursive: true }); } catch (e) {}

  let sync = { tokens: {}, files: { app: {}, data: {} } };
  try {
    const s = JSON.parse(fs.readFileSync(SYNC_FILE, "utf8"));
    sync = { tokens: s.tokens || {}, files: { app: (s.files || {}).app || {}, data: (s.files || {}).data || {} } };
  } catch (e) {}
  let saveTimer = 0;
  function saveSync() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { fs.writeFileSync(SYNC_FILE, JSON.stringify(sync)); } catch (e) { log("envoi : état non enregistré (" + e.message + ")"); }
    }, 300);
  }

  const TYPES = {
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".ico": "image/x-icon", ".md": "text/markdown; charset=utf-8",
    ".lrc": "text/plain; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".csv": "text/csv; charset=utf-8",
    ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".mp4": "video/mp4", ".mp3": "audio/mpeg"
  };

  const isLocal = req => {
    const ip = (req.socket.remoteAddress || "").replace(/^::ffff:/, "");
    return ip === "127.0.0.1" || ip === "::1";
  };

  // Chemin relatif sûr (pas de « .. », pas de chemin absolu) → chemin complet, ou null
  function safe(base, rel) {
    rel = String(rel || "").replace(/\\/g, "/").replace(/^\/+/, "");
    if (rel.split("/").some(p => p === "..")) return null;
    const full = path.resolve(base, rel);
    if (full !== base && !full.startsWith(base + path.sep)) return null;
    return full;
  }

  function json(res, code, obj, extra) {
    res.writeHead(code, Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, extra || {}));
    res.end(JSON.stringify(obj));
  }

  function readBody(req, max) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      req.on("data", c => {
        size += c.length;
        if (size > max) { reject(new Error("trop gros")); req.destroy(); return; }
        chunks.push(c);
      });
      req.on("end", () => resolve(Buffer.concat(chunks)));
      req.on("error", reject);
    });
  }

  // Écriture sûre : fichier temporaire puis renommage (pas de fichier à moitié écrit)
  async function writeFile(full, data) {
    await fs.promises.mkdir(path.dirname(full), { recursive: true });
    const tmp = full + ".conductor-tmp";
    await fs.promises.writeFile(tmp, data);
    await fs.promises.rename(tmp, full);
    return (await fs.promises.stat(full)).mtimeMs;
  }

  function sendFile(res, full, req) {
    fs.stat(full, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); res.end("introuvable"); return; }
      const head = { "Content-Type": TYPES[path.extname(full).toLowerCase()] || "application/octet-stream",
        "Content-Length": st.size, "Cache-Control": "no-cache", "X-Mtime": String(Math.round(st.mtimeMs)) };
      // Lecture par morceaux (vidéo du maintien d'écran…)
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
      if (range && st.size) {
        const start = range[1] ? Number(range[1]) : Math.max(0, st.size - Number(range[2]));
        const end = range[1] && range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
        head["Content-Range"] = "bytes " + start + "-" + end + "/" + st.size;
        head["Content-Length"] = end - start + 1;
        head["Accept-Ranges"] = "bytes";
        res.writeHead(206, head);
        if (req.method === "HEAD") { res.end(); return; }
        fs.createReadStream(full, { start, end }).pipe(res);
        return;
      }
      res.writeHead(200, head);
      if (req.method === "HEAD") { res.end(); return; }
      fs.createReadStream(full).pipe(res);
    });
  }

  // ---------- conductor. sur le téléphone : datastorage (js/disk.js) ----------

  async function localApi(req, res, url) {
    const p = url.searchParams.get("p") || "";
    const full = safe(DATA, p);
    if (!full) return json(res, 400, { error: "chemin refusé" });
    const route = url.pathname;
    try {
      if (route === "/api/ping") return json(res, 200, { ok: true, mobile: true });
      // push : signature de la dernière collection envoyée par le PC. La page du téléphone la reprend
      // (fusion avec ce qu'elle a fait depuis) avant de pouvoir réécrire collection.js
      if (route === "/api/sync-stamp") return json(res, 200, { stamp, push: (sync.files.data["collection.js"] || {}).sig || "" });
      if (route === "/api/resume" && req.method === "GET") return json(res, 200, readResume());
      if (route === "/api/resume" && req.method === "PUT") return json(res, 200, await putResume("a12", await readBody(req, 262144)));
      if (route === "/api/sync-pulled") {
        const t = await fs.promises.readFile(PULLED_FILE, "utf8").catch(() => null);
        return json(res, 200, { text: t });
      }
      if (route === "/api/settings") {
        let s = null;
        try { s = JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf8")); } catch (e) {}
        return json(res, 200, { settings: s });
      }
      if (route === "/api/stat") {
        const st = await fs.promises.stat(full).catch(() => null);
        if (!st) return json(res, 404, { error: "introuvable" });
        return json(res, 200, { kind: st.isDirectory() ? "directory" : "file", size: st.size, mtime: Math.round(st.mtimeMs) });
      }
      if (route === "/api/ls") {
        const items = await fs.promises.readdir(full, { withFileTypes: true }).catch(() => null);
        if (!items) return json(res, 404, { error: "introuvable" });
        const out = [];
        for (const d of items) {
          if (d.name.endsWith(".conductor-tmp")) continue;
          const st = await fs.promises.stat(path.join(full, d.name)).catch(() => null);
          if (!st) continue;
          out.push({ name: d.name, kind: st.isDirectory() ? "directory" : "file", size: st.size, mtime: Math.round(st.mtimeMs) });
        }
        return json(res, 200, { entries: out });
      }
      if (route === "/api/file" && (req.method === "GET" || req.method === "HEAD")) return sendFile(res, full, req);
      if (route === "/api/file" && req.method === "PUT") {
        const body = await readBody(req, 64 * 1048576);
        // Page du téléphone restée sur une ancienne collection (onglet gelé en arrière-plan, réveillé
        // après un envoi du PC) : elle écraserait la collection du PC, et le PC croirait ensuite que
        // ses écoutes ont été supprimées ici. Refusé tant qu'elle n'a pas repris l'envoi du PC.
        const push = (sync.files.data["collection.js"] || {}).sig || "";
        const adopted = url.searchParams.get("adopted");
        if (p === "collection.js" && adopted !== null && push && adopted !== push) {
          return json(res, 409, { error: "collection du PC pas encore reprise", stale: true });
        }
        const mtime = await writeFile(full, body);
        return json(res, 200, { ok: true, mtime: Math.round(mtime) });
      }
      if (route === "/api/file" && req.method === "DELETE") {
        if (full === DATA) return json(res, 400, { error: "refusé" });
        await fs.promises.rm(full, { recursive: url.searchParams.get("recursive") === "1", force: false });
        return json(res, 200, { ok: true });
      }
      if (route === "/api/mkdir" && req.method === "POST") {
        await fs.promises.mkdir(full, { recursive: true });
        return json(res, 200, { ok: true });
      }
      return json(res, 404, { error: "inconnu" });
    } catch (e) {
      return json(res, e.code === "ENOENT" ? 404 : e.code === "ENOTEMPTY" ? 409 : 500, { error: e.message, code: e.code });
    }
  }

  // ---------- Envoi depuis le PC ----------

  const CORS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, PUT, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Conductor-Sync",
    "Access-Control-Allow-Private-Network": "true",
    "Access-Control-Max-Age": "600"
  };
  const fails = { n: 0, until: 0 };

  async function syncApi(req, res, url) {
    if (req.method === "OPTIONS") { res.writeHead(204, CORS); res.end(); return; }
    const route = url.pathname;
    const reply = (code, obj) => json(res, code, obj, CORS);
    try {
      if (route === "/api/sync/hello") return reply(200, { conductor: true, mobile: true });
      if (route === "/api/sync/pair" && req.method === "POST") {
        if (Date.now() < fails.until) return reply(429, { error: "Trop d'essais : attendez 30 secondes." });
        const body = JSON.parse((await readBody(req, 4096)).toString("utf8") || "{}");
        if (String(body.pin || "") !== getPin()) {
          if (++fails.n >= 5) { fails.n = 0; fails.until = Date.now() + 30000; }
          return reply(403, { error: "Code incorrect." });
        }
        fails.n = 0;
        const token = crypto.randomBytes(24).toString("hex");
        sync.tokens[token] = { device: String(body.device || "PC").slice(0, 60), pairedAt: new Date().toISOString() };
        saveSync();
        log("envoi : PC appairé (" + sync.tokens[token].device + ")");
        return reply(200, { token });
      }
      if (!sync.tokens[req.headers["x-conductor-sync"] || ""]) return reply(401, { error: "Jeton inconnu : refaites l'appairage." });
      // Reprise de la lecture : où en est l'A12, et où en est le PC
      if (route === "/api/sync/resume" && req.method === "GET") return reply(200, readResume());
      if (route === "/api/sync/resume" && req.method === "PUT") return reply(200, await putResume("pc", await readBody(req, 262144)));

      const root = url.searchParams.get("root");
      const base = ROOTS[root];
      if (route === "/api/sync/settings" && req.method === "PUT") {
        const body = await readBody(req, 4 * 1048576);
        JSON.parse(body.toString("utf8"));   // JSON valide
        await writeFile(SETTINGS_FILE, body);
        return reply(200, { ok: true });
      }
      // Code de l'app : le téléphone va le chercher auprès du relais du PC (from = http://PC:8765)
      if (route === "/api/sync/pull-app" && req.method === "POST") {
        const body = JSON.parse((await readBody(req, 4096)).toString("utf8") || "{}");
        const from = String(body.from || "").replace(/\/+$/, "");
        if (!/^http:\/\/[^/]+$/.test(from)) return reply(400, { error: "adresse du PC invalide" });
        const r = await fetch(from + "/mobile/app-manifest", { signal: AbortSignal.timeout(8000) }).catch(() => null);
        if (!r || !r.ok) return reply(502, { error: "Le téléphone ne joint pas le relais du PC à " + from });
        const manifest = (await r.json()).files || {};
        const files = sync.files.app;
        let sent = 0;
        for (const [p, sig] of Object.entries(manifest)) {
          const full = safe(APP, p);
          if (!full) continue;
          const known = files[p];
          const st = await fs.promises.stat(full).catch(() => null);
          if (known && known.sig === sig && st && Math.round(st.mtimeMs) === known.mtime) continue;
          const f = await fetch(from + "/mobile/app/" + p.split("/").map(encodeURIComponent).join("/"), { signal: AbortSignal.timeout(60000) });
          if (!f.ok) throw new Error(p + " : HTTP " + f.status);
          const mtime = await writeFile(full, Buffer.from(await f.arrayBuffer()));
          files[p] = { sig, mtime: Math.round(mtime) };
          sent++;
        }
        // Retirés du PC : retirés ici (seulement ce qui venait du PC)
        for (const p of Object.keys(files)) {
          if (manifest[p]) continue;
          const full = safe(APP, p);
          const st = full && await fs.promises.stat(full).catch(() => null);
          if (st && Math.round(st.mtimeMs) === files[p].mtime) await fs.promises.rm(full, { force: true });
          delete files[p];
        }
        saveSync();
        log("code de l'app : " + sent + " fichier(s) mis à jour depuis le PC");
        return reply(200, { sent, total: Object.keys(manifest).length });
      }
      if (route === "/api/sync/done" && req.method === "POST") {
        const body = JSON.parse((await readBody(req, 4096)).toString("utf8") || "{}");
        log("envoi du PC terminé : " + (body.sent || 0) + " fichier(s) reçu(s)" + (body.conflicts ? ", " + body.conflicts + " gardé(s) (modifiés ici)" : ""));
        return reply(200, { ok: true });
      }
      // Ce qui a changé ici depuis le dernier envoi du PC : la collection (actuelle + base) et les
      // fichiers nouveaux ou modifiés (paroles, pochettes…)
      if (route === "/api/sync/changes") {
        const read = f => fs.promises.readFile(f, "utf8").catch(() => null);
        const out = { base: await read(BASE_FILE), current: await read(path.join(DATA, "collection.js")), files: [] };
        if (out.current != null) await writeFile(PULLED_FILE, out.current);
        const known = sync.files.data;
        async function walk(dir, pre) {
          const items = await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => []);
          for (const d of items) {
            if (d.name.startsWith(".") || d.name.endsWith(".conductor-tmp")) continue;
            const rel = pre + d.name;
            if (d.isDirectory()) { await walk(path.join(dir, d.name), rel + "/"); continue; }
            if (GENERATED.test(rel)) continue;
            const st = await fs.promises.stat(path.join(dir, d.name)).catch(() => null);
            if (!st) continue;
            const k = known[rel];
            if (!k || Math.round(st.mtimeMs) !== k.mtime) out.files.push({ p: rel, size: st.size, mtime: Math.round(st.mtimeMs) });
          }
        }
        await walk(DATA, "");
        return reply(200, out);
      }
      // Léger, pour le PC toutes les 30 s : quelque chose a-t-il changé ici depuis son dernier envoi ?
      if (route === "/api/sync/status") {
        const known = sync.files.data;
        const st = await fs.promises.stat(path.join(DATA, "collection.js")).catch(() => null);
        const k = known["collection.js"];
        let files = 0;
        for (const d of ["lyrics", "lyrics-synced", "covers"]) {
          const items = await fs.promises.readdir(path.join(DATA, d), { withFileTypes: true }).catch(() => []);
          for (const it of items) {
            if (it.isDirectory()) {
              const sub = await fs.promises.readdir(path.join(DATA, d, it.name)).catch(() => []);
              for (const n of sub) {
                const s2 = await fs.promises.stat(path.join(DATA, d, it.name, n)).catch(() => null);
                const kk = known[d + "/" + it.name + "/" + n];
                if (s2 && (!kk || Math.round(s2.mtimeMs) !== kk.mtime)) files++;
              }
              continue;
            }
            const s1 = await fs.promises.stat(path.join(DATA, d, it.name)).catch(() => null);
            const kk = known[d + "/" + it.name];
            if (s1 && (!kk || Math.round(s1.mtimeMs) !== kk.mtime)) files++;
          }
        }
        return reply(200, { collection: !!st && (!k || Math.round(st.mtimeMs) !== k.mtime), files });
      }
      if (route === "/api/sync/pull-file") {
        const full = safe(DATA, url.searchParams.get("p") || "");
        if (!full || full === DATA) return reply(400, { error: "chemin refusé" });
        res.setHeader("Access-Control-Allow-Origin", "*");
        return sendFile(res, full, req);
      }
      // Fichiers récupérés par le PC : désormais « reçus » (le PC n'a pas à les renvoyer)
      if (route === "/api/sync/ack-files" && req.method === "POST") {
        const body = JSON.parse((await readBody(req, 4 * 1048576)).toString("utf8") || "{}");
        for (const [p, sig] of Object.entries(body.files || {})) {
          const full = safe(DATA, p);
          const st = full && await fs.promises.stat(full).catch(() => null);
          if (st) sync.files.data[p] = { sig: String(sig), mtime: Math.round(st.mtimeMs) };
        }
        saveSync();
        return reply(200, { ok: true });
      }
      if (!base) return reply(400, { error: "root inconnu" });
      const files = sync.files[root];

      // Fichiers déjà reçus et pas modifiés depuis sur le téléphone : { chemin: signature du PC }
      if (route === "/api/sync/manifest") {
        const out = {};
        for (const [p, f] of Object.entries(files)) {
          const st = await fs.promises.stat(safe(base, p)).catch(() => null);
          if (st && Math.round(st.mtimeMs) === f.mtime) out[p] = f.sig;
        }
        return reply(200, { files: out });
      }
      const p = url.searchParams.get("p") || "";
      const full = safe(base, p);
      if (!full || full === base) return reply(400, { error: "chemin refusé" });
      if (route === "/api/sync/file" && req.method === "PUT") {
        // Fichier de datastorage modifié sur le téléphone depuis le dernier envoi (écoutes…) :
        // pas écrasé sans force=1
        if (root === "data" && url.searchParams.get("force") !== "1") {
          const st = await fs.promises.stat(full).catch(() => null);
          const known = files[p];
          if (st && (!known || Math.round(st.mtimeMs) !== known.mtime)) {
            await readBody(req, 64 * 1048576).catch(() => {});
            return reply(409, { error: "modifié sur le téléphone", path: p });
          }
        }
        const body = await readBody(req, 64 * 1048576);
        const mtime = await writeFile(full, body);
        files[p] = { sig: String(url.searchParams.get("sig") || ""), mtime: Math.round(mtime) };
        if (root === "data" && p === "collection.js") {
          await writeFile(BASE_FILE, body);
          stamp = Date.now();
        }
        saveSync();
        return reply(200, { ok: true });
      }
      if (route === "/api/sync/delete" && req.method === "POST") {
        // Seulement un fichier reçu du PC et pas modifié depuis sur le téléphone
        const known = files[p];
        const st = await fs.promises.stat(full).catch(() => null);
        if (known && st && Math.round(st.mtimeMs) === known.mtime) await fs.promises.rm(full, { force: true });
        delete files[p];
        saveSync();
        return reply(200, { ok: true });
      }
      return reply(404, { error: "inconnu" });
    } catch (e) {
      return reply(500, { error: e.message });
    }
  }

  // → true si la requête est traitée ici
  function handle(req, res, url) {
    const route = url.pathname;
    if (route.startsWith("/api/sync/")) { syncApi(req, res, url); return true; }
    if (route === "/app" || route === "/app/") { res.writeHead(302, { Location: "/app/conductor.html" }); res.end(); return true; }
    if (route.startsWith("/app/") || route.startsWith("/datastorage/") || route.startsWith("/api/")) {
      if (!isLocal(req)) { res.writeHead(403); res.end("réservé au téléphone"); return true; }
      if (route.startsWith("/api/")) { localApi(req, res, url); return true; }
      const isApp = route.startsWith("/app/");
      let rel;
      try { rel = decodeURIComponent(route.slice(isApp ? 5 : 13)); } catch (e) { res.writeHead(400); res.end(); return true; }
      const full = safe(isApp ? APP : DATA, rel);
      if (!full || path.basename(full).startsWith(".")) { res.writeHead(404); res.end(); return true; }
      sendFile(res, full, req);
      return true;
    }
    return false;
  }

  return { handle, DATA };
};
