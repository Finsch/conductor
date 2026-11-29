# Écouter dehors avec l'A12 (sans le PC)

conductor. tourne sur l'A12, dans Termux : la musique (Navidrome, sur le téléphone) sort de ses
écouteurs, et l'iPhone pilote avec la télécommande habituelle (lecture, file, collection, bacs,
thoughts, **paroles enregistrées**). Les écoutes, le temps d'écoute et les thoughts s'enregistrent
dans une copie de `datastorage` gardée sur l'A12.

```
   A12 (Termux)                                   iPhone
   ├─ Navidrome  ──► musique ──► écouteurs         Safari : télécommande
   ├─ serveur conductor. (relay.js --mobile)  ◄──── http://100.x.x.x:8765 (Tailscale)
   └─ Chrome : conductor. (copie de datastorage)
```

Dehors, tout s'enregistre **sur l'A12 seulement** (pas de Drive, pas d'internet nécessaire). De retour,
conductor. sur le PC récupère tout seul ce qui a été fait sur l'A12 (partie E).

Temps : 30 à 45 min la première fois (dont le réglage Android avec le PC), puis 2 min avant de sortir.

---

## Ce qu'il faut avant

| Quoi | Où |
|---|---|
| Navidrome installé dans Termux, avec `~/navidrome.sh` | `docs/navidrome-man.md` |
| **Termux:Widget** (boutons sur l'écran d'accueil) | F-Droid, comme Termux |
| **Termux:API** (facultatif : régler le volume de l'A12 depuis l'iPhone) | F-Droid |
| La télécommande du PC installée (`tools/remote/install-button.bat`) | `docs/telecommande.md` |
| **Tailscale** sur l'A12 et sur l'iPhone, même compte que le PC | Play Store, App Store |
| **Android SDK Platform-Tools** sur le PC (une fois, pour le réglage Android) | dl.google.com/android/repository/platform-tools-latest-windows.zip |

---

## A. Chez vous, avec le PC : installer et envoyer

À refaire après chaque mise à jour de conductor. (envoi seulement) ou de son serveur (installation).

### 1. Brancher l'A12 au PC

Câble USB, puis sur l'A12 : **Settings → Connections → Mobile Hotspot and Tethering → USB tethering** (activé).

### 2. Démarrer le relais du PC

Dans conductor. (actualisez avec `Ctrl + F5`) : icône **téléphone** du pied de page → **Arrêter** s'il tourne,
puis **Démarrer la télécommande**. Le relais doit tourner avec la dernière version : c'est lui qui fournit
l'installation et le code de l'app au téléphone.

### 3. Installer (ou mettre à jour) le serveur sur l'A12

Icône **téléphone avec une flèche** du pied de page → fenêtre **Écouter dehors (A12)**. L'étape 1 affiche
la commande, avec l'adresse du PC sur le câble USB :

```
curl -fsSL http://192.168.36.113:8765/mobile/install.sh | bash
```

Tapez-la dans **Termux**. Elle installe Node.js, le serveur dans `~/conductor`, et les boutons
**conductor-ON** / **conductor-OFF**. À la fin : **un code à 4 chiffres**, notez-le.

> L'adresse du PC change selon le branchement (câble : `192.168.36.x`, wifi de l'iPhone : `172.20.10.x`).
> Prenez toujours celle que la fenêtre affiche à ce moment-là.

### 4. Relier le PC à l'A12 (étape 2 de la fenêtre)

- **Adresse du téléphone** : celle de l'A12 sur le câble. Dans Termux : `ifconfig | grep "inet "`,
  la ligne en `192.168.36.` (par exemple `192.168.36.250`).
- **Code** : celui de l'étape 3 → **Relier**.

Après une réinstallation du serveur, cliquez d'abord sur **changer** pour refaire l'appairage.

### 5. Première synchro (étape 3)

**Synchroniser maintenant** : le code de l'app (le téléphone le télécharge auprès du relais du PC),
`datastorage` (collection, paroles, pochettes, journal ; sans les sauvegardes du jour) et la connexion à
Navidrome, pointée sur le Navidrome du téléphone. La fenêtre affiche « code de l'app… », « datastorage x / y »,
puis **« A12 connecté · dernière synchro : à l'instant »**. Ensuite, tout est automatique (partie E) ;
le bouton ne sert plus qu'après une mise à jour de conductor. (code de l'app).

### 6. Vérifier, encore branché

