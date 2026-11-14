# Six évolutions du banc, 14 novembre 2026

Ce second lot réalise les six pistes de la [revue du dépôt](REVIEW_2026-11-14.md), sur la même copie source et le même HEAD `cfcb0d2`, en conservant le travail FR/EN et les améliorations précédentes. Les preuves du premier lot restent distinctes. Les résultats exécutés de ce lot sont consignés dans la [vérification](../evidence/reprises/2026-11-14-followups/VERIFICATION.md) et la [note de session](codex/sessions/2026-11-14-followups.md).

## Historique complet par pages

L’interface consulte les essais du dossier actif par pages de 50. La recherche porte sur les noms et identifiants de projets et de scénarios, les identifiants d’essais et les dates UTC. Plusieurs termes doivent tous correspondre ; casse et accents ne distinguent pas les résultats. Statut technique et conclusion humaine restent deux filtres séparés. Les projets de chaque essai sont identifiés explicitement.

Le nouveau contrat `GET /api/runs/page` conserve les en-têtes attendus du client. Le curseur lie le contexte, les filtres et la taille de page à une borne d’insertion et à la dernière clé `(started_at, id)`. Des dates égales ne provoquent pas de doublons. Les essais ajoutés après la première page apparaissent lors d’une actualisation explicite. Un changement de contexte ou de filtres ne permet pas de réutiliser le curseur.

Les statuts et verdicts restent actualisés : leur modification peut changer le total ou les correspondances entre deux lectures. La pagination ne promet pas une photographie immuable de ces métadonnées. Les exports conservent, eux, leur contrat d’instantané fini. Les archives FAT contiennent toujours l’ensemble des essais du projet exporté. Le point d’entrée historique `/api/runs`, utilisé notamment par le CLI `runs`, conserve sa réponse en liste et sa borne de 500 pour compatibilité.

## Choix des courbes et stimuli préparés

La sélection des courbes du rapport survit aux changements de section dans le même projet chargé. Elle reste indépendante des courbes compactes choisies par les métadonnées d’un scénario. Une variable supprimée quitte la sélection ; la réintroduire avec le même identifiant ne restaure pas l’ancien choix.

Une saisie de stimulus conserve son texte, son unité et son choix diagnostic entre les vues et les filtres. Une saisie vide ou incorrecte reste un brouillon ; sa mémorisation n’applique rien. Un changement d’essai, de type, de direction, de mapping, d’unité, de bornes ou de conversion invalide la préparation et le signale. La nouvelle préparation repart de la mesure affichée. Les contrôles de contexte et les validations de l’application du stimulus restent nécessaires.

Ces préférences vivent seulement dans l’onglet. Recharger la page ou charger explicitement un projet ou un dossier crée une nouvelle session, même si le projet possède le même identifiant. Une erreur réseau ou un conflit ne vaut pas un chargement volontaire et ne doit pas effacer les brouillons. Aucun champ n’est ajouté aux formats projet, archives ou preuves.

## Rechercher les scénarios et les dossiers

Les listes de scénarios, projets enregistrés et dossiers FAT disposent d’une recherche locale, d’un compteur et d’un état vide. Les filtres sont accessibles au clavier. Masquer l’élément sélectionné ne doit ni changer la sélection, ni effacer l’éditeur ou ses brouillons. Filtrer une liste ne charge pas un projet et n’envoie aucune mutation.

La fermeture de la fenêtre **Ouvrir** rend le focus à son bouton d’origine. Celui-ci est capturé avant le chargement asynchrone de la liste, qui désactive brièvement les actions. Les autres fenêtres conservent leur comportement existant.

## Wheel conforme aux sources

`python public_distribution.py check-wheel CHEMIN.whl --against-source` compare le jeu exact des fichiers applicatifs et leurs octets aux sources sélectionnées par `public-distribution.json`. Un module absent, un ancien asset encore accepté par un motif de nom, ou un contenu différent font échouer le contrôle. Les métadonnées générées `dist-info` restent vérifiées par les règles existantes, hors comparaison octet à octet avec les sources.

Le hook `PublicBuildPy` vérifie aussi son arbre de sortie après copie. La CI et le constructeur portable demandent la comparaison complète de la wheel. Le contrôle historique sans `--against-source` reste disponible pour vérifier une archive selon sa sélection publique sans prétendre qu’elle correspond à cette copie source. Aucun kit antérieur n’est modifié.

La sélection nominative des sources du futur portable est aussi complétée avec les fichiers déjà admis dans le kit source public : elle avait pris du retard sur les ajouts P&ID et FR/EN. Les catalogues, composants, scripts et documents nécessaires à ces sources sont ainsi présents ensemble. Cette mise à jour utilise la liste publique explicite, sans découverte récursive de fichiers privés.

## Catalogues FR/EN contrôlés sans serveur

Depuis `frontend/`, `npm run check:i18n` contrôle les catalogues avec Node seul. Il détecte les clés JSON dupliquées, même lorsque leur écriture utilise des échappements Unicode, les valeurs vides ou non textuelles, les substitutions ajoutées, retirées ou répétées et les traductions divergentes pour une même source.

`npm run test:i18n` vérifie également les refus avec des exemples incorrects. Le contrôle des catalogues précède le build ; les tests statiques précèdent `npm test`. Les tests du vrai changement de langue, des substitutions et des brouillons restent dans Playwright. Sept collisions existantes ont été harmonisées sur les valeurs réellement affichées avant ce lot ; cette correction ne change pas leur sens à l’écran.

## Périmètre de validation

Les tests du serveur, de l’interface compilée et du paquet installé utilisent des données temporaires. Les parcours nouveaux couvrent les cas nominaux et les frontières touchées : pagination et changements de contexte, conservation et invalidation des préparations, filtres sans mutation, assemblages incomplets et catalogues invalides. Les résultats chiffrés et les limites sont dans la preuve liée en introduction.

Ce lot n’ajoute aucun accès PLC, téléchargement de programme, RUN/STOP CPU, service cloud ou dépendance. Aucun résultat de démonstration, serveur OPC UA local ou test de mock n’est présenté comme une qualification Siemens. Les observations, verdicts de STEP et conclusions FAT humaines restent distincts.
