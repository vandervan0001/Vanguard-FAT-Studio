# Six suites de la revue — 14 novembre 2026

Demande : poursuivre les six pistes de `docs/REVIEW_2026-11-14.md` en dev-loop, les tester et les documenter. Sources sur `codex/vanguard-fat-studio-brand`, HEAD `cfcb0d2`, changements FR/EN et premier lot préexistants conservés. Pas de commit ni de push.

Journal privé actif : `.dev-loop/2026-11-14-followups/logbook.md`. Checkpoint de 290 fichiers avant cette suite, avec état Git, diff et empreintes, relu et vérifié intact. Les détails de l’implémentation sont dans [le suivi](../../FOLLOWUPS_2026-11-14.md). Les résultats et leurs limites sont dans [la preuve](../../../evidence/reprises/2026-11-14-followups/VERIFICATION.md).

## Changements

- `storage.py`, `app.py`, `RunHistory.tsx/CSS`, `api.ts`, `types.ts`, `tests/test_history.py` et tests navigateur : pages de 50, recherche scénario/UTC, bornes d’insertion, filtres et gardes dossier/projet/révision/essai ; suppression des réponses tardives et vérification après réception du blob exporté. Ancienne route `/api/runs` inchangée.
- `ViewPreferences.tsx`, `App.tsx`, `Panels.tsx`, `ForceField.tsx`, `vanguard.css`, `useModalKeyboard.ts` et `preferences-search.spec.ts` : courbes et stimuli conservés par session de projet, purge/invalidation, recherches locales, clavier, petits écrans et retour du focus après chargement asynchrone de la fenêtre Ouvrir.
- `public_distribution.py`, `build_public.py`, `scripts/build-portable.py`, `tests/test_distribution.py` et CI : concordance stricte du jeu de fichiers et des octets sur option CLI, hook de build et constructeur portable.
- Scripts Node `check-i18n.mjs`/`check-i18n.test.mjs`, `package.json`, tests i18n, catalogues `shell` et `service` : contrôle statique, 16 cas, sept collisions alignées sans modifier les traductions effectives, trente traductions ajoutées.
- Guides FR/EN, contrat API, README de développement/frontend, revue et suivi, changelog public, état de reprise et preuve datée. `KB.md` local documente la commande de comparaison. Liste publique complétée : 679 fichiers source et 679 fichiers portable sélectionnés, sans journal privé ni copie récursive. Bundle reconstruit et copié.

## Vérifications

Python final : **1 249 réussis, six skips Windows** ; tous les contrôles locaux TIA source sont configurés, aucune qualification Siemens. Typage, build/copie, Ruff et contrôles statiques FR/EN passent. Après huit échecs au premier passage navigateur, les montages des tests et le retour du focus sont corrigés ; ciblage final **21/21** réussi. La suite complète finale du navigateur passe **98/98**, sans échec, skip ni retry, après reconstruction et copie du bundle final.

Wheel finale installée hors sources : 65 fichiers applicatifs concordants, dont 12 web ; cinq contrôles de service et contrôle complémentaire de pagination/recherche/export réussis. Dépendances verrouillées du poste réutilisées dans un environnement isolé, sans prétendre tester un Windows vierge. Les premiers échecs, captures, traces et premières wheels restent privés avec leurs reçus.

La revue croisée a corrigé une course dans l’en-tête de dossier : une barrière de test suspend la réponse du projet pendant une bascule réelle de dossier, puis exige un contexte cohérent. Un export dont le blob arrive après un changement de dossier est refusé. L’historique refuse aussi un ancien onglet avant d’afficher des preuves ; l’ancien test d’archive est adapté à ce comportement. Un ECONNRESET initial de setup navigateur reste de cause non établie ; aucun retry n’a été ajouté.

## Reprise

Les vérifications requises sont terminées. Aucun blocage restant dans ce périmètre ; les limites de plateforme et de qualification restent explicites dans la preuve. Aucun PLC, donnée d’essai utilisateur, kit antérieur ni serveur utilisateur modifié. Le travail reste dans les sources, sans commit ni push. Les journaux dev-loop ne sont ni suivis ni distribués.

Commandes de vérification depuis la copie source, avec Python 3.12 et Node 22 disponibles :

```powershell
npm --prefix frontend run typecheck
npm --prefix frontend run build
.\.venv\Scripts\python.exe -X utf8 scripts/build-web.py
npm --prefix frontend test
.\.venv\Scripts\python.exe -X utf8 -m pytest -q
.\.venv\Scripts\python.exe -X utf8 -m ruff check fat_studio integrations tests scripts public_distribution.py build_public.py
.\.venv\Scripts\python.exe -X utf8 public_distribution.py check
```

Le shell de cette session charge `.local/dev-env.ps1`, qui pointe vers les outils verrouillés et la source amont dans `.tools/`. Le contrôle d’une nouvelle wheel est `python public_distribution.py check-wheel CHEMIN.whl --against-source`. Choisir une destination de build neuve. Pour l’utilisation du logiciel, redémarrer le serveur source au moment choisi puis recharger le navigateur ; aucune instance existante n’est redémarrée automatiquement.
