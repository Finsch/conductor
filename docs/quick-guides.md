# Quick guide : écouter dehors avec l'A12

Les trois gestes courants, en version courte. Première installation, réglages Android, Tailscale et
dépannage : `docs/ecouter-dehors.md` (guide complet). Les mêmes guides sont dans les manuels de l'app
(section « quick guide »).

---

## 1. conductor-noPC : l'A12 et l'iPhone, sans le PC

Dehors : la musique sur l'A12 (écouteurs), l'iPhone pilote. Tout s'enregistre sur l'A12. Temps : 1 min.

**Réseau**

1. iPhone : **Réglages → Partage de connexion → Autoriser d'autres utilisateurs**.
   A12 : **Wi-Fi** → le réseau de l'iPhone, **données mobiles de l'A12 coupées**.
   Le lien A12 ↔ iPhone reste local : il tient dans les tunnels et ne consomme presque pas de données.
   Tailscale actif ou pas : la télécommande prend l'adresse qui répond.

**Écouter**

2. Écouteurs branchés → widget **conductor-ON**. Laissez la fenêtre Termux ouverte, revenez à Chrome :
   « Navidrome : prêt » → **Commencer**.
3. Sur l'iPhone : scannez le QR code de l'écran de l'A12 : il donne l'adresse Tailscale (`100.x.x.x:8765`,
   qui ne change pas : mettez-la en marque-page), puis le code. La télécommande reste sur Tailscale et ne
   passe sur le réseau local de l'iPhone (« via réseau local » en haut) que si Tailscale ne répond plus
   (tunnels) ; elle revient sur Tailscale dès qu'il répond. Sans Tailscale : l'adresse locale (« Sinon : … »).
4. Lancez un album ; paroles avec le bouton micro ; volume de l'A12 avec la réglette « A12 ».
   L'écran de l'A12 peut s'éteindre. Et voilà : bonne écoute dehors.

En rentrant : guide 2, puis **conductor-OFF**.

---

## 2. Rapatrier les données de l'A12 (A12 → PC)

De retour : écoutes, temps d'écoute, thoughts, notes du journal, ★, bacs, paroles et pochettes faits
dehors reviennent sur le PC. Automatique dès que l'A12 répond ; ici en partant de zéro. Temps : 2 min.

**Relier**

1. Sur l'A12 : **conductor-ON** (ou laissez-le tourner en rentrant). La fenêtre Termux reste ouverte.
2. Branchez l'A12 au PC → **USB tethering** (ou les deux sur le même wifi).

**Synchroniser**

3. Ouvrez conductor. sur le PC (ou `Ctrl + F5`). Avant tout le reste, ce qui a été fait sur l'A12 revient :
   message en bas à droite (« A12 → PC : 3 écoutes, 1 h 42 d'écoute… »).
   Bandeau « Autoriser l'accès » : cliquez-le ; les paroles et pochettes de l'A12 suivent alors.
4. Ouvrez la fenêtre **Écouter dehors (A12)** avec l'icône **téléphone avec une flèche** (📱→, en bas de page,
   à gauche du globe) : « A12 connecté · dernière synchro : à l'instant · reçu : … ».
   Sinon **Synchroniser maintenant**. « A12 injoignable » : USB tethering ? conductor-ON lancé ?
   (le PC réessaie aussi chaque minute).
5. Avant de fermer l'onglet du PC : si Chrome demande « Quitter le site ? », restez jusqu'à
   « Tout est synchronisé ». Puis, sur l'A12, **conductor-OFF**.

---

## 3. Mettre à jour le code et tester sur l'A12

Après une mise à jour de conductor. sur le PC. Temps : 5 min.

**Mettre l'A12 à jour, avec le PC**

1. Branchez l'A12 au PC et activez le modem USB :
   **Settings → Connections → Mobile Hotspot and Tethering → USB tethering**.
2. Sur le PC, ouvrez la fenêtre télécommande avec l'icône **télécommande** du pied de page (le téléphone avec un
   rond) → **Arrêter** → **Démarrer la télécommande**.
3. Sur l'A12, lancez **conductor-ON**, puis ouvrez une **nouvelle session Termux** (glisser depuis le bord
   gauche → **New session**) et tapez :
   ```bash
   curl -fsSL http://192.168.36.113:8765/mobile/install.sh | bash
   ```
   avec l'adresse affichée par la fenêtre **Écouter dehors (A12)** (icône **téléphone avec une flèche**, 📱→,
   étape 1).
4. Une fois « Installé. Le serveur tourne. » affiché, fermez les sessions Termux (`exit`, ou
   **conductor-OFF**).
   Pour envoyer aussi `datastorage` et la connexion Navidrome : fenêtre Écouter dehors (A12) →
   **Synchroniser maintenant**.

**Faire le test**

5. Débranchez le câble et désactivez le modem USB.
6. Connectez l'A12 au wifi de l'iPhone (partage de connexion), **données mobiles de l'A12 coupées**,
   Tailscale coupé ou pas.
7. Lancez **conductor-ON**, **Commencer**, scannez le QR code avec l'iPhone… et voilà : bonne écoute dehors.
