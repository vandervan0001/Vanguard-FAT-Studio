<picture>
  <source media="(prefers-color-scheme: dark)" srcset="frontend/public/brand/logo_vanguard_wordmark_horizontal_white.png">
  <img alt="Vanguard" src="frontend/public/brand/logo_vanguard_wordmark_horizontal.png" width="300">
</picture>

# Vanguard FAT Studio

[English quick start](README.en.md)

**Un banc local pour tester un programme PLC avant d’avoir l’installation sous la main.**

Reliez une CPU virtuelle à un procédé simulé. Envoyez vos entrées, suivez les commandes et les retours sur le P&ID, puis rejouez le scénario ou déroulez la FAT pas à pas. Le code du banc est gratuit et sous [licence MIT](LICENSE).

[Essayer la démo](#essayer-sans-siemens) · [Connecter PLCSIM](#connecter-tia-portal-et-plcsim) · [Utiliser Codex ou Claude](#utiliser-codex-ou-claude) · [Voir la vidéo](https://github.com/vandervan0001/Vanguard-FAT-Studio/releases/tag/public-preview-2026-11-04) · [Contribuer](#contribuer)

![Démo de transfert avec trois cuves, pupitre des entrées digitales à gauche et des entrées analogiques à droite](evidence/reprises/2026-11-03-vanguard-brand/ui/final/desktop/01-console.png)

## Essayer sans Siemens

1. Avec Python 3.12, ouvrez le projet depuis les [sources](https://github.com/vandervan0001/Vanguard-FAT-Studio/archive/refs/heads/main.zip). Sous Windows, lancez **Start-FAT.cmd**. Sous Linux ou macOS, lancez `bash scripts/start.sh`. Le navigateur ouvre le [banc local](http://127.0.0.1:8765).
2. Sur l’accueil, cliquez **Essayer la démo**, puis **Démarrer**. Démarrez la pompe vanne fermée : le débit reste nul. Ouvrez la vanne et observez le débit et le niveau. Injectez un défaut moteur, puis rétablissez-le.
3. Arrêtez l’essai et ouvrez **Tendances & rapport** pour retrouver les événements et ajouter votre observation. L’essai ne demande ni automate, ni TIA Portal, ni clé IA.

Le [portable Windows 0.4.0](https://github.com/vandervan0001/Vanguard-FAT-Studio/releases/tag/v0.4.0) permet toujours d’essayer la démo sans installer Python. Pour la revue P&ID en interface, prenez les sources 0.6.0 ou plus récentes.

Le premier essai utilise une cuve, une pompe et une vanne. Le laboratoire complet reste disponible dans **Ouvrir** avec trois cuves, quatre pompes, huit vannes et 75 variables. Ses scénarios préparés permettent d’essayer des transferts, des défauts et des stimuli analogiques.

Pour dessiner votre procédé, ouvrez **Circuits et transferts** dans **P&ID → Construire**. Insérez un modèle ou choisissez les équipements d’un transfert : l’aperçu prépare les conduites et leurs paramètres physiques. Revoyez ensuite les associations aux tags dans une même fenêtre. Les diagnostics ouvrent les champs à corriger ; les modifications peuvent être annulées et les brouillons retrouvés après rechargement. [Parcours détaillé](docs/USER_GUIDE.md#7-créer-le-pid-et-ses-variables)

Vous avez déjà un plan ? À l’accueil ou dans **Vue procédé**, cliquez **Relire un P&ID**. Essayez l’exemple intégré ou choisissez un export JSON. Cherchez les repères et les réserves, puis exportez le rapport complet ou la liste filtrée. [Formats, limites et commandes](docs/PID_REVIEW.md)

La version 0.4.0 facilite la préparation et la relecture du banc :

- **Coller des tags Excel** permet de copier un tableau, choisir ses colonnes et relire les variables avant de les ajouter au brouillon.
- **Expliquer les débits** montre la commande reçue, la position ou la vitesse calculée, l’organe limitant et le liquide disponible à la source, pour le dernier cycle du modèle.
- **Mes circuits** conserve vos modèles dans le navigateur, avec export et import de la bibliothèque. Chaque insertion crée une copie dont les adresses automate restent à renseigner.
- **Comparer les versions** aide à reprendre les champs d’un brouillon retrouvé lorsque le projet enregistré a changé, avec un choix explicite pour chaque conflit.

Pour travailler depuis les [sources](https://github.com/vandervan0001/Vanguard-FAT-Studio/archive/refs/heads/main.zip), installez Python 3.12. Sous Windows x64, le lanceur prépare les dépendances verrouillées au premier démarrage. Sous Linux ou macOS, utilisez un Python adapté à votre architecture (Apple Silicon : ARM64) et lancez `bash scripts/start.sh`. Le [guide d’installation](docs/INSTALLATION.md) couvre les mises à jour et les kits hors ligne.

## Connecter TIA Portal et PLCSIM

Le banc échange en OPC UA avec une cible virtuelle autorisée. Le programme PLC commande le procédé. Le banc lit ses sorties et écrit les entrées simulées déclarées dans le mapping. Sur le P&ID, vous pouvez associer une animation à l’état d’un tag et retrouver la mesure, l’adresse PLC et le NodeId dans la table de variables.

Dans **Connexion → Mes cibles sur ce poste**, reprenez une cible déjà autorisée par la politique locale, puis vérifiez son identité en lecture seule. Le mapping reste à compléter et à vérifier avant un essai. [Choisir une cible](docs/USER_GUIDE.md#choisir-une-cible-déjà-autorisée)

| À tester | Dans le banc |
| --- | --- |
| Bouton, capteur ou défaut | Impulsion ou maintien BOOL. Stimulus analogique en points PLC, unités d’ingénierie, pourcentage ou signal électrique selon le profil. |
| Séquence reproductible | Scénario temporisé avec écritures et contrôles attendus, ou FAT pas à pas avec stimuli préparés et observation du testeur. |
| Relecture d’un essai | Tendances, rapport HTML, traces CSV et preuves JSON. Archive `.fat.zip` pour restaurer un projet et son historique dans un nouveau dossier. |

La démo a passé **31 attentes sur 31** lors de la campagne sur TIA Portal V21 et S7-PLCSIM Advanced V8. Le testeur renseigne le verdict FAT. Le P&ID sert à simuler les interactions du procédé, dans les limites du modèle décrit dans la documentation. [Configurer PLCSIM](docs/PLCSIM_SETUP.md) · [Projet TIA de démonstration](docs/DEMO_PLC.md) · [Modèle de procédé](docs/MODEL.md) · [Preuve de la campagne](evidence/reprises/2026-11-03-public-demo/final-live/VERIFICATION.md)

## Utiliser Codex ou Claude

Donnez à votre assistant le dossier du projet, vos règles de programmation et le [prompt de démarrage](docs/AI_QUICKSTART.md). Il peut préparer du code PLC à relire, créer des scénarios à partir des formats JSON et piloter le banc via le CLI ou l’API locale. L’accès d’ingénierie TIA exposé à l’assistant est en lecture seule. Le banc n’a pas besoin de clé API de modèle. [Contrat CLI et API](docs/AI_CONTROL.md) · [Formats JSON](docs/FORMAT.md)

## Guides

- [Guide utilisateur](docs/USER_GUIDE.md) pour les pupitres, le P&ID, les scénarios et les rapports.
- [Archives de projet](docs/PROJECT_ARCHIVES.md) pour sauvegarder, transférer et restaurer une FAT.
- [Compatibilité TIA](docs/TIA_VERSIONS.md) pour distinguer les profils V20 et V21 et leur niveau de vérification.
- [Reprendre les sources](README-CODEX.md) pour construire et tester le banc.

## Contribuer

Si vous trouvez un problème, indiquez votre version de TIA ou le mode démo, les étapes pour le reproduire et ce que vous attendiez. Un scénario minimal sans programme client ni secret aide à reproduire le problème. Les pull requests sont les bienvenues. [Ouvrir une issue](https://github.com/vandervan0001/Vanguard-FAT-Studio/issues) · [Consignes de contribution](AGENTS.md)

Le code original de Vanguard FAT Studio est sous MIT. Les composants tiers conservent leurs licences. TIA Portal et PLCSIM s’installent séparément. [Licence MIT](LICENSE) · [Notices tierces](THIRD_PARTY_NOTICES.md)
