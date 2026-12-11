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
- Notifications push : `web-push`, clés VAPID (publique dans `App.jsx`, privée dans Vercel).

## Commandes
- `npm run dev` (ajouter `-- --host` pour tester sur téléphone, port 5173)
- `npm run build` — vérifier que ça compile avant chaque commit
- `npm run lint`

## Organisation actuelle
- `src/App.jsx` : TOUTE l'app (~17 000 lignes) dans un seul fichier. Composants principaux :
  `App` (racine, choix coach/client), `CoachDashboard`, `ClientApp`, `Profil`, `MealCard`,
  `MesAlimentsView`, `RecettesCoachView`, `SeanceFormMuscu`, `OrganiserSemaine`,
  `PlanCourseGenerateur`, `NotificationsView`, `TaSemaineCoach`, `ATraiterCoach`.
- `api/` : `send-push`, `create-client`, `delete-client`, `finaliser-seances`, crons
  (`cron-daily`, `cron-bilan`, `check-long-sessions`, protégés par `CRON_SECRET`),
  `_lib/appelant.js` (identifie l'appelant via le jeton de session).
- `supabase/migrations/` : scripts SQL. **Oscar les lance lui-même** dans l'éditeur SQL
  Supabase : ne jamais supposer qu'un script est déjà appliqué ; le code doit avoir un repli
  propre (message clair) si une colonne/table manque.

## Charte graphique
- Couleurs `C` : blue #3B6FE0, green #3AD6A0, amber #F5B833, red #FF5D6C, violet #A78BFA, fond sombre.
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
- Clients `suivi = 'autonome'` : exclus des alertes, bilans en attente, envois groupés et
  notifications automatiques.
- Secrets (Stripe, service_role, VAPID privée) : uniquement dans les variables Vercel,
  jamais dans le code ni dans la conversation.
- Commits : messages en français. Oscar fait `git push` lui-même.
- Oscar lance lui-même git push, les scripts SQL et les commandes importantes :
  donne-les-lui prêtes à copier dans le terminal plutôt que de les exécuter.

## À faire (V2)
1. Découper `src/App.jsx` en fichiers par écran (`src/screens/…`, `src/components/…`,
   `src/lib/…`) sans changer le comportement, étape par étape, build vert à chaque étape.
2. `node_modules/` est suivi par git malgré le .gitignore : `git rm -r --cached node_modules`.
3. Créer `api/reset-client-password.js` (appelé par l'app mais absent), avec vérification coach.
4. Vérifier les règles RLS de toutes les tables (un client ne doit lire que ses données,
   le coach celles de ses clients).
5. Abonnement Stripe : prix fixé côté serveur, webhook `/api/stripe-webhook`, statut dans `profils`.
6. Mot de passe minimum 8 caractères à la création de client.
