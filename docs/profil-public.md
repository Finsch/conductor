# Profil public sur GitHub Pages

Un petit site en lecture seule, façon page Bandcamp, généré à partir de votre collection : la grille
des albums (recherche, tri, filtres), une page par album (boutons **Copier**, **Google**,
**MusicBrainz**), vos bacs avec leur description, et vos thoughts. Chaque carte a un bouton qui
copie `Artiste - Album (Année)` ; sur la page d'un bac, **Copier la liste** copie une ligne par album.
Seul ce que vous cochez est publié. GitHub Pages l'héberge gratuitement (dépôt **public**).

Temps : 15 min la première fois, puis 1 min. Les commandes se tapent dans **PowerShell**.
Les mêmes guides sont dans les manuels (complet, et « Mettre à jour le profil public » dans les quick guides).

---

## A. Mettre en place (une fois)

1. **Installer Git** (ou depuis `git-scm.com`), puis fermer et rouvrir PowerShell :
   ```powershell
   winget install --id Git.Git -e
   ```
2. **Se présenter à Git**, avec l'adresse e-mail du compte GitHub :
   ```powershell
   git config --global user.name "Finsch"
   git config --global user.email "votre-adresse@exemple.com"
   ```
3. **Créer le dépôt** : `github.com` → **+** → **New repository** → nom `discotheque`, **Public**,
   **Add a README file** → **Create repository**. Un dépôt à part, pas celui du code de conductor.
   (Déjà créé en privé : Settings → General → Danger Zone → Change visibility → Public.)
4. **Activer Pages** : dans le dépôt, **Settings → Pages** → Source **Deploy from a branch**,
   branche **main**, dossier **/ (root)** → **Save**.
5. **Cloner le dépôt** (en dehors du dossier conductor.) :
   ```powershell
   git clone https://github.com/Finsch/discotheque.git D:\GOLF\discotheque
   ```
6. **Fenêtre Profil public** : dans conductor., autorisez datastorage si le bandeau le demande
   (les pochettes en viennent), puis icône **globe** en bas de page (à droite du téléphone).
   - Titre, adresse du site (`https://finsch.github.io/discotheque/`), présentation (facultatif).
   - Ce qui est publié : écoutes, thoughts, classement S · A · B, morceaux préférés (★), albums
     « next up » (décoché par défaut), et les bacs un par un.
   - Jamais publiés : notes du journal, temps d'écoute, fichiers audio, paroles.
7. **Choisir le dossier du site** → `D:\GOLF\discotheque` → autorisez Chrome → **Publier**.
   conductor. y écrit :

   | Fichier | Contenu |
   |---|---|
   | `index.html`, `site.css`, `site.js` | le site |
   | `data.js` | ce que vous avez coché |
   | `covers/` | pochettes réduites à 500 px (seules les nouvelles sont écrites, les inutiles retirées) |
   | `.nojekyll` | GitHub Pages sert les fichiers tels quels |

   Pour vérifier avant de mettre en ligne : ouvrez `D:\GOLF\discotheque\index.html` dans Chrome.
8. **Mettre en ligne** :
   ```powershell
   cd D:\GOLF\discotheque
   git add -A
   git commit -m "profil"
   git push
   ```
   Au premier `git push`, une fenêtre GitHub s'ouvre : **Sign in with your browser**, puis autorisez.
   Le site est en ligne 1 à 2 min après : `https://finsch.github.io/discotheque/`.

## B. Mettre à jour

1. Dans conductor. : `Maj + P` (ou icône **globe** → **Publier** ; acceptez si Chrome redemande l'accès
   au dossier). Un message en bas à gauche donne le bilan.
2. Dans PowerShell :
   ```powershell
   cd D:\GOLF\discotheque
   git add -A
   git commit -m "profil"
   git push
   ```
3. 1 à 2 min après : `https://finsch.github.io/discotheque/` (`Ctrl + F5` si la page n'a pas changé).

## Rappel

Une semaine après la dernière publication, un bandeau apparaît sur la collection
(« profil · dernière mise à jour il y a 8 jours » → **mettre à jour**), une fois par ouverture de
conductor. Il disparaît dès que vous publiez. Après **Publier**, la fenêtre liste les 4 commandes git,
une par ligne, chacune avec son bouton **copier** (le chemin du `cd` se règle juste en dessous).

## Description des bacs

Sur la page d'un bac dans conductor. : **Ajouter une description** (ou **Modifier la description**).
`Ctrl + Entrée` ou un clic ailleurs pour garder, `Échap` pour annuler ; vide = pas de description.
Elle s'affiche sous le nom du bac, dans conductor. et sur le profil public (après **Publier**).

## Dépannage

| Problème | Cause | Solution |
|---|---|---|
| `git` n'est pas reconnu | PowerShell ouvert avant l'installation de Git | Fermer et rouvrir PowerShell |
| « pochettes introuvables (autorisez datastorage) » | datastorage pas autorisé dans cette session | Bandeau en bas de page → Autoriser, puis Publier |
| `nothing to commit, working tree clean` | Rien n'a changé depuis la dernière publication | Publier d'abord dans conductor. |
| `git push` refusé (`rejected`, `fetch first`) | Le dépôt a été modifié sur github.com (README…) | `git pull` puis `git push` |
| Le site affiche une page 404 | Pages pas activé, ou pas encore déployé | Settings → Pages (partie A, point 4) ; attendre 1–2 min après le push |
| Le site n'a pas changé | Pas de push, ou cache du navigateur | `git push` ; `Ctrl + F5` sur le site |
| « Choisissez le dossier du dépôt GitHub, en dehors de datastorage » | Dossier datastorage (ou un dossier qui le contient) choisi | Choisir `D:\GOLF\discotheque` |
