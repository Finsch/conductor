// conductor. — sur le téléphone (A12), ouvert depuis le serveur de Termux
//
// - Réglages envoyés par le PC (« Envoyer vers le téléphone ») : connexion à Navidrome,
//   pointée sur le Navidrome du téléphone lui-même (http://127.0.0.1:4533), et l'index des albums.
// - Écran d'accueil : un toucher « Commencer » (Chrome sur Android ne lance le son qu'après un
//   geste sur la page ; ensuite la télécommande peut tout faire), l'adresse et le QR code de la
//   télécommande pour l'iPhone, l'état de Navidrome. Réduit ensuite en une pastille en haut.
// Tourne dans l'enveloppe (conductor.html).

const PhoneMode = (function () {
  if (window.top !== window || typeof PhoneDir === "undefined" || !PhoneDir.likely) return { active: () => false };

  const SETTINGS_AT = "conductor01.phone.settingsAt";
  const LOCAL_NAVIDROME = "http://127.0.0.1:4533";
  let active = false;

  // ---------- Réglages du PC ----------
  async function applySettings() {
    let s = null;
    try { s = (await (await fetch("/api/settings", { cache: "no-store" })).json()).settings; } catch (e) {}
    if (!s || !s.sentAt) return;
    let seen = "";
    try { seen = localStorage.getItem(SETTINGS_AT) || ""; } catch (e) {}
    if (s.sentAt <= seen) return;
    Object.entries(s.local || {}).forEach(([k, v]) => {
      if (!/^conductor01\./.test(k)) return;
      if (k === "conductor01.server" && v && typeof v === "object") {
        // Navidrome tourne sur ce téléphone : son adresse locale d'abord
        const urls = [LOCAL_NAVIDROME].concat((v.urls || [v.url]).filter(u => u && u !== LOCAL_NAVIDROME));
        v = Object.assign({}, v, { url: LOCAL_NAVIDROME, urls });
      }
      try { localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); } catch (e) {}
    });
    try { localStorage.setItem(SETTINGS_AT, s.sentAt); } catch (e) {}
  }

  // ---------- Écran d'accueil ----------
  let box = null, pill = null, info = null;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  async function loadInfo() {
    try { info = await (await fetch("/api/info", { cache: "no-store" })).json(); } catch (e) { info = null; }
    return info;
  }
  const remoteAddr = () => info && (info.addresses || [])[0];

  async function navidromeOk() {
    if (typeof Server === "undefined" || !Server.config || !Server.config()) return null;
    try { return !!(await Server.autoSelect()); } catch (e) { return false; }
  }

  async function render() {
    await loadInfo();
    const addr = remoteAddr();
    const body = box.querySelector(".pm-body");
    const rows = [];
    rows.push(el("h1", "pm-title", "conductor."));
    rows.push(el("p", "pm-sub", "sur ce téléphone · la musique joue ici, l'iPhone pilote"));
    const nav = await navidromeOk();
    rows.push(el("p", "pm-line " + (nav ? "is-ok" : "is-warn"),
      nav === null ? "Navidrome : pas encore réglé (faites « Envoyer vers le téléphone » depuis le PC)."
        : nav ? "Navidrome : prêt." : "Navidrome ne répond pas : lancez-le dans Termux (bouton conductor-ON)."));
    if (addr && info) {
      rows.push(el("p", "pm-line", "Télécommande, sur l'iPhone :"));
      rows.push(el("p", "pm-addr", addr.url.replace(/^http:\/\//, "")));
      const qr = el("div", "pm-qr");
      try { qr.innerHTML = QR.svg(addr.url + "/#k=" + info.key, { size: 190 }); } catch (e) {}
      rows.push(qr);
      rows.push(el("p", "pm-line", "Scannez avec l'appareil photo de l'iPhone, ou code " + info.pin + "."));
      // Autres adresses (Tailscale…) : si la première ne répond pas depuis l'iPhone
      const others = (info.addresses || []).slice(1);
      if (others.length) rows.push(el("p", "pm-hint", "Sinon : " + others.map(a => a.url.replace(/^http:\/\//, "") + " (" + a.label + ")").join(" · ")));
    } else {
      rows.push(el("p", "pm-line is-warn", "Pas de réseau : connectez ce téléphone au partage de connexion de l'iPhone, ou activez Tailscale."));
    }
    // Interface : téléphone (allure iPhone) ou complète (comme sur le PC)
    let full = false;
    try { full = localStorage.getItem("conductor01.phone.fullUi") === "1"; } catch (e) {}
    const ui = el("button", "btn pm-ui", full ? "Passer à l'interface téléphone" : "Passer à l'interface complète");
    ui.type = "button";
    ui.addEventListener("click", () => {
      try { full ? localStorage.removeItem("conductor01.phone.fullUi") : localStorage.setItem("conductor01.phone.fullUi", "1"); } catch (e) {}
      location.replace(location.pathname);
    });
    const go = el("button", "btn pm-go", "Commencer");
    go.type = "button";
    go.addEventListener("click", () => { box.hidden = true; renderPill(); });
    rows.push(go, ui);
    rows.push(el("p", "pm-hint", "Un toucher suffit : Chrome ne joue le son qu'après un geste sur la page. Ensuite l'écran peut s'éteindre."));
    body.replaceChildren(...rows);
  }

  function renderPill() {
    const addr = remoteAddr();
    pill.textContent = addr ? "télécommande : " + addr.url.replace(/^http:\/\//, "") + " · code " + info.pin : "conductor. sur le téléphone";
    pill.hidden = false;
  }

  function open() {
    box.hidden = false;
    pill.hidden = true;
    render();
  }

  async function start() {
    if (!(await PhoneDir.available())) return;
    active = true;
    document.documentElement.classList.add("is-phone");
    await applySettings();
    box = el("div", "pm-screen");
    box.append(el("div", "pm-body"));
    pill = el("button", "pm-pill");
    pill.type = "button";
    pill.hidden = true;
    pill.addEventListener("click", open);
    document.body.append(box, pill);
    render();
    watchSync();
    // Réseau changé (partage de connexion activé après coup…) : adresse à jour
    setInterval(() => { if (!box.hidden) render(); else loadInfo().then(renderPill); }, 15000);
  }

  // ---------- Collection reçue du PC ----------
  // Pendant la synchro, le PC envoie sa collection (fusionnée avec ce qui a été fait ici) : la page
  // la reprend, puis réapplique ce qu'elle a fait depuis le dernier passage du PC. Repère : la
  // signature de l'envoi (pas l'heure), gardée une fois reprise ; vérifiée au démarrage, toutes les
  // 4 s, au retour au premier plan, et quand le serveur refuse une écriture (envoi pas encore repris).
  const ADOPT_KEY = "conductor01.phone.adopted";
  function watchSync() {
    let busy = false;
    const parse = t => t ? JSON.parse(t.replace(/^[\s\S]*?window\.CONDUCTOR_DATA\s*=\s*/, "").replace(/;\s*$/, "")) : null;
    async function check() {
      if (busy) return;
      busy = true;
      try {
        const { push } = await (await fetch("/api/sync-stamp", { cache: "no-store" })).json();
        let adopted = "";
        try { adopted = localStorage.getItem(ADOPT_KEY) || ""; } catch (e) {}
        if (push && push !== adopted) {
          // Ce qu'il y a ici maintenant, et ce que le PC a lu à son passage : la différence a été
          // faite ici depuis (écoute finie, temps d'écoute…) et doit survivre à la reprise
          const mine = { albums: Store.raw(), notes: Store.notes(), listening: Store.listening(), bacs: Store.bacs(), deleted: Store.deleted() };
          const pulled = parse((await (await fetch("/api/sync-pulled", { cache: "no-store" })).json()).text);
          const data = parse(await (await fetch("/datastorage/collection.js?t=" + Date.now(), { cache: "no-store" })).text());
          if (data && Store.adoptData(data)) {
            window.CONDUCTOR_DATA = data;
            if (pulled) Store.mergePhone(pulled, mine);   // réapplique ce qui a été fait ici depuis
          }
          try { localStorage.setItem(ADOPT_KEY, push); } catch (e) {}
          if (typeof Disk !== "undefined" && Disk.changed) Disk.changed();   // écriture refusée avant : on la refait
        }
      } catch (e) {
      } finally {
        busy = false;
      }
    }
    check();
    setInterval(check, 4000);
    window.addEventListener("phone:stale-write", () => setTimeout(check, 200));
    document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
  }

  // Réglages appliqués au plus tôt (avant la reprise de la lecture)
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  return { active: () => active, open };
})();
