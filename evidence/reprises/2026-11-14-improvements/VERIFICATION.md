# Vérification du lot du 14 novembre 2026

Windows 11 x64, Python 3.12.10, Node 22.23.4, sources au commit `cfcb0d2` avec modifications de travail préexistantes FR/EN et changements décrits dans la [revue](../../../docs/REVIEW_2026-11-14.md). Le [reçu structuré](verification.json) contient les résultats et les empreintes des sources vérifiées.

Le travail FR/EN préexistant est conservé. Les premiers reçus, échecs de harness, captures et logs détaillés restent privés dans `.dev-loop/2026-11-14-improvements/`. Les contrôles utilisent des répertoires temporaires et des serveurs loopback dédiés.

## Python et distribution

- `python -X utf8 -m pytest -q --junitxml=...` : **1 212 réussis, six ignorés**, 437,73 s. Environnement TIA source amont chargé ; ses contrôles locaux sont exécutés, sans qualification Siemens. Les six skips concernent les privilèges Windows pour créer des liens symboliques.
- Revue croisée après lancement de cette suite : interruption clavier dans le remplacement du bundle reproduite puis corrigée. `pytest tests/test_distribution.py -q` sur le script final : **72 réussis, cinq ignorés**, 25,03 s, dont six nouveaux cas d'annulation. Ce ciblage complète la suite globale lancée avant la correction ; les résultats ne sont pas additionnés comme des tests tous distincts.
- Backend ciblé : 70 réussis ; après ajout de `--no-browser` à la fixture, les quatre tests CLI ont été relancés avec succès. Deux premières assertions comparaient à tort `wall_time` entre lectures ; seuls les tests ont été rectifiés pour comparer les champs stables.
- Les onze cas de jonctions réelles du contrôle de bundle et les deux cas d'espaces locaux liés ont passé. Les fichiers des cibles et les preuves SQLite inactives restent inchangés.

Ruff global, y compris `public_distribution.py` et `build_public.py`, et `git diff --check` passent. L'avertissement de conversion CRLF/LF préexistant reste distinct d'une erreur de whitespace. La commande CI Ruff est mise à jour, sans nouvelle exécution de GitHub Actions revendiquée.

## Interface et bundle

Typage, build Vite et copie par `scripts/build-web.py` réussis. Bundle `index-BTfsvnCa.js` et `index-TCyMkDyv.css`. JavaScript : 1 194 285 octets, contre 1 191 044 au départ ; gzip mesuré avec Python : 357 454 contre 356 405 octets, soit +1 049 octets. L'avertissement Vite sur la taille de chunk supérieure à 500 kB reste présent ; aucune dépendance ajoutée.

Premier passage complet : 87 réussis sur 90, trois échecs conservés. Deux nouveaux sélecteurs de listes déroulantes ont été remplacés par leur rôle accessible ; le troisième test préexistant annulait ses propres polls suivants, produisant une erreur réseau pendant l'observation attendue de la pause. Le montage de ce test est corrigé sans changement du produit. **Nouvelle suite complète : 90/90 réussis**, zéro échec, zéro ignoré et zéro retry, 303,204 s. Le port de la fixture a été libéré à la fin.

Les contrôles à 390 px passent déjà en FR et EN. Cinq captures relues : historique de bureau, bandeau et historique à 390 px dans les deux langues. Actions et identifiants lisibles, statuts/verdicts distincts, aucun débordement horizontal observé. Les lignes d'historique des captures sont des données de démonstration ou des fixtures explicitement synthétiques.

Le script de copie final, après correction de l'annulation, a été exécuté sur le vrai build ; les 12 fichiers web restent identiques à ceux de la wheel testée. La validation couvre les références HTML directes et les exceptions exercées, sans prétendre analyser les imports JS/CSS transitifs ou garantir une transaction face à une extinction brutale du poste.

## Paquet installé

Wheel neuve construite avec `python -m build --wheel --no-isolation`, contrôlée par la sélection publique, puis installée dans un environnement privé distinct avec les dépendances verrouillées déjà présentes. Les imports viennent bien de cette installation, hors sources.

- 65 fichiers applicatifs comparés octet pour octet entre source, wheel et installation.
- Ensemble exact des 12 fichiers web vérifié, sans asset périmé.
- Cinq contrôles de service réussis : HTML/assets locaux ; démarrage/pause/marqueur avec verdict non évalué ; exports CSV/HTML/JSON cohérents ; arrêt/reset conservant les preuves ; nouveau processus relisant l'historique au repos.

Fichier : `vanguard_fat_studio-0.2.1-py3-none-any.whl`, 731 804 octets. SHA-256 : `cf29f920a3fa1b134b7b6cc3f0d3d7cac8f8fd858e6c50d4ce47d5d36638f37c`. Cette installation réutilise les dépendances du poste et ne qualifie pas un Windows vierge.

## Documentation et limites

Liens locaux et sélection nominative des nouveaux fichiers vérifiés. Journal et copie initiale privés exclus des livraisons. Les pistes futures sont séparées du lot livré dans la revue.

Aucun PLC, donnée d'essai utilisateur, ancien kit scellé, commit ou publication utilisé pour ces vérifications. Aucune observation ou conclusion FAT humaine déduite des tests. Le serveur utilisateur reste à redémarrer au moment choisi pour charger les nouvelles sources.
