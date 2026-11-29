#!/data/data/com.termux/files/usr/bin/bash
# conductor. — installation sur le téléphone (A12, Termux), pour écouter sans le PC
#
# À lancer dans Termux, avec le relais de la télécommande allumé sur le PC et le téléphone relié
# au PC (câble USB + partage de connexion USB, ou même wifi). conductor. affiche la commande exacte
# (fenêtre « Téléphone » du pied de page) :
#   curl -fsSL http://ADRESSE-DU-PC:8765/mobile/install.sh | bash
#
# Installe Node.js, le serveur de conductor. (relais en mode --mobile) dans ~/conductor, et deux
# boutons Termux:Widget : conductor-ON (lance Navidrome, le serveur, le serveur SSH et Chrome) et
# conductor-OFF. Le code complet de l'app et datastorage arrivent ensuite avec
# « Envoyer vers le téléphone » depuis le PC. Relancer ce script met le serveur à jour.

set -e
SRC="__SRC__"
DEST="$HOME/conductor/app/tools/remote"

echo ""
echo "  conductor. — installation sur le téléphone"
echo ""

echo "  1/4  Node.js…"
command -v node >/dev/null || pkg install -y nodejs-lts || pkg install -y nodejs
# Volume du téléphone depuis la télécommande (facultatif : appli Termux:API depuis F-Droid)
command -v termux-volume >/dev/null || pkg install -y termux-api >/dev/null 2>&1 || true
# Adresses du téléphone (Android les cache à Node)
command -v ifconfig >/dev/null || pkg install -y net-tools >/dev/null 2>&1 || true

echo "  2/4  Serveur de conductor.…"
mkdir -p "$DEST/public" "$HOME/conductor/datastorage"
for f in relay.js mobile.js public/index.html public/icon.svg public/manifest.webmanifest; do
  curl -fsSL "$SRC/mobile/files/$f" -o "$DEST/$f"
done

echo "  3/4  Démarrage et arrêt…"
cat > "$HOME/conductor/start.sh" <<'EOS'
#!/data/data/com.termux/files/usr/bin/bash
# conductor. dehors : Navidrome + serveur de conductor. + Chrome.
# La fenêtre Termux reste ouverte tant que conductor. tourne : Android (et Termux) arrêtent les
# programmes lancés depuis une fenêtre qui se ferme. Pour tout arrêter : bouton conductor-OFF
# (ou « exit » dans cette fenêtre).
termux-wake-lock
# Accès au stockage du téléphone (la musique) : Android peut le retirer à Termux
if ! ls "$HOME/storage/shared" >/dev/null 2>&1; then
  echo ""
  echo "  !! Termux n'a plus accès au stockage du téléphone : Navidrome ne pourra pas lire la musique."
  echo "     Tapez termux-setup-storage et autorisez l'accès (Settings → Apps → Termux → Permissions"
  echo "     → Files and media → Allow management of all files), puis relancez conductor-ON."
  echo ""
fi
# Serveur SSH (envoi de musique depuis le PC avec WinSCP) : comme le bouton « conductor »,
# pour n'avoir qu'un seul bouton, chez soi comme dehors
if command -v sshd >/dev/null && ! pgrep -x sshd >/dev/null; then sshd 2>/dev/null; fi
# Navidrome : s'il ne répond pas, le (re)lancer, après la fin d'un arrêt en cours
if ! curl -s -o /dev/null --max-time 2 http://127.0.0.1:4533/app/; then
  for i in $(seq 1 20); do pgrep -x navidrome >/dev/null || break; sleep 0.5; done
  pkill -x navidrome 2>/dev/null; sleep 0.5
  if [ -x "$HOME/navidrome.sh" ]; then
    nohup "$HOME/navidrome.sh" > "$HOME/navidrome.log" 2>&1 < /dev/null &
  else
    echo "  ~/navidrome.sh introuvable : Navidrome pas lancé (voir le guide Navidrome)."
  fi
