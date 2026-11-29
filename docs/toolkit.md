# conductor. — toolkit

Ce dont dépend le site, ce qu'il coûte, et ce qui marche sans internet.
Le code est dans `conductor/app/`, les données dans `conductor/datastorage/`.
Aucun serveur en ligne, aucun abonnement, rien de payant.

---

## 1. Services en ligne (internet)

| Service | Rôle | Compte / clé | Quand |
|---|---|---|---|
| **Deezer API** | Recherche d'albums, titres, durées, label, pochettes, extraits 30 s | Aucun | Ajout d'un album · 1ʳᵉ visite d'une page album · extraits à chaque écoute |
| **MusicBrainz** | Date de sortie originale, mots-clés | Aucun | Ajout · 1ʳᵉ visite d'une page album |
| **Discogs** (facultatif) | Genre / styles, résultats de recherche en plus | Jeton dans `app/js/config.js` (non publié sur GitHub) | Mêmes moments, si le jeton est rempli |
| **LRCLIB** | Paroles | Aucun | Clic sur « paroles » (si pas déjà enregistrées) |
| Serveurs d'images (Deezer, Discogs, Apple) | Pochettes d'origine | Aucun | Une fois : elles sont ensuite copiées dans `datastorage/covers/` |
| Genius, Wikipédia | Simples liens (nouvel onglet) | — | Jamais interrogés par le site |

## 2. Outils locaux

| Outil | Où | Rôle |
|---|---|---|
| **Chrome ou Edge** (Chromium sous Linux) | PC, Windows ou Linux | Fait tourner le site ; seuls navigateurs capables d'écrire dans `datastorage` |
| **Termux** (via F-Droid) | Samsung A12 | Terminal Linux sur Android |
| **Navidrome** (+ ffmpeg, taglib) | A12, dans Termux | Sert vos MP3/FLAC en wifi ou par câble USB (titres, pochettes, paroles, flux audio) |
| **Node.js** (facultatif) | PC | Fait tourner le relais de la télécommande (`tools/remote`) |
| **Tailscale** (facultatif) | PC + téléphone qui pilote (+ A12 pour écouter dehors) | Relie le téléphone au PC en 4G ou sur un autre wifi (télécommande ; a besoin d'internet, sinon point d'accès du PC : `tools/remote/point-acces.bat`) ; dehors, relie l'iPhone à l'A12 |
| **Termux:Widget** (facultatif) | A12 | Boutons d'accueil : Navidrome et le serveur d'envoi (conductor), ou conductor. sur le téléphone (conductor-ON) |
| **openssh** (`sshd`) | A12, dans Termux | Reçoit les fichiers envoyés par WinSCP |
| **WinSCP** (facultatif) | PC | Envoie des dossiers d'albums vers le téléphone (SFTP, par le câble USB) ; Linux : gestionnaire de fichiers en `sftp://` |
| **yt-dlp + ffmpeg** (facultatif) | PC | Téléchargent les albums depuis YouTube (`tools/telecharger_albums.ps1`) |
| **TagScanner** (facultatif) | PC | Corrige les tags de tout un album d'un coup avant l'envoi ; Linux : Kid3 |
| **Android SDK Platform-Tools** (une fois) | PC | `adb`, pour lever la limite d'Android qui coupe Termux (écouter dehors, `docs/ecouter-dehors.md`) |
| **Termux:API** (facultatif) | A12 | Volume de l'A12 depuis la télécommande, quand conductor. tourne sur le téléphone |
| **Google Drive pour ordinateur** (facultatif) | PC | Sauvegarde : ajoutez le dossier `datastorage` aux dossiers sauvegardés par l'appli Google Drive (gratuit jusqu'à 15 Go) ; conductor. ne s'en occupe pas |

Pour le site lui-même, rien d'autre à installer sur le PC. Sous Linux : `docs/linux.md`. Parcours complet d'un nouvel album : `docs/youtube-a-conductor.md`.

## 3. Où sont vos données

| Emplacement | Contenu |
|---|---|
| `datastorage/collection.js` | **La collection** (albums, écoutes, notes, intensité, titres, mots-clés…) |
| `datastorage/collection.prev.js` | Version précédente (sécurité) |
| `datastorage/covers/` | Pochettes en local |
| `datastorage/lyrics/` | Paroles enregistrées (un fichier par album) |
| Google Drive (si le dossier y est ajouté) | Copie de tout `datastorage`, tenue à jour par l'appli Google Drive |
| Navigateur (localStorage) | Copie de travail de la collection · réglages Navidrome (jeton) · préférences d'affichage |
| Téléphone | Vos fichiers audio (seule copie) |

À sauvegarder : le dossier `datastorage` (et vos fichiers audio sur le téléphone). Le plus simple : ajouter le dossier `datastorage` à l'appli **Google Drive pour ordinateur** (Préférences → Mon ordinateur → Ajouter un dossier), qui le sauvegarde en continu. Pour une copie ponctuelle sur une clé ou un disque externe : `Maj + Z` → un `.zip` daté de tout `datastorage`, du code de l'app et des réglages du navigateur.

## 4. Sans internet

| Fonctionne | Ne fonctionne pas |
|---|---|
| Accueil, recherche dans la collection, tri, filtres | Ajouter un nouvel album (recherche en ligne) |
| Pages album : infos, titres, durées, mots-clés, vos écoutes | Extraits Deezer |
| Pochettes copiées, paroles déjà affichées une fois | Paroles jamais ouvertes |
| Vos fichiers, **si** le A12 est sur le même réseau local | Infos d'un album jamais ouvert (complétées au 1ᵉʳ passage en ligne) |

## 5. Matériel et batterie

| Appareil | Rôle | Coût |
|---|---|---|
| **PC** | Affiche le site | Négligeable (un navigateur) |
| **Samsung A12** | Serveur de vos fichiers | **Le plus sollicité** : Navidrome tourne en continu, le « wake lock » empêche la veille. 1ʳᵉ analyse gourmande, streaming modéré. Branchez-le pour les longues écoutes. |
| **iPhone** (si partage de connexion) | Point d'accès réseau | Sa batterie |

## 6. Réseau

| Flux | Passe par | Coût |
|---|---|---|
| Vos fichiers (A12 → PC) | Réseau local (box, ou iPhone en partage) | **Aucun forfait consommé** · ~30-40 Mo par album FLAC, ~10 Mo en MP3 |
| Recherches, métadonnées, paroles | Internet | Quelques Ko |
| Pochettes | Internet, une seule fois | ~150-300 Ko chacune |
| Extraits Deezer | Internet | ~0,5 Mo par extrait |

En partage de connexion iPhone, tout ce qui va sur internet utilise ses **données mobiles**.

