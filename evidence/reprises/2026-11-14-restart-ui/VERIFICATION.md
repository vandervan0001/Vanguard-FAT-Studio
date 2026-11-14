# Preuve de remise en service et de recette — 14 novembre 2026

Windows 10.0.26200, Python 3.12.10, Node 22.23.4. Sources de travail non commitées sur `codex/vanguard-fat-studio-brand`, HEAD `cfcb0d2ced2f380282e765c4dfaedf89be8d5455`. Aucun correctif produit pendant cette recette.

Instance source 8765 : santé 0.2.1, projet existant au repos, nouvel asset JavaScript de 1 203 640 octets et CSS de 115 114 octets comparés aux fichiers locaux, égalité exacte. SHA-256 JS : `f6055116abd8b1d08655f972cc96486cba9eddd33efa82027e79c08aab7eedcb`. SHA-256 CSS : `7fd03433f59c110e936b6e9758082b419395130bc1e4199c0738c5102788fc25`.

Les essais interactifs suivants concernent exclusivement une fixture publique isolée sur 8766, dans le navigateur intégré. L’instance source a seulement été consultée. Les états d’accessibilité et les captures du navigateur ont été observés pendant la recette ; aucune capture privée n’est intégrée à cette distribution.

| Amélioration | Vérification réellement exécutée | Résultat |
| --- | --- | --- |
| Historique complet | 50/507 essais, page 1 puis page 2 (0456 à 0407) et retour ; recherche exacte de `ui-check-0000`, hors des 500 derniers ; bouton JSON ; recherche sans résultat puis effacement | Ancien essai retrouvé, 1/1 puis 0/0 ; export téléchargé ; liste restaurée |
| Choix des courbes | Décocher `P101_RequestedSpeed`, cocher `LT101_Raw`, passer dans Variables puis revenir ; revisiter après sélection d’un scénario et deux essais | Choix conservés et légende LT101 visible |
| Brouillon analogique | Préparer `12.345` mA avec diagnostic sur LT101, masquer par filtre, retrouver, passer en Variables puis FR/EN ; arrêter et démarrer un nouvel essai | Texte exact conservé ; nouvelle session : unité ingénierie, diagnostic décoché, valeur courante et message de réinitialisation ; aucune application du stimulus |
| Concordance wheel/source | Réexécuter `check-wheel … --against-source` sur la wheel finale précédente | 65 fichiers applicatifs identiques, dont 12 web ; sept métadonnées contrôlées séparément |
| Garde FR/EN | Réexécuter `npm --prefix frontend run test:i18n`, puis observer le passage FR/EN du champ analogique | 16/16 réussis ; libellés traduits et brouillon conservé |
| Recherches locales | Scénarios 9/9, 1/9 et 0/9 avec sélection/brouillon masqués conservés ; projets 1/2, dossiers 1/2 et 0/2 ; Échap | Compteurs et états vides cohérents ; focus rendu à Ouvrir |

Aucune erreur/alerte console observée sur les deux onglets. Deux essais libres de démonstration ont été arrêtés ; aucun PLC connecté, aucun verdict FAT humain ajouté. Les données de l’instance source ont été comparées à la sauvegarde préalable. Les reçus détaillés et logs sont privés ; leur résumé est dans [verification.json](verification.json).

La protection cross-site a refusé la navigation de l’extension Chrome. Le navigateur intégré fonctionne sans changement de cette protection. La présente recette ne certifie donc pas ce parcours d’ouverture par l’extension Chrome. Elle ne remplace pas la suite automatique précédente : 1 249 Python et 98 navigateur sont des résultats historiques de [la livraison des six pistes](../2026-11-14-followups/VERIFICATION.md), non des suites relancées ici. Les deux gardes de build n’ont pas de commande correspondante dans l’interface ; leur contrôle reste un contrôle CLI.
