# CoWave — guide pour Claude Code

CoWave est une PWA de coaching sportif (muscu, course, nutrition, bilans) pour Oscar, coach,
et ses clients. Oscar écrit en français : réponds en français, de façon directe et concise,
sans flatterie, avec ton niveau de confiance quand c'est incertain, et termine par des
étapes concrètes (quoi faire, dans quel ordre, comment vérifier).

## Stack
- React 19 + Vite 8, `vite-plugin-pwa` (stratégie injectManifest, service worker `src/sw.js`).
- Supabase (auth + Postgres + storage). Client navigateur : `src/supabaseClient.js`
  (clé publishable uniquement ; toute la sécurité repose sur les règles RLS).
- Fonctions serverless Vercel dans `api/` (clé service_role via variables d'environnement).
- Notifications push : `web-push`, clés VAPID (publique dans `src/lib/push.js`, privée dans Vercel).

## Commandes
- `npm run dev` (ajouter `-- --host` pour tester sur téléphone, port 5173)
- `npm run build` — vérifier que ça compile avant chaque commit
- `npm run lint`

## Organisation actuelle
- `src/App.jsx` : racine seulement (session, chargement du profil, choix coach/client).
- `src/screens/` : un fichier par écran (`CoachDashboard`, `ClientApp`, `ClientDetailView`,
  `Profil`, `Nutrition`, `SeanceFormMuscu`, `PlanCourseGenerateur`, `TaSemaineCoach`…).
- `src/components/` : composants partagés (`ui.jsx` : Card, SectionHead… ; `feuilles.jsx` :
  FeuilleBas, ChoixDeroulant… ; un fichier par domaine : `course.jsx`, `nutrition.jsx`…).
- `src/lib/` : logique sans affichage (`theme.js` couleurs `C`, `api.js` appelApi et
  supprimerLignes, `dates.js`, `push.js`, `profil.js`, un fichier par domaine).
  Règle : un fichier `.jsx` n'exporte que des composants ; constantes et fonctions vont dans `lib/`.
- `api/` : `send-push`, `create-client`, `delete-client`, `reset-client-password`, crons
  (`cron-daily`, `cron-bilan`, protégés par `CRON_SECRET`),
  `_lib/appelant.js` (identifie l'appelant via le jeton de session).
- `supabase/migrations/` : scripts SQL. **Oscar les lance lui-même** dans l'éditeur SQL
  Supabase : ne jamais supposer qu'un script est déjà appliqué ; le code doit avoir un repli
  propre (message clair) si une colonne/table manque.

## Charte graphique
- Couleurs `C` : blue #0099FF (bleu ciel, couleur principale), green #3AD6A0, amber #F5B833, red #FF5D6C (erreurs, suppressions), violet #A78BFA, fond sombre.
- Rouge ambré `C.rouge` #F92204 (+ `rougeDegrade`, `rougeOmbre`) : seulement pour le bouton qui lance l'action (Démarrer, Lancer, Terminer et envoyer). Règle 60-30-10 : sombre + bleu ciel partout, rouge rare.
- Composants maison à réutiliser : `Card`, `SectionHead`, `IconBadge`, `PillButton`, `Field`,
  `inputStyle`, `ROW_STYLE`, `AvatarInitiales`, `FeuilleBas` (feuille du bas, prop `info`),
  `OptionFeuille`, `CaseChoix`, `TuileChoix`, `ChoixDeroulant`.
- Style : mobile d'abord, compact, peu de texte, pas de doublons d'info.

## Règles importantes
- **Sécurité `/api`** : toute fonction qui agit pour un utilisateur doit vérifier la session
  (`profilAppelant`) et le lien coach↔client. Le front appelle via `appelApi(url, corps)`
  qui ajoute le jeton. Ne jamais faire confiance à un id envoyé par le navigateur.
- `profils` est protégé par le trigger `proteger_profil` (rôle, coach_id, auth_user_id non
  modifiables depuis le navigateur).
- Suppressions : utiliser `supprimerLignes(table, ids)` qui vérifie que la base a vraiment supprimé.
- Confirmations : `await demanderConfirmation(message, { titre, bouton })` (`lib/confirmation.js`),
  jamais `confirm()` / `alert()` du navigateur (ne s'affichent pas dans certaines apps installées).
- Clients `suivi = 'autonome'` : exclus des alertes, bilans en attente, envois groupés et
  notifications automatiques.
- Secrets (Stripe, service_role, VAPID privée) : uniquement dans les variables Vercel,
  jamais dans le code ni dans la conversation.

## Façon de travailler
- Quand Oscar demande une modification : modifier directement les fichiers du projet,
  vérifier que `npm run build` passe, puis faire le commit soi-même (message en français).
- Base Supabase : créer le script dans `supabase/migrations/` et le donner en entier dans
  un bloc à copier. Oscar le lance lui-même dans l'éditeur SQL.
- Oscar lance seulement `git push` et `npm run dev`. À la fin de chaque modification,
  lui rappeler lesquelles lancer.
- Ne pas lui demander de lancer d'autres commandes, sauf si c'est indispensable.

## À faire (V2)
1. Abonnement Stripe : prix fixé côté serveur, webhook `/api/stripe-webhook`, statut dans `profils`.
2. Table `seances_en_cours` inutilisée (ancien système retiré du code) : à supprimer en SQL.
