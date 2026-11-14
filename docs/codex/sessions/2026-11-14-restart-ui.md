# Remise en service et recette dans l’interface — 14 novembre 2026

Demande : redémarrer le serveur source pour charger les changements puis vérifier les six améliorations dans l’interface. Branche `codex/vanguard-fat-studio-brand`, HEAD `cfcb0d2ced2f380282e765c4dfaedf89be8d5455`, modifications et fichiers non suivis antérieurs conservés, index vide. Aucun commit ni push.

## Serveur source

Le port 8765 était libre et aucun serveur Python correspondant ne tournait. Le dernier manifeste de lancement source désignait le dossier `.local/pid-catalogue-demo-2026-11-11/data`. Son projet actif actuel a été relu, sans se fier au nom des anciennes sessions : exemple thermique/services froid et chaud, un historique terminé, 1 000 échantillons et 22 événements. Le dossier a été copié dans une sauvegarde privée avant démarrage, y compris les fichiers SQLite WAL/SHM.

Lancement explicite avec la Python locale, fenêtre masquée et logs séparés :

```powershell
.\.venv\Scripts\python.exe -m fat_studio serve --host 127.0.0.1 --port 8765 --data-dir .local/pid-catalogue-demo-2026-11-11/data --no-browser
```

Santé 0.2.1, projet, état, catalogue, schéma et dossier actif découverts en lecture seule. L’instance source reste au repos, sans essai actif ni connexion PLC. JavaScript `index-0If1SWQa.js` et CSS `index-CNaGiV4r.css` servis identiques aux fichiers source. Le navigateur intégré affiche le P&ID et le projet attendu ; cet onglet reste ouvert.

La navigation de l’extension Chrome a reçu le refus `Requête cross-site refusée`, y compris après rechargement. Les fenêtres Chrome étaient minimisées et le contrôle natif ne permettait pas de les examiner. La recette a donc utilisé le navigateur intégré, qui accède normalement à l’origine loopback. Aucune protection, en-tête ou configuration de sécurité du serveur n’a été assoupli. L’onglet Chrome créé pour cette tentative a été fermé ; l’ancien onglet utilisateur n’a pas été modifié.

## Recette isolée

Serveur distinct sur 8766 avec un dossier neuf `.dev-loop/2026-11-14-restart-ui/data-ui`, créé uniquement à partir de la démo publique. Deux projets, deux dossiers, neuf scénarios et 507 historiques synthétiques `completed/not_evaluated`, sans mesure ni observation humaine. Le script de préparation refuse un dossier déjà existant. Découverte santé/projet/état/catalogue/schéma/dossier effectuée avant toute action d’essai.

Les interactions sont réalisées via le navigateur, pas via des appels API remplaçant les clics. [La matrice de vérification](../../../evidence/reprises/2026-11-14-restart-ui/VERIFICATION.md) distingue les quatre parcours visibles des deux contrôles de build. Le fichier JSON de l’essai ancien a été téléchargé depuis le bouton de l’interface. Deux essais libres de démonstration ont été démarrés, suspendus puis arrêtés pour vérifier la conservation et l’invalidation d’un stimulus. Les écritures du contrôleur de démonstration restent confinées à cette fixture ; aucun stimulus préparé, observation ou verdict humain n’a été appliqué.

Pour le scénario, un brouillon `[ ]` non appliqué a été masqué puis retrouvé ; les étapes initiales ont ensuite été rétablies et appliquées avant de choisir Essai libre. Il s’agit exclusivement de données de recette. Deux recherches de rôle dans l’outil navigateur ont dû être corrigées d’après l’état réellement visible (bouton sélectionnable et libellé anglais du champ) ; aucun défaut du logiciel n’a été constaté. Aucune erreur ou alerte console sur les deux interfaces.

## Documentation, preuves et reprise

Fichiers de cette intervention : état de reprise, cette session, changelog public, preuve datée `evidence/reprises/2026-11-14-restart-ui/` et admissions nominatives correspondantes dans `public-distribution.json`. Aucun code, dépendance ou asset produit supplémentaire modifié. Preuves précédentes conservées.

Reçus, sauvegarde, fixture, export téléchargé, logs de lancement et de contrôles restent privés dans `.dev-loop/2026-11-14-restart-ui/`. Les noms et octets applicatifs de la wheel finale précédente ont été comparés de nouveau aux sources ; aucun nouveau build ou install n’est revendiqué. Les suites Python complètes et navigateur automatisé de la livraison précédente ne sont pas réexécutées pour cette seule mise en service.

Commandes des deux gardes réexécutés :

```powershell
. .local/dev-env.ps1
npm --prefix frontend run test:i18n
.\.venv\Scripts\python.exe -X utf8 public_distribution.py check-wheel .dev-loop/2026-11-14-followups/package-final/wheels/vanguard_fat_studio-0.2.1-py3-none-any.whl --against-source
```

Résultat : 16 tests i18n réussis ; 65 fichiers applicatifs dont 12 web exactement concordants, sept métadonnées contrôlées séparément. Le contrôle des listes publiques, des liens documentaires ajoutés et `git diff --check` complète cette intervention. Le serveur de recette est arrêté après contrôle de conservation des données ; l’instance source 8765 reste disponible. Aucune action technique restante dans ce périmètre. Ces essais locaux ne qualifient ni Siemens, ni un automate, ni une FAT métier.
