// conductor. — collection : rappel de mise à jour du profil public (js/profile-publish.js)
// Affiché une fois par ouverture de l'application, si le profil a déjà été publié et que la
// dernière publication date d'une semaine ou plus.

(function () {
  const box = document.getElementById("profile-notice");
  if (!box) return;
  const EVERY_DAYS = 7;
  let open = "", seen = "", last = null;
  try {
    open = sessionStorage.getItem("conductor01.appOpen") || "";
    seen = sessionStorage.getItem("conductor01.profileNoticeSeen") || "";
    last = JSON.parse(localStorage.getItem("conductor01.profile.last") || "null");
  } catch (e) {}
  if (!open || open === seen || !last || !last.at) return;   // jamais publié : pas de rappel
  const days = Math.floor((Date.now() - new Date(last.at).getTime()) / 86400000);
  if (!(days >= EVERY_DAYS)) return;
  try { sessionStorage.setItem("conductor01.profileNoticeSeen", open); } catch (e) {}

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  const text = el("span", "goal-text");
  text.append(el("span", "goal-kicker", "profil"),
    document.createTextNode("· dernière mise à jour il y a " + days + " jours"));
  const go = el("button", "goal-link text-btn", "mettre à jour →");
  go.type = "button";
  go.addEventListener("click", () => {
    if (window.top !== window) parent.postMessage({ conductor: true, type: "cmd", name: "profilePublish", args: [] }, "*");
    else if (window.ProfilePublish) ProfilePublish.open();
  });
  const close = el("button", "icon-btn", "×");
  close.type = "button";
  close.title = "Masquer";
  close.setAttribute("aria-label", "Masquer");
  close.addEventListener("click", () => { box.hidden = true; });
  box.append(text, go, close);
  box.hidden = false;
  // Profil publié (fenêtre Profil public) : le rappel disparaît
  window.addEventListener("storage", e => { if (e.key === "conductor01.profile.last" && e.newValue) box.hidden = true; });
})();
