# Analyse et améliorations locales, 14 novembre 2026

Demande : analyser le dépôt, proposer et réaliser des améliorations utiles avec dev-loop, puis tout documenter. Branche conservée `codex/vanguard-fat-studio-brand`, HEAD `cfcb0d2`. Le travail FR/EN du 12 novembre et les autres changements préexistants sont conservés. Aucun stage, commit ou push.

## Livrables

- `frontend/src/Panels.tsx`, `vanguard.css`, `locales/shell.json` : historique recherchable et filtrable, statut technique séparé du verdict humain, petites largeurs FR/EN. Nouveau `frontend/tests/history.spec.ts`. Le test de réponse périmée dans `adversarial.spec.ts` utilise une barrière pour ne plus injecter une erreur réseau pendant son assertion de pause.
- `fat_studio/workspaces.py`, nouveau `tests/test_workspaces.py` : métadonnées invalides et liens signalés sans masquer les autres dossiers ; aucun accès SQLite ni réparation lors du listage.
- `fat_studio/assistant.py`, `tests/test_pid_assistant.py` : langue des exports P&ID, contexte et fichiers existants protégés ; fixture sans ouverture navigateur.
- `scripts/build-web.py`, `tests/test_distribution.py` : validation de la source et des références HTML directes, copie préparée avant remplacement et conservation de l'ancien bundle sur échec testé.
- CI Ruff, README frontend, guides utilisateur FR/EN, AI_CONTROL, README-CODEX et changelog actualisés. Analyse et backlog dans [la revue](../../REVIEW_2026-11-14.md). Manifest public complété nominativement.

## Méthode et vérification

Journal actif privé : `.dev-loop/2026-11-14-improvements/logbook.md`, via la variable `LOGBOOK`. Le journal historique reste intact. Copie des sources initiales et diff conservés dans `baseline/`. Analyse parallèle UX/backend/qualité, implémentation par fichiers distincts, revue croisée puis intégration par root. Le sous-skill de dispatch référencé par dev-loop est absent localement ; les outils multi-agent natifs remplissent ce rôle.

Résultats finaux dans [la preuve](../../../evidence/reprises/2026-11-14-improvements/VERIFICATION.md) et son reçu JSON : suite Python complète 1 212 réussis/six skips Windows ; contrôle final de distribution 72 réussis/cinq skips, dont les six nouveaux cas d'annulation ajoutés après lancement de la globale. Suite navigateur finale 90/90 réussis sans retry, après correction de deux sélecteurs nouveaux et du montage du test de polling. Premières traces conservées en privé. Typage, build, Ruff, copie finale et contrôle public passent ; cinq captures relues.

Wheel neuve installée hors sources : 65 fichiers applicatifs et les 12 fichiers web identiques à la source, cinq contrôles de service/export/redémarrage réussis. Dépendances existantes réutilisées ; aucun portable neuf ou Windows vierge qualifié. Données et serveurs de test temporaires uniquement, port 8766 libéré. Aucune nouvelle autorisation de cible, observation humaine ou qualification Siemens.

## Reprise

Tous les contrôles requis du lot sont terminés. Les limites externes et les six pistes futures de la revue restent distinctes d'un travail bloqué. Lire la revue et la preuve finale, puis inspecter le Git courant. Le serveur utilisateur n'a pas été redémarré. Pour utiliser les nouvelles sources, le redémarrer au moment choisi, puis recharger le navigateur. Aucun ancien portable n'est reconstruit ou modifié par cette session.

```powershell
. ./.local/dev-env.ps1
.venv/Scripts/python.exe -X utf8 -m pytest -q
npm --prefix frontend run build
.venv/Scripts/python.exe -X utf8 scripts/build-web.py
npm --prefix frontend test
.venv/Scripts/python.exe -m ruff check fat_studio integrations tests scripts public_distribution.py build_public.py
.venv/Scripts/python.exe -X utf8 public_distribution.py check
```
