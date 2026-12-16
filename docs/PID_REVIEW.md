# Relire un P&ID avant la FAT

## Dans l’interface depuis la 0.6.0

Essai arrêté, ouvrez **Relire un P&ID** depuis l’**Accueil** ou la barre **Vue procédé**. Cliquez **Voir un exemple** pour une première revue, ou choisissez un export JSON UTF-8 (2 Mio maximum dans l’interface).

La comparaison porte sur le projet affiché, y compris le brouillon non enregistré. Filtrez les candidats, les ambiguïtés ou les repères sans correspondance, puis cherchez un repère par son nom. Le CSV reprend les repères du filtre ; le JSON conserve toutes les observations, la provenance amont et les empreintes. Le rapport indique `browser-draft` pour une empreinte de l’instantané du projet normalisé, ou `json-file` pour celle d’un fichier exporté. Aucune écriture dans le projet, aucune connexion à la CPU. La taille maximum du CLI reste de 16 Mio.

Après la revue, associez les repères vérifiés aux variables dans **Variables & mapping**. Insérez un circuit sur le P&ID et définissez le stimulus, l’observation et le résultat attendu dans **Scénarios**. La démo guidée permet de parcourir ce chemin sans automate : pompe et vanne, montée du niveau, défaut et rétablissement.

## En ligne de commande

Depuis la 0.5.0, FAT Studio peut relire deux exports JSON de Scott Duncan, sur le poste et sans connexion :

- `graph.json` de **PID-to-Knowledge-Graph** (schéma 1.0), pour un P&ID existant ;
- `model.json` de **AI-PID-Generator** (schéma 0.1), pour un dessin généré à partir d'une description ou d'un PFD.

Produire l'export dans l'outil amont, puis exécuter dans FAT Studio :

```console
python -m fat_studio pid-review graph.json --project export-fat.json > revue-pid.json
python -m fat_studio pid-review model.json > revue-brouillon.json
```

`--project` est facultatif. Utiliser un **export JSON de projet**, pas l'archive complète ni le dossier actif. La commande écrit uniquement sur la sortie standard, sans ouvrir le projet actif, sans modifier les deux fichiers d'entrée et sans réseau. Dans PowerShell, utiliser un fichier de sortie distinct des entrées.

### À vérifier dans le rapport

- `entries` : repères, type, feuille et, quand l'amont les fournit, provenance, confiance et état.
- `review` : constatations amont, flux déduits, circuits, boucles et signaux ; pour le générateur, lignes, réserves, interverrouillages et nombre d'assemblages non développés. Pour obtenir l'inventaire après développement des gabarits, fournir un modèle déjà développé par le générateur.
- `comparison` : candidats par identifiant ou nom exact, à la casse et aux espaces périphériques près ; aucun rapprochement flou. Un repère dupliqué ou plusieurs candidats restent `ambiguous`. Un résultat absent n'est pas une erreur : le repère fonctionnel n'est pas toujours nommé comme le tag PLC. Les catégories équipement et instrument sont comparées séparément.
- Les deux SHA-256 identifient la **révision exacte** des entrées. Toute modification du dessin ou du projet demande de refaire la revue. Le rapport reste `pending_human_review`, même si tous les repères concordent.

Vérifier les points ouverts sur le dessin (en particulier les renvois et flèches) et dans le CDC / la spécification fonctionnelle. Créer ensuite les mappings et scénarios FAT à partir des exigences approuvées. La commande n'infère ni adresse, ni échelle de mesure, ni permission d'écriture. Elle ne crée ni essai ni verdict. Aucun export DEXPI, PDF ou SVG n'est interprété par FAT Studio : l'OCR, le dessin, la validation visuelle et le DEXPI restent dans les outils amont.

## Périmètre et provenance amont

| Dépôt | Révision et décision |
| --- | --- |
| [AI-PID-Generator](https://github.com/ScottDuncanAI/AI-PID-Generator/tree/758c26caaf34462b3e79640b3771fe61bd506e89) (MIT ; symboles CC0) | Quatre exemples relus au format 0.1. FAT Studio intègre le contrat de lecture et garde les réserves visibles. Les nouvelles planches, règles de dessin, revues des détails et contrôles de livraison restent amont ; aucune géométrie ni règle de conception n'est copiée. |
| [PID-to-Knowledge-Graph](https://github.com/ScottDuncanAI/PID-to-Knowledge-Graph/tree/97e27f66ec3a4cfc62e5415b4b36d92ccb7d5b78) (MIT) | Graphes 1.0, provenance, flux déduits, boucles, liaisons et alertes de revue. L'ajout DEXPI 2.0.1 n'a pas changé ce contrat ; ni le schéma XML ni le modèle DEXPI ne sont redistribués. |
| [Claude PFD Generator](https://github.com/ScottDuncanAI/claude-manufacturing-skills/tree/e8f66ff5b5d95f3fb26719694811eb158de76039) (MIT) | Utile en amont pour dessiner le PFD. Passer par AI-PID-Generator pour produire un modèle à relire. Aucun SVG tiers ni moteur de rendu ajouté au banc. |
| [HistorianSim](https://github.com/ScottDuncanAI/HistorianSim/tree/14e616c382a9db8026cbb4ab86bdd803d56ca72e) (MIT) | Déjà utilisé pour les caractéristiques de vannes. La révision publique vérifiée est celle déjà épinglée ; pas de nouveau code à importer. Les dernières modifications de cette révision concernent surtout les sorties du générateur et le rendu du PFD. Le moteur FAT demeure distinct du générateur d'historiques. |
| [HistorianRCA](https://github.com/ScottDuncanAI/HistorianRCA) et [TEP-Claude-Code](https://github.com/ScottDuncanAI/TEP-Claude-Code) | Bancs de diagnostic sur historiques, pas des preuves de FAT. Aucun jeu de données ni modèle embarqué. |
| [mass-balance-skill](https://github.com/ScottDuncanAI/mass-balance-skill) et [Boiler-Energy-Efficiency-Audit](https://github.com/ScottDuncanAI/Boiler-Energy-Efficiency-Audit) | Audits sur mesures et contexte métier réels. À garder séparés : une simulation FAT ne justifie pas un chiffre d'économies ni un diagnostic de site. |
| [industrial-ai-troubleshooting-agent](https://github.com/ScottDuncanAI/industrial-ai-troubleshooting-agent) et [public-chemical-manufacturing-datasets](https://github.com/ScottDuncanAI/public-chemical-manufacturing-datasets) | Documentation et sources possibles de futurs exemples, hors runtime. Ni agent tiers ni données d'installation intégrés. |

L'adaptateur FAT Studio est une implémentation originale du contrat de lecture, sans copie du code tiers. Les avis de licence existants restent applicables.
