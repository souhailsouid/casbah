# La Casbah — site, réservations et interface marchand

Hammam · spa · restaurant oriental à Roissy-en-Brie. Monorepo pnpm :

```
apps/web          site vitrine Next.js 15 (export statique) + interface marchand /admin
apps/api          API Fastify : réservations, notifications WhatsApp + e-mail, crons (Cloud Run)
packages/shared   types, schémas zod, règles de créneaux, machine à états
infra/            Terraform GCP : Cloud Run, Secret Manager, Scheduler, Firestore, WIF GitHub
docs/             EXPLOITATION.md (prod, déploiement, pannes), JOURNAL.md (développements datés),
                  PLAN-BACKEND-RESERVATIONS.md (architecture), apercus/ (aperçus HTML des e-mails)
deploy/vps/       stack Docker de l'API sur le VPS (api + cron)
maquette/         maquette HTML d'origine
```

Site en ligne : **https://la-casbah.eu** (GitHub Pages, déployé à chaque push sur `main` ; domaine et DNS chez OVH).
API : **https://api.la-casbah.eu** (VPS, `scripts/deploy-vps.sh`). **Exploitation : [docs/EXPLOITATION.md](docs/EXPLOITATION.md)** · historique des changements : [docs/JOURNAL.md](docs/JOURNAL.md).

## Démarrer

```bash
pnpm install
pnpm build:shared            # à refaire après une modification de packages/shared
pnpm dev:web                 # http://localhost:3000  (mode démo tant que NEXT_PUBLIC_API_URL est vide)
pnpm dev:api                 # http://localhost:3001  (copier apps/api/.env.example → apps/api/.env)
pnpm emulators               # Firestore + Auth locaux (nécessite Java : brew install openjdk@21)
```

Sans clé Resend ni WhatsApp, l'API est en **mode console** : les messages sont écrits dans le journal au lieu d'être envoyés.

### Test de bout en bout

```bash
apps/api/scripts/smoke.sh
```

Lance les émulateurs et l'API, puis déroule : disponibilités → demande → idempotence → doublon → capacité → login admin → pile → confirmation → journal des notifications → annulation par lien → crons → webhook sans signature.

## Mettre le menu à jour

Le marchand modifie la carte dans l'admin (page « Carte ») ; la carte par défaut est dans `packages/shared/src/menu.ts` (formule, sélection d'accueil, carte complète).
Les 3 offres des bains (titre, description, prix, caractéristiques) et les horaires se règlent dans `/admin/reglages` ; valeurs par défaut dans `packages/shared/src/constants.ts` (`DEFAULT_OFFERS`).
Le menu illustré est `apps/web/public/menu.jpg`. Les traductions EN/AR sont dans `apps/web/data/traductions.json`.

## Réservations : comment ça marche

1. Le visiteur choisit rituel, espace, personnes, jour, créneau (disponibilités et affluence **réelles** via `GET /availability`), puis nom, téléphone, opt-in WhatsApp, e-mail facultatif.
2. `POST /reservations` : validation zod, pot de miel, rate limit 5 / 10 min par IP, idempotence par UUID, anti-doublon, **transaction Firestore** sur la capacité du créneau.
Avant l'envoi, un écran « Tout est juste ? » fait relire réservation et coordonnées (liens « Modifier »), et le champ e-mail suggère la correction des fautes de domaine courantes.
3. Notifications (`notify(event, réservation)`) : client par e-mail dès qu'il en a donné un, + WhatsApp s'il l'a accepté **et** que l'API Meta est configurée ; marchand par e-mail (+ WhatsApp si configuré). Annulation décidée par le restaurant : e-mail d'excuses dédié avec motif, sans alerte marchand. Chaque envoi est journalisé (`notifications/`), relancé 3 fois en cas d'échec, mis à jour par les webhooks de livraison.
4. Le marchand confirme ou refuse dans `/admin` (pile en 3 colonnes, temps réel Firestore ; fenêtre de confirmation, motif pour refus/annulation) → le client reçoit la confirmation avec lien d'annulation et `.ics`. La fiche permet aussi de **contacter le client** (messages prêts, WhatsApp / e-mail / appel) ; l'onglet Historique classe par statut avec motif et auteur.
5. Crons Cloud Scheduler : rappel J-1, clôture des réservations passées, relance des envois échoués.

