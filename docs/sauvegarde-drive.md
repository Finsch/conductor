# Sauvegarde sur Google Drive

conductor. tient une copie à jour de votre dossier `datastorage` dans votre Google Drive :
collection, écoutes, notes, bacs, pochettes, paroles, journal. Seuls les changements sont recopiés,
et Google Drive les envoie en ligne, tout de suite ou au retour d'internet.

Temps : 10 min, une seule fois (plus le temps de la première copie).

---

## 1. Installer Google Drive pour ordinateur

1. Téléchargez **Google Drive pour ordinateur** depuis `https://www.google.com/drive/download/` et installez-le.
2. Connectez-vous avec votre compte Google.
3. Vérifiez dans l'explorateur Windows : un lecteur **Google Drive (G:)** apparaît, avec un dossier **Mon Drive**.

> Dans les préférences de Google Drive (roue dentée › Préférences › Mon Drive), le mode
> **« Streaming des fichiers »** (par défaut) suffit : les fichiers copiés par conductor. sont envoyés en ligne
> et ne prennent pas de place en double sur le disque une fois envoyés.

## 2. Créer le dossier de sauvegarde

Dans l'explorateur, ouvrez `G:\Mon Drive` et créez un dossier **conductor**.

> Choisissez bien un dossier, pas la racine `G:\` : Chrome refuse en général la racine d'un lecteur.

## 3. Relier conductor. au dossier

1. Ouvrez conductor. (le dossier `datastorage` doit être autorisé : pas de bandeau « Autoriser l'accès » en bas de page).
2. En bas de n'importe quelle page, cliquez sur l'**icône nuage** (entre la télécommande et les manuels).
3. Cliquez sur **Choisir le dossier du Drive**, sélectionnez `G:\Mon Drive\conductor`, puis acceptez l'accès en écriture.
4. La première copie démarre : la fenêtre affiche « Sauvegarde Drive : 12 / 340 »… Elle copie tout `datastorage`,
   pochettes comprises : quelques minutes la première fois.

Le résultat : `G:\Mon Drive\conductor\datastorage\…`, le même contenu que votre `datastorage`.

> Ne choisissez pas un dossier à l'intérieur de `conductor/` (ni `datastorage` lui-même) : ce ne serait pas une sauvegarde,
> conductor. le refuse.

## 4. Au quotidien

Rien à faire. La copie se met à jour :

- à l'ouverture de conductor. ;
- environ une minute après chaque enregistrement de `datastorage` ;
- toutes les 15 minutes (pochettes, paroles ajoutées entre-temps).

Seuls les fichiers nouveaux ou modifiés sont recopiés. Un fichier supprimé de `datastorage` (par exemple une
ancienne sauvegarde du jour) est aussi retiré de la copie.

**Accès redemandé à chaque session** — comme pour `datastorage`, Chrome redemande l'accès au dossier du Drive à chaque
ouverture : la demande part au clic qui suit celui de `datastorage` (ou bouton **Autoriser l'accès au dossier** dans la
fenêtre du nuage). Si Chrome propose **« Autoriser à chaque visite »**, choisissez-le : plus de question ensuite.

**La fenêtre du nuage** montre le dossier, la date de la dernière synchro et son bilan (« 3 fichiers copiés », « déjà à jour »),
avec trois boutons :

| Bouton | Effet |
|---|---|
| Synchroniser maintenant | Copie tout de suite les derniers changements |
| Changer de dossier | Choisir un autre dossier du Drive (la copie y est refaite en entier) |
| Tout recopier | Recopie tous les fichiers, même ceux qui n'ont pas changé (si des fichiers ont été effacés à la main dans le Drive) |

L'infobulle de l'icône donne l'heure de la dernière synchro.

## 5. En cas de souci

| Signe | Que faire |
|---|---|
| Point rouge sur le nuage | Ouvrez la fenêtre : l'erreur y est écrite |
| « Dossier du Drive introuvable » | Google Drive est-il lancé (icône dans la barre des tâches) ? Le dossier a-t-il été déplacé ou renommé ? Sinon **Changer de dossier** |
| « Autorisez d'abord le dossier datastorage » | Cliquez sur **Autoriser l'accès** dans le bandeau en bas de page, puis rouvrez la fenêtre |
| Rien n'apparaît sur drive.google.com | Google Drive pour ordinateur envoie en arrière-plan : vérifiez son icône (envoi en cours, en pause, hors ligne) |

## 6. Restaurer

Sur un nouveau PC (ou après une perte) :

1. Récupérez le code de l'app (`conductor/app`, depuis GitHub ou une archive).
2. Copiez `G:\Mon Drive\conductor\datastorage` à côté, pour obtenir `conductor/app` et `conductor/datastorage`.
3. Ouvrez `app/conductor.html` dans Chrome et autorisez le dossier `datastorage`.

> Pour une copie ponctuelle sur une clé USB ou un disque externe, `Maj + A` fait toujours une archive `.zip`
> de tout `datastorage`, du code de l'app et des réglages du navigateur.