fi
if ! pgrep -f "relay.js --mobile" >/dev/null; then
  (cd "$HOME/conductor/app/tools/remote" && exec nohup node relay.js --mobile --log) > /dev/null 2>&1 < /dev/null &
fi
# Attendre que le serveur réponde (Node met quelques secondes à démarrer sur le téléphone)
for i in $(seq 1 30); do
  curl -s -o /dev/null http://127.0.0.1:8765/api/ping && break
  sleep 0.5
done
termux-open-url "http://127.0.0.1:8765/app/conductor.html"
echo ""
echo "  conductor. tourne. Laissez cette fenêtre Termux ouverte (vous pouvez revenir à Chrome)."
echo "  Code et adresse de la télécommande : sur l'écran de conductor."
command -v sshd >/dev/null && echo "  Envoi de musique (WinSCP) : serveur SSH lancé, port 8022."
echo "  Arrêter : bouton conductor-OFF."
echo ""
# Rester ouvert tant que le serveur tourne
while pgrep -f "relay.js --mobile" >/dev/null; do sleep 20; done
EOS
cat > "$HOME/conductor/stop.sh" <<'EOS'
#!/data/data/com.termux/files/usr/bin/bash
pkill -f "relay.js --mobile"; pkill -x navidrome; pkill -x sshd
# Attendre la fin réelle (Navidrome ferme sa base proprement) : un relancement juste après repart de zéro
for i in $(seq 1 20); do pgrep -x navidrome >/dev/null || pgrep -f "relay.js --mobile" >/dev/null || break; sleep 0.5; done
termux-wake-unlock
echo "  conductor., Navidrome et le serveur SSH sont arrêtés."; sleep 2
EOS
chmod 700 "$HOME/conductor/start.sh" "$HOME/conductor/stop.sh"

echo "  4/4  Boutons Termux:Widget…"
mkdir -p "$HOME/.shortcuts"
printf '#!/data/data/com.termux/files/usr/bin/bash\nexec "$HOME/conductor/start.sh"\n' > "$HOME/.shortcuts/conductor-ON"
printf '#!/data/data/com.termux/files/usr/bin/bash\nexec "$HOME/conductor/stop.sh"\n' > "$HOME/.shortcuts/conductor-OFF"
chmod 700 "$HOME/.shortcuts" "$HOME/.shortcuts/conductor-ON" "$HOME/.shortcuts/conductor-OFF"
# Anciens noms des boutons (conductor-dehors, conductor-dehors-stop) et anciens boutons conductor / conductor-stop : retirés
rm -f "$HOME/.shortcuts/conductor-dehors" "$HOME/.shortcuts/conductor-dehors-stop" "$HOME/.shortcuts/conductor" "$HOME/.shortcuts/conductor-stop"

# Serveur déjà lancé : redémarré pour prendre la nouvelle version
if pgrep -f "relay.js --mobile" >/dev/null; then
  pkill -f "relay.js --mobile"; sleep 1
  (cd "$DEST" && exec nohup node relay.js --mobile --log) > /dev/null 2>&1 < /dev/null &
fi
# Serveur lancé tout de suite, pour recevoir l'envoi depuis le PC
pgrep -f "relay.js --mobile" >/dev/null || { (cd "$DEST" && exec nohup node relay.js --mobile --log) > /dev/null 2>&1 < /dev/null & }
sleep 2
PIN=$(sed -n 's/.*"pin":"\([0-9]*\)".*/\1/p' "$DEST/.remote-key.json" 2>/dev/null)

echo ""
echo "  Installé. Le serveur tourne."
echo ""
echo "  Sur le PC, conductor. → icône téléphone (A12) du pied de page → « Envoyer vers le téléphone »,"
echo "  avec ce code : ${PIN:-(voir ~/conductor/app/tools/remote/relay.log)}"
echo ""
echo "  Ensuite, dehors : bouton Termux:Widget « conductor-ON »."
echo ""