Détails, modèle de données et sécurité : [docs/PLAN-BACKEND-RESERVATIONS.md](docs/PLAN-BACKEND-RESERVATIONS.md).

## Production actuelle (depuis le 29 nov. 2026) : VPS + Firebase gratuit

Choix fait pour démarrer à 0 € de plus (peu de trafic au début) ; Terraform / Cloud Run (section suivante) restent disponibles si le trafic grossit.

| Partie | Où |
|---|---|
| Site | GitHub Pages, https://la-casbah.eu (domaine OVH du client, zone DNS : `@` → IP GitHub Pages, `www` → CNAME `souhailsouid.github.io`) |
| API | VPS d'adel.markets, stack Docker séparée `casbah` (`deploy/vps/docker-compose.yml`, code cloné dans `/root/casbah`), servie en HTTPS par le Caddy d'adel sur https://api.la-casbah.eu (bloc dans le `Caddyfile` du dépôt adel-ai, DNS `api` → 185.214.135.114) |
| Base + connexion marchand | Firebase `casbah-prod`, offre Spark (gratuite, sans carte) : Firestore `europe-west1` + Auth e-mail/mot de passe |
| Crons | conteneur `casbah-cron` (busybox crond → `POST /cron/*` avec `x-cron-secret`), cadences dans `deploy/vps/crontab` |
| Secrets | `~/.casbah/api.env` sur le Mac (jamais dans le dépôt, qui est public) → `/root/casbah.env` sur le VPS ; compte de service `casbah-api@casbah-prod` (rôles `datastore.user`, `firebaseauth.admin`) |

Déployer ou mettre à jour l'API (depuis le Mac, mot de passe SSH demandé une fois) :

```bash
scripts/deploy-vps.sh check    # place disque, mémoire, réseau Docker d'adel (ne modifie rien)
scripts/deploy-vps.sh deploy   # envoie les secrets, git reset sur origin/main, docker compose up --build, recharge Caddy
scripts/deploy-vps.sh logs
```

E-mails et WhatsApp : tant que `RESEND_API_KEY` / `WHATSAPP_TOKEN` sont vides dans `api.env`, l'API est en mode console (rien n'est envoyé, tout est journalisé).

## Mise en production sur GCP (Cloud Run, alternative)

1. **GCP** : créer le projet, activer Firebase Auth (e-mail/mot de passe) dans la console Firebase.
2. **Terraform** : `cd infra && cp terraform.tfvars.example terraform.tfvars`, créer le bucket d'état, `terraform init && terraform apply`. Les sorties donnent l'URL de l'API, les variables GitHub et les URL de webhooks.
3. **Secrets** : saisir les valeurs dans Secret Manager (`gcloud secrets versions add NOM --data-file=-`) : Resend, WhatsApp (token, phone number id, app secret, verify token), `CRON_SECRET`, `CANCEL_TOKEN_SECRET`.
4. **Firestore** : `firebase deploy --only firestore:rules --project <id>` (les index sont créés par Terraform).
5. **GitHub** : variables `GCP_PROJECT_ID`, `GCP_REGION`, `GCP_WIF_PROVIDER`, `GCP_DEPLOY_SA` (déploiement API) et `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_FIREBASE_*` (site + admin). Puis relancer les deux workflows.
6. **Compte marchand** : `pnpm -C apps/api create-admin <email> <mot-de-passe>` et `pnpm -C apps/api seed <email-notifications> [+33…]` (avec les identifiants GCP en local : `gcloud auth application-default login`).
7. **WhatsApp** : app Meta, numéro dédié, templates `casbah_*` (voir `apps/api/src/infra/notifications/templates.ts`) soumis à approbation, webhook `…/webhooks/whatsapp` avec le verify token.
8. **Resend** : domaine vérifié, webhook `…/webhooks/resend`.

### Publier en artifact Claude (optionnel)

```bash
pnpm -C apps/web build:artifact   # assets en chemins relatifs sous nx/ → out/artifact-files.json
```