- Ajoutez le widget : appui long sur l'accueil → **Widgets** → **Termux:Widget**.
- Touchez **conductor-ON** : une fenêtre Termux s'ouvre **et reste ouverte**, puis Chrome affiche
  l'écran de conductor. avec **« Navidrome : prêt »**, l'adresse et le QR code de la télécommande.
- **conductor-OFF** pour arrêter.

---

## B. Une fois : empêcher Android de couper Termux

Android 12 et plus arrête en arrière-plan les programmes lancés par Termux (le « phantom process killer »).
Symptôme : après quelques minutes, la musique s'arrête, l'écran de conductor. affiche
« Navidrome ne répond pas » et « Pas de réseau », la télécommande ne trouve plus l'hôte.
Le réglage se fait une fois, avec le PC, et tient après un redémarrage.

1. **Options de développement** : **Settings → About phone → Software information** → touchez **7 fois**
   **Build number**. **Developer options** apparaît tout en bas de Settings. Activez **USB debugging**.
2. **Platform-Tools** : téléchargez le zip (voir « Ce qu'il faut avant »), **Extraire tout…**, ouvrez le dossier
   `platform-tools` dans l'Explorateur, tapez `powershell` dans la barre d'adresse.
3. Branchez l'A12 (déverrouillé), puis :
   ```
   .\adb devices
   ```
   Il doit afficher `R58…    device`. Dans PowerShell, `adb` seul n'est pas reconnu : il faut **`.\adb`**.
4. Puis :
   ```
   .\adb shell "device_config set_sync_disabled_for_tests persistent"
   .\adb shell "device_config put activity_manager max_phantom_processes 2147483647"
   .\adb shell "device_config get activity_manager max_phantom_processes"
   ```
   La dernière doit répondre **`2147483647`**. C'est fait ; **USB debugging** peut être désactivé.

> Android 14 : **Developer options → Disable child process restrictions** suffit (pas besoin d'adb).
> Android 12L / 13 : ajoutez `.\adb shell "settings put global settings_enable_monitor_phantom_procs false"`.

**Batterie** : **Settings → Apps → Chrome → Battery → Unrestricted**, idem pour **Termux** et **Tailscale**.

---

## C. Une fois : Tailscale

Sur le partage de connexion de l'iPhone, l'iPhone ne joint souvent pas les appareils qui y sont connectés
(Safari : « your iPhone is not connected to the internet »). Tailscale relie l'iPhone à l'A12 quel que soit
le réseau, tant que les deux ont internet.

1. Tailscale sur l'A12 et sur l'iPhone, même compte, **connectés**.
2. Dans l'appli Tailscale de l'A12 :
   - **Exit node → None** ;
   - menu → **DNS settings** → **Use Tailscale DNS** désactivé.

   Sans ça, l'A12 perd internet dès que Tailscale est actif (« This site can't be reached »).
3. **Settings → Connections → More connection settings → VPN** → ⚙ de Tailscale → **Always-on VPN**.
4. Notez l'adresse de l'A12 affichée dans Tailscale (`100.x.x.x`).

---

## D. Dehors

1. Câble débranché (ou **USB tethering** désactivé). L'A12 a internet : wifi de l'iPhone ou sa propre 4G.
2. Tailscale actif sur l'A12 et sur l'iPhone.
3. Écouteurs sur l'A12 → **conductor-ON**. Laissez la fenêtre Termux ouverte, revenez à Chrome.
4. Écran de conductor. : « Navidrome : prêt » → **Commencer** (Chrome ne joue le son qu'après un toucher
   sur la page ; ensuite la télécommande fait tout).
5. Sur l'iPhone : scannez le QR code de l'écran de l'A12. Il donne l'adresse **Tailscale** de l'A12
   (`http://100.x.x.x:8765`, qui ne change pas) → code affiché sur l'A12. Ajoutez la page à l'écran d'accueil.
   **Tailscale d'abord, réseau local en secours** : la télécommande reste sur Tailscale (en haut : « via
   Tailscale »). Si Tailscale ne répond plus (tunnel, zone blanche, internet coupé), elle passe en moins de
   10 s sur l'adresse locale de l'A12 sur le partage de l'iPhone (« via réseau local »), qui marche sans
   internet ; elle réessaie Tailscale toutes les 20 s et y revient dès qu'il répond. L'adresse locale IPv6
   change à chaque connexion : la télécommande l'apprend toute seule. Sans Tailscale du tout (lancement sans
   réseau) : l'adresse locale est sur l'écran de conductor., ligne « Sinon : … ».
