# Revue P&ID dans le banc, 16 décembre 2026

- Depuis l’accueil ou la vue procédé, ouvrir la revue, charger l’exemple ou choisir un fichier, filtrer les repères et télécharger JSON ou CSV. La comparaison est locale et ne touche qu’une copie du brouillon.
- La route d’aperçu utilise le jeton, le contexte complet et la limite de corps du serveur. Elle est inaccessible pendant un essai en cours ou en pause. Ni projet, ni essais, ni politique de cible ne sont modifiés.
- La première démo montre les commandes, le niveau et le débit entrant mesuré par le modèle. Un vrai essai PLC et ses conclusions restent distincts.
- Vérifications locales sur données temporaires : tests Python de revue et de gardes API, compilation de l’interface, parcours Chromium desktop/mobile et essai du circuit de démonstration. Aucune CPU ni installation client n’a été utilisée.

## Reprise du 16 décembre : validation de la PR sur main

- La base 0.5.0 publiée a exactement le même arbre que la base d’origine. La PR #9 a été redirigée vers `main` après comparaison des arbres et du diff binaire complet.
- La suite Chromium intégrale sur Mac a révélé deux courses dans les tests : démarrage pas encore rendu avant une commande, et désinscription de la route alors qu’un polling était encore traité. Les tests attendent maintenant le bouton STEP actif et la fin des réponses interceptées. Aucun changement du moteur ou de l’interface sur cette passe.
- Avant de publier le tag source, contrôler la suite navigateur et les vérifications GitHub Linux/Windows sur la tête exacte de la PR. Cette passe ne qualifie ni un binaire portable ni un automate.
