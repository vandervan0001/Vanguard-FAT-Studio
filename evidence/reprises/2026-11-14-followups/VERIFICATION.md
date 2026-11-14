# Vérification des six suites du 14 novembre 2026

Windows 11 x64, Python 3.12.10 et Node 22.23.4, branche `codex/vanguard-fat-studio-brand`, HEAD `cfcb0d2` avec les changements FR/EN et le premier lot conservés. Le [suivi](../../../docs/FOLLOWUPS_2026-11-14.md) décrit les six évolutions. Le [reçu structuré](verification.json) rassemble les résultats et les empreintes des sources vérifiées. Les preuves précédentes restent dans leur propre dossier.

Les suites utilisent des données temporaires. Aucun PLC, essai utilisateur, kit scellé, commit ou publication n’est utilisé. Les journaux détaillés et la copie initiale restent privés dans `.dev-loop/2026-11-14-followups/`.

## Serveur et distribution

Commande complète : `python -X utf8 -m pytest -q --junitxml=...`, avec l’environnement local et la source TIA amont épinglée disponibles. Premier passage : **1 248 réussis, six ignorés**, puis correction de la course d’en-tête décrite ci-dessous et nouveau passage complet : **1 249 réussis, six ignorés**, 315,40 s au résumé pytest. Les six skips correspondent uniquement aux privilèges Windows de création de liens symboliques. Les tests de jonctions NTFS réelles sont exécutés. Aucun résultat local TIA ne qualifie Siemens.

La revue a identifié un en-tête de dossier initialement lu après le retour asynchrone de la route. Le test de régression suspend réellement la réponse de lecture du projet pendant une restauration d’archive concurrente. Il exige que le corps, la révision et le dossier restent ceux de la même lecture. La correction capture l’en-tête avec le projet, et sous verrou pour les opérations gardées. Les 20 tests d’historique ciblés passent après correction ; ils sont aussi inclus dans la suite globale finale.

Les tests d’historique parcourent **507 essais stockés** avec dates égales, insertions plus récentes et antidatées entre pages, retour à la première page, recherche de scénario, filtres, contexte périmé et dossiers aux identifiants communs. Une archive conserve les 507 essais. La borne d’insertion reste stable ; les statuts et verdicts sont volontairement relus à chaque page.

La suite distribution ciblée passe **83 tests**, avec cinq skips symboliques Windows. Elle vérifie les refus d’un fichier manquant, d’un ancien asset autorisé par motif, d’un contenu modifié, d’un cache plus récent mais périmé et d’une wheel discordante avant création d’un portable. Ces contrôles font aussi partie de la suite globale ; les comptes ne sont pas additionnés comme des tests distincts.

## Interface et catalogues

Typage strict, build Vite, copie par `scripts/build-web.py` et Ruff passent. Le contrôle statique i18n utilise Node seul et ses **16 tests** passent, y compris les cas négatifs. Il est exécuté par `pretest` ; le contrôle des vrais catalogues est aussi exécuté par `prebuild`. Les sept collisions ont été harmonisées en conservant les 1 853 traductions effectives de départ. Trente nouvelles traductions couvrent ces évolutions, dont « Manual run » repéré lors de la relecture visuelle.

Premier passage navigateur : **89 réussis sur 97, huit échecs**, sans retry. Quatre échecs venaient du montage des nouveaux tests : liste de cases cochées qui rétrécissait pendant l’itération, ou pupitre encore masqué en pause. Deux autres ont révélé le défaut de focus après fermeture d’« Ouvrir », corrigé dans le produit. Le test d’archive historique attendait un refus au téléchargement ; il vérifie désormais le refus plus précoce de la consultation paginée, sans ligne ni export et avec brouillon conservé. Enfin, une connexion locale a été réinitialisée pendant le setup P&ID avant l’affichage ; sa cause n’est pas établie, le test reste inchangé et aucun retry n’est ajouté.

Après corrections et nouveau build, le ciblage couvrant préférences, erreurs API, conventions P&ID et archives passe **21/21**, 80,461 s. Il couvre aussi un blob d’export retardé : changer uniquement de dossier avant sa réception empêche tout téléchargement. **Suite complète finale : 98/98 réussis**, zéro échec, zéro ignoré et zéro retry, 288,636 s. Les 16 tests Node du prétest passent également. Le serveur de fixture est arrêté après la suite.

Bundle final : `index-0If1SWQa.js` et `index-CNaGiV4r.css`. JavaScript : **1 203 640 octets**, contre 1 194 285 au début de ce second lot ; gzip Python : 360 618 contre 357 454, soit +3 164 octets. L’avertissement Vite sur le chunk supérieur à 500 kB reste présent. Aucune dépendance ni verrou de dépendances n’a changé.

Captures relues à 390 px : historique anglais sur le bundle final, recherche de scénarios en anglais et fenêtre de recherche de projets/dossiers en français. Les libellés applicatifs sont traduits, les textes de projet conservés, les filtres et actions contenus dans la largeur. Une inspection des 37 nouveaux appels littéraux de traduction dans les composants touchés ne trouve aucune clé absente ; elle complète le contrôle des catalogues sans en faire une preuve d’exhaustivité de toute l’application.

## Wheel installée

Une wheel neuve est construite avec `python -m build --wheel --no-isolation`, vérifiée par `check-wheel --against-source`, puis installée dans un environnement distinct. L’origine des imports est vérifiée hors sources. Les dépendances verrouillées déjà installées sont réutilisées par un fichier `.pth` privé ; cela ne constitue pas une qualification sur un Windows vierge.

- **65 fichiers applicatifs** comparés octet pour octet entre sources, wheel et installation, dont le jeu exact des **12 fichiers web**.
- Cinq contrôles de service réussis : HTML/assets locaux ; démarrage/pause/marqueur avec verdict non évalué ; exports CSV/HTML/JSON cohérents ; arrêt/reset conservant les preuves ; redémarrage relisant l’historique au repos.
- Contrôle complémentaire sur le paquet installé : recherche de scénario sur trois essais synthétiques, deux pages sans doublon, refus de lecture sans contexte et export de l’identifiant consulté.

Wheel finale : `vanguard_fat_studio-0.2.1-py3-none-any.whl`, **737 400 octets**. SHA-256 : `60065da48902e7b4f098568060507dbd071f92c3f1281e4b1e2e3bf8008abd68`. La première wheel de ce lot reste privée avec son reçu ; elle précède la correction du focus et la traduction finale.

## Documentation et limites

Les listes publiques source et portable sont explicites et complètes pour les sources sélectionnées. Le futur portable inclura aussi les ajouts P&ID/FR/EN déjà admis dans le kit source mais absents de sa propre liste. Aucun ancien kit n’est reconstruit ou modifié. La concordance de la wheel ne garantit pas son origine et exclut les métadonnées générées `dist-info`, qui gardent les contrôles de sélection et de contenu existants.

Les préférences sont volatiles, limitées à l’onglet et à la session du projet chargé. Le contrôle des catalogues vérifie leur cohérence, pas l’exhaustivité des appels traduits ni la qualité linguistique. Les liens locaux et la sélection sont vérifiés ; les ancres Markdown ne font pas l’objet d’un contrôle séparé. Le journal privé et le checkpoint restent exclus des livraisons.

Ces résultats ne prouvent ni une exécution de GitHub Actions, ni un nouveau portable complet, ni une FAT Siemens ou une conclusion humaine. Le serveur utilisateur n’a pas été redémarré automatiquement.
