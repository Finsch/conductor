// conductor01. — stockage de la collection
// Les albums sont enregistrés dans le navigateur (localStorage).
// Chaque album contient la liste de ses écoutes ("logs").
//
// Structure d'un album :
// {
//   id: "deezer-14879699",
//   source: "Deezer",
//   title: "In Rainbows",
//   artist: "Radiohead",
//   year: 2007,
//   genre: "Alternative",
//   trackCount: 10,
//   cover: "https://…/600x600bb.jpg",
//   logs: [ { date: "2026-10-15", loggedAt: "2026-10-15T21:20:00.000Z" } ]   (ajouts)
// }

// ---------- Nettoyage des titres ----------
// "Sgt. Pepper's Lonely Hearts Club Band (Remastered 2009)" → "Sgt. Pepper's Lonely Hearts Club Band"
// "Ramones (40th Anniversary Deluxe Edition; 2016 Remaster)" → "Ramones"
// "Abbey Road - Remastered 2019"                             → "Abbey Road"
// On ne retire une mention que si elle contient un de ces mots :
const EDITION_WORDS = /remaster|deluxe|edition|anniversary|anniversaire|expanded|bonus|reissue|collector|legacy|mono|stereo|explicit|hi-res|24-bit|rudy van gelder/;

function cleanAlbumTitle(raw) {
  let title = (raw || "").trim();
  const simple = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  let changed = true;
  while (changed) {
    changed = false;
    // (…) ou […] en fin de titre
    const paren = title.match(/^(.+?)\s*[(\[]([^()\[\]]*)[)\]]\s*$/);
    if (paren && EDITION_WORDS.test(simple(paren[2]))) {
      title = paren[1].trim();
      changed = true;
      continue;
    }
    // " - Remastered 2009" en fin de titre
    const dash = title.match(/^(.+?)\s+[-–—]\s+([^-–—]+)$/);
    if (dash && EDITION_WORDS.test(simple(dash[2]))) {
      title = dash[1].trim();
      changed = true;
    }
  }
  return title || (raw || "").trim();
}

// ---------- Chemins ----------
// Les pages album et audio-files sont dans app/pages/ : un niveau plus bas que l'accueil.
// APP_ROOT ramène à app/ depuis n'importe quelle page.
const APP_ROOT = /\/pages\/[^\/]*$/.test(location.pathname) ? "../" : "";

// ---------- Site sur une seule page ----------
// Toutes les pages s'affichent dans conductor.html (l'« enveloppe »), qui ne se
// recharge jamais : la musique continue d'une page à l'autre. Une page ouverte
// seule (favori, ancien lien) est renvoyée dans l'enveloppe, à la même adresse.
const IN_SHELL = window.top !== window;
if (!IN_SHELL && !window.CONDUCTOR_SHELL) {
  const root = new URL(APP_ROOT || "./", location.href).href;
  const rel = location.href.split("#")[0].slice(root.length) || "index.html";
  location.replace(root + "conductor.html#" + rel + (location.hash || ""));
}

// Fichiers de datastorage : enregistrés relativement à app/ ("../datastorage/…"),
// ajustés ici selon la page qui les affiche.
function localUrl(path) {
  return path && path.startsWith("../datastorage/") ? APP_ROOT + path : path;
}

// ---------- Ressenti (ambiance) ----------
// Tags qui décrivent une ambiance plutôt qu'un genre : rangés dans "ressenti"
const MOOD_WORDS = /\b(mellow|chill|chillout|chill-out|laid[- ]?back|relax(ed|ing)?|calm|peaceful|soothing|serene|dreamy|ethereal|atmospheric|ambient mood|melanchol(y|ic)|sad|dark|moody|brooding|gloomy|haunting|somber|sombre|energetic|upbeat|uplifting|happy|joyful|euphoric|aggressive|angry|intense|romantic|sensual|sexy|nostalgic|groovy|groove|tropical|summer(y)?|sunny|warm|cold|introspective|emotional|bittersweet|hypnotic|trippy|playful|quirky|whimsical|epic|cinematic|lush|nocturnal|night|late night|party|danceable|catchy|meditative|spiritual|anxious|lonely|heartbreak|fun|feel good|feel-good|smooth|hazy|lazy|breezy|cozy|cosy|raw|gritty|menacing|tense|eerie|spooky|triumphant|anthemic|wistful|tender|sentimental|mysterious)\b/i;

function isMood(tag) {
  return MOOD_WORDS.test(tag || "");
}

// ---------- Familles de genres ----------
// Grandes familles pour rendre le filtre lisible. Le genre précis de l'album
// ne change pas ; la famille est déduite du genre (ou choisie à la main dans
// « Modifier la fiche », champ album.family).
// Ordre des règles important : "soul jazz" → Jazz, "trip-hop" → Electronic
// (et non Hip-hop), "post-punk" / "dance-punk" → Punk (et non Rock),
// "Folk, World, & Country" (Discogs) → Folk.

const GENRE_FAMILIES = ["Classical", "Black music", "Jazz", "Rock", "Punk", "Pop", "Hip-hop",
                        "Electronic", "Folk", "World music", "Autres"];

const FAMILY_RULES = [
  ["Classical", /classical/],
  ["Jazz", /jazz|swing|bebop|big band|hard bop/],
  ["Electronic", /trip-?hop|electro|techno|house|ambient|downtempo|idm|dubstep|drum ?(&|and|n) ?bass|edm|trance|breakbeat|synthwave|chillwave|glitch|garage/],
  ["Hip-hop", /hip ?-?hop|rap|trap|drill|grime|boom bap/],
  ["Punk", /punk|hardcore|emo|oi!|riot grrrl/],
  ["Rock", /rock|metal|grunge|shoegaze|new wave|no wave|krautrock/],
  ["Black music", /blues|soul|funk|r&b|rnb|rhythm and blues|disco|gospel|motown|doo-?wop/],
  ["Folk", /folk|country|bluegrass|americana|singer-songwriter/],
  ["World music", /world|reggae|dub|dancehall|ska|afro|latin|bossa|samba|salsa|cumbia|tropicalia|zouk|kompa|highlife|rumba|flamenco|fado/],
  ["Pop", /pop|chanson|variété|cabaret/]
];

// Clé d'un morceau pour les étoiles : titre simplifié ("Black Mambo" → "blackmambo"),
// pour retrouver la piste qu'elle vienne de Deezer ou de vos fichiers.
function trackKey(title) {
  return cleanAlbumTitle(title || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]/g, "");
}

// ---------- Icônes favoris ----------
// Album favori : cœur arrondi. Morceau préféré : étoile aux angles arrondis.
// on = plein, sinon contour. Taille et couleur viennent du CSS (currentColor).

