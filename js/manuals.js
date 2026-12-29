// conductor. — contenu des guides (pages manuals.html et manual.html?g=…)
//
// Chaque guide : des parties, chaque partie des étapes numérotées.
// Étape : { title, body (HTML), code (commande à copier), choices (variantes
// au choix : [{ label, body }]), tip (encadré conseil) }.
// quick: true → section « quick guide » en tête de la liste (gestes courants, version courte).
// Les étapes faites se cochent ; c'est gardé dans le navigateur.

const MANUALS = [

  // ===================================================================
  // Quick guide : les trois gestes courants d'« écouter dehors », en version courte
  {
    id: "quick-dehors",
    quick: true,
    title: "conductor-noPC : l'A12 et l'iPhone, sans le PC",
    short: "Dehors : la musique sur l'A12 (écouteurs), l'iPhone pilote. Partage de connexion, conductor-ON, Commencer, télécommande.",
    icon: "remote",
    time: "1 min",
    intro: "Pour écouter sur l'A12 en pilotant depuis l'iPhone, sans le PC. Tout s'enregistre sur l'A12 ; de retour, guide « Rapatrier les données de l'A12 ». L'A12 doit être installé et à jour (« Mettre à jour le code et tester sur l'A12 »).",
    parts: [
      {
        title: "Réseau",
        steps: [
          {
            title: "A12 sur le partage de l'iPhone",
            body: "<p>iPhone : <b>Réglages → Partage de connexion → Autoriser d'autres utilisateurs</b>. A12 : <b>Wi-Fi</b> → le réseau de l'iPhone, <b>données mobiles de l'A12 coupées</b>.</p>",
            tip: "Le lien A12 ↔ iPhone reste local : il tient dans les tunnels et ne consomme presque pas de données. Tailscale actif ou pas : la télécommande prend l'adresse qui répond."
          }
        ]
      },
      {
        title: "Écouter",
        steps: [
          {
            title: "Lancer conductor. sur l'A12",
            body: "<p>Écouteurs branchés → widget <b>conductor-ON</b>. Laissez la fenêtre Termux ouverte, revenez à Chrome : « Navidrome : prêt » → <b>Commencer</b>.</p>"
          },
          {
            title: "Télécommande sur l'iPhone",
            body: "<p>Scannez le QR code de l'écran de l'A12 avec l'appareil photo : il donne l'adresse Tailscale de l'A12 (<code>100.x.x.x:8765</code>), puis le code. Sans Tailscale : l'adresse locale, ligne « Sinon : … » (<code>172.20.10.x:8765</code> ou <code>[2a04:…]:8765</code> en IPv6).</p>",
            tip: "Mettez l'adresse Tailscale en marque-page : elle ne change pas. La télécommande reste sur Tailscale et ne passe sur le réseau local de l'iPhone (« via réseau local » en haut) que si Tailscale ne répond plus (tunnels, zones blanches) ; elle revient sur Tailscale dès qu'il répond."
          },
          {
            title: "Piloter",
            body: "<p>Lancez un album, paroles avec le bouton micro, volume de l'A12 avec la réglette « A12 ». L'écran de l'A12 peut s'éteindre. Et voilà : bonne écoute dehors.</p>",
            tip: "En rentrant : guide « Rapatrier les données de l'A12 », puis conductor-OFF."
          }
        ]
      }
    ]
  },

  // ===================================================================
  {
    id: "quick-data-pc",
    quick: true,
    title: "Rapatrier les données de l'A12 (A12 → PC)",
    short: "De retour : écoutes, temps d'écoute, thoughts, notes, paroles faits dehors reviennent sur le PC.",
    icon: "sync",
    time: "2 min",
    intro: "La synchro est automatique dès que l'A12 répond au PC ; ce guide part de zéro. L'A12 doit déjà être installé et relié au PC (guide complet « Écouter dehors avec l'A12 »).",
    parts: [
      {
        title: "Relier",
        steps: [
          {
            title: "Serveur de l'A12 lancé",
            body: "<p>Sur l'A12 : <b>conductor-ON</b> (ou laissez-le tourner en rentrant). La fenêtre Termux reste ouverte.</p>"
          },
          {
            title: "Câble et modem USB",
            body: "<p>Branchez l'A12 au PC → <b>USB tethering</b> activé (ou les deux sur le même wifi).</p>"
          }
        ]
      },
      {
        title: "Synchroniser",
        steps: [
          {
            title: "Ouvrir conductor. sur le PC",
            body: "<p>Ouvrez conductor. (ou actualisez avec <code>Ctrl + F5</code>). Avant tout le reste, ce qui a été fait sur l'A12 revient : un message en bas à droite le résume (« A12 → PC : 3 spins, 1 h 42 d'écoute… »).</p>",
            tip: "Bandeau « Autoriser l'accès » : cliquez-le (ou n'importe où) ; les paroles et pochettes de l'A12 suivent alors."
          },
          {
            title: "Vérifier",
            body: "<p>Ouvrez la fenêtre <b>Écouter dehors (A12)</b> avec l'icône <svg class=\"mn-inline-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"5\" y=\"2.5\" width=\"10\" height=\"19\" rx=\"2\"/><path d=\"M9 18.5h2\"/><path d=\"M15 12h6.5M19 9.5l2.5 2.5-2.5 2.5\"/></svg> <b>téléphone avec une flèche</b> en bas de page : « A12 connecté · dernière synchro : à l'instant · reçu : … ». Sinon : <b>Synchroniser maintenant</b>.</p>",
            tip: "« A12 injoignable » : USB tethering activé ? conductor-ON lancé ? Le PC réessaie aussi tout seul chaque minute."
          },
          {
            title: "Terminer",
            body: "<p>Avant de fermer l'onglet du PC : si Chrome demande « Quitter le site ? », restez quelques secondes jusqu'à « Tout est synchronisé ». Puis, sur l'A12, <b>conductor-OFF</b>.</p>"
          }
        ]
      }
    ]
  },

  // ===================================================================
  {
    id: "quick-sync-rules",
    quick: true,
    title: "PC ↔ A12 : les bonnes pratiques",
    short: "Avant de fermer conductor. sur le PC, avant de sortir, en écoutant sur l'A12 seul : ce qui passe d'un appareil à l'autre, et ce qui ne passe pas.",
    icon: "sync",
    time: "1 min",
    intro: "Règle de la synchro : l'A12 ne fait qu'ajouter. Il ne peut rien retirer ni effacer dans les données du PC (seule exception : une ★ retirée sur l'A12 l'est aussi sur le PC). Le PC ne peut donc plus rien perdre ; il reste à faire partir l'A12 avec la dernière version du PC.",
    parts: [
      {
        title: "Avant de fermer conductor. sur le PC",
        steps: [
          {
            title: "A12 joignable",
            body: "<p>Serveur de l'A12 lancé (<b>conductor-ON</b>), et wifi, câble (USB tethering) ou Tailscale actif.</p>"
          },
          {
            title: "Synchroniser",
            body: "<p>Appuyez sur <code>Maj + A</code> et attendez la notification de synchro terminée (en bas à gauche). Puis fermez conductor.</p>",
            tip: "Oublié ? Rien de perdu sur le PC : l'A12 aura seulement une version un peu plus ancienne pour la sortie."
          }
        ]
      },
      {
        title: "Écouter sur l'A12 seul",
        steps: [
          {
            title: "Une seule page conductor.",
            body: "<p>Sur l'A12, <b>une seule</b> page conductor. ouverte : fermez les autres onglets Chrome (ou l'appli installée en double). Une deuxième page restée ancienne peut renvoyer une vieille collection.</p>"
          },
          {
            title: "Ce qui revient sur le PC",
            body: "<p>Écoutes et temps d'écoute, thoughts nouvelles ou modifiées, bacs créés, albums ajoutés à un bac, ★ ajoutées <b>ou retirées</b>, tier et intensité choisis (s'ils n'ont pas changé sur le PC entre-temps), notes du journal.</p>"
          },
          {
            title: "Ce qui se fait sur le PC",
            body: "<p>Retirer un album d'un bac, supprimer un bac, une thought ou une note, enlever un tier ou une intensité : <b>sur le PC</b>. Fait sur l'A12, c'est annulé à la synchro suivante.</p>",
            tip: "Ne modifiez pas la même chose des deux côtés pendant que l'A12 est déconnecté (le tier d'un même album…) : la valeur du PC gagne."
          }
        ]
      },
      {
        title: "Au retour",
        steps: [
          {
            title: "Ouvrir conductor. sur le PC",
            body: "<p>A12 joignable : la synchro se fait à l'ouverture, puis chaque minute ; <code>Maj + A</code> la force tout de suite (détail : guide « Rapatrier les données de l'A12 »).</p>"
          },
          {
            title: "Recharger la page de l'A12",
            body: "<p>Restée ouverte, elle reprend seule la version du PC au bout de quelques secondes ; la recharger avant de réécouter dessus est le plus sûr.</p>"
          },
          {
            title: "Quelque chose a disparu ?",
            body: "<p>Icône <b>Sauvegardes</b> en bas de page (horloge avec une flèche) → choisissez la copie « avant synchro A12 » d'avant la perte : la fenêtre montre ce qui n'existe plus que dans cette copie (bacs, albums rangés, ★, thoughts, écoutes) → <b>Récupérer ce qui manque</b>. Rien de ce qui a été fait depuis n'est enlevé.</p>",
            tip: "« Tout remplacer par cette copie » (deux touchers) remet la collection exactement comme dans la copie. Dans les deux cas, la collection d'avant est d'abord copiée (« avant restauration »)."
          }
        ]
      }
    ]
  },

  // ===================================================================
  {
    id: "quick-code-a12",
    quick: true,
    title: "Mettre à jour le code et tester sur l'A12",
    short: "Après une mise à jour de conductor. : le nouveau code sur l'A12 avec le PC, puis l'essai dehors.",
    icon: "phoneOut",
    time: "5 min",
    intro: "Quand conductor. a changé sur le PC, l'A12 doit recevoir le nouveau code, puis on vérifie que tout marche sans le PC. Première installation : guide complet « Écouter dehors avec l'A12 ».",
    parts: [
      {
        title: "Mettre l'A12 à jour, avec le PC",
        steps: [
          {
            title: "Câble et modem USB",
            body: "<p>Branchez l'A12 au PC et activez le modem USB : <b>Settings → Connections → Mobile Hotspot and Tethering → USB tethering</b>.</p>"
          },
          {
            title: "Redémarrer le relais du PC",
            body: "<p>Sur le PC, ouvrez la fenêtre télécommande avec l'icône <svg class=\"mn-inline-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"7\" y=\"2.5\" width=\"10\" height=\"19\" rx=\"2.2\"/><circle cx=\"12\" cy=\"9\" r=\"2.4\"/><path d=\"M10 15h4M10 18h4\"/></svg> <b>télécommande</b> en bas de page → <b>Arrêter</b> → <b>Démarrer la télécommande</b>.</p>"
          },
          {
            title: "Installer sur l'A12",
            body: "<p>Sur l'A12, lancez <b>conductor-ON</b>, puis ouvrez une <b>nouvelle session Termux</b> (glisser depuis le bord gauche → <b>New session</b>) et tapez la commande de la fenêtre <b>Écouter dehors (A12)</b> (icône <svg class=\"mn-inline-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"5\" y=\"2.5\" width=\"10\" height=\"19\" rx=\"2\"/><path d=\"M9 18.5h2\"/><path d=\"M15 12h6.5M19 9.5l2.5 2.5-2.5 2.5\"/></svg> <b>téléphone avec une flèche</b>, étape 1), avec l'adresse qu'elle affiche :</p>",
            code: "curl -fsSL http://192.168.36.113:8765/mobile/install.sh | bash"
          },
          {
            title: "Fermer les sessions Termux",
            body: "<p>Une fois « Installé. Le serveur tourne. » affiché, fermez les sessions Termux (<code>exit</code>, ou <b>conductor-OFF</b>).</p>",
            tip: "Pour envoyer aussi datastorage et la connexion Navidrome : fenêtre Écouter dehors (A12) → Synchroniser maintenant."
          }
        ]
      },
      {
        title: "Faire le test",
        steps: [
          {
            title: "Débrancher",
            body: "<p>Débranchez le câble et désactivez le modem USB.</p>"
          },
          {
            title: "A12 sur le wifi de l'iPhone",
            body: "<p>Connectez l'A12 au wifi de l'iPhone (partage de connexion), <b>données mobiles de l'A12 coupées</b>, Tailscale coupé ou pas.</p>"
          },
          {
            title: "Lancer et écouter",
            body: "<p>Lancez <b>conductor-ON</b>, <b>Commencer</b>, scannez le QR code avec l'iPhone… et voilà : bonne écoute dehors.</p>"
          }
        ]
      }
    ]
  },

  // ===================================================================
  {
    id: "quick-profil",
    quick: true,
    title: "Mettre à jour le profil public",
    short: "Republier la discothèque sur GitHub Pages après de nouvelles écoutes, albums, thoughts ou bacs.",
    icon: "globe",
    time: "1 min",
    intro: "Le profil est déjà en place (sinon : guide complet « Publier son profil sur GitHub Pages »).",
    parts: [
      {
        title: "Publier puis envoyer",
        steps: [
          {
            title: "Publier dans conductor.",
            body: "<p><kbd>Maj</kbd> + <kbd>P</kbd>, ou icône <svg class=\"mn-inline-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18\"/><path d=\"M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z\"/></svg> <b>globe</b> en bas de page → <b>Publier</b> (acceptez si Chrome redemande l'accès au dossier). Un message en bas à gauche donne le bilan.</p>"
          },
          {
            title: "Envoyer sur GitHub",
            body: "<p>Dans PowerShell :</p>",
            code: "cd D:\\GOLF\\discotheque\ngit add -A\ngit commit -m \"profil\"\ngit push"
          },
          {
            title: "Vérifier",
            body: "<p>1 à 2 min après : <code>https://finsch.github.io/discotheque/</code> (<code>Ctrl + F5</code> si la page n'a pas changé).</p>"
          }
        ]
      }
    ]
  },

  // ===================================================================
  {
    id: "navidrome-installation",
    title: "Installer Navidrome sur le téléphone",
    short: "Une seule fois : Termux, Navidrome, votre compte, puis la connexion à conductor.",
    icon: "install",
    time: "15 à 20 min, une seule fois",
    intro: "Navidrome est un petit serveur musical. Il tourne sur le téléphone (Samsung A12) dans l'appli Termux et envoie vos MP3/FLAC à conductor., sans les copier sur le PC. Ce guide l'installe ; ensuite, suivez « Écouter les fichiers du téléphone » à chaque session.",
    parts: [
      {
        title: "Installer les outils",
        steps: [
          {
            title: "Installer F-Droid puis Termux",
            body: "<p>Sur le téléphone, installez <b>F-Droid</b> depuis <code>https://f-droid.org</code>, puis, dans F-Droid, installez <b>Termux</b>.</p><p>Ouvrez Termux : c'est là qu'on tape les commandes (puis Entrée).</p>",
            tip: "Pas la version de Termux du Play Store : elle n'est plus mise à jour et l'installation de Navidrome échoue."
          },
          {
            title: "Préparer Termux",
            body: "<p>Tapez ces deux commandes. La seconde ouvre une fenêtre Android : <b>acceptez</b> (accès à vos fichiers).</p>",
            code: "pkg update && pkg upgrade\ntermux-setup-storage"
          },
          {
            title: "Installer Navidrome",
            body: "<p>ffmpeg et taglib (lecture des tags) sont installés avec.</p>",
            code: "pkg install navidrome"
          }
        ]
      },
      {
        title: "Configurer",
        steps: [
          {
            title: "Trouver le dossier de votre musique",
            body: "<p>Vos albums s'affichent ? Le dossier est <code>~/storage/shared/Music</code>.</p>",
            code: "ls ~/storage/shared/Music",
            choices: [
              { label: "Ailleurs dans le téléphone", body: "<p>Explorez avec <code>ls ~/storage/shared</code>, puis descendez dans les dossiers.</p>" },
              { label: "Sur la carte SD", body: "<p><code>ls /storage</code> : la carte apparaît sous un nom comme <code>1A2B-3C4D</code>. Le dossier sera <code>/storage/1A2B-3C4D/Music</code>.</p>" },
              { label: "Téléphone et carte SD", body: "<p>Les deux à la fois : suivez la partie « Ajouter une carte SD » à la fin de ce guide, puis utilisez <code>$HOME/musique</code> comme <code>ND_MUSICFOLDER</code>.</p>" }
            ]
          },
          {
            title: "Créer le script de démarrage",
            body: "<p>Copiez tout le bloc d'un coup dans Termux. Adaptez la ligne <code>ND_MUSICFOLDER</code> si votre musique est ailleurs.</p>",
            code: "cat > ~/navidrome.sh <<'EOF'\ntermux-wake-lock\nexport ND_MUSICFOLDER=\"$HOME/storage/shared/Music\"\nexport ND_DATAFOLDER=\"$HOME/navidrome-data\"\nexport ND_PORT=4533\nmkdir -p \"$ND_DATAFOLDER\"\nnavidrome\nEOF\nchmod +x ~/navidrome.sh",
            tip: "<code>termux-wake-lock</code> empêche Android d'endormir Termux pendant que le serveur tourne."
          },
          {
            title: "Empêcher Android de couper Termux",
            body: "<p>Paramètres → Applications → <b>Termux</b> → Batterie → <b>Non restreinte</b>.</p>"
          }
        ]
      },
      {
        title: "Premier lancement",
        steps: [
          {
            title: "Lancer Navidrome",
            body: "<p>Laissez Termux ouvert (vous pouvez revenir à l'accueil : une notification Termux reste affichée).</p><p>La première fois, Navidrome analyse toute votre musique : <b>plusieurs minutes</b>.</p>",
            code: "~/navidrome.sh",
            tip: "Pour arrêter : <b>Ctrl</b> + <b>C</b> dans Termux (bouton CTRL au-dessus du clavier), ou « Exit » dans la notification."
          },
          {
            title: "Trouver l'adresse du téléphone",
            body: "<p>Paramètres Android → Connexions → Wi-Fi → ⚙️ à côté du réseau → <b>Adresse IP</b>.</p>",
            choices: [
              { label: "Adresse courte (IPv4)", body: "<p>Par exemple <code>192.168.1.23</code> → adresse du serveur : <code>192.168.1.23:4533</code>.</p>" },
              { label: "Seulement des adresses longues (IPv6)", body: "<p>Prenez celle qui contient <code>ff:fe</code> (ni celle en <code>fe80</code>, ni l'autre, temporaire). Dans le navigateur, elle se met entre crochets : <code>http://[2a04:…:fe7c:e1e9]:4533</code>. Dans conductor., collez-la telle quelle.</p>" },
              { label: "Autre réseau, câble USB", body: "<p>Voir le guide « Écouter les fichiers du téléphone » : chaque façon de relier le PC au téléphone y a son étape.</p>" }
            ]
          },
          {
            title: "Créer votre compte Navidrome",
            body: "<p>Sur le PC (même réseau), ouvrez l'adresse dans Chrome, par exemple <code>http://192.168.1.23:4533</code>. Navidrome demande de créer le premier compte : choisissez un <b>utilisateur</b> et un <b>mot de passe</b>.</p>"
          },
          {
            title: "Connecter conductor.",
            body: "<p>conductor. → <b>audio-files</b> → adresse, utilisateur, mot de passe → <b>Se connecter</b>.</p><p>Le mot de passe n'est pas enregistré : le site garde seulement un jeton dérivé.</p>",
            tip: "Vos albums sur le téléphone sont reliés tout seuls à ceux de la collection (même titre, même artiste). Ceux qui manquent sont listés dans audio-files, prêts à être ajoutés."
          }
        ]
      },
      {
        title: "Bien taguer vos fichiers",
        steps: [
          {
            title: "Les mêmes tags pour toutes les pistes d'un album",
            body: "<p>Navidrome regroupe les pistes d'un album seulement si <b>toutes</b> ont le même <b>Album</b>, le même <b>Album Artist</b> (sans « feat. ») et la même <b>année</b>. Une seule piste différente coupe l'album en deux.</p><p>conductor. réunit ces morceaux (« réuni (18 + 1) » dans audio-files), mais corriger les tags rend tout propre partout.</p>",
            tip: "Sur le PC, <b>TagScanner</b> (gratuit, <code>xdlab.ru</code>) corrige les tags de toutes les pistes d'un album d'un coup : voir le guide « De YouTube à conductor. »."
          },
          {
            title: "Ce que conductor. lit aussi dans vos fichiers",
            body: "<ul><li><b>numéros de piste et de disque</b> : ordre et numérotation ;</li><li><b>pochette intégrée</b> ;</li><li><b>paroles intégrées</b> (USLT / LYRICS), simples ou synchronisées.</li></ul>"
          }
        ]
      },
      {
        title: "Ajouter une carte SD (téléphone + carte)",
        steps: [
          {
            title: "Trouver la carte et sa musique",
            body: "<p>Carte insérée, dans Termux : la carte apparaît sous un nom comme <code>1A2B-3C4D</code> (ignorez <code>emulated</code> et <code>self</code>). Puis <code>ls /storage/1A2B-3C4D</code> pour repérer le dossier de musique, par exemple <code>Music</code>.</p>",
            code: "ls /storage",
            tip: "« Permission denied » ? Refaites <code>termux-setup-storage</code> et acceptez. Toujours bloqué : Android limite Termux sur cette carte ; mettez la musique dans le dossier réservé à Termux, <code>~/storage/external-1</code>, et utilisez ce chemin à l'étape suivante."
          },
          {
            title: "Regrouper téléphone et carte dans un seul dossier",
            body: "<p>Navidrome ne lit qu'un dossier : on en crée un qui contient des <b>liens</b> vers les deux (Navidrome les suit). Remplacez <code>Music</code> (dossier du téléphone, ex. <code>dawn-fm</code>) et <code>1A2B-3C4D/Music</code> par les vôtres.</p>",
            code: "mkdir -p ~/musique\nln -s ~/storage/shared/Music ~/musique/telephone\nln -s /storage/1A2B-3C4D/Music ~/musique/carte-sd",
            tip: "Vérifiez : <code>ls ~/musique/carte-sd</code> doit afficher vos albums de la carte."
          },
          {
            title: "Dire à Navidrome de lire ce dossier",
            body: "<p>Changez la ligne <code>ND_MUSICFOLDER</code> de <code>~/navidrome.sh</code> :</p>",
            code: "sed -i 's#^export ND_MUSICFOLDER=.*#export ND_MUSICFOLDER=\"$HOME/musique\"#' ~/navidrome.sh"
          },
          {
            title: "Relancer et actualiser",
            body: "<p>Arrêtez Navidrome (<b>Ctrl</b> + <b>C</b> ou widget <b>conductor-stop</b>), relancez-le : il réanalyse toute la musique (quelques minutes). Puis conductor. → <b>audio-files</b> → <b>Actualiser</b>.</p>",
            tip: "Carte retirée : ses albums disparaissent de Navidrome, et reviennent quand elle est remise. L'envoi par WinSCP sur la carte n'est permis que dans <code>~/storage/external-1</code> : continuez plutôt à envoyer dans le dossier du téléphone."
          }
        ]
      }
    ],
    trouble: [
      ["pkg install navidrome : paquet introuvable", "Refaites <code>pkg update</code> ; vérifiez que Termux vient de F-Droid."],
      ["Navidrome ne voit aucun album", "Vérifiez le dossier avec <code>ls</code> (étape 4), corrigez <code>ND_MUSICFOLDER</code> dans <code>~/navidrome.sh</code>, relancez."],
      ["« Utilisateur ou mot de passe incorrect »", "Ce sont ceux créés à l'étape 9, pas ceux du téléphone."],
      ["Un album est coupé en plusieurs morceaux", "Tags différents entre pistes : voir « Bien taguer vos fichiers »."]
    ]
  },

  // ===================================================================
  {
    id: "navidrome-quotidien",
    title: "Écouter les fichiers du téléphone",
    short: "À chaque session : lancer Navidrome, relier le PC (wifi, point d'accès ou câble USB, même sans carte SIM), écouter.",
    icon: "daily",
    time: "2 min par session",
    intro: "Navidrome est déjà installé (sinon : guide « Installer Navidrome sur le téléphone »). Choisissez comment relier le PC et le téléphone ; le câble USB marche sans aucun réseau ni internet, et même sans carte SIM avec l'option E.",
    parts: [
      {
        title: "Chaque session",
        steps: [
          {
            title: "Lancer Navidrome sur le téléphone",
            body: "<p>Ouvrez Termux et laissez-le ouvert.</p>",
            code: "~/navidrome.sh",
            tip: "Pour vérifier qu'il tourne : ouvrez <code>http://localhost:4533</code> dans le navigateur du téléphone. Avec le widget (étape 8), un toucher suffit."
          },
          {
            title: "Relier le PC et le téléphone",
            body: "<p>Choisissez <b>une</b> façon, et notez l'adresse du téléphone :</p>",
            choices: [
              { label: "A · Même wifi", body: "<ol><li>PC et téléphone sur le même wifi (box).</li><li>Termux → <code>ifconfig</code> → ligne <code>inet</code>, par exemple <code>10.188.202.114</code> (ignorez <code>127.0.0.1</code> et <code>192.0.0.4</code>).</li><li>Adresse : <code>10.188.202.114:4533</code>.</li></ol>" },
              { label: "B · Partage de connexion de l'iPhone", body: "<ol><li>PC et téléphone connectés à l'iPhone.</li><li>Téléphone : Paramètres → Wi-Fi → ⚙️ → <b>Adresse IP</b> → celle qui contient <code>ff:fe</code> (ou une adresse courte <code>172.20.10.x</code>).</li><li>Adresse : collez-la telle quelle dans conductor. ; elle change quand l'iPhone change de réseau.</li></ol>" },
              { label: "C · Point d'accès du téléphone", body: "<ol><li>Téléphone : Paramètres → Connexions → <b>Point d'accès mobile</b> → activer.</li><li>PC : se connecter à ce point d'accès.</li><li>PC : <code>ipconfig</code> → <b>Passerelle par défaut</b>, souvent <code>192.168.43.1</code>.</li><li>Adresse : <code>192.168.43.1:4533</code>.</li></ol>" },
              { label: "D · Câble USB (100 % hors ligne)", body: "<ol><li>Branchez le téléphone au PC avec un câble <b>de données</b> : le téléphone doit apparaître dans l'Explorateur Windows.</li><li>Téléphone : Paramètres → Connexions → Point d'accès mobile et modem → activez <b>Modem USB</b> (<i>USB tethering</i> en anglais). Le téléphone disparaît alors de l'Explorateur : c'est normal, le câble sert maintenant au réseau.</li><li>Coupez les <b>données mobiles</b> du téléphone (le câble continue de marcher). Windows affiche « Pas d'accès Internet » : c'est normal.</li><li>PC : touche Windows → « cmd » → <code>ipconfig /all</code> → la carte dont la <b>Description</b> est <b>« Remote NDIS based Internet Sharing Device »</b> (souvent « Ethernet 3 ») → <b>Passerelle par défaut</b>, par exemple <code>192.168.36.250</code>.</li><li>Adresse : <code>192.168.36.250:4533</code> (avec la vôtre).</li></ol><table class=\"mn-table\"><tr><th>Ligne de la carte « Remote NDIS »</th><th></th></tr><tr><td><b>Passerelle par défaut</b></td><td>le téléphone : <b>c'est celle-ci</b></td></tr><tr><td>Serveur DHCP, Serveurs DNS</td><td>souvent la même adresse, mais pas toujours : ne vous y fiez pas</td></tr><tr><td>Adresse IPv4</td><td>le PC, pas le téléphone : à ne pas prendre</td></tr></table><p><b>L'adresse change à chaque branchement</b> (le nombre du milieu est tiré au hasard) : si le site ne trouve plus le téléphone, refaites l'étape 4. Pour une adresse fixe, prenez l'option E.</p><p>« Modem USB » grisé ou absent (possible <b>sans carte SIM</b> sur certains Samsung) ? Option E.</p><p><b>Plus simple :</b> le raccourci <code>conductor-usb</code> du bureau trouve l'adresse et la donne à conductor. pour vous (étape 7).</p>" },
              { label: "E · Câble USB sans carte SIM (ADB)", body: "<p>Le câble transporte Navidrome directement, sans partage de connexion : ni SIM, ni wifi, ni données mobiles.</p><p><b>Une seule fois :</b></p><ol><li>Téléphone : Paramètres → À propos du téléphone → Informations sur le logiciel → touchez <b>7 fois</b> « Numéro de version » (les <b>Options de développement</b> apparaissent).</li><li>Paramètres → Options de développement → activez <b>Débogage USB</b>.</li><li>PC : téléchargez les <b>SDK Platform-Tools</b> pour Windows (site developer.android.com, gratuit) et décompressez le dossier dans <code>C:\\platform-tools</code>.</li><li>Branchez le câble <b>de données</b>, puis dans l'Invite de commandes : <code>C:\\platform-tools\\adb devices</code>. Sur le téléphone, acceptez « Autoriser le débogage USB » (cochez « Toujours autoriser »). La commande doit afficher une ligne terminée par <code>device</code>.</li></ol><p><b>À chaque branchement du câble :</b></p><ol><li>Invite de commandes : <code>C:\\platform-tools\\adb forward tcp:4533 tcp:4533</code></li><li>Adresse : <code>localhost:4533</code> (à ajouter une seule fois dans conductor.).</li></ol>" }
            ]
          },
          {
            title: "Tester dans Chrome",
            body: "<p>Ouvrez <code>http://ADRESSE:4533</code> (avec votre adresse). La page de connexion Navidrome s'affiche ? Le lien marche.</p>",
            tip: "Adresse IPv6 : entre crochets, <code>http://[2a04:…]:4533</code>."
          },
          {
            title: "Donner l'adresse à conductor.",
            body: "<p>conductor. → <b>audio-files</b> → « Adresses du téléphone » : tapez l'adresse → <b>Ajouter</b>. Elle est testée puis gardée avec les autres.</p><p>Les fois suivantes, rien à faire : conductor. essaie les adresses connues et prend celle qui répond (bouton <b>Détecter</b> pour forcer un essai).</p>",
            tip: "Jamais connecté ? Remplissez plutôt le formulaire de connexion (adresse, utilisateur, mot de passe Navidrome)."
          },
          {
            title: "Écouter",
            body: "<p>Lancez un album relié au téléphone (page de l'album, ▶ sur une pochette, file d'attente). Si le réseau change pendant l'écoute, conductor. bascule sur l'adresse qui répond et reprend au même endroit.</p>"
          },
          {
            title: "Fin de session",
            body: "<p>Termux → <b>Ctrl</b> + <b>C</b> (ou widget <b>conductor-stop</b>). Coupez le point d'accès (C) ou le Modem USB (D) si besoin. Avec E, débrancher le câble suffit.</p>",
            tip: "Branchez le téléphone pendant les longues écoutes : le serveur l'empêche de se mettre en veille."
          }
        ]
      },
      {
        title: "Raccourcis (une seule fois, facultatif)",
        steps: [
          {
            title: "PC : le raccourci « câble USB »",
            body: "<p>Le dossier <code>app\\tools</code> contient <code>conductor-usb.bat</code>. Mettez-le où vous voulez le lancer (bureau ou menu Démarrer, ci-dessous).</p><p>Ensuite, à chaque session : câble branché, <b>Modem USB</b> activé, double-clic sur le raccourci. Il :</p><ul><li>trouve l'adresse du téléphone sur le câble (carte « Remote NDIS ») — ou, avec l'option E, lance les <code>adb forward</code> (ports 4533 et 8022) et prend <code>localhost</code> ;</li><li>copie l'adresse (à coller dans WinSCP) ;</li><li>ouvre conductor. avec cette adresse : testée, utilisée, et les anciennes adresses du câble sont retirées.</li></ul><p>Plus besoin d'<code>ipconfig</code>.</p>",
            choices: [
              { label: "Sur le bureau", body: "<p>Clic droit sur <code>conductor-usb.bat</code> → <b>Afficher plus d'options</b> si besoin → <b>Envoyer vers</b> → <b>Bureau (créer un raccourci)</b>.</p>" },
              { label: "Dans le menu Démarrer", body: "<p>Windows ne permet pas toujours d'épingler directement un <code>.bat</code> : on passe par un raccourci.</p><ol><li>Clic droit sur <code>conductor-usb.bat</code> → <b>Afficher plus d'options</b> si besoin → <b>Créer un raccourci</b>.</li><li><kbd>Win</kbd> + <kbd>R</kbd>, tapez <code>shell:programs</code>, <kbd>Entrée</kbd> : le dossier des programmes du menu Démarrer s'ouvre.</li><li>Copiez ou déplacez le raccourci dans ce dossier (renommez-le <code>conductor USB</code> si vous voulez).</li></ol><p>Il apparaît dans la liste des applications du menu Démarrer : tapez son nom pour le trouver.</p><p><b>L'épingler comme une application :</b> menu Démarrer → tapez son nom → clic droit → <b>Épingler au menu Démarrer</b> (ou <b>Épingler à la barre des tâches</b>).</p>" }
            ],
            tip: "Linux : <code>tools/conductor-usb.sh</code>, ajouté au menu des applications par <code>install-linux.sh</code> (guide « conductor. sous Linux »). Il ouvre Chrome (sinon Edge). Pour forcer Edge : ouvrez <code>conductor-usb.ps1</code> dans le Bloc-notes et mettez <code>$Browser = \"msedge\"</code>. Une fenêtre bleue s'affiche quelques secondes : c'est normal."
          },
          {
            title: "Téléphone : un widget pour tout lancer",
            body: "<ol><li>Dans <b>F-Droid</b>, installez <b>Termux:Widget</b> (même source que Termux).</li><li>Dans Termux, collez ce bloc (crée deux raccourcis) :</li></ol>",
            code: "mkdir -p ~/.shortcuts\ncat > ~/.shortcuts/conductor <<'EOF'\n#!/data/data/com.termux/files/usr/bin/bash\n# conductor. : serveur d'envoi (WinSCP) + Navidrome\ncommand -v sshd >/dev/null && { pgrep -x sshd >/dev/null || sshd; }\nif pgrep -x navidrome >/dev/null; then\n  echo \"Navidrome tourne déjà.\"; sleep 2\nelse\n  exec ~/navidrome.sh\nfi\nEOF\ncat > ~/.shortcuts/conductor-stop <<'EOF'\n#!/data/data/com.termux/files/usr/bin/bash\npkill -x navidrome; pkill -x sshd; termux-wake-unlock\necho \"Navidrome et l'envoi sont arrêtés.\"; sleep 2\nEOF\nchmod 700 ~/.shortcuts ~/.shortcuts/*",
            tip: "Puis : appui long sur l'écran d'accueil → <b>Widgets</b> → <b>Termux:Widget</b> → posez-le. Il affiche <b>conductor</b> (lance le serveur d'envoi et Navidrome) et <b>conductor-stop</b> (arrête tout). Si rien ne s'ouvre au toucher : Paramètres → Applications → Termux → <b>Apparaître au-dessus</b> → autoriser."
          }
        ]
      }
    ],
    trouble: [
      ["Rien ne s'affiche à l'étape 3", "Sur le téléphone, ouvrez <code>http://localhost:4533</code> : rien → Navidrome ne tourne pas (regardez Termux) ; ça s'affiche → c'est le réseau."],
      ["A · le wifi bloque", "Fréquent en résidence : les appareils ne se voient pas. Passez en C ou D."],
      ["B · iPhone, l'adresse IPv6 ne répond pas", "iPhone → Réglages → Partage de connexion → <b>Maximiser la compatibilité</b>. Toujours rien : passez en C ou D."],
      ["D · « Modem USB » grisé", "Câble de charge seule (le téléphone n'apparaît pas dans l'Explorateur), ou téléphone pas encore reconnu : autre câble, rebranchez, choisissez « Transfert de fichiers »."],
      ["D · Pas de carte « Remote NDIS » dans <code>ipconfig</code>", "« Modem USB » n'est pas activé (bouton bleu), ou le câble ne transporte pas de données. La carte « VirtualBox Host-Only » (<code>192.168.56.1</code>) n'a rien à voir."],
      ["D · « Le téléphone ne répond pas à cette adresse »", "Navidrome tourne-t-il ? L'adresse a pu changer depuis le dernier branchement : <code>ipconfig</code> → passerelle de la carte « Remote NDIS »."],
      ["D · menu « Point d'accès mobile et modem » grisé sans carte SIM", "Certains Samsung le bloquent sans SIM. Insérez une SIM quelconque (même sans forfait), ou passez en E."],
      ["E · <code>adb devices</code> n'affiche rien", "Câble de charge seule, débogage USB pas activé, ou pilote manquant : installez le <b>Samsung USB Driver</b> (site Samsung), puis rebranchez."],
      ["E · <code>unauthorized</code> après le nom du téléphone", "Déverrouillez le téléphone et acceptez « Autoriser le débogage USB »."],
      ["E · <code>localhost:4533</code> ne répond plus", "Le câble a été débranché ou le PC redémarré : relancez la commande <code>adb forward</code>."],
      ["Nouvelle musique sur le téléphone", "Navidrome la voit seul en quelques minutes, puis audio-files → <b>Actualiser</b>."],
      ["Raccourci USB : « Aucun téléphone sur le câble »", "Modem USB pas activé (bouton bleu) ou câble de charge seule. Option E : débogage USB activé et <code>adb.exe</code> dans <code>C:\\platform-tools</code>."],
      ["Raccourci USB : « Navidrome ne répond pas encore »", "Lancez Navidrome (widget <b>conductor</b> ou <code>~/navidrome.sh</code>), puis relancez le raccourci ou cliquez <b>Détecter</b> dans audio-files."],
      ["Widget : « conductor » absent ou rien ne se passe", "Refaites le bloc de l'étape 8 (le <code>chmod 700</code> est indispensable) ; Termux et Termux:Widget doivent venir tous deux de F-Droid ; autorisez Termux à « Apparaître au-dessus »."]
    ]
  },

  {
    id: "envoyer-musique",
    title: "Envoyer de la musique vers le téléphone",
    short: "Copier des dossiers d'albums du PC vers le téléphone avec WinSCP, par le câble USB, sans couper l'écoute.",
    icon: "upload",
    time: "10 min la première fois, puis 1 min",
    intro: "Navidrome ne sait pas recevoir de fichiers : on passe par un petit serveur SFTP dans Termux et le logiciel WinSCP sur le PC (sous Linux, le gestionnaire de fichiers suffit : guide « conductor. sous Linux »). Les dossiers entiers glissent comme dans l'Explorateur, par le câble USB (ou le wifi), pendant que Navidrome tourne.",
    parts: [
      {
        title: "Une seule fois",
        steps: [
          {
            title: "Installer le serveur SFTP dans Termux",
            body: "<p>Dans Termux, répondez <code>y</code> si on vous le demande :</p>",
            code: "pkg install openssh"
          },
          {
            title: "Choisir un mot de passe",
            body: "<p>Tapez-le deux fois. Rien ne s'affiche pendant la frappe : c'est normal.</p>",
            code: "passwd"
          },
          {
            title: "Noter votre nom d'utilisateur",
            body: "<p>La réponse ressemble à <code>u0_a123</code> : c'est l'utilisateur à donner à WinSCP.</p>",
            code: "whoami"
          },
          {
            title: "Autoriser l'accès aux fichiers",
            body: "<p>Déjà fait pour Navidrome ? Passez. Sinon, lancez la commande et acceptez l'autorisation sur le téléphone.</p>",
            code: "termux-setup-storage"
          },
          {
            title: "Installer WinSCP sur le PC",
            body: "<p>Téléchargez <b>WinSCP</b> sur <code>winscp.net</code> (gratuit) et installez-le.</p>"
          }
        ]
      },
      {
        title: "À chaque envoi",
        steps: [
          {
            title: "Relier le PC et le téléphone",
            body: "<p>Comme pour écouter : câble USB + <b>Modem USB</b>, puis <code>ipconfig /all</code> → carte « Remote NDIS… » → <b>Passerelle par défaut</b> (ex. <code>192.168.36.250</code>). Détails : guide « Écouter les fichiers du téléphone », option D.</p>",
            tip: "Le raccourci <code>conductor-usb</code> du bureau (guide « Écouter les fichiers du téléphone », étape 7) trouve l'adresse et la <b>copie</b> : collez-la dans WinSCP. Avec l'option E (ADB), il prépare aussi le port 8022 ; l'adresse est alors <code>localhost</code>."
          },
          {
            title: "Lancer le serveur",
            body: "<p>Dans Termux. Rien ne s'affiche : il tourne en arrière-plan. Navidrome peut tourner en même temps : lancez <code>sshd</code> avant, ou ouvrez une nouvelle session Termux (glisser depuis le bord gauche → <b>New session</b>).</p><p>Avec le widget <b>conductor</b> (guide « Écouter les fichiers du téléphone », étape 8) ou <b>conductor-ON</b>, c'est déjà fait.</p>",
            code: "sshd"
          },
          {
            title: "Se connecter avec WinSCP",
            body: "<p>WinSCP → <b>Nouvelle session</b> :</p><table class=\"mn-table\"><tr><td>Protocole</td><td><b>SFTP</b></td></tr><tr><td>Nom d'hôte</td><td>l'adresse du jour, ex. <code>192.168.36.250</code> (sans <code>:4533</code>)</td></tr><tr><td>Port</td><td><b>8022</b></td></tr><tr><td>Utilisateur</td><td>celui de <code>whoami</code></td></tr><tr><td>Mot de passe</td><td>celui de <code>passwd</code></td></tr></table><p><b>Connexion</b>. La première fois, acceptez la clé du serveur (<b>Oui</b>). <b>Enregistrer</b> garde ces réglages : la prochaine fois, seule l'adresse est à changer.</p>",
            tip: "Avec l'adresse de la carte « Remote NDIS », tout passe par le câble, même si le wifi du PC est allumé."
          },
          {
            title: "Aller dans le dossier musique",
            body: "<p>Volet de droite (le téléphone) : tapez le chemin dans sa barre d'adresse, <code>/storage/emulated/0/</code> suivi du dossier que lit Navidrome. Carte SD : <code>/storage/1A2B-3C4D/Music</code> (le nom vu avec <code>ls /storage</code>).</p>",
            code: "/storage/emulated/0/Music"
          },
          {
            title: "Envoyer",
            body: "<p>Faites glisser vos dossiers d'albums du volet de gauche (le PC) vers celui de droite, puis confirmez. Les sous-dossiers suivent.</p><p>Un fichier <code>.lrc</code> à côté d'un morceau, avec le même nom, donne ses paroles synchronisées au karaoké.</p>"
          },
          {
            title: "Voir les albums dans conductor.",
            body: "<p>Navidrome détecte la nouvelle musique seul en quelques minutes (sinon : lancez un scan dans son interface, <code>http://adresse:4533</code>). Puis conductor. → <b>audio-files</b> → <b>Actualiser</b>.</p>"
          },
          {
            title: "Arrêter le serveur",
            body: "<p>Quand c'est fini (ou fermez simplement Termux).</p>",
            code: "pkill sshd"
          }
        ]
      }
    ],
    trouble: [
      ["« Connexion refusée »", "<code>sshd</code> n'est pas lancé, ou le port n'est pas <b>8022</b>."],
      ["« Délai dépassé » / « Expiration »", "L'adresse a changé depuis le dernier branchement : <code>ipconfig /all</code> → passerelle de la carte « Remote NDIS »."],
      ["« Accès refusé » au mot de passe", "Mauvais utilisateur (<code>whoami</code>) ou mot de passe : refaites <code>passwd</code>."],
      ["« Permission refusée » dans le dossier", "Refaites <code>termux-setup-storage</code> et acceptez l'autorisation sur le téléphone."],
      ["Sans WinSCP, sans rien installer", "Désactivez <b>Modem USB</b> : le téléphone revient dans l'Explorateur Windows, copiez-y vos dossiers, puis réactivez <b>Modem USB</b> (nouvelle adresse à relever)."]
    ]
  },

  {
    id: "youtube-conductor",
    title: "De YouTube à conductor. : le parcours complet",
    short: "Télécharger un album (yt-dlp), corriger ses tags (TagScanner), l'envoyer sur le téléphone (WinSCP), l'écouter par le câble USB.",
    icon: "route",
    time: "20 min la première fois, puis 5 min par lot d'albums",
    intro: "YouTube → yt-dlp (script de téléchargement) → TagScanner (tags) → WinSCP (envoi) → Navidrome (serveur sur le téléphone) → câble USB → conductor. Chaque maillon a son guide ; celui-ci les met bout à bout. Sous Linux : telecharger_albums.sh, Kid3 et sftp:// (guide « conductor. sous Linux »). En pratique, on lance Navidrome et on branche le câble juste avant l'envoi : WinSCP passe par le même câble.",
    parts: [
      {
        title: "Une seule fois (PC)",
        steps: [
          {
            title: "Installer yt-dlp et ffmpeg",
            body: "<p>Dans PowerShell (ou l'Invite de commandes), puis <b>fermez et rouvrez</b> la fenêtre pour qu'ils soient trouvés :</p>",
            code: "winget install yt-dlp.yt-dlp\nwinget install Gyan.FFmpeg",
            tip: "Vérifiez avec <code>yt-dlp --version</code> et <code>ffmpeg -version</code>. yt-dlp se met à jour avec <code>yt-dlp -U</code> (ou <code>winget upgrade yt-dlp.yt-dlp</code>) : à faire si YouTube refuse un jour les téléchargements."
          },
          {
            title: "Installer TagScanner",
            body: "<p>Gratuit, sur <code>xdlab.ru</code>. Il corrige les tags de plusieurs fichiers d'un coup (artiste, album, année, numéros, pochette) : indispensable après YouTube, dont les tags sont approximatifs.</p>"
          },
          {
            title: "WinSCP, Navidrome, raccourcis",
            body: "<p>Déjà faits si vous avez suivi les guides <b>Envoyer de la musique vers le téléphone</b> et <b>Écouter les fichiers du téléphone</b> (raccourci <code>conductor-usb</code>, widget Termux).</p>"
          }
        ]
      },
      {
        title: "Pour chaque lot d'albums",
        steps: [
          {
            title: "YouTube : trouver l'album",
            body: "<p>Cherchez la <b>playlist de l'album</b>, idéalement celle d'une chaîne « <i>Artiste</i> - Topic » ou de YouTube Music (pistes officielles, dans l'ordre, sans clip ni intro). Copiez son adresse (<code>…playlist?list=…</code>).</p>"
          },
          {
            title: "Ajouter l'album au script",
            body: "<p>Ouvrez <code>app\\tools\\telecharger_albums.ps1</code> dans le Bloc-notes. Dans <code>$Albums</code>, une ligne par album :</p>",
            code: "@{ Nom = \"Artiste - Album (1971)\"; Url = \"https://youtube.com/playlist?list=…\" }",
            tip: "<b>Nom</b> = le dossier créé : « Artiste - Album (Année) », sans <code>? / \\ : * \" &lt; &gt; |</code> (remplacez-les ou retirez-les). Enregistrez en gardant l'encodage (UTF-8)."
          },
          {
            title: "yt-dlp : télécharger",
            body: "<p>Dans PowerShell, depuis le dossier <code>tools</code>. <code>-Destination</code> est facultatif (par défaut : <code>tools\\Albums</code>).</p>",
            code: "cd D:\\GOLF\\conductor\\app\\tools\npowershell -ExecutionPolicy Bypass -File .\\telecharger_albums.ps1 -Destination \"D:\\Musique\\Albums\"",
            tip: "MP3 meilleure qualité, pochette et tags intégrés, une piste par fichier <code>001 - Titre.mp3</code>. Coupure ou erreur ? Relancez : les pistes déjà téléchargées sont sautées."
          },
          {
            title: "TagScanner : corriger les tags",
            body: "<p>Les tags venus de YouTube sont à reprendre (artiste = nom de la chaîne, album = nom de la playlist, pas d'année). Dans TagScanner, ouvrez le dossier de l'album, onglet <b>Tag Editor</b> (Éditeur de tags) :</p><ol><li>Sélectionnez <b>toutes</b> les pistes de l'album.</li><li>Remplissez pour toutes à la fois : <b>Artist</b>, <b>Album Artist</b> (sans « feat. »), <b>Album</b>, <b>Year</b>, <b>Genre</b> si vous voulez.</li><li><b>Track #</b> : déjà rempli par le script ; sinon onglet <b>Tag Processor</b> → <i>Filename → Tag</i> avec le modèle <code>%track% - %title%</code>.</li><li>Titres : retirez ce qui traîne (« (Official Audio) », « - Remastered »…).</li><li><b>Cover</b> : la pochette intégrée vient de YouTube (souvent la miniature) ; remplacez-la par une vraie pochette carrée si besoin.</li><li><b>Save</b>.</li></ol>",
            tip: "Navidrome ne regroupe un album que si <b>toutes</b> ses pistes ont le même <b>Album</b>, le même <b>Album Artist</b> et la même <b>année</b> (guide « Installer Navidrome », Bien taguer vos fichiers)."
          },
          {
            title: "Navidrome : le serveur",
            body: "<p>Sur le téléphone : widget <b>conductor</b> (ou <code>~/navidrome.sh</code> dans Termux). Il lance aussi le serveur d'envoi pour WinSCP. Navidrome voit les nouveaux albums en quelques minutes.</p>"
          },
          {
            title: "Réseau USB",
            body: "<p>Câble branché, <b>Modem USB</b> activé, double-clic sur le raccourci <b>conductor-usb</b> : il trouve l'adresse du téléphone, la <b>copie</b> (pour WinSCP) et ouvre conductor. avec.</p>"
          },
          {
            title: "WinSCP : envoyer sur le téléphone",
            body: "<p>Connexion SFTP (collez l'adresse copiée, port 8022), puis glissez les dossiers d'albums vers le dossier musique du téléphone (guide <b>Envoyer de la musique vers le téléphone</b>). Un <code>.lrc</code> de même nom qu'une piste lui donne ses paroles synchronisées.</p>"
          },
          {
            title: "conductor. : ajouter et écouter",
            body: "<p><b>audio-files</b> → <b>Actualiser</b> → section « sur le téléphone, pas encore dans la collection » : ajoutez les nouveaux albums (collection ou next up). Leur page joue directement les fichiers du téléphone.</p>"
          }
        ]
      }
    ],
    trouble: [
      ["« 'yt-dlp' n'est pas installé ou introuvable »", "Installez-le (étape 1), puis fermez et rouvrez PowerShell. Même chose pour ffmpeg."],
      ["« l'exécution de scripts est désactivée »", "Lancez-le avec <code>powershell -ExecutionPolicy Bypass -File .\\telecharger_albums.ps1</code>."],
      ["yt-dlp : erreur « Sign in » ou « HTTP Error 403 »", "Mettez yt-dlp à jour : <code>yt-dlp -U</code>, puis relancez (les pistes déjà là sont sautées)."],
      ["Accents bizarres dans les noms", "Le script doit rester enregistré en UTF-8 : dans le Bloc-notes, <b>Enregistrer sous</b> → Encodage <b>UTF-8 avec BOM</b>."],
      ["L'album est coupé en plusieurs dans Navidrome", "Une piste a un Album, un Album Artist ou une année différente : corrigez-la dans TagScanner, renvoyez-la (WinSCP remplace le fichier)."]
    ]
  },

  {
    id: "linux",
    title: "conductor. sous Linux",
    short: "Chrome ou Chromium, raccourcis du menu des applications, câble USB, envoi en sftp://, yt-dlp et Kid3 : les équivalents Linux.",
    icon: "linux",
    time: "10 min, une seule fois",
    intro: "Le site marche pareil sous Linux : c'est une page ouverte dans le navigateur. Seuls les outils autour changent : scripts .sh au lieu de .bat / .ps1, ip route au lieu d'ipconfig, gestionnaire de fichiers au lieu de WinSCP. Commandes pour Ubuntu / Debian (apt), Fedora (dnf), Arch (pacman).",
    parts: [
      {
        title: "Installer",
        steps: [
          {
            title: "Chrome, Chromium ou Edge",
            body: "<p>Firefox ne sait pas écrire dans <code>datastorage</code> : prenez <b>Google Chrome</b>, <b>Chromium</b> ou <b>Edge</b>.</p>",
            tip: "Chromium en <b>snap</b> (Ubuntu) ou <b>Flatpak</b> : gardez <code>conductor/</code> dans votre dossier personnel. Sur un disque externe avec le snap : <code>sudo snap connect chromium:removable-media</code>."
          },
          {
            title: "Raccourcis du menu des applications",
            body: "<p>Une seule fois, dans un terminal. Rend les scripts exécutables et ajoute <b>conductor.</b> et <b>conductor USB</b> au menu des applications (et <b>conductor USB</b> sur le bureau).</p>",
            code: "bash ~/conductor/app/tools/install-linux.sh",
            tip: "Adaptez le chemin si <code>conductor/</code> est ailleurs. GNOME : si le raccourci du bureau ne se lance pas, clic droit → <b>Autoriser le lancement</b>."
          },
          {
            title: "Ouvrir et autoriser datastorage",
            body: "<p>Menu des applications → <b>conductor.</b>, puis en bas à gauche : <b>Choisir le dossier datastorage</b> → <code>conductor/datastorage</code>. Touches multimédia et commandes de lecture du bureau marchent comme sous Windows.</p>"
          }
        ]
      },
      {
        title: "Téléphone par câble USB",
        steps: [
          {
            title: "Le raccourci conductor USB",
            body: "<p>Câble branché, <b>Modem USB</b> activé, widget <b>conductor</b> touché : lancez <b>conductor USB</b>. Il trouve l'adresse du téléphone, la copie (si <code>wl-copy</code>, <code>xclip</code> ou <code>xsel</code> est installé) et ouvre conductor. avec. NetworkManager connecte le câble tout seul.</p>"
          },
          {
            title: "Ou trouver l'adresse à la main",
            body: "<p>La passerelle de l'interface USB (<code>usb0</code> ou <code>enx…</code>) est l'adresse du téléphone : <code>default via 192.168.36.250 dev enx…</code> → <code>192.168.36.250:4533</code>.</p>",
            code: "ip -4 route | grep -E 'dev (usb|enx|rndis)'"
          },
          {
            title: "Option E (ADB), sans Modem USB",
            body: "<p>Installez adb (Fedora : <code>sudo dnf install android-tools</code> ; Arch : <code>sudo pacman -S android-tools</code>), branchez, <code>adb devices</code> et acceptez sur le téléphone. Le raccourci <b>conductor USB</b> fait ensuite les <code>adb forward</code> (4533 et 8022) et prend <code>localhost</code>.</p>",
            code: "sudo apt install adb",
            tip: "<code>no permissions</code> : <code>sudo apt install android-sdk-platform-tools-common</code>, débranchez, rebranchez."
          }
        ]
      },
      {
        title: "Envoyer de la musique",
        steps: [
          {
            title: "Gestionnaire de fichiers en sftp://",
            body: "<p>Le téléphone fait tourner <code>sshd</code> (widget <b>conductor</b> ou <b>conductor-ON</b>). Pas besoin de WinSCP : Fichiers / Nautilus → <b>Autres emplacements</b> → <b>Connexion à un serveur</b> (Dolphin : barre d'adresse), avec l'adresse du jour et l'utilisateur de <code>whoami</code>. Glissez vos dossiers d'albums.</p>",
            code: "sftp://u0_a123@192.168.36.250:8022/storage/emulated/0/Music",
            tip: "Aussi : FileZilla (hôte <code>sftp://adresse</code>, port 8022), ou en terminal <code>scp -P 8022 -r \"Albums/Artiste - Album (1971)\" u0_a123@adresse:/storage/emulated/0/Music/</code>."
          }
        ]
      },
      {
        title: "De YouTube à conductor.",
        steps: [
          {
            title: "yt-dlp et ffmpeg",
            body: "<p>yt-dlp par <code>pipx</code> (les paquets des distributions sont souvent trop vieux ; mise à jour : <code>pipx upgrade yt-dlp</code>), ffmpeg par le gestionnaire de paquets.</p>",
            code: "sudo apt install pipx ffmpeg\npipx install yt-dlp"
          },
          {
            title: "Le script de téléchargement",
            body: "<p><code>tools/telecharger_albums.sh</code> fait comme la version Windows. Les albums sont dans le tableau <code>ALBUMS</code>, une ligne <code>\"Nom|adresse de la playlist\"</code> par album.</p>",
            code: "cd ~/conductor/app/tools\n./telecharger_albums.sh ~/Musique/Albums"
          },
          {
            title: "Les tags : Kid3",
            body: "<p>TagScanner n'existe que pour Windows (il marche sous Wine). Équivalent natif : <b>Kid3</b> (<code>sudo apt install kid3-qt</code>, ou Flatpak), ou MusicBrainz Picard. Dans Kid3 : sélectionnez toutes les pistes, remplissez Artist, Album Artist, Album, Date ; numéros depuis le nom de fichier : bouton <b>From Filename</b>, format <code>%{track} - %{title}</code> ; enregistrez.</p>"
          }
        ]
      },
      {
        title: "Télécommande",
        steps: [
          {
            title: "Le relais sous Linux",
            body: "<p>Installez Node.js (<code>sudo apt install nodejs</code>), puis lancez <code>tools/remote/start-remote.sh</code> (ou le bouton du pied de page après <code>install-linux.sh</code>). <kbd>Alt</kbd> + <kbd>R</kbd> affiche le QR code. Le volume du PC passe par <code>pactl</code> (PipeWire / PulseAudio) ou <code>amixer</code>. Le reste est dans le guide <b>Télécommande</b>. Sans wifi : <code>tools/remote/point-acces.sh</code> (NetworkManager) crée un wifi « conductor » pour le téléphone, adresse <code>http://10.42.0.1:8765</code> ; <code>point-acces.sh stop</code> l'éteint.</p>"
          }
        ]
      }
    ],
    trouble: [
      ["<code>Permission non accordée</code> en lançant un .sh", "<code>bash tools/install-linux.sh</code> (ou <code>chmod +x tools/*.sh</code>)."],
      ["<code>bad interpreter: /bin/bash^M</code>", "Fichier passé par Windows en fins de ligne CRLF : <code>sed -i 's/\\r$//' tools/*.sh</code>."],
      ["datastorage refusé sur un disque externe", "Chromium snap : <code>sudo snap connect chromium:removable-media</code>, ou déplacez <code>conductor/</code> dans votre dossier personnel."],
      ["Aucun téléphone sur le câble", "Modem USB activé ? <code>ip -4 route</code> montre-t-il une ligne <code>usb…</code> / <code>enx…</code> ? Câble de données ?"]
    ]
  },

  {
    id: "telecommande",
    title: "Télécommande : piloter conductor. depuis un téléphone",
    short: "iPhone ou Android, en wifi ou en 4G : pochette, lecture / pause, titres, ★, volumes, gestes. Un relais sur le PC, aucune appli à installer sur le téléphone.",
    icon: "remote",
    time: "15 min la première fois, puis un double-clic",
    intro: "Un petit relais tourne sur le PC (Node.js) : le téléphone ouvre sa page dans le navigateur et pilote conductor. Même réseau (wifi, point d'accès, partage de connexion) : rien de plus. En 4G ou sur un autre wifi : Tailscale relie le téléphone au PC, sans changer de réseau. Le téléphone qui pilote n'a pas besoin d'être celui qui contient la musique.",
    parts: [
      {
        title: "Une seule fois (PC)",
        steps: [
          {
            title: "Installer Node.js",
            body: "<p>Dans PowerShell, puis fermez et rouvrez la fenêtre. Linux : <code>sudo apt install nodejs</code> (version 18 ou plus).</p>",
            code: "winget install OpenJS.NodeJS.LTS"
          },
          {
            title: "Le bouton « Démarrer la télécommande »",
            body: "<p>Double-clic sur <code>app\\tools\\remote\\install-button.bat</code>, une fois. Le bouton de conductor. (icône téléphone du pied de page) lance alors le relais, sans fenêtre. Le script propose aussi de le lancer à chaque démarrage de Windows : plus rien à faire ensuite. Linux : <code>install-linux.sh</code> le fait.</p><p>Sans le bouton : <code>start-remote.bat</code> lance le relais dans une fenêtre (à laisser ouverte).</p>",
            tip: "Au premier lancement, Windows demande d'autoriser Node.js sur le réseau : cochez <b>réseaux privés</b> et <b>réseaux publics</b> (le wifi de la résidence est souvent « public »), puis <b>Autoriser</b>. Au premier clic sur le bouton, Chrome demande d'ouvrir « conductor-remote » : cochez <b>Toujours autoriser</b>."
          }
        ]
      },
      {
        title: "En 4G ou sur un autre wifi : Tailscale",
        steps: [
          {
            title: "Pourquoi",
            body: "<p>En 4G, le téléphone n'est pas sur le réseau du PC ; et beaucoup de wifis de résidence empêchent les appareils de se voir. <b>Tailscale</b> (gratuit pour un usage personnel) crée un réseau privé entre vos appareils : le téléphone joint le PC où qu'il soit, connexion directe et chiffrée, le PC n'est pas exposé sur internet. Le téléphone garde son internet normal.</p>"
          },
          {
            title: "Installer sur le PC et le téléphone",
            body: "<ol><li>PC : installez Tailscale, ouvrez-le et connectez-vous (compte Google, Microsoft ou Apple).</li><li>Téléphone : appli <b>Tailscale</b> (App Store ou Play Store), <b>même compte</b>, activez-la.</li><li>Le relais affiche alors une adresse <code>http://100.…:8765</code> marquée « Tailscale ».</li></ol>",
            code: "winget install tailscale.tailscale",
            tip: "Sur l'iPhone, Tailscale apparaît comme un VPN : laissez-le activé (il ne fait passer que le trafic vers vos appareils)."
          }
        ]
      },
      {
        title: "Sans internet du tout",
        steps: [
          {
            title: "Ce qui marche hors ligne",
            body: "<p>Tout le système : téléphone de musique en USB, conductor., relais et page de la télécommande (rien n'est chargé depuis internet). Seul compte le lien entre le téléphone qui pilote et le PC :</p><table class=\"mn-table\"><tr><th>Lien</th><th>Sans internet</th></tr><tr><td>même wifi (box allumée)</td><td>oui : onglet <b>Wifi</b> du QR code</td></tr><tr><td>Tailscale</td><td><b>non</b> : il a besoin d'internet</td></tr><tr><td>point d'accès du PC</td><td>oui : le PC crée son propre wifi</td></tr></table>"
          },
          {
            title: "Allumer le point d'accès du PC",
            body: "<p>Branchez d'abord le téléphone de musique en USB (partage USB activé) : Windows a besoin d'une connexion à partager, même sans internet. Puis <b>Paramètres → Réseau et Internet → Point d'accès mobile</b> → activez (nom et mot de passe du wifi affichés là).</p><p>Si Windows refuse faute d'internet : double-clic sur <code>tools/remote/point-acces.bat</code>, qui allume le même point d'accès en partageant le câble USB. Pour l'éteindre : <code>point-acces.bat stop</code>.</p>"
          },
          {
            title: "Connecter l'iPhone",
            body: "<p><b>Réglages → Wi-Fi</b> → le wifi du PC (« Pas de connexion à internet » : normal, restez connecté ; désactivez Tailscale). Sur le PC, <kbd>Alt</kbd> + <kbd>R</kbd> : l'onglet <b>Point d'accès du PC</b> est sélectionné (<code>http://192.168.137.1:8765</code>, toujours la même adresse). Scannez le QR code.</p><p>Autre adresse = autre site pour l'iPhone : appairez une fois, puis ajoutez-la à l'écran d'accueil comme <b>2e icône</b> (« conductor. hors ligne »).</p>"
          }
        ]
      },
      {
        title: "iPhone : comme une appli",
        steps: [
          {
            title: "Le dock",
            body: "<p>En bas, toujours là : le <b>mini-lecteur</b> (morceau, ★, lecture / pause) et quatre onglets, <b>Accueil</b>, <b>Collection</b>, <b>Bacs</b>, <b>Recherche</b>. Toucher le mini-lecteur : le lecteur plein écran monte (karaoké, file, thoughts, minuterie, volume) ; ⌄ ou glisser l'en-tête vers le bas pour le redescendre. Dans le lecteur, toucher le morceau ou l'album ouvre sa page, l'artiste la collection filtrée.</p>",
            tip: "Gestes : glisser le mini-lecteur à gauche = morceau suivant, à droite = précédent ; glisser depuis le bord gauche de l'écran = retour (page album, genre, bac)."
          },
          {
            title: "Accueil",
            body: "<p><b>Reprendre</b> (laissé par l'autre appareil, quand rien ne joue), <b>en cours</b>, <b>la sélection du chef</b> (3 albums d'après ce que tu écoutes cette session et l'heure, dont un jamais et un peu écouté ; renouvelée à chaque album lancé), <b>écoutés récemment</b> et <b>les plus écoutés</b> (le titre mène à la collection triée), <b>bacs</b>, et <b>Surprise me</b> (une carte ; re-toucher pour un autre album). Réglages : roue crantée en haut.</p>"
          },
          {
            title: "Collection, bacs, recherche",
            body: "<p>Collection et bacs : les pages de toujours ; les filtres s'ouvrent par-dessus la liste, avec <b>♥ Favoris</b> et <b>Jamais écouté</b> ; un bac se copie avec l'icône copier. Recherche : les <b>genres</b> en cartes (une carte = la page du genre), ou en tapant, artistes et albums.</p>"
          },
          {
            title: "Page album",
            body: "<p>Toucher une ligne d'album, partout. <b>Lecture / Pause</b>, file, copier, ♥ ; ⋯ en haut à droite : thoughts (écrire, modifier, supprimer), ranger dans un bac, copier. Toucher un morceau le lance, sa ★ se touche ; année, famille, intensité et styles mènent à la collection filtrée ; tier et intensité se choisissent en bas ; liens Google et Genius ; « Vous aimerez peut-être ».</p>",
            tip: "Les pochettes sont gardées sur l'iPhone dès qu'elles ont été vues : elles s'affichent tout de suite, même avec une connexion faible."
          }
        ]
      },
      {
        title: "iPad",
        steps: [
          {
            title: "Sur tablette",
            body: "<p>Même télécommande, dans Safari (appli : <b>Partager</b> → <b>Sur l'écran d'accueil</b>), mise en page pour l'iPad : en <b>portrait</b>, une colonne plus large ; en <b>paysage</b>, la disposition du plein écran du PC (grande pochette à gauche ; infos, barre, ⏮ ⏯ ⏭ avec thoughts, micro et ★, volume à droite) ; en karaoké, comme Apple Music (colonne à gauche, paroles en grand à droite). Les fenêtres restent centrées. Appairage, réseau et écran allumé pendant les paroles : comme sur iPhone.</p>"
          }
        ]
      },
      {
        title: "Téléphone Android",
        steps: [
          {
            title: "Les différences avec l'iPhone",
            body: "<p>Tout marche pareil, dans Chrome. <b>Appli</b> : menu <b>⋮</b> → <b>Ajouter à l'écran d'accueil</b>. <b>Retour</b> : ferme la fenêtre ouverte (file, thoughts, collection) au lieu de quitter. <b>Paroles</b> : l'écran reste allumé (vidéo silencieuse invisible) ; Android peut alors afficher « conductor. » dans les notifications de lecture et mettre en pause une autre appli de musique. Point d'accès sans internet : « Rester connecté » si Android signale « Pas d'accès à internet ».</p>"
          }
        ]
      },
      {
        title: "Appairer le téléphone (une fois par téléphone)",
        steps: [
          {
            title: "Scanner le QR code",
            body: "<p>conductor. → icône <b>téléphone</b> du pied de page → <b>Démarrer la télécommande</b> si besoin : un <b>QR code</b> s'affiche. Visez-le avec l'<b>appareil photo</b> du téléphone et touchez le lien : la télécommande s'ouvre, déjà appairée. Plusieurs réseaux ? Choisissez l'onglet (Wifi, Tailscale…) avant de scanner.</p>",
            tip: "Sans appareil photo : tapez l'adresse affichée sous le QR code, puis le code à 4 chiffres. Le code et le QR code ne changent pas d'une fois sur l'autre (« Nouveau code » les renouvelle et oublie les téléphones)."
          },
          {
            title: "En faire une appli sur le téléphone",
            body: "<p>Juste après le scan, dans Safari : <b>Partager</b> → <b>Sur l'écran d'accueil</b> (Android, Chrome : <b>⋮</b> → <b>Ajouter à l'écran d'accueil</b>). L'icône conductor. s'ouvre ensuite en plein écran, comme une appli, et retrouve le PC toute seule.</p>",
            tip: "L'icône garde l'adresse du PC. Si elle change (wifi de résidence qui redonne une autre adresse), rescannez le QR code et refaites l'icône. Avec Tailscale, l'adresse ne change pas."
          }
        ]
      },
      {
        title: "Piloter",
        steps: [
          {
            title: "Les commandes",
            body: "<p>Le lecteur (sur iPhone : le lecteur plein écran ; « grille » : iPad et Android, l'iPhone passe par le dock).</p><table class=\"mn-table\"><tr><th>Geste / bouton</th><th>Effet</th></tr><tr><td>⏯ ⏮ ⏭</td><td>lecture / pause, titre précédent / suivant</td></tr><tr><td>★</td><td>morceau préféré</td></tr><tr><td>glisser ← → sur la pochette</td><td>titre suivant / précédent</td></tr><tr><td>glisser ↑ ↓ sur la pochette</td><td>volume de conductor., sur 20 (un cran tous les 2 cm environ)</td></tr><tr><td>barre de lecture</td><td>glisser pour avancer / reculer (la lecture y va au lâcher) ; un toucher y va directement</td></tr><tr><td>réglette <b>PC</b></td><td>volume de Windows (ou de Linux)</td></tr><tr><td>micro (à côté de ★)</td><td>paroles à la place de la pochette : la ligne chantée est mise en avant et suit la musique ; toucher une ligne y amène la lecture ; l'écran du téléphone reste allumé tant que les paroles sont affichées. Micro de nouveau : retour à la pochette</td></tr><tr><td>bulle (à côté du micro)</td><td><b>thoughts</b> de l'album en cours : écrire une réflexion (le morceau et la seconde sont notés), relire, modifier et supprimer les précédentes. Elles s'ajoutent à la page album et au journal du PC</td></tr><tr><td>lune (en haut)</td><td><b>minuterie d'arrêt</b> : pause au bout de 15, 30, 45 min, 1 h, ou à la fin de l'album ; le badge montre les minutes restantes</td></tr><tr><td>grille → onglet <b>bacs</b></td><td>tes bacs (A → Z, intensité moyenne ou récents) ; un bac : son intensité moyenne, un tri (comme sur le PC), ses albums (▶ / ≡+, × pour le retirer, ⠿ à glisser pour réordonner) et une barre pour <b>ajouter un album de la collection</b> (titre ou artiste)</td></tr><tr><td>grille (en haut)</td><td><b>collection</b> : une barre de recherche (titre, artiste, genre, label, styles, ressentis, tags ; « + » = et, « / » = ou), tous les tris du PC et les filtres intensité, décennies et genres (par famille, dépliables), avec le nombre d'albums sur chaque choix. Mêmes règles que la page collection du PC, sans pochettes. ▶ lance l'album, ≡+ l'ajoute à la file</td></tr><tr><td>icône file (en haut, avec le nombre d'albums)</td><td>la file d'attente : ▶ lance un album tout de suite (le reste est gardé), × le retire, ⠿ glisser pour le déplacer, « Vider la file »</td></tr></table><p>Sur le PC, <kbd>Alt</kbd> + <kbd>R</kbd> ouvre la fenêtre Télécommande (QR code).</p><p>Tout est synchronisé dans les deux sens : un changement sur le PC s'affiche aussitôt sur le téléphone. Le point vert en haut indique que le PC répond.</p>"
          },
          {
            title: "Au quotidien",
            body: "<p>PC : conductor. (relais lancé au démarrage de Windows, ou bouton <b>Démarrer la télécommande</b>). Téléphone : l'icône de l'écran d'accueil (Tailscale activé en 4G). Le QR code ne sert qu'à appairer un <b>nouveau</b> téléphone. Pour arrêter le relais : icône téléphone → <b>Arrêter le relais</b>.</p>"
          },
          {
            title: "Connexion : ce qui se passe tout seul",
            body: "<p><b>Réseau changé</b> (wifi → 4G, sortie de veille) : une connexion muette est remplacée en 7 s au plus (2,5 s au retour sur la page). Le point clignote, l'écran passe en retrait, « reconnexion… » ; toucher l'état en haut relance un essai.</p><p><b>Plusieurs adresses</b> : le téléphone retient celles du PC (wifi, Tailscale, point d'accès) et bascule sur celle qui répond (« · via Tailscale » en haut), tant que la page est ouverte.</p><p><b>Commandes pendant une coupure</b> : gardées 8 s, envoyées à la reconnexion. <b>conductor. rechargé</b> : 5 s de grâce, rien ne s'interrompt sur le téléphone. <b>Relais redémarré</b> : conductor. le retrouve en 10 s au plus.</p>"
          }
        ]
      }
    ],
    trouble: [
      ["La page ne s'ouvre pas sur le téléphone", "Le relais tourne-t-il (fenêtre ouverte) ? Bonne adresse ? Pare-feu : autorisez Node.js (réseaux privés et publics). Wifi de résidence : passez par l'adresse Tailscale."],
      ["Sans internet, la page ne s'ouvre pas", "Tailscale ne marche pas hors ligne : même wifi, ou point d'accès du PC (onglet <b>Point d'accès du PC</b> du QR code)."],
      ["Point d'accès : Windows refuse (pas d'internet)", "Téléphone de musique branché en USB, puis <code>tools/remote/point-acces.bat</code>."],
      ["« conductor. fermé sur le PC »", "Le relais tourne mais conductor. n'est pas ouvert : ouvrez-le (il se relie tout seul en quelques secondes)."],
      ["« Démarrer la télécommande » ne fait rien", "Lancez une fois <code>install-button.bat</code> ; Node.js doit être installé. Le détail des erreurs est dans <code>tools/remote/relay-errors.log</code>."],
      ["« Code incorrect » ou « QR code périmé »", "Le code a été renouvelé (« Nouveau code ») : scannez le QR code affiché maintenant. 5 erreurs : attente de 30 secondes."],
      ["Pas de réglette PC", "Le volume de l'ordinateur n'a pas pu être lu. Windows : rien à installer, relancez le relais. Linux : installez <code>pulseaudio-utils</code> (pactl) ou <code>alsa-utils</code>."],
      ["« Port 8765 déjà utilisé »", "Le relais tourne déjà dans une autre fenêtre : gardez-en une seule."],
      ["Changer de téléphone, ou en retirer un", "Sur le téléphone : icône en haut à droite (oublier ce PC). Pour tous les retirer : supprimez <code>tools/remote/.remote-tokens.json</code> sur le PC."]
    ]
  },

  // ===================================================================
  {
    id: "calage-paroles",
    title: "Caler des paroles pour le karaoké",
    short: "Quand un morceau n'a pas de paroles synchronisées : Entrée au début de chaque ligne, enregistré pour toujours.",
    icon: "karaoke",
    time: "La durée du morceau, une seule fois",
    intro: "Le karaoké allume chaque ligne au moment où elle est chantée. Quand aucune source ne connaît ces moments, vous les lui apprenez : c'est le calage. Un seul passage par morceau suffit, le résultat est gardé et marche hors ligne.",
    parts: [
      {
        title: "Préparer",
        steps: [
          {
            title: "Ouvrir le karaoké",
            body: "<p>Lancez le morceau, passez en plein écran avec <kbd>P</kbd>, puis affichez les paroles avec <kbd>K</kbd> (ou le bouton micro en haut à droite).</p>"
          },
          {
            title: "Lire le pied du panneau des paroles",
            body: "<table class=\"mn-table\"><tr><th>Vous voyez</th><th>À faire</th></tr><tr><td><code>paroles : LRCLIB</code> (ou autre source)</td><td>Rien : déjà synchronisées. Une faute ou une ligne décalée : <b>modifier</b> (étape 8). Tout à refaire : <b>recaler</b>.</td></tr><tr><td><code>paroles non synchronisées</code></td><td><b>caler les paroles</b>, puis l'étape 5.</td></tr><tr><td><code>Pas de paroles trouvées</code></td><td><b>coller des paroles</b>, étape 4.</td></tr></table><p><b>Vous avez déjà le fichier <code>.lrc</code> ?</b> Rien à caler : bouton <b>importer .lrc</b> (ou <b>coller</b> son contenu). Voir l'étape 3.</p>",
            tip: "Pour que le calage soit enregistré, le dossier <code>datastorage</code> doit être autorisé (bandeau en bas à gauche)."
          },
          {
            title: "Vous avez le fichier .lrc : l'importer",
            body: "<p>Un <code>.lrc</code> contient déjà les temps (<code>[00:12.40]Karma police</code>) : pas besoin de caler.</p><p>Ouvrez le <code>.lrc</code> dans le Bloc-notes, copiez tout, cliquez <b>coller</b> (ou <b>coller des paroles</b>) : la zone montre les paroles déjà là ; sélectionnez tout (<kbd>Ctrl + A</kbd>) et collez par-dessus. conductor. reconnaît les temps, le bouton devient <b>utiliser ces paroles</b>.</p><p>Pas de .lrc ? Bouton <b>Lyricsify ↗</b> : une recherche de l'artiste et du titre sur lyricsify.com s'ouvre dans un nouvel onglet ; copiez le contenu du .lrc, puis <b>coller</b>.</p><p>Boutons du panneau : <b>modifier</b> · <b>recaler</b> · <b>coller</b> · <b>Lyricsify ↗</b> · <b>réessayer</b> (relance la recherche des paroles, après une coupure par exemple).</p><p>La version importée remplace celle d'avant (LRCLIB, calage…), source « fichier .lrc importé ». Un décalage ? <b>modifier</b> → <b>tout décaler</b>.</p>",
            tip: "Les morceaux du téléphone peuvent aussi avoir leur .lrc à côté du fichier audio, avec le même nom : Navidrome le transmet (relancez un scan après l'avoir ajouté). Mais si le karaoké a déjà des paroles enregistrées pour ce morceau, elles passent avant : importez plutôt."
          },
          {
            title: "S'il n'y a pas de paroles : les coller",
            body: "<ol><li>Cliquez <b>coller des paroles</b>.</li><li>Collez le texte (Genius, livret…).</li><li><b>Une ligne = une phrase chantée</b> : coupez les lignes trop longues, écrivez le refrain autant de fois qu'il est chanté. Les intertitres <code>[Refrain]</code> sont ignorés.</li><li>Cliquez <b>caler ces paroles</b>.</li></ol><p>Les paroles collées sont aussi gardées pour la page de l'album.</p>"
          }
        ]
      },
      {
        title: "Caler",
        steps: [
          {
            title: "Entrée au début de chaque ligne",
            body: "<p>Le morceau repart du début. La prochaine ligne à caler est marquée <b>▸</b>. Appuyez sur <kbd>Entrée</kbd> au moment où elle <b>commence</b> à être chantée. Arrivé à la dernière, c'est terminé et enregistré.</p><table class=\"mn-table\"><tr><th>Touche</th><th>Pendant le calage</th></tr><tr><td><kbd>Entrée</kbd></td><td>la ligne ▸ commence maintenant</td></tr><tr><td><kbd>⌫</kbd></td><td>annule la dernière ligne et revient un peu avant</td></tr><tr><td><kbd>Espace</kbd></td><td>pause / reprise</td></tr><tr><td><kbd>Échap</kbd></td><td>abandonne, sans rien enregistrer</td></tr></table>"
          },
          {
            title: "Les bons réflexes",
            body: "<ul><li><b>Appuyez sur la première syllabe</b>, pas avant : 0,15 s est déjà retiré pour votre temps de réaction.</li><li><b>Une erreur ?</b> <kbd>⌫</kbd> tout de suite, et refaites la ligne.</li><li><b>Passage instrumental</b> : attendez simplement la ligne suivante. Outro sans paroles : <b>terminer</b>.</li><li><b>Rap rapide</b> : <kbd>Espace</kbd> avant le couplet pour vous préparer.</li><li><b>Quelques lignes ratées ?</b> Finissez, puis corrigez-les avec <b>modifier</b> : inutile de tout refaire.</li></ul>"
          },
          {
            title: "Après le calage",
            body: "<p>Les paroles s'affichent tout de suite en karaoké (« calées à la main »). Elles sont enregistrées dans <code>datastorage/lyrics-synced/&lt;album&gt;/&lt;titre&gt;.lrc</code> et resservent sans internet, d'où que vienne le fichier audio.</p>"
          }
        ]
      },
      {
        title: "Retoucher",
        steps: [
          {
            title: "Corriger dans le karaoké : modifier",
            body: "<p>Paroles synchronisées affichées, cliquez <b>modifier</b> en bas du panneau. Chaque ligne apparaît avec son temps ; la ligne en cours de lecture reste surlignée.</p><table class=\"mn-table\"><tr><th>Dans la liste</th><th>Effet</th></tr><tr><td>le texte</td><td>se corrige directement, le temps ne bouge pas (<kbd>Entrée</kbd> ou <kbd>↑</kbd> <kbd>↓</kbd> : ligne suivante / précédente ; ligne vide = pause ♪)</td></tr><tr><td><code>00:15.85</code></td><td>réécouter à partir de cette ligne</td></tr><tr><td><b>−</b> / <b>+</b></td><td>la ligne commence 0,1 s plus tôt / plus tard</td></tr><tr><td><b>⏱</b></td><td>la ligne commence maintenant (position de lecture)</td></tr><tr><td><b>↵</b> / <b>×</b></td><td>insérer une ligne en dessous / supprimer la ligne</td></tr><tr><td><b>tout décaler</b></td><td>±0,1 s ou ±0,5 s sur toutes les lignes</td></tr></table><p><b>enregistrer</b> garde la nouvelle version (source « modifiées à la main ») ; <kbd>Espace</kbd> : lecture / pause ; <kbd>Échap</kbd> ou <b>annuler</b> : rien n'est changé.</p>",
            tip: "Pour une ligne mal calée : cliquez son temps pour réécouter, puis <b>⏱</b> pile quand elle commence. Plus rapide que des dizaines de clics sur + / −."
          },
          {
            title: "Ou modifier le fichier .lrc (facultatif)",
            body: "<p>Un <code>.lrc</code> est un simple texte (Bloc-notes). Chaque ligne commence par son temps <code>[minutes:secondes.centièmes]</code>. Pour avancer une ligne d'une demi-seconde, retirez <code>0.50</code> à son temps. Pour tout décaler, ajoutez <code>[offset:+300]</code> en haut (0,3 s plus tôt ; <code>-300</code> : plus tard).</p>",
            code: "[ti:Karma Police]\n[by:calage manuel]\n[00:12.40]Karma police\n[00:15.85]Arrest this man\n[00:18.10]He talks in maths",
            tip: "Enregistrez, puis rechargez le site (F5) : la nouvelle version est prise au prochain passage du karaoké sur ce morceau."
          }
        ]
      }
    ],
    trouble: [
      ["Une faute dans les paroles", "<b>modifier</b>, corrigez le texte de la ligne, <b>enregistrer</b> : les temps restent en place."],
      ["Le calage n'est pas gardé", "Le dossier <code>datastorage</code> n'est pas autorisé : bandeau en bas à gauche du site."],
      ["Les lignes s'allument trop tôt / trop tard", "<b>modifier</b> puis <b>tout décaler</b> ; quelques lignes seulement : <b>−</b> / <b>+</b> ou <b>⏱</b> sur ces lignes."]
    ]
  },

  // ===================================================================
  {
    id: "ecouter-dehors",
    title: "Écouter dehors avec l'A12",
    short: "conductor. sur l'A12 : la musique sort de ses écouteurs, l'iPhone pilote. Installation, réglages Android et Tailscale, dépannage.",
    icon: "phoneOut",
    time: "30 à 45 min la première fois",
    intro: "conductor. tourne sur l'A12, dans Termux : Navidrome joue la musique dans ses écouteurs, l'iPhone pilote avec la télécommande habituelle (lecture, file, collection, bacs, thoughts, paroles enregistrées). Dehors, tout s'enregistre sur l'A12 seulement ; de retour, conductor. sur le PC récupère tout seul ce qui y a été fait. Il faut avant : Navidrome installé dans Termux (~/navidrome.sh), Termux:Widget, la télécommande du PC, Tailscale sur l'A12 et l'iPhone.",
    parts: [
      {
        title: "Chez vous : installer et envoyer",
        steps: [
          {
            title: "Brancher l'A12 au PC",
            body: "<p>Câble USB, puis sur l'A12 : <b>Settings → Connections → Mobile Hotspot and Tethering → USB tethering</b>.</p>"
          },
          {
            title: "Démarrer le relais du PC",
            body: "<p>Actualisez conductor. (<code>Ctrl + F5</code>), puis icône <b>téléphone</b> du pied de page → <b>Arrêter</b> s'il tourne → <b>Démarrer la télécommande</b>.</p>",
            tip: "Le relais doit tourner avec la dernière version : c'est lui qui fournit l'installation et le code de l'app au téléphone."
          },
          {
            title: "Installer le serveur sur l'A12",
            body: "<p>Icône <b>téléphone avec une flèche</b> du pied de page → fenêtre <b>Écouter dehors (A12)</b>. Tapez la commande de l'étape 1 dans <b>Termux</b>, par exemple :</p><p><code>curl -fsSL http://192.168.36.113:8765/mobile/install.sh | bash</code></p><p>À la fin, Termux affiche <b>un code à 4 chiffres</b>.</p>",
            tip: "L'adresse du PC change selon le branchement (câble : 192.168.36.x, wifi de l'iPhone : 172.20.10.x) : prenez celle que la fenêtre affiche à ce moment-là."
          },
          {
            title: "Relier le PC à l'A12",
            body: "<p>Étape 2 de la fenêtre : <b>adresse du téléphone</b> sur le câble (dans Termux, <code>ifconfig | grep \"inet \"</code>, la ligne en <code>192.168.36.</code>, par exemple <code>192.168.36.250</code>) et le <b>code</b> → <b>Relier</b>.</p>",
            tip: "Après une réinstallation du serveur, cliquez d'abord sur « changer » pour refaire l'appairage."
          },
          {
            title: "Première synchro",
            body: "<p>Étape 3 : <b>Synchroniser maintenant</b>. Partent le code de l'app, datastorage (sans les sauvegardes du jour) et la connexion à Navidrome. La fenêtre affiche « code de l'app… », « datastorage x / y », puis « A12 connecté · dernière synchro : à l'instant ». Ensuite tout est automatique ; le bouton ne sert plus qu'après une mise à jour de conductor.</p>"
          },
          {
            title: "Vérifier, encore branché",
            body: "<p>Ajoutez le widget (appui long sur l'accueil → Widgets → <b>Termux:Widget</b>), touchez <b>conductor-ON</b> : une fenêtre Termux s'ouvre <b>et reste ouverte</b>, Chrome affiche conductor. avec <b>« Navidrome : prêt »</b>, l'adresse et le QR code de la télécommande. Puis <b>conductor-OFF</b>.</p>"
          }
        ]
      },
      {
        title: "Une fois : empêcher Android de couper Termux",
        steps: [
          {
            title: "Pourquoi",
            body: "<p>Android 12 et plus arrête en arrière-plan les programmes lancés par Termux. Symptôme : après quelques minutes, la musique s'arrête, conductor. affiche « Navidrome ne répond pas » et « Pas de réseau », la télécommande ne trouve plus l'hôte. Le réglage se fait une fois, avec le PC, et tient après un redémarrage.</p>",
            tip: "Android 14 : Developer options → Disable child process restrictions suffit, pas besoin du PC."
          },
          {
            title: "Activer le débogage USB",
            body: "<p><b>Settings → About phone → Software information</b> → touchez <b>7 fois Build number</b>. <b>Developer options</b> apparaît tout en bas de Settings : activez <b>USB debugging</b>.</p>"
          },
          {
            title: "Platform-Tools sur le PC",
            body: "<p>Téléchargez <code>https://dl.google.com/android/repository/platform-tools-latest-windows.zip</code>, <b>Extraire tout…</b>, ouvrez le dossier <code>platform-tools</code> dans l'Explorateur et tapez <code>powershell</code> dans la barre d'adresse.</p>"
          },
          {
            title: "Autoriser le PC",
            body: "<p>A12 branché et déverrouillé : <code>.\\adb devices</code> doit afficher <code>R58…  device</code>.</p><ul><li><b>« adb n'est pas reconnu »</b> : dans PowerShell, tapez <code>.\\adb</code>, pas <code>adb</code>.</li><li><b><code>unauthorized</code> sans fenêtre « Allow USB debugging? »</b> : Developer options → <b>Revoke USB debugging authorizations</b>, USB debugging off / on, rebranchez (notification USB → <b>Transferring files</b> si besoin), acceptez en cochant « Always allow ».</li></ul>"
          },
          {
            title: "Lever la limite",
            body: "<p><code>.\\adb shell \"device_config set_sync_disabled_for_tests persistent\"</code></p><p><code>.\\adb shell \"device_config put activity_manager max_phantom_processes 2147483647\"</code></p><p><code>.\\adb shell \"device_config get activity_manager max_phantom_processes\"</code> doit répondre <b>2147483647</b>. USB debugging peut ensuite être désactivé.</p>",
            tip: "Android 12L / 13 : ajoutez .\\adb shell \"settings put global settings_enable_monitor_phantom_procs false\"."
          },
          {
            title: "Batterie",
            body: "<p><b>Settings → Apps → Chrome → Battery → Unrestricted</b>, idem pour <b>Termux</b> et <b>Tailscale</b>.</p>"
          }
        ]
      },
      {
        title: "Une fois : Tailscale",
        steps: [
          {
            title: "Pourquoi Tailscale",
            body: "<p>Sur son propre partage de connexion, l'iPhone ne joint souvent pas les appareils connectés (Safari : « your iPhone is not connected to the internet »). Tailscale relie l'iPhone à l'A12 quel que soit le réseau, tant que les deux ont internet.</p>"
          },
          {
            title: "Régler Tailscale sur l'A12",
            body: "<ul><li>Tailscale sur l'A12 et l'iPhone, même compte, connectés.</li><li>Appli Tailscale de l'A12 : <b>Exit node → None</b>, et menu → DNS settings → <b>Use Tailscale DNS</b> désactivé (sinon l'A12 perd internet : « This site can't be reached »).</li><li><b>Settings → Connections → More connection settings → VPN</b> → ⚙ de Tailscale → <b>Always-on VPN</b>.</li></ul><p>Notez l'adresse de l'A12 dans Tailscale (<code>100.x.x.x</code>).</p>"
          }
        ]
      },
      {
        title: "Dehors",
        steps: [
          {
            title: "Lancer conductor. sur l'A12",
            body: "<p>Câble débranché, Tailscale actif sur l'A12 et l'iPhone, écouteurs branchés : <b>conductor-ON</b>. Laissez la fenêtre Termux ouverte, revenez à Chrome. Avec « Navidrome : prêt », touchez <b>Commencer</b>.</p>",
            tip: "Chrome ne joue le son qu'après un toucher sur la page ; ensuite l'iPhone fait tout, écran de l'A12 éteint."
          },
          {
            title: "Piloter depuis l'iPhone",
            body: "<p>Safari : <code>http://100.x.x.x:8765</code> (adresse Tailscale de l'A12, aussi sur l'écran de conductor., ligne « Sinon : … »), puis le code affiché sur l'A12. Ajoutez la page à l'écran d'accueil. Lancez un album, ouvrez les paroles (bouton micro).</p>"
          },
          {
            title: "Arrêter",
            body: "<p>En rentrant : laissez conductor-ON tourner, branchez l'A12 au PC (USB tethering) et ouvrez conductor. sur le PC : la synchro se fait toute seule. Ensuite seulement, <b>conductor-OFF</b> (arrête aussi Navidrome).</p>"
          }
        ]
      },
      {
        title: "De retour : la synchro avec le PC",
        steps: [
          {
            title: "A12 → PC à l'ouverture",
            body: "<p>A12 relié au PC (câble + <b>USB tethering</b>, ou même wifi) et son serveur lancé : à l'ouverture de conductor. sur le PC, ce qui a été fait sur l'A12 revient d'abord, avant tout le reste — écoutes (sans doublon), temps d'écoute, thoughts, notes du journal, ★, bacs, albums ajoutés, paroles et pochettes. Un message en bas à droite le résume.</p>",
            tip: "La fusion se fait champ par champ : ce qui a changé sur le PC entre-temps est gardé. A12 branché plus tard : conductor. réessaie chaque minute. Musique qui continue sur l'A12 branché : le PC rapatrie les nouvelles écoutes toutes les 30 s."
          },
          {
            title: "PC → A12 au fil de l'eau",
            body: "<p>Ensuite, datastorage repart vers l'A12 (seulement ce qui a changé), une vingtaine de secondes après chaque enregistrement. conductor. ouvert sur l'A12 reprend aussitôt la collection reçue.</p>"
          },
          {
            title: "Fermer l'onglet",
            body: "<p>S'il reste quelque chose à écrire dans datastorage, ou à envoyer à l'A12, Chrome demande « Quitter le site ? » et l'envoi part tout de suite : restez quelques secondes, jusqu'à « Tout est synchronisé : vous pouvez fermer l'onglet ».</p>"
          }
        ]
      },
      {
        title: "Dépannage",
        steps: [
          {
            title: "Installation et envoi",
            body: "<ul><li><b><code>curl: (28) Failed to connect</code></b> : mauvaise adresse du PC (câble et wifi diffèrent) ou pare-feu Windows. Testez <code>http://ADRESSE:8765</code> dans Chrome sur l'A12 ; pare-feu : PowerShell administrateur → <code>New-NetFirewallRule -DisplayName \"conductor. relais\" -Direction Inbound -Protocol TCP -LocalPort 8765 -Action Allow -Profile Any</code>.</li><li><b>Installation qui échoue alors que le PC répond</b> : relais du PC lancé avant une mise à jour → Arrêter / Démarrer.</li><li><b>« introuvable » sur 127.0.0.1:8765/app</b> : l'envoi n'a pas encore été fait.</li><li><b>Code impossible à taper, « Envoi… » sans progression</b> : anciennes versions, actualisez conductor. (Ctrl + F5).</li><li><b>Les écoutes faites dehors ne reviennent pas</b> : fenêtre Écouter dehors (A12) → « A12 connecté » ? Sinon câble + USB tethering (ou même wifi) et conductor-ON lancé ; « Serveur du téléphone trop ancien » → relancez la commande d'installation.</li><li><b>« Quitter le site ? » à la fermeture</b> : une synchro n'est pas finie ; restez jusqu'à « Tout est synchronisé ».</li></ul>"
          },
          {
            title: "Sur l'A12",
            body: "<ul><li><b>« This site can't be reached » au lancement, ou Navidrome qui s'arrête 2 s après (« Stopping HTTP server »)</b> : ancien lanceur, relancez la commande d'installation.</li><li><b>Musique coupée après quelques minutes, « Navidrome ne répond pas », « Pas de réseau »</b> : Android coupe Termux, voir « empêcher Android de couper Termux ».</li><li><b>Rien ne joue, même dans l'interface web de Navidrome, alors que les albums s'affichent</b> (<code>~/navidrome.log</code> : <code>Invalid symlink … permission denied</code>) : Android a retiré à Termux l'accès au stockage. Dans Termux, <code>termux-setup-storage</code> → <b>Allow</b>, puis Settings → Apps → Termux → Permissions → Files and media → <b>Allow management of all files</b> ; <code>ls ~/storage/shared</code> doit lister vos dossiers. Puis conductor-OFF, conductor-ON.</li><li><b>Après un redémarrage, Navidrome ne répond pas</b> (<code>pgrep -a navidrome</code> vide) : ancien lanceur, relancé pendant que Navidrome s'arrêtait. Relancez la commande d'installation ; en attendant, attendez 5 s entre conductor-OFF et conductor-ON.</li><li><b>Adresse 192.0.0.4</b> : adresse interne d'Android en 4G, injoignable ; utilisez Tailscale.</li><li><b>Volume de l'A12 pas réglable depuis l'iPhone</b> : installez Termux:API (F-Droid), puis relancez l'installation.</li></ul>",
            tip: "Diagnostic dans Termux : pgrep -a navidrome ; pgrep -af \"relay.js\" ; tail -5 ~/navidrome.log ; ifconfig | grep \"inet \""
          },
          {
            title: "Côté iPhone",
            body: "<ul><li><b>« your iPhone is not connected to the internet »</b> : passez par Tailscale (adresse 100.x.x.x).</li><li><b>L'A12 n'a plus internet avec Tailscale</b> : Exit node → None, Use Tailscale DNS désactivé.</li><li><b>100.x.x.x:8765 ne charge plus</b> : Tailscale endormi sur l'A12 → batterie Unrestricted et Always-on VPN ; vérifiez qu'il est connecté des deux côtés.</li><li><b>La télécommande répond mais rien ne joue</b> : touchez Commencer sur l'A12, vérifiez « Navidrome : prêt ».</li></ul>"
          }
        ]
      }
    ]
  },

  // ===================================================================
  {
    id: "profil-public",
    title: "Publier son profil sur GitHub Pages",
    short: "Un petit site en lecture seule (collection, bacs, thoughts), façon page Bandcamp, en ligne gratuitement : mise en place et mises à jour.",
    icon: "globe",
    time: "15 min la première fois, puis 1 min",
    intro: "conductor. génère un site en lecture seule à partir de votre collection : la grille des albums (recherche, tri, filtres), une page par album, vos bacs (avec leur description) et vos thoughts. Chaque carte a un bouton qui copie « Artiste - Album (Année) ». Seul ce que vous cochez est publié. GitHub Pages l'héberge gratuitement (dépôt public). Les commandes se tapent dans PowerShell.",
    parts: [
      {
        title: "Mettre en place (une fois)",
        steps: [
          {
            title: "Installer Git",
            body: "<p>Dans PowerShell (ou depuis <code>git-scm.com</code>) :</p>",
            code: "winget install --id Git.Git -e",
            tip: "Fermez puis rouvrez PowerShell après l'installation, pour que la commande git soit reconnue."
          },
          {
            title: "Se présenter à Git",
            body: "<p>Une fois pour toutes, avec l'adresse e-mail de votre compte GitHub :</p>",
            code: "git config --global user.name \"Finsch\"\ngit config --global user.email \"votre-adresse@exemple.com\""
          },
          {
            title: "Créer le dépôt public",
            body: "<p>Sur <code>github.com</code> : <b>+</b> → <b>New repository</b>. Nom : <code>discotheque</code> (le site sera <code>https://finsch.github.io/discotheque/</code>). <b>Public</b>, cochez <b>Add a README file</b> → <b>Create repository</b>.</p>",
            tip: "Un dépôt à part, pas celui du code de conductor. Déjà créé en privé : Settings → General → Danger Zone → Change visibility → Public."
          },
          {
            title: "Activer GitHub Pages",
            body: "<p>Dans le dépôt : <b>Settings → Pages</b>. Source : <b>Deploy from a branch</b>, branche <b>main</b>, dossier <b>/ (root)</b> → <b>Save</b>.</p>"
          },
          {
            title: "Cloner le dépôt sur le PC",
            body: "<p>Dans PowerShell :</p>",
            code: "git clone https://github.com/Finsch/discotheque.git D:\\GOLF\\discotheque",
            tip: "En dehors du dossier conductor. (pas dans datastorage)."
          },
          {
            title: "Remplir la fenêtre Profil public",
            body: "<p>Dans conductor., autorisez datastorage si le bandeau le demande (les pochettes en viennent). En bas de page, icône <svg class=\"mn-inline-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18\"/><path d=\"M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z\"/></svg> <b>globe</b> (à droite du téléphone). Titre, adresse du site (<code>https://finsch.github.io/discotheque/</code>), présentation si vous voulez.</p><p>Cochez ce qui est publié : écoutes, thoughts, classement (S · A · B), morceaux préférés, albums « next up », et les bacs un par un. Jamais publiés : notes du journal, temps d'écoute, fichiers audio, paroles.</p>"
          },
          {
            title: "Choisir le dossier, puis Publier",
            body: "<p><b>Choisir le dossier du site</b> → <code>D:\\GOLF\\discotheque</code> → autorisez Chrome à le modifier → <b>Publier</b>. conductor. y écrit <code>index.html</code>, <code>site.css</code>, <code>site.js</code>, <code>data.js</code> et <code>covers/</code>.</p>",
            tip: "Pour vérifier avant de mettre en ligne : ouvrez D:\\GOLF\\discotheque\\index.html dans Chrome."
          },
          {
            title: "Mettre en ligne",
            body: "<p>Dans PowerShell :</p>",
            code: "cd D:\\GOLF\\discotheque\ngit add -A\ngit commit -m \"profil\"\ngit push",
            tip: "Au premier push, une fenêtre GitHub s'ouvre : Sign in with your browser, puis autorisez. Le site est en ligne 1 à 2 min après : https://finsch.github.io/discotheque/."
          }
        ]
      },
      {
        title: "Mettre à jour",
        steps: [
          {
            title: "Publier dans conductor.",
            body: "<p>Après de nouvelles écoutes, des albums, des thoughts ou des bacs : icône <svg class=\"mn-inline-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18\"/><path d=\"M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z\"/></svg> globe → <b>Publier</b>. Chrome peut redemander l'accès au dossier : acceptez.</p>"
          },
          {
            title: "Envoyer sur GitHub",
            body: "<p>Dans PowerShell :</p>",
            code: "cd D:\\GOLF\\discotheque\ngit add -A\ngit commit -m \"profil\"\ngit push",
            tip: "« nothing to commit » : rien n'a changé depuis la dernière publication."
          },
          {
            title: "Vérifier",
            body: "<p>1 à 2 min après, ouvrez <code>https://finsch.github.io/discotheque/</code> (ou <b>Voir le site</b> dans la fenêtre). Pas à jour : <code>Ctrl + F5</code>.</p>"
          }
        ]
      }
    ]
  },

  // ===================================================================
  {
    id: "tiers",
    title: "Guide des tiers",
    short: "S, A, B : ce que veut dire chaque tier et comment choisir pour un album.",
    icon: "tier",
    time: "1 min par album",
    intro: "Le tier se choisit sur la page de l'album, sous l'intensité. Un seul par album ; recliquer le retire. Dans la collection, le filtre Tier montre un tier à la fois.",
    parts: [
      {
        title: "Choisir le tier d'un album",
        steps: [
          {
            title: "S — Masterpiece (few reach here)",
            body: "<p>L'élite absolue, un album exceptionnel. Un album qui frôle la perfection (nah, qui <b>touche</b> la perfection) et se démarque par sa direction artistique, sa cohérence, sa production ou son impact émotionnel.</p><ul><li>Aucun morceau faible.</li><li>Every element feels intentional and contributes to the overall experience.</li></ul><p><b>Exemple de jugement :</b> un de tes albums préférés de tous les temps.</p>",
            tip: "Le tier S doit rester rare. Si tu y places trop d'albums, il perd son caractère exceptionnel."
          },
          {
            title: "A — Excellent work (la plupart des albums de ma collection devraient être ici)",
            body: "<p>Outstanding quality, with a strong artistic identity and excellent execution. Delivers a consistently great experience from start to finish.</p><p>Un album de très grande qualité, avec une véritable personnalité artistique, très bien exécuté.</p><ul><li>A clear artistic vision, executed to a high standard.</li><li>Memorable tracks and a consistently rewarding listening experience.</li></ul><p><b>Exemple de jugement :</b> un album que tu recommandes sans hésiter.</p>"
          },
          {
            title: "B — Very good job",
            body: "<p>Solid albums that do what they set out to do, and do it very well. They may not push boundaries or reinvent the genre, but they deliver an effective, enjoyable and well-executed experience.</p><p>Un album solide : on ne réinvente pas la roue, on fait un truc très efficace.</p><ul><li>A solid tracklist with some standout moments.</li><li>Good execution, even if the album lacks originality or ambition.</li><li>Enjoyable overall, but not quite exceptional.</li></ul><p><b>Exemple de jugement :</b> un album que tu apprécies, sans le considérer comme incontournable.</p>"
          }
        ]
      }
    ],
    summary: [["S", "Masterpiece", "très peu d'albums"], ["A", "Excellent work", "la plupart des albums"], ["B", "Very good job", "les albums solides"]]
  }
];
