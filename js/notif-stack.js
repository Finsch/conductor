// conductor. — pile des notifications, en bas à gauche (enveloppe)
//
// Bandeau datastorage, synchro PC ↔ A12, « Reprendre ici »… : chacun
// garde son élément, posé dans cette pile, empilés de bas en haut (le premier arrivé en bas).
// À droite, la place reste au mini-lecteur et à la file d'attente.

const NotifStack = (function () {
  let box = null;
  function stack() {
    if (!box) {
      box = document.createElement("div");
      box.className = "notif-stack";
      (document.body || document.documentElement).appendChild(box);
    }
    return box;
  }
  return {
    add(el) {
      const s = stack();
      if (el.parentNode !== s) s.appendChild(el);
      return el;
    }
  };
})();
