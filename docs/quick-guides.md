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

2. Écouteurs branchés → widget **conductor-dehors**. Laissez la fenêtre Termux ouverte, revenez à Chrome :
   « Navidrome : prêt » → **Commencer**.
3. Sur l'iPhone : scannez le QR code de l'écran de l'A12 (ou ouvrez l'adresse affichée : `172.20.10.x:8765`,
   `[2a04:…]:8765` si le partage de l'iPhone est en IPv6, ou `100.x.x.x:8765` pour Tailscale), puis le code.
   Mieux : un marque-page sur l'adresse Tailscale (`100.x`), qui ne change pas. La télécommande bascule seule
   sur le réseau local de l'iPhone dès qu'il répond (« via réseau local » en haut) et tient alors sans internet
   (tunnels). L'adresse IPv6 change à chaque connexion : QR code seulement en secours, si Tailscale ne charge pas.
4. Lancez un album ; paroles avec le bouton micro ; volume de l'A12 avec la réglette « A12 ».
   L'écran de l'A12 peut s'éteindre. Et voilà : bonne écoute dehors.

En rentrant : guide 2, puis **conductor-dehors-stop**.

---

## 2. Rapatrier les données de l'A12 (A12 → PC)

De retour : écoutes, temps d'écoute, thoughts, notes du journal, ★, bacs, paroles et pochettes faits
dehors reviennent sur le PC. Automatique dès que l'A12 répond ; ici en partant de zéro. Temps : 2 min.

**Relier**

1. Sur l'A12 : **conductor-dehors** (ou laissez-le tourner en rentrant). La fenêtre Termux reste ouverte.
2. Branchez l'A12 au PC → **USB tethering** (ou les deux sur le même wifi).

**Synchroniser**

3. Ouvrez conductor. sur le PC (ou `Ctrl + F5`). Avant tout le reste, ce qui a été fait sur l'A12 revient :
   message en bas à droite (« A12 → PC : 3 écoutes, 1 h 42 d'écoute… »).
   Bandeau « Autoriser l'accès » : cliquez-le ; les paroles et pochettes de l'A12 suivent alors.
4. Ouvrez la fenêtre **Écouter dehors (A12)** avec l'icône **téléphone avec une flèche** (📱→, en bas de page,
   à gauche du nuage) : « A12 connecté · dernière synchro : à l'instant · reçu : … ».
   Sinon **Synchroniser maintenant**. « A12 injoignable » : USB tethering ? conductor-dehors lancé ?
   (le PC réessaie aussi chaque minute).
5. Avant de fermer l'onglet du PC : si Chrome demande « Quitter le site ? », restez jusqu'à
   « Tout est synchronisé ». Puis, sur l'A12, **conductor-dehors-stop**.

---

## 3. Mettre à jour le code et tester sur l'A12

Après une mise à jour de conductor. sur le PC. Temps : 5 min.

**Mettre l'A12 à jour, avec le PC**

1. Branchez l'A12 au PC et activez le modem USB :
   **Settings → Connections → Mobile Hotspot and Tethering → USB tethering**.
2. Sur le PC, ouvrez la fenêtre télécommande avec l'icône **télécommande** du pied de page (le téléphone avec un
   rond) → **Arrêter** → **Démarrer la télécommande**.
3. Sur l'A12, lancez **conductor-dehors**, puis ouvrez une **nouvelle session Termux** (glisser depuis le bord
   gauche → **New session**) et tapez :
   ```bash
   curl -fsSL http://192.168.36.113:8765/mobile/install.sh | bash
   ```
   avec l'adresse affichée par la fenêtre **Écouter dehors (A12)** (icône **téléphone avec une flèche**, 📱→,
   étape 1).
4. Une fois « Installé. Le serveur tourne. » affiché, fermez les sessions Termux (`exit`, ou
   **conductor-dehors-stop**).
   Pour envoyer aussi `datastorage` et la connexion Navidrome : fenêtre Écouter dehors (A12) →
   **Synchroniser maintenant**.

**Faire le test**

5. Débranchez le câble et désactivez le modem USB.
6. Connectez l'A12 au wifi de l'iPhone (partage de connexion), **données mobiles de l'A12 coupées**,
   Tailscale coupé ou pas.
7. Lancez **conductor-dehors**, **Commencer**, scannez le QR code avec l'iPhone… et voilà : bonne écoute dehors.