6. Lancez un album depuis l'iPhone, ouvrez les paroles (bouton micro), éteignez l'écran de l'A12.
7. En rentrant : laissez conductor-ON tourner, branchez l'A12 au PC (**USB tethering**) et ouvrez
   conductor. sur le PC : la synchro se fait toute seule (partie E). Ensuite seulement, **conductor-OFF**.

---

## E. De retour : la synchro avec le PC

Automatique, dès que l'A12 répond au PC : câble USB avec **USB tethering**, ou même wifi, et le serveur
de l'A12 lancé (**conductor-ON**, ou il tourne encore depuis l'installation).

1. **À l'ouverture de conductor. sur le PC, A12 → PC d'abord**, avant tout le reste : ce qui a été fait
   sur l'A12 depuis la dernière synchro revient sur le PC. Un message en bas à droite le résume
   (« A12 → PC : 3 écoutes, 1 h 42 d'écoute, 1 note du journal, 2 fichiers »).
   - écoutes (sans doublon), temps d'écoute de chaque jour, thoughts, notes du journal, ★ et autres
     champs modifiés, bacs, albums ajoutés ;
   - paroles et pochettes nouvelles (fichiers de `datastorage`).

   **L'A12 ne fait qu'ajouter** : il ne peut rien retirer ni effacer dans les données du PC (bacs, albums
   d'un bac, ★, tier, intensité, thoughts, notes), et une valeur changée sur le PC entre-temps n'est jamais
   remplacée par celle de l'A12. Juste avant chaque fusion, la collection du PC est copiée dans
   `datastorage/backups/collection-avant-synchro-AAAAMMJJ-HHMMSS.js` (les 10 dernières, ~2 Mo chacune) : en cas de pépin,
   conductor. fermé, on remet cette copie à la place de `collection.js`. Seule exception : une ★ retirée sur l'A12 l'est aussi sur le PC (le retrait
   est noté avec son heure, `unstarred`). Retirer ou supprimer quelque chose : sur le PC. Le serveur de l'A12
   garde la collection telle que le PC l'a envoyée la dernière fois, ce qui permet de savoir exactement ce
   qui a changé sur le téléphone.
2. **Puis PC → A12, au fil de l'eau** : `datastorage` repart vers l'A12 (seulement ce qui a changé),
   puis une vingtaine de secondes après chaque enregistrement.
   Si conductor. est ouvert sur l'A12 à ce moment-là, il reprend aussitôt la collection reçue.
3. **A12 branché plus tard** : conductor. réessaie chaque minute ; la synchro part dès qu'il répond.
   **Musique qui continue sur l'A12 une fois branché** : le PC regarde toutes les 30 s s'il y a du nouveau
   (requête légère) et rapatrie aussitôt les nouvelles écoutes. En reprenant la collection du PC, l'A12
   réapplique ce qu'il a fait depuis le dernier passage du PC : rien ne se perd, rien n'est compté deux fois.
4. **Fermeture de l'onglet** : s'il reste quelque chose à écrire dans `datastorage` ou à envoyer à
   l'A12, Chrome demande confirmation (« Quitter le site ? ») et l'envoi part tout de suite.
   Restez sur la page quelques secondes : « Tout est synchronisé : vous pouvez fermer l'onglet ».

`Maj + A` lance la synchro PC ↔ A12 tout de suite (message en bas à droite : ce qui a été reçu et envoyé).

La fenêtre **Écouter dehors (A12)** montre l'état (« A12 connecté » ou « injoignable pour l'instant »),
la dernière synchro et ce qui a été reçu.

> Si `datastorage` n'est pas encore autorisé sur le PC à l'ouverture, la fusion se fait quand même ;
> les paroles et pochettes de l'A12 et l'envoi vers l'A12 suivent dès l'autorisation (premier clic).

**Reprendre là où l'autre s'est arrêté.** Chaque appareil note où il en est (album, morceau, position,
file d'attente) et l'envoie au serveur de l'A12 : à la pause, au changement de morceau, à la fermeture du
lecteur, et toutes les minutes pendant la lecture. En ouvrant conductor. sur l'autre appareil, une carte
**Reprendre ici** propose la suite (« Arrêté sur le PC · il y a 5 min · Morceau 4 à 2:05 ») : même morceau,
même seconde, même file d'attente. Un album commencé sur l'un et fini sur l'autre compte pour une seule
écoute. × pour ignorer. Il faut que le PC puisse joindre l'A12 au moment où vous arrêtez (même wifi,
câble ou Tailscale) : arrêtez la musique sur le PC avant de partir.

**Garde-fous** (après les écoutes perdues du 28 novembre 2026, PC et A12 allumés en même temps avec une
connexion instable) :
- une écoute n'est **jamais retirée** par la fusion, d'un côté comme de l'autre ;
- depuis le 29 novembre (bac et ★ perdus) : **l'A12 ne fait qu'ajouter** sur le PC (voir plus haut), et
  **une seule page conductor. est active** sur un appareil (`js/single-tab.js`) : un deuxième onglet, une
  deuxième fenêtre ou l'appli installée ne charge rien et propose « Utiliser ici » ; l'autre page écrit ce
  qui lui reste et se met en pause. Bonnes pratiques : guide rapide « PC ↔ A12 : les bonnes pratiques » ;
- la page de l'A12 doit **reprendre la dernière collection envoyée par le PC** avant de pouvoir réécrire
  la sienne. Un onglet resté en arrière-plan sur une ancienne version (Chrome gelé, puis réveillé) ne peut
  plus écraser l'envoi du PC : le serveur refuse l'écriture, la page reprend l'envoi, réapplique ce
  qu'elle a fait depuis, puis enregistre.

---

## F. Chez vous : un seul bouton

**conductor-ON** lance aussi tout ce que lance le bouton **conductor** : Navidrome et le serveur SSH
(port 8022, pour envoyer de la musique avec WinSCP). Vous pouvez donc l'utiliser pour les sessions sur
le PC : le PC joue les fichiers du téléphone comme d'habitude, et en plus la synchro A12 ↔ PC est active.
Chrome sur l'A12 ne sert pas pendant une session sur le PC (fermez-le si vous voulez ; le serveur et Navidrome
continuent tant que la fenêtre Termux est ouverte). Ne lancez pas la lecture sur les deux à la fois ;
la télécommande de l'iPhone pilote celui dont vous ouvrez l'adresse (pour une session PC : l'adresse du PC).
**conductor-OFF** arrête tout (Navidrome, serveur de conductor., serveur SSH).

---

## Dépannage (tous les soucis rencontrés)

| Signe | Cause | Que faire |
|---|---|---|
| `curl: (28) Failed to connect … after 31000 ms` | Mauvaise adresse du PC (le câble et le wifi n'ont pas la même) ou pare-feu Windows (réseau « public ») | Prenez l'adresse affichée par la fenêtre **à ce moment-là** ; testez-la dans Chrome sur l'A12 (`http://ADRESSE:8765` doit montrer la télécommande). Pare-feu : PowerShell **administrateur** → `New-NetFirewallRule -DisplayName "conductor. relais" -Direction Inbound -Protocol TCP -LocalPort 8765 -Action Allow -Profile Any` |
| Des écoutes faites sur le PC ont disparu (PC et A12 allumés ensemble) | A12 pas à jour : sa page, restée sur une ancienne collection, réécrivait par-dessus l'envoi du PC | Mettez l'A12 à jour (quick guide 3) ; les écoutes perdues peuvent être réinscrites à la main dans `datastorage/collection.js` (conductor. fermé), copie de sécurité d'abord |
| L'installation échoue alors que le PC répond | Relais du PC lancé avant une mise à jour | Télécommande du PC → **Arrêter** → **Démarrer** |
| `127.0.0.1:8765/app/…` affiche « introuvable » | Le code de l'app n'a pas encore été envoyé | Étape A5 |
| « This site can't be reached » au lancement de conductor-ON | Ancien lanceur (Chrome ouvert avant que le serveur réponde) | Relancez la commande d'installation (A3) |
| Navidrome démarre puis s'arrête 2 s après (`Stopping HTTP server` dans `~/navidrome.log`) | Ancien lanceur : la fenêtre Termux fermée emportait Navidrome et le serveur | Relancez la commande d'installation (A3) ; la fenêtre de conductor-ON doit rester ouverte |
| Après quelques minutes : musique coupée, « Navidrome ne répond pas », « Pas de réseau », télécommande sans hôte | Android coupe les programmes de Termux en arrière-plan | Partie B |
| Rien ne joue (ni depuis l'iPhone, ni sur l'A12, ni dans l'interface web de Navidrome), alors que les albums s'affichent ; `~/navidrome.log` : `Scanner: Invalid symlink … permission denied` | Android a retiré à Termux l'accès au stockage (la musique) ; Navidrome garde les métadonnées mais ne lit plus les fichiers | Dans Termux : `termux-setup-storage` → **Allow** ; **Settings → Apps → Termux → Permissions → Files and media → Allow management of all files**. Vérifiez : `ls ~/storage/shared` liste vos dossiers. Puis conductor-OFF, conductor-ON. conductor-ON prévient dans Termux si l'accès a encore disparu |
| Après un redémarrage, « Navidrome ne répond pas » ; `pgrep -a navidrome` n'affiche rien ; `curl … :4533` → `000` | Ancien lanceur : conductor-ON relancé pendant que Navidrome finissait de s'arrêter, il ne le relançait pas | Relancez la commande d'installation (A3) ; en attendant, attendez 5 s entre conductor-OFF et conductor-ON |
| Adresse `192.0.0.4` sur l'écran de conductor. ou dans `ifconfig` | Adresse interne d'Android en 4G, injoignable | Ignorez-la ; utilisez Tailscale (partie C) |
| Safari : « your iPhone is not connected to the internet » | L'iPhone ne joint pas les appareils de son propre partage | Tailscale (partie C), adresse `100.x.x.x` |
| L'A12 n'a plus internet quand Tailscale est actif | Exit node ou DNS de Tailscale | Partie C, point 2 |
| La télécommande ne charge plus `100.x.x.x:8765` | Tailscale endormi sur l'A12 | Batterie **Unrestricted** + **Always-on VPN** (parties B et C) ; vérifiez que Tailscale est connecté des deux côtés |
| `adb` n'est pas reconnu (PowerShell) | PowerShell ne lance pas un programme du dossier courant | Tapez **`.\adb`** |
| `adb devices` → `unauthorized`, pas de fenêtre « Allow USB debugging? » | Ancienne autorisation, ou mode USB | **Developer options → Revoke USB debugging authorizations**, USB debugging off / on, rebranchez ; notification USB → **Transferring files** ; acceptez la fenêtre (cochez « Always allow ») |
| Le code à 4 chiffres ne se tape pas dans la fenêtre du PC | Ancienne version (le clavier repartait vers la page) | Actualisez conductor. (`Ctrl + F5`) |
| « Envoi… » sans progression | Ancienne version (attendait l'accès au dossier app) | Actualisez conductor. ; le code de l'app passe maintenant par le relais |
| Les écoutes faites dehors ne reviennent pas sur le PC | L'A12 ne répond pas au PC, ou serveur de l'A12 trop ancien | Fenêtre **Écouter dehors (A12)** : « A12 connecté » ? Sinon câble + **USB tethering** (ou même wifi) et **conductor-ON** lancé. « Serveur du téléphone trop ancien » : relancez la commande d'installation (A3) |
| « Quitter le site ? » à la fermeture de l'onglet | Une synchro (datastorage, A12 ou Drive) n'est pas terminée | Restez sur la page quelques secondes, jusqu'à « Tout est synchronisé », puis fermez |
| Le volume de l'A12 ne se règle pas depuis l'iPhone | Termux:API absent | Installez l'appli Termux:API (F-Droid), puis relancez l'installation (A3) |
| L'iPhone joint l'A12 mais rien ne joue | Pas encore touché **Commencer** sur l'A12, ou Navidrome arrêté | Touchez **Commencer** ; vérifiez « Navidrome : prêt » |

**Diagnostic rapide**, dans Termux :

```
pgrep -a navidrome ; pgrep -af "relay.js" ; tail -5 ~/navidrome.log ; ifconfig | grep "inet "
```

Navidrome et le serveur doivent apparaître (`curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:4533/app/`
doit répondre autre chose que `000`) ; `ls ~/storage/shared` doit lister vos dossiers ; les adresses montrent le réseau de l'A12
(`100.x` Tailscale, `172.20.10.x` wifi de l'iPhone, `192.168.36.x` câble USB, `192.0.0.4` sa 4G).

---

## Où sont les choses sur l'A12

| Chemin | Contenu |
|---|---|
| `~/conductor/app` | Code de l'app (envoyé par le PC) et serveur (`tools/remote/relay.js`, `mobile.js`) |
| `~/conductor/datastorage` | Copie de `datastorage` (écoutes faites dehors comprises) |
| `~/conductor/.sync-base-collection.js` | La collection telle que le PC l'a envoyée la dernière fois (base de la fusion) |
| `~/conductor/start.sh`, `stop.sh` | Lancement et arrêt (boutons conductor-ON / -stop) |
| `~/conductor/app/tools/remote/relay.log` | Journal du serveur (appairages, envois reçus) |
| `~/navidrome.log` | Journal de Navidrome lancé par conductor-ON |