function favIcon(on) {
  return '<svg class="fav-icon' + (on ? ' is-on' : '') + '" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M12 20.2c-.3 0-.55-.1-.77-.28C7.4 16.6 3.6 13.3 3.6 9.3c0-2.7 2.1-4.8 4.7-4.8 1.5 0 2.85.7 3.7 1.85.85-1.15 2.2-1.85 3.7-1.85 2.6 0 4.7 2.1 4.7 4.8 0 4-3.8 7.3-7.63 10.62-.22.18-.47.28-.77.28z" ' +
    'fill="' + (on ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
}

function trackIcon(on) {
  return '<svg class="track-icon' + (on ? ' is-on' : '') + '" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M12 3.8 L14.59 9.24 L20.56 10.02 L16.18 14.16 L17.29 20.08 L12 17.2 L6.71 20.08 L7.82 14.16 L3.44 10.02 L9.41 9.24Z" ' +
    'fill="' + (on ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
}

// ---------- Tier (S, A, B) ----------
// album.tier : "S" | "A" | "B" (null = pas classé). Choisi sur la page album,
// filtré dans la collection.
const TIERS = ["S", "A", "B"];
const TIER_NAMES = { S: "Masterpiece", A: "Excellent work", B: "Very good job" };

// ---------- Page artiste ----------
function artistUrl(name) {
  return APP_ROOT + "pages/artist.html?name=" + encodeURIComponent(name || "");
}

// ---------- Nettoyage des styles et genres ----------
// Les sources en ligne (surtout les tags MusicBrainz) mêlent de vrais styles,
// des étiquettes de classement ("offizielle charts", "1–4 wochen") et des
// orthographes différentes d'un même style ("hip hop" / "hip-hop").

// Étiquettes qui ne sont pas des styles
const STYLE_JUNK = /wochen|charts|\b(19|20)\d\d\b|^(drake|drugs|english|french|concept album|eclectic|classical influences|piano|seen live|favorites?|albums? i own|my music|vinyl)$/;

// Orthographes ramenées à une seule (après passage en minuscules)
const STYLE_ALIASES = {
  "neo soul": "neo-soul",
  "jazz funk": "jazz-funk",
  "pop-rock": "pop rock",
  "p.funk": "p-funk",
  "prog rock": "progressive rock",
  "avantgarde": "avant-garde",
  "alt-pop": "alternative pop",
  "minimalist music": "minimalism",
  "conscious": "conscious hip-hop",
  "rap/hip hop": "hip-hop",
  "rap/hip-hop": "hip-hop",
  "hiphop": "hip-hop",
  "r'n'b": "r&b",
  "rnb": "r&b"
};

function cleanStyle(style) {
  let s = String(style || "").trim().toLowerCase().replace(/\s+/g, " ");
  s = s.replace(/hip hop/g, "hip-hop");          // "conscious hip hop" → "conscious hip-hop"
  return STYLE_ALIASES[s] || s;
}

// Styles nettoyés : sans doublon, sans étiquette parasite.
// Le genre fait toujours partie des styles (en premier).
function cleanStyles(list, genre) {
  const g = cleanStyle(genre);
  return [...new Set([g].concat((list || []).map(cleanStyle)))].filter(s => s && !STYLE_JUNK.test(s));
}

// Genre : orthographe unifiée, seule la première lettre en majuscule
// ("Hip Hop", "Rap/Hip Hop" → "Hip-hop" ; "Funk / Soul" → "Funk / soul")
function genreCase(genre) {
  const g = cleanStyle(genre);
  return g ? g.charAt(0).toUpperCase() + g.slice(1) : "";
}

function autoFamily(genre) {
  const g = (genre || "").toLowerCase();
  if (!g) return "";
  const rule = FAMILY_RULES.find(([, re]) => re.test(g));
  return rule ? rule[0] : "Autres";
}

// Famille d'un album : choix manuel, sinon déduite du genre ("" si pas de genre)
function familyOf(album) {
  const manual = album && album.family;
  if (manual && GENRE_FAMILIES.includes(manual)) return manual;   // ancien nom de famille : ignoré
  return autoFamily(album && album.genre);
}

// ---------- Bilan de l'année ----------
// Le bilan d'une année sort à une date tirée au hasard entre le 20 novembre et le
// 15 décembre (toujours la même pour une année donnée). Les années passées sont
// toujours disponibles.
function wrappedDropDate(year) {
  let h = 2166136261;
  String("conductor-" + year).split("").forEach(c => { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); });
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  const offset = (h >>> 0) % 26;                       // 0 … 25 jours après le 20 novembre
  return new Date(year, 10, 20 + offset);              // 20 nov. → 15 déc.
}
function wrappedReady(year, now) {
  now = now || new Date();
  return year < now.getFullYear() || (year === now.getFullYear() && now >= wrappedDropDate(year));
}

// ---------- Couleur dominante des pochettes (js/colors.js) ----------
const COVER_COLORS = [
  ["rouge", "#d64545"], ["orange", "#e8843a"], ["jaune", "#e3c04a"], ["vert", "#4caf6a"],
  ["turquoise", "#3bb5b5"], ["bleu", "#3d74d6"], ["violet", "#8a5cc7"], ["rose", "#e070a8"],
  ["brun", "#8a5a3a"], ["noir", "#111111"], ["gris", "#8a8a8a"], ["blanc", "#f0f0f0"]
];

// ---------- Objectif de la semaine : 1 album découvert ----------
// Découvert = écouté pour la première fois avec le lecteur. Semaine = lundi → dimanche.
const WEEKLY_GOAL = 1;

function weekStart(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

// { count, albums, start, end, daysLeft, done, history: [{ start, count, ok }], streak }
function weeklyGoal(now) {
  now = now || new Date();
  const first = new Map();   // album → première écoute
  Store.raw().forEach(a => (a.plays || []).forEach(p => {
    const d = new Date(p.startedAt || p.at);
    if (isNaN(d)) return;
    const f = first.get(a.id);
    if (!f || d < f.d) first.set(a.id, { a, d });
  }));
  const start = weekStart(now);
  const week = s => { const e = new Date(s); e.setDate(e.getDate() + 7); return e; };
  const inWeek = s => [...first.values()].filter(x => x.d >= s && x.d < week(s));
  const cur = inWeek(start).sort((x, y) => x.d - y.d);
  // Semaines finies : atteint (vert), manqué (rouge), ou avant la première écoute comptée (gris)
  const firstEver = [...first.values()].reduce((m, x) => (!m || x.d < m ? x.d : m), null);
  const history = [];
  for (let i = 8; i >= 1; i--) {
    const s = new Date(start);
    s.setDate(s.getDate() - 7 * i);
    const n = inWeek(s).length;
    const before = !firstEver || week(s) <= weekStart(firstEver);
    history.push({ start: s, count: n, ok: n >= WEEKLY_GOAL, before });
  }
  const done = cur.length >= WEEKLY_GOAL;
  let streak = done ? 1 : 0;
  for (let i = history.length - 1; i >= 0 && history[i].ok; i--) streak += 1;
  const end = week(start);
  return { count: cur.length, albums: cur.map(x => x.a), start, end, done, history, streak,
    daysLeft: Math.ceil((end - now) / 86400000) };
}

// ---------- Durées ----------
// 2505 → "41 min 45 s" ; 3840 → "1 h 4 min"
function formatLength(sec) {
  sec = Math.round(sec || 0);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (h) return h + " h" + (m ? " " + m + " min" : "");
  return m + " min" + (s ? " " + s + " s" : "");
}

// 4 → "4 titres" ; 1 → "1 titre"
function formatTracks(n) {
  return n + " titre" + (n > 1 ? "s" : "");
}

// ---------- Fiches à compléter ----------
// Ce qui peut manquer à un album (page « à compléter », compteur d'insights).
// album.ignoreMissing : critères ignorés pour cet album (× sur l'étiquette).

const ALBUM_CHECKS = [
  { id: "cover",  label: "pochette",        missing: a => !a.cover && !a.serverCover },
  // En ligne seulement : son site a refusé la copie (absente hors ligne)
  { id: "coverlocal", label: "pochette en ligne seulement", missing: a => /^https?:/i.test(a.cover || "") && !!a.coverCacheFailed },
  { id: "genre",  label: "genre",           missing: a => !a.genre },
  { id: "date",   label: "date de sortie",  missing: a => !a.releaseDate && !a.year },
  { id: "tracks", label: "liste des titres", missing: a => !(a.tracks || []).length && !a.trackCount },
  { id: "aggro",  label: "intensité",       missing: a => !a.aggressivity },
  { id: "moods",  label: "ressenti",        missing: a => !(a.moods || []).length },
  // Paroles enregistrées (datastorage/lyrics/) pour chaque morceau : « paroles 3/10 » ; connues
  // une fois les fichiers lus (loadLyricsIndex), jusque-là l'album ne compte pas comme incomplet
  { id: "lyrics", label: "paroles",         missing: a => lyricsGap(a) }
];

// ---------- Paroles enregistrées : quels morceaux en ont ----------
const LYRICS_INDEX = new Map();   // id d'album → Set des titres (simplifiés) qui ont des paroles
let lyricsIndexDone = false;
const lyricsKey = t => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
function lyricsGap(a) {
  const have = LYRICS_INDEX.get(a.id);
  const tracks = a.tracks || [];
  if (!lyricsIndexDone || !tracks.length) return false;
  const n = have ? tracks.filter(t => have.has(lyricsKey(t.title))).length : 0;
  return n < tracks.length ? n + "/" + tracks.length : false;
}
// Lit datastorage/lyrics/<album>.js pour chaque album (par paquets), puis rappelle done()
function loadLyricsIndex(albums, done) {
  if (lyricsIndexDone) { if (done) done(); return; }
  if (typeof Disk === "undefined" || !Disk.lyricsPath) return;
  const ids = albums.filter(a => (a.tracks || []).length).map(a => a.id);
  let i = 0, running = 0;
  const finish = id => {
    const saved = Object.assign({}, (window.CONDUCTOR_LYRICS && window.CONDUCTOR_LYRICS[id]) || {}, (Disk.pendingLyricsFor && Disk.pendingLyricsFor(id)) || {});
    LYRICS_INDEX.set(id, new Set(Object.keys(saved).filter(k => saved[k] && String(saved[k].text || "").trim())));
    running--;
    next();
  };
  const next = () => {
    while (running < 16 && i < ids.length) {
      const id = ids[i++];
      running++;
      const s = document.createElement("script");
      s.src = Disk.lyricsPath(id);
      s.onload = s.onerror = () => { s.remove(); finish(id); };
      document.head.appendChild(s);
    }
    if (!running && i >= ids.length && !lyricsIndexDone) { lyricsIndexDone = true; if (done) done(); }
  };
  next();
}

// Albums de la collection avec au moins un manque (hors critères ignorés)
function incompleteCount(albums) {
  return albums.filter(a => {
    const skip = new Set(a.ignoreMissing || []);
    return ALBUM_CHECKS.some(c => !skip.has(c.id) && c.missing(a));
  }).length;
}

// ---------- Export CSV de la collection ----------
// Séparateur « ; » et BOM UTF-8 : s'ouvre directement dans Excel (version française).
// Écrit dans datastorage/collection.csv à chaque enregistrement (js/disk.js),
// et téléchargeable depuis la page insights.

function collectionCsv(albums) {
  const cell = v => {
    const s = v == null ? "" : String(v);
    return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const length = a => a.duration || (a.tracks || []).reduce((s, t) => s + (t.duration || 0), 0);
  const cols = [
    ["titre", a => a.title],
    ["artiste", a => a.artist],
    ["année", a => (a.releaseDate || "").slice(0, 4) || a.year || ""],
    ["date de sortie", a => a.releaseDate || ""],
    ["genre", a => a.genre || ""],
    ["famille", a => familyOf(a) || ""],
    ["styles", a => (a.styles || []).join(", ")],
    ["ressenti", a => (a.moods || []).join(", ")],
    ["tags", a => (a.tags || []).join(", ")],
    ["label", a => a.label || ""],
    ["tier", a => a.tier ? a.tier + " · " + (TIER_NAMES[a.tier] || "") : ""],
    ["intensité", a => a.aggressivity || ""],
    ["favori", a => a.favorite ? "oui" : ""],
    ["morceaux", a => a.trackCount || (a.tracks || []).length || ""],
    ["durée (min)", a => length(a) ? Math.round(length(a) / 60) : ""],
    ["spins", a => (a.plays || []).length],
    ["dernier spin", a => { const p = a.plays || []; return p.length ? (p[p.length - 1].at || "").slice(0, 10) : ""; }],
    ["ajouté le", a => (a.addedAt || (a.logs && a.logs[0] && a.logs[0].loggedAt) || "").slice(0, 10)],
    ["next up", a => a.nextUp ? "oui" : ""]
  ];
  const sorted = albums.slice().sort((a, b) =>
    (a.artist || "").localeCompare(b.artist || "", "fr", { sensitivity: "base" }) ||
    (a.title || "").localeCompare(b.title || "", "fr", { sensitivity: "base" }));
  const lines = [cols.map(c => c[0]).join(";")]
    .concat(sorted.map(a => cols.map(c => cell(c[1](a))).join(";")));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

const Store = (function () {
  const KEY = "conductor01.albums";
  const SAVED_KEY = "conductor01.savedAt";

  // Au démarrage : si datastorage/collection.js est plus récent que la copie
  // du navigateur (ou si le navigateur est vide), c'est lui qui fait foi.
  // Notes du journal : { "AAAA-MM-JJ": { text, updatedAt } }, écrites avec la
  // collection dans datastorage/collection.js
  const NOTES_KEY = "conductor01.notes";

  // Temps d'écoute par jour (journal) : { "AAAA-MM-JJ": secondes }
  const LISTEN_KEY = "conductor01.listening";
  // conductor. ouvert sur l'A12 (servi par son serveur, Chrome Android) : ses écoutes sont marquées « a12 »
  const ON_A12 = /^https?:$/.test(location.protocol) && /^\/app\//.test(location.pathname) && /Android/.test(navigator.userAgent);

  // Bacs : listes d'albums ordonnées (comme une playlist, mais d'albums)
  //   [{ id, name, albums: [albumId…], cover?, coverAlbum?, createdAt, updatedAt }]
  //   cover : image choisie (data URL JPEG 600 px) ; coverAlbum : pochette d'un de ses albums ;
  //   ni l'un ni l'autre : mosaïque des 4 premières pochettes
  const CRATES_KEY = "conductor01.bacs";
  function loadCrates() {
    try { const c = JSON.parse(localStorage.getItem(CRATES_KEY)); return Array.isArray(c) ? c : []; } catch (e) { return []; }
  }
  function saveCrates(list) {
    localStorage.setItem(CRATES_KEY, JSON.stringify(list));
    localStorage.setItem(SAVED_KEY, new Date().toISOString());
    document.dispatchEvent(new CustomEvent("bacs:changed"));
    if (typeof Disk !== "undefined") Disk.changed();
  }

  // Ancien bac automatique « Jamais écoutés » (retiré) : on l'efface s'il a été créé
  setTimeout(() => {
    try { const c = loadCrates(); if (c.some(b => b.id === "auto-never")) saveCrates(c.filter(b => b.id !== "auto-never")); } catch (e) {}
  }, 0);

  // Albums supprimés de la collection : gardés à part, avec leurs écoutes et leurs thoughts, pour que
  // le journal, les récaps et le Wrapped ne perdent rien. [{ …album, deletedAt, deletedFromBacs: [bacId…] }]
  // Page : insights → « albums supprimés » (remettre dans la collection).
  const DELETED_KEY = "conductor01.deleted";
  function loadDeleted() {
    try { const d = JSON.parse(localStorage.getItem(DELETED_KEY)); return Array.isArray(d) ? d : []; } catch (e) { return []; }
  }
  function saveDeleted(list) {
    localStorage.setItem(DELETED_KEY, JSON.stringify(list));
    localStorage.setItem(SAVED_KEY, new Date().toISOString());
    document.dispatchEvent(new CustomEvent("deleted:changed"));
    if (typeof Disk !== "undefined") Disk.changed();
  }

  function loadListening() {
    try { return JSON.parse(localStorage.getItem(LISTEN_KEY)) || {}; } catch (e) { return {}; }
  }

  function loadNotes() {
    try { return JSON.parse(localStorage.getItem(NOTES_KEY)) || {}; } catch (e) { return {}; }
  }

  function adoptFile(file, force) {
    if (!file || !Array.isArray(file.albums)) return false;
    let localSaved = "";
    try { localSaved = localStorage.getItem(SAVED_KEY) || ""; } catch (e) {}
    if (force || !localSaved || (file.savedAt || "") > localSaved) {
      try {
        localStorage.setItem(KEY, JSON.stringify(file.albums));
        if (file.notes && typeof file.notes === "object") localStorage.setItem(NOTES_KEY, JSON.stringify(file.notes));
        if (file.listening && typeof file.listening === "object") localStorage.setItem(LISTEN_KEY, JSON.stringify(file.listening));
        if (Array.isArray(file.bacs)) localStorage.setItem(CRATES_KEY, JSON.stringify(file.bacs));
        if (Array.isArray(file.deleted)) localStorage.setItem(DELETED_KEY, JSON.stringify(file.deleted));
        localStorage.setItem(SAVED_KEY, file.savedAt || new Date().toISOString());
        return true;
      } catch (e) {
        console.warn("Copie de datastorage dans le navigateur impossible :", e);
      }
    }
    return false;
  }
  adoptFile(window.CONDUCTOR_DATA, false);

  // ---------- Fusion des changements faits sur l'A12 (écouter dehors) ----------
  // base : la collection telle que le PC l'a envoyée au téléphone ; phone : celle du téléphone
  // aujourd'hui. Ce qui diffère entre les deux a été fait sur le téléphone, et s'applique ici,
  // champ par champ, sans écraser ce qui a changé sur le PC entre-temps :
  //  - albums : champs modifiés sur le téléphone ; listes (écoutes, thoughts, journal d'écoute,
  //    morceaux favoris…) fusionnées élément par élément (ajouts et retraits du téléphone) ;
  //    albums ajoutés sur le téléphone ;
  //  - temps d'écoute : ce que le téléphone a ajouté chaque jour ;
  //  - notes du journal : la plus récente ; bacs : comme les albums.
  // Sans base (premier échange) : seulement des ajouts sûrs (écoutes, thoughts, temps d'écoute du
  // jour le plus grand, notes plus récentes, albums inconnus ici).
  const J = v => JSON.stringify(v === undefined ? null : v);
  // Écoute venue du téléphone sans appareil (version d'avant) : marquée « a12 »
  const isPlay = x => x && typeof x === "object" && x.startedAt !== undefined && x.at && x.tracks !== undefined;
  let tagPhone = true;   // écoutes venues de l'A12 : marquées « a12 » (pas pour une sauvegarde restaurée)
  const fromPhone = x => tagPhone && isPlay(x) && !x.device ? Object.assign({}, x, { device: "a12" }) : x;
  const itemKey = x => x && typeof x === "object" ? (x.id || x.startedAt || x.loggedAt || x.at || null) : (typeof x === "string" ? "s:" + x : null);
  // Fusion A12 → PC (addOnly) : l'A12 ne fait qu'ajouter. Rien n'est retiré ni effacé ici, et une
  // valeur changée sur le PC depuis le dernier envoi n'est jamais remplacée par celle du téléphone
  // (une page restée ancienne sur l'A12 ne peut plus effacer ce qui a été fait sur le PC).
  let addOnly = false;
  function mergeList(pc, base, phone) {
    pc = Array.isArray(pc) ? pc : [];
    phone = Array.isArray(phone) ? phone : [];
    const keyed = phone.concat(pc).every(x => itemKey(x) != null);
    if (!keyed) {
      if (addOnly) return pc.length ? pc : phone.slice();
      return base ? phone.slice() : pc;   // liste sans clés (morceaux…) : celle du téléphone
    }
    const b = new Map((base || []).map(x => [itemKey(x), x]));
    const ph = new Map(phone.map(x => [itemKey(x), x]));
    let out = pc.slice();
    // Retirés sur le téléphone. Sauf les écoutes : jamais retirées par la fusion (une collection
    // restée ancienne d'un côté ne doit pas effacer les écoutes faites de l'autre)
    if (base && !addOnly) out = out.filter(x => isPlay(x) || !(b.has(itemKey(x)) && !ph.has(itemKey(x))));
    const idx = new Map(out.map((x, i) => [itemKey(x), i]));
    for (const [k, x] of ph) {
      if (!idx.has(k)) { out.push(fromPhone(x)); continue; }                            // ajouté sur le téléphone
      if (base && b.has(k) && J(b.get(k)) !== J(x)                                      // modifié sur le téléphone
        && (!addOnly || J(out[idx.get(k)]) === J(b.get(k)))) out[idx.get(k)] = x;      // (addOnly : pas modifié ici depuis)
    }
    if (out.some(x => x && x.at && x.startedAt)) out.sort((x, y) => String(x.at).localeCompare(String(y.at)));   // écoutes : dans l'ordre
    return out;
  }
  function mergeRecord(pc, base, phone, stats) {
    const keys = new Set(Object.keys(phone).concat(base ? Object.keys(base) : []));
    for (const k of keys) {
      if (k === "id" || k === "editedAt") continue;
      const bv = base ? base[k] : undefined, pv = phone[k];
      if (base && J(bv) === J(pv)) continue;                       // pas touché sur le téléphone
      if (Array.isArray(pv) || Array.isArray(bv)) {
        const before = J(pc[k]);
        const merged = mergeList(pc[k], base ? bv : null, pv);
        if (J(merged) !== before) {
          if (k === "plays") stats.plays += Math.max(0, merged.length - (pc[k] || []).length);
          if (k === "thoughts") stats.thoughts++;
          pc[k] = merged;
          stats.changed++;
        }
        continue;
      }
      if (!base) continue;                                          // sans base : pas de champ simple
      if (addOnly && (pv === undefined || pv === null || J(pc[k]) !== J(bv))) continue;   // ni effacé, ni remplacé si changé ici
      // addOnly : seulement une modification datée sur l'A12 (editedAt), plus récente que celle d'ici ;
      // une page restée ancienne renvoie des valeurs d'avant, sans date récente : ignorées
      if (addOnly && k !== "updatedAt" && !(String((phone.editedAt || {})[k] || "") > String((pc.editedAt || {})[k] || ""))) continue;
      if (pv === undefined) delete pc[k]; else pc[k] = pv;
      if (addOnly && phone.editedAt && phone.editedAt[k]) pc.editedAt = Object.assign({}, pc.editedAt || {}, { [k]: phone.editedAt[k] });
      stats.changed++;
    }
  }
  function mergePhone(baseFile, phoneFile, opts) {
    addOnly = !!(opts && opts.addOnly);
    tagPhone = !(opts && opts.restore);
    try { return mergePhoneIn(baseFile, phoneFile); } finally { addOnly = false; tagPhone = true; }
  }
  function mergePhoneIn(baseFile, phoneFile) {
    const stats = { plays: 0, thoughts: 0, albums: 0, seconds: 0, notes: 0, bacs: 0, changed: 0 };
    if (!phoneFile || !Array.isArray(phoneFile.albums)) return stats;
    const base = baseFile && Array.isArray(baseFile.albums) ? baseFile : null;
    // Albums
    const albums = load();
    const byId = new Map(albums.map(a => [a.id, a]));
    const baseById = new Map(base ? base.albums.map(a => [a.id, a]) : []);
    const dead = loadDeleted(), deadById = new Map(dead.map(a => [a.id, a]));
    let deadChanged = false;
    // Supprimés sur l'autre appareil (fichier sans cet album dans la collection) : gardés aussi ici, à part
    for (const x of phoneFile.deleted || []) {
      if (x && x.id && !deadById.has(x.id) && !byId.has(x.id)) { dead.push(x); deadById.set(x.id, x); deadChanged = true; }
    }
    for (const ph of phoneFile.albums) {
      if (!ph || !ph.id) continue;
      // Album supprimé ici : il ne revient pas ; ses écoutes et thoughts faites là-bas rejoignent sa fiche gardée
      if (deadById.has(ph.id) && !byId.has(ph.id)) {
        const d = deadById.get(ph.id), before = J(d);
        ["plays", "thoughts"].forEach(k => { if (Array.isArray(ph[k])) d[k] = mergeList(d[k], null, ph[k]); });
        if (J(d) !== before) { deadChanged = true; stats.plays += Math.max(0, (d.plays || []).length - (JSON.parse(before).plays || []).length); }
        continue;
      }
      const pc = byId.get(ph.id), b = baseById.get(ph.id);
      if (!pc) {
        if (!b) {
          if (Array.isArray(ph.plays)) ph.plays = ph.plays.map(fromPhone);
          albums.push(ph); byId.set(ph.id, ph); stats.albums++; stats.plays += (ph.plays || []).length;
        }
        continue;                                                   // supprimé ici depuis : on le laisse
      }
      mergeRecord(pc, b || (base ? null : null), ph, stats);
      // Seule exception à « l'A12 ne fait qu'ajouter » : une ★ retirée sur le téléphone l'est aussi ici
      if (addOnly && ph.unstarred && typeof ph.unstarred === "object") {
        const bu = (b && b.unstarred) || {};
        for (const [k, at] of Object.entries(ph.unstarred)) {
          if (bu[k] === at) continue;                                 // déjà connue au dernier envoi
          if ((pc.favorites || []).includes(k)) { pc.favorites = pc.favorites.filter(x => x !== k); stats.changed++; }
          pc.unstarred = Object.assign({}, pc.unstarred || {}, { [k]: at });
        }
      }
    }
    // Temps d'écoute par jour
    const listening = loadListening();
    const pl = phoneFile.listening || {}, bl = base ? base.listening || {} : null;
    for (const [day, secs] of Object.entries(pl)) {
      if (bl) {
        const d = Math.round((secs || 0) - (bl[day] || 0));
        if (d > 0) { listening[day] = (listening[day] || 0) + d; stats.seconds += d; }
      } else if ((secs || 0) > (listening[day] || 0)) {
        stats.seconds += Math.round(secs - (listening[day] || 0));
        listening[day] = Math.round(secs);
      }
    }
    // Notes du journal : la plus récente
    const notes = loadNotes();
    const pn = phoneFile.notes || {}, bn = base ? base.notes || {} : {};
    for (const day of new Set(Object.keys(pn).concat(Object.keys(bn)))) {
      if (J(pn[day]) === J(bn[day])) continue;
      if (!pn[day]) { if (base && !addOnly && J(notes[day]) === J(bn[day])) { delete notes[day]; stats.notes++; } continue; }
      if (!notes[day] || String(pn[day].updatedAt || "") > String(notes[day].updatedAt || "")) { notes[day] = pn[day]; stats.notes++; }
    }
    // Bacs
    const bacs = loadCrates();
    const bacById = new Map(bacs.map(x => [x.id, x]));
    const baseBacs = new Map(base && Array.isArray(base.bacs) ? base.bacs.map(x => [x.id, x]) : []);
    // A12 → PC (addOnly) : une page restée ancienne sur l'A12 peut renvoyer les bacs d'avant. On ne
    // prend donc d'un bac que ce qui est vraiment plus récent :
    //  - un bac absent d'ici n'est ajouté que s'il a été créé après le dernier envoi du PC (sinon,
    //    c'est un bac supprimé ici qui reviendrait) ;
    //  - un bac existant ici n'est modifié que si sa date de modification sur l'A12 est plus récente.
    const sentAt = base && base.savedAt ? Date.parse(base.savedAt) : 0;
    for (const ph of phoneFile.bacs || []) {
      if (!ph || !ph.id) continue;
      const pc = bacById.get(ph.id), b = baseBacs.get(ph.id);
      if (!pc) {
        if (b) continue;
        if (addOnly && sentAt && !(Date.parse(ph.createdAt || "") > sentAt)) continue;
        bacs.push(ph); stats.bacs++;
        continue;
      }
      if (addOnly && !(String(ph.updatedAt || "") > String(pc.updatedAt || ""))) continue;
      const before = J(pc);
      mergeRecord(pc, b || null, ph, { plays: 0, thoughts: 0, changed: 0 });
      if (J(pc) !== before) stats.bacs++;
    }
    // Bacs supprimés sur le téléphone (et pas modifiés ici depuis)
    let bacsOut = bacs;
    if (base && !addOnly) bacsOut = bacs.filter(x => !(baseBacs.has(x.id) && !(phoneFile.bacs || []).some(y => y.id === x.id) && J(x) === J(baseBacs.get(x.id)) && ++stats.bacs));
    // Enregistrement
    if (stats.changed || stats.albums) save(albums);
    if (stats.seconds) {
      localStorage.setItem(LISTEN_KEY, JSON.stringify(listening));
      document.dispatchEvent(new CustomEvent("listening:changed"));
    }
    if (stats.notes) {
      localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
      document.dispatchEvent(new CustomEvent("notes:changed"));
    }
    if (stats.bacs) saveCrates(bacsOut);
    if (deadChanged) saveDeleted(dead);
    if (stats.seconds || stats.notes) {
      localStorage.setItem(SAVED_KEY, new Date().toISOString());
      if (typeof Disk !== "undefined") Disk.changed();
    }
    return stats;
  }

  // Un album supprimé qu'on ajoute de nouveau revient tel qu'il était (écoutes, thoughts, bacs)
  function reviveSame(album) {
    const d = findSame(loadDeleted(), album);
    if (d && !findSame(load(), album)) Store.restore(d.id);
  }

  function load() {
    let albums;
    try {
      albums = JSON.parse(localStorage.getItem(KEY)) || [];
    } catch (e) {
      return [];
    }
    // Nettoie aussi les titres des albums déjà enregistrés
    albums.forEach(a => {
      a.title = cleanAlbumTitle(a.title);
      if (a.genre) a.genre = genreCase(a.genre);
      // Anciens "mots-clés" : les ambiances vont dans le ressenti, le reste dans les styles
      if (Array.isArray(a.keywords) && a.keywords.length) {
        const low = x => String(x).toLowerCase();
        const genre = low(a.genre || "");
        a.moods = [...new Set((a.moods || []).map(low).concat(a.keywords.filter(isMood).map(low)))];
        a.styles = [...new Set((a.styles || []).map(low).concat(a.keywords.filter(k => !isMood(k)).map(low)))]
          .filter(st => st !== genre);
        a.keywords = [];
      }
      if (Array.isArray(a.moods)) a.moods = a.moods.map(m => String(m).toLowerCase());
      // Styles en minuscules, nettoyés (étiquettes parasites, doublons d'orthographe), genre inclus
      if (Array.isArray(a.styles) || a.genre) a.styles = cleanStyles(a.styles, a.genre);
      // Notes et avis : fonction retirée, on efface ce qui aurait été saisi
      delete a.rating; delete a.review; delete a.reviewAt;
      // Le code est passé dans app/ : les pochettes locales sont un dossier plus haut
      if (a.cover && a.cover.startsWith("datastorage/")) a.cover = "../" + a.cover;
      // Bacs : fonctionnalité retirée, on efface ce qui aurait été rangé
      delete a.crates;
      // Écoutes en double (même début d'écoute : deux onglets…) : on garde la dernière, la plus complète
      if (Array.isArray(a.plays) && a.plays.length > 1) {
        const lastOf = {};
        a.plays.forEach((p, i) => { if (p && p.startedAt) lastOf[p.startedAt] = i; });
        a.plays = a.plays.filter((p, i) => !p || !p.startedAt || lastOf[p.startedAt] === i);
      }
      // Album ajouté plusieurs fois : on garde le premier ajout (et les commentaires écrits)
      if (Array.isArray(a.logs) && a.logs.length > 1) {
        a.logs = a.logs.filter((log, i) => i === 0 || (log.review || "").trim());
      }
    });
    return albums;
  }

  function save(albums) {
    localStorage.setItem(KEY, JSON.stringify(albums));
    localStorage.setItem(SAVED_KEY, new Date().toISOString());
    document.dispatchEvent(new CustomEvent("albums:changed"));
    // Écriture dans datastorage (si le dossier est connecté)
    if (typeof Disk !== "undefined") Disk.changed();
  }

  // Données modifiées ailleurs (le cadre ↔ l'enveloppe) : chacun se met à jour.
  // Une page du cadre a modifié les données : l'enveloppe les écrit dans datastorage.
  window.addEventListener("storage", e => {
    if (e.key === LISTEN_KEY) {
      document.dispatchEvent(new CustomEvent("listening:changed"));
      return;
    }
    if (e.key === CRATES_KEY) {
      document.dispatchEvent(new CustomEvent("bacs:changed"));
      if (typeof Disk !== "undefined") Disk.changed();
      return;
    }
    if (e.key === NOTES_KEY) {
      document.dispatchEvent(new CustomEvent("notes:changed"));
      if (typeof Disk !== "undefined") Disk.changed();
      return;
    }
    if (e.key !== KEY) return;
    document.dispatchEvent(new CustomEvent("albums:changed"));
    if (typeof Disk !== "undefined") Disk.changed();
  });

  function simplify(str) {
    return (str || "").normalize("NFD").replace(/[̀-ͯ]/g, "")
      .toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  // Next up : un album quitte le rang `rank` → ceux d'après remontent d'un rang
  function closeRank(albums, rank) {
    albums.forEach(a => { if (a.nextUp && a.priority > rank) a.priority -= 1; });
  }

  function leaveNextUp(albums, entry) {
    if (entry.priority) closeRank(albums, entry.priority);
    delete entry.nextUp;
    delete entry.nextUpAt;
    delete entry.priority;
    delete entry.nextUpOrder;
    entry.addedAt = new Date().toISOString();
  }

  function sameAlbum(a, b) {
    return a.id === b.id ||
      (simplify(a.artist) === simplify(b.artist) && simplify(a.title) === simplify(b.title));
  }

  // Comparaison large, pour repérer un album déjà là sous un autre nom :
  // « The Beatles » = « Beatles », « A & B » = « A », « Revolver (Remastered 2009) »,
  // « Abbey Road [Super Deluxe] » = « Abbey Road », « & » = « and »…
  function plain(str) {
    return (str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }
  function looseArtist(str) {
    const main = plain(str).split(/\s*(?:,|&|\+|\/|;)\s*|\s+(?:feat\.?|ft\.?|featuring|with|and|et|x|vs\.?)\s+/)[0];
    return main.replace(/^the\s+/, "").replace(/[^a-z0-9]/g, "");
  }
  function looseTitle(str) {
    const t = plain(cleanAlbumTitle(str)).replace(/\s*[(\[][^()\[\]]*[)\]]/g, " ").replace(/&/g, " and ");
    return t.trim().replace(/^the\s+/, "").replace(/[^a-z0-9]/g, "");
  }
  // L'album déjà enregistré qui correspond (même id, même nom, ou nom très proche)
  function findSame(albums, album) {
    const exact = albums.find(a => sameAlbum(a, album));
    if (exact) return exact;
    const t = looseTitle(album.title), r = looseArtist(album.artist);
    if (!t || !r) return null;
    return albums.find(a => looseTitle(a.title) === t && looseArtist(a.artist) === r) || null;
  }

  function lastLoggedAt(album) {
    const logs = album.logs || [];
    return logs.length ? logs[logs.length - 1].loggedAt : "";
  }

  return {
    // Données brutes, pour l'écriture sur le disque
    raw() {
      return load();
    },

    // Écouter dehors (js/phone-sync.js, js/phone-mode.js)
    mergePhone,
    // Sur le téléphone : collection reçue du PC, adoptée tout de suite (les pages se mettent à jour)
    adoptData(file) {
      if (!adoptFile(file, true)) return false;
      ["albums:changed", "listening:changed", "notes:changed", "bacs:changed"].forEach(t => document.dispatchEvent(new CustomEvent(t)));
      return true;
    },

    // ---------- Temps d'écoute par jour ----------
    listening() {
      return loadListening();
    },

    // { "AAAA-MM-JJ": secondes } ajoutées au total de chaque jour
    addListening(byDay) {
      const days = Object.keys(byDay || {}).filter(k => byDay[k] > 0);
      if (!days.length) return;
      const all = loadListening();
      days.forEach(k => { all[k] = Math.round((all[k] || 0) + byDay[k]); });
      localStorage.setItem(LISTEN_KEY, JSON.stringify(all));
      localStorage.setItem(SAVED_KEY, new Date().toISOString());
      document.dispatchEvent(new CustomEvent("listening:changed"));
      if (typeof Disk !== "undefined") Disk.changed();
    },

    // ---------- Bacs ----------
    bacs() {
      return loadCrates();
    },
    bac(id) {
      return loadCrates().find(c => c.id === id) || null;
    },
    // Bacs qui contiennent cet album
    bacsOf(albumId) {
      return loadCrates().filter(c => (c.albums || []).includes(albumId));
    },
    createBac(name, albumIds) {
      const list = loadCrates();
      const now = new Date().toISOString();
      const bac = { id: "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        name: String(name || "").trim() || "Nouveau bac", albums: [...new Set(albumIds || [])], createdAt: now, updatedAt: now };
      // Date d'entrée de chaque album dans le bac (tri « ajouts récents / anciens »)
      bac.added = {};
      bac.albums.forEach(a => { bac.added[a] = now; });
      list.push(bac);
      saveCrates(list);
      return bac;
    },
    // patch : { name }, { albums: [ids…] } (ordre compris), { description }, { cover }, { coverAlbum }
    updateBac(id, patch) {
      const list = loadCrates();
      const bac = list.find(c => c.id === id);
      if (!bac) return null;
      if (patch.name != null) bac.name = String(patch.name).trim() || bac.name;
      if (Array.isArray(patch.albums)) {
        // Date d'entrée dans le bac : notée pour les nouveaux albums, oubliée pour les retirés
        // (les albums mis avant cette fonction n'en ont pas : ils comptent comme les plus anciens)
        const now = new Date().toISOString();
        const before = new Set(bac.albums || []);
        const added = bac.added || {};
        bac.albums = [...new Set(patch.albums)];
        bac.added = {};
        bac.albums.forEach(a => {
          if (added[a]) bac.added[a] = added[a];
          else if (!before.has(a)) bac.added[a] = now;
        });
      }
      if ("cover" in patch) { if (patch.cover) bac.cover = patch.cover; else delete bac.cover; }
      if ("coverAlbum" in patch) { if (patch.coverAlbum) bac.coverAlbum = patch.coverAlbum; else delete bac.coverAlbum; }
      // Description (facultative) : vide = retirée ; publiée aussi sur le profil public
      if ("description" in patch) { const d = String(patch.description || "").trim().slice(0, 1000); if (d) bac.description = d; else delete bac.description; }
      bac.updatedAt = new Date().toISOString();
      saveCrates(list);
      return bac;
    },
    deleteBac(id) {
      saveCrates(loadCrates().filter(c => c.id !== id));
    },
    // Ajoute (à la fin) ou retire un album d'un bac
    toggleInBac(id, albumId, on) {
      const bac = loadCrates().find(c => c.id === id);
      if (!bac) return null;
      const has = bac.albums.includes(albumId);
      const want = on == null ? !has : !!on;
      if (want === has) return bac;
      return this.updateBac(id, { albums: want ? bac.albums.concat(albumId) : bac.albums.filter(x => x !== albumId) });
    },

    // ---------- Notes du journal ----------
    notes() {
      return loadNotes();
    },

    note(day) {
      return loadNotes()[day] || null;
    },

    // Texte vide : la note est supprimée
    setNote(day, text) {
      const notes = loadNotes();
      text = (text || "").replace(/\s+$/, "");
      if (text.trim()) notes[day] = { text, updatedAt: new Date().toISOString() };
      else delete notes[day];
      localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
      localStorage.setItem(SAVED_KEY, new Date().toISOString());
      document.dispatchEvent(new CustomEvent("notes:changed"));
      if (typeof Disk !== "undefined") Disk.changed();
    },

    savedAt() {
      try { return localStorage.getItem(SAVED_KEY) || ""; } catch (e) { return ""; }
    },

    // Tous les albums, le dernier loggé en premier
    // La collection (albums écoutés) ; les albums « next up » sont à part
    all() {
      return load().filter(a => !a.nextUp)
        .sort((a, b) => lastLoggedAt(b).localeCompare(lastLoggedAt(a)));
    },

    // Next up : albums repérés, pas encore écoutés. Ordre choisi à la main
    // (glisser-déposer, album.nextUpOrder) ; les nouveaux, pas encore placés,
    // en tête, du plus récent au plus ancien.
    nextUp() {
      const recent = (a, b) => (b.nextUpAt || "").localeCompare(a.nextUpAt || "");
      return load().filter(a => a.nextUp).sort((a, b) => {
        const x = a.nextUpOrder, y = b.nextUpOrder;
        if (x == null && y == null) return recent(a, b);
        if (x == null) return -1;
        if (y == null) return 1;
        return x - y || recent(a, b);
      });
    },

    // Ordre d'une liste next up après un glisser-déposer : ids dans le nouvel ordre
    setNextUpOrder(ids) {
      const albums = load();
      ids.forEach((id, i) => {
        const a = albums.find(x => x.id === id);
        if (a && a.nextUp) a.nextUpOrder = i;
      });
      save(albums);
    },

    // Top 5 réordonné (glisser-déposer) : ces albums prennent les rangs 1, 2, 3…
    // Les albums en attente au-delà du 5e rang gardent leur place derrière.
    setTop(ids) {
      const albums = load();
      const waiting = albums.filter(a => a.nextUp && a.priority && !ids.includes(a.id))
        .sort((a, b) => a.priority - b.priority);
      ids.forEach((id, i) => {
        const a = albums.find(x => x.id === id);
        if (a && a.nextUp) a.priority = i + 1;
      });
      // (seulement si un rang est déjà pris : ils passent derrière)
      let next = ids.length + 1;
      waiting.forEach(a => { if (a.priority < next) a.priority = next; next = a.priority + 1; });
      save(albums);
    },

    // Priorité 1 à 5 dans next up (null = pas de priorité choisie).
    // Rang déjà pris : cet album et ceux d'après descendent d'un rang. Le 5e
    // passe 6e : hors du top 5 mais gardé en attente, il y revient si une place
    // se libère. Changer ou retirer un rang fait remonter les suivants.
    setPriority(id, rank) {
      const albums = load();
      const album = albums.find(a => a.id === id);
      if (!album) return null;
      if (album.priority) {
        const old = album.priority;
        delete album.priority;
        closeRank(albums, old);
      }
      if (rank) {
        albums.forEach(a => {
          if (a.nextUp && a.priority >= rank) a.priority += 1;
        });
        album.priority = rank;
      }
      save(albums);
      return album;
    },

    // "collection", "nextup" ou null
    statusOf(album) {
      const found = findSame(load(), album);
      return found ? (found.nextUp ? "nextup" : "collection") : null;
    },

    // Ajoute à Next up (sans écoute). Déjà présent : on ne touche à rien.
    addNextUp(album) {
      const albums = load();
      const existing = findSame(albums, album);
      if (existing) return existing;
      const entry = Object.assign({}, album, { logs: [], nextUp: true, nextUpAt: new Date().toISOString() });
      if (entry.genre) entry.genre = genreCase(entry.genre);
      albums.push(entry);
      save(albums);
      return entry;
    },

    get(id) {
      return load().find(a => a.id === id) || null;
    },

    // Modifie les champs d'un album (titre, cover, intensité…)
    update(id, patch) {
      const albums = load();
      const album = albums.find(a => a.id === id);
      if (!album) return null;
      // Date de modification de chaque champ simple (tier, intensité, genre…) : la synchro A12 → PC ne
      // reprend une valeur de l'A12 que si elle y a été modifiée plus récemment (voir mergeRecord)
      const stamp = Object.keys(patch).filter(k => !/^(plays|logs|thoughts|favorites|unstarred|tracks|editedAt|cover\w*|serverCover|enrichedAt)$/.test(k) && (patch[k] === null || typeof patch[k] !== "object" || Array.isArray(patch[k])));
      if (stamp.length) {
        const now = new Date().toISOString();
        patch = Object.assign({}, patch, { editedAt: Object.assign({}, album.editedAt || {}, ...stamp.map(k => ({ [k]: now }))) });
      }
      // ★ retirée : notée (unstarred) pour que le retrait fait sur l'A12 passe aussi sur le PC
      if (Array.isArray(patch.favorites)) {
        const now = new Date().toISOString(), next = new Set(patch.favorites);
        const un = Object.assign({}, album.unstarred || {});
        (album.favorites || []).forEach(k => { if (!next.has(k)) un[k] = now; });
        next.forEach(k => { delete un[k]; });
        if (Object.keys(un).length) patch = Object.assign({}, patch, { unstarred: un });
        else if (album.unstarred) { delete album.unstarred; }
      }
      Object.assign(album, patch);
      if (album.genre) album.genre = genreCase(album.genre);
      if (Array.isArray(album.styles) || album.genre) album.styles = cleanStyles(album.styles, album.genre);
      save(albums);
      return album;
    },

    // Supprimer : un album « next up » part simplement ; un album de la collection est gardé à part
    // (écoutes, thoughts, temps : le journal, les récaps et le Wrapped ne perdent rien), retiré de ses bacs.
    remove(id) {
      const albums = load();
      const gone = albums.find(a => a.id === id);
      if (gone && gone.nextUp && gone.priority) closeRank(albums, gone.priority);
      if (gone && !gone.nextUp) {
        const bacs = loadCrates();
        const inBacs = bacs.filter(b => (b.albums || []).includes(id));
        if (inBacs.length) {
          const now = new Date().toISOString();
          inBacs.forEach(b => { b.albums = b.albums.filter(x => x !== id); b.updatedAt = now; });
          saveCrates(bacs);
        }
        const dead = loadDeleted().filter(a => a.id !== id);
        dead.push(Object.assign({}, gone, { deletedAt: new Date().toISOString(), deletedFromBacs: inBacs.map(b => b.id) }));
        saveDeleted(dead);
      }
      save(albums.filter(a => a.id !== id));
    },

    // Albums supprimés (les plus récents d'abord) ; en remettre un dans la collection (et ses bacs)
    deleted() {
      return loadDeleted().slice().sort((a, b) => String(b.deletedAt || "").localeCompare(String(a.deletedAt || "")));
    },
    getDeleted(id) {
      return loadDeleted().find(a => a.id === id) || null;
    },
    restore(id) {
      const dead = loadDeleted();
      const d = dead.find(a => a.id === id);
      if (!d) return null;
      const albums = load();
      if (!albums.some(a => a.id === id)) {
        const back = Object.assign({}, d);
        delete back.deletedAt; delete back.deletedFromBacs;
        albums.push(back);
        save(albums);
      }
      const bacs = loadCrates();
      let touched = false;
      (d.deletedFromBacs || []).forEach(bid => {
        const b = bacs.find(x => x.id === bid);
        if (b && !b.albums.includes(id)) { b.albums.push(id); b.updatedAt = new Date().toISOString(); touched = true; }
      });
      if (touched) saveCrates(bacs);
      saveDeleted(dead.filter(a => a.id !== id));
      return Store.get(id);
    },
    // Pour les statistiques (journal, récaps, Wrapped) : la collection et les albums supprimés
    rawAll() {
      return load().concat(loadDeleted());
    },

    // Même album = même identifiant, ou même artiste + même titre
    // (évite les doublons quand un album vient de Deezer puis de Discogs)
    has(album) {
      const found = findSame(load(), album);
      return !!(found && !found.nextUp);
    },

    // Plusieurs albums modifiés d'un coup, une seule écriture : { id: { champ: valeur } }
    patchMany(patches) {
      const albums = load();
      let n = 0;
      albums.forEach(a => { if (patches[a.id]) { Object.assign(a, patches[a.id]); n += 1; } });
      if (n) save(albums);
      return n;
    },

    // L'album déjà enregistré (collection ou next up) qui correspond, sinon null
    same(album) {
      return findSame(load(), album);
    },

    // Ajoute un album sans écoute (import depuis vos fichiers)
    addAlbum(album) {
      reviveSame(album);
      const albums = load();
      const existing = findSame(albums, album);
      if (existing) return existing;
      const entry = Object.assign({}, album, { logs: [], addedAt: new Date().toISOString() });
      if (entry.genre) entry.genre = genreCase(entry.genre);
      albums.push(entry);
      save(albums);
      return entry;
    },

    // Ajoute une écoute ; crée l'album s'il n'est pas encore dans la collection
    logAlbum(album, log) {
      reviveSame(album);
      const albums = load();
      let entry = findSame(albums, album);
      // Déjà dans la collection : pas de second ajout
      if (entry && !entry.nextUp) return entry;
      if (!entry) {
        entry = Object.assign({}, album, { logs: [], addedAt: new Date().toISOString() });
        if (entry.genre) entry.genre = genreCase(entry.genre);
        albums.push(entry);
      }
      // Album « next up » enregistré depuis la fenêtre d'ajout : il entre dans la collection
      if (entry.nextUp) leaveNextUp(albums, entry);
      entry.logs = entry.logs || [];
      entry.logs.push(Object.assign({}, log, { loggedAt: new Date().toISOString() }));
      save(albums);
      return entry;
    },

    // Next up → collection (un ajout, pas une écoute)
    toCollection(id) {
      const albums = load();
      const entry = albums.find(a => a.id === id);
      if (!entry) return null;
      if (entry.nextUp) leaveNextUp(albums, entry);
      save(albums);
      return entry;
    },

    // Écoute d'album comptée par le lecteur (90 % des morceaux écoutés).
    // album.plays : [{ at, tracks, of, source }] — à exploiter plus tard (stats…)
    addPlay(id, play) {
      const albums = load();
      const entry = albums.find(a => a.id === id);
      if (!entry) return null;
      const rec = Object.assign({ at: new Date().toISOString() }, play);
      if (ON_A12 && !rec.device) rec.device = "a12";   // écoute faite dehors (wrapped : A12 · PC)
      // Filet de sécurité (deux onglets…) : une écoute complète ne peut pas finir moins de 80 % de sa
      // durée après la précédente du même album → doublon, ignoré
      const prev = (entry.plays || [])[(entry.plays || []).length - 1];
      // Même écoute déjà comptée (même début) : la nouvelle, plus complète, la remplace
      if (prev && prev.startedAt && prev.startedAt === rec.startedAt) {
        entry.plays = entry.plays.slice(0, -1).concat([rec]);
        save(albums);
        return entry;
      }
      if (prev && prev.at && rec.seconds > 0 && Math.abs(new Date(rec.at) - new Date(prev.at)) < rec.seconds * 800) return entry;
      entry.plays = (entry.plays || []).concat([rec]);
      save(albums);
      return entry;
    }
  };
})();

// Année de sortie cliquable : mène à la collection filtrée sur sa décennie (?decennie=1970).
// Dans une carte ou une ligne qui est déjà un lien vers l'album : le clic ne l'ouvre pas.
function yearLink(year) {
  const y = Number(year);
  const span = document.createElement("span");
  span.textContent = String(year);
  if (!y) return span;
  const decade = y < 1950 ? "avant" : String(Math.floor(y / 10) * 10);
  const home = /\/pages\//.test(location.pathname) ? "../index.html" : "index.html";
  span.className = "year-link";
  span.setAttribute("role", "link");
  span.title = decade === "avant" ? "Albums d'avant 1950" : "Albums des années " + decade.slice(2) + " (" + decade + "–" + (Number(decade) + 9) + ")";
  span.addEventListener("click", e => {
    e.preventDefault();
    e.stopPropagation();
    location.href = home + "?decennie=" + decade;
  });
  return span;
}

// Titre de morceau sans les invités : « GRAVITY (ft. Tyler, The Creator) » → « GRAVITY »
// (affichage du lecteur seulement ; le titre complet reste dans les données)
function stripFeat(title) {
  const t = String(title || "");
  const out = t
    .replace(/\s*[\(\[]\s*(?:feat\.?|ft\.?|featuring)\s[^\)\]]*[\)\]]/gi, "")
    .replace(/\s+(?:feat\.|ft\.|featuring)\s.+$/i, "")
    .trim();
  return out || t;
}
