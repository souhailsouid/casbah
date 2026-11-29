# La Casbah — Journal des développements

_Ce qui a été fait, pourquoi, et ce qui a été vérifié. Du plus récent au plus ancien. Exploitation courante : [EXPLOITATION.md](EXPLOITATION.md)._

## 29 novembre 2026 — Mise en ligne sur la-casbah.eu et réservations réelles

### Contexte
Le restaurant est en construction (pas encore ouvert au public). Mohamed a acheté `la-casbah.eu` chez OVH (domaine seul, pas d'hébergement). Décision de Souhail : mettre le site en ligne tel quel (contenus encore en démo, acceptable puisque rien n'est payé en ligne), puis brancher les vraies réservations.

### 1. Site sur le domaine (commit `58959ca`)
- Le dépôt `souhailsouid/casbah` existait déjà, séparé d'adel (dossier `casbah/` ignoré par adel) : rien à extraire.
- Hébergement gratuit retenu : GitHub Pages (déjà en place) plutôt qu'un hébergement OVH payant.
- Export à la racine (plus de `BASE_PATH=/casbah`), domaine déclaré via l'API GitHub, zone OVH : `@` → IP GitHub, `www` → CNAME.
- Certificat HTTPS : bloqué ~1 h car GitHub avait contrôlé le DNS avant sa propagation ; débloqué en retirant/remettant le domaine. HTTPS forcé ensuite, `www` et l'ancienne URL github.io redirigent.

### 2. Hébergement de l'API : VPS + Firebase gratuit (commits `96cc82a`, adel `55f3e52`)
- Options comparées : Cloud Run (0–1 €/mois mais carte bancaire obligatoire), VPS d'adel (déjà payé), sans API (bouton WhatsApp). Choix : **VPS + Firebase Spark** → 0 € de plus, tout le code existant conservé.
- Projet Firebase `casbah-prod` créé (Firestore `europe-west1`, Auth e-mail), règles et index déployés, compte de service à droits limités.
- Stack Docker séparée `casbah` (`deploy/vps/`) : API (300 Mo max) + cron busybox qui remplace Cloud Scheduler, journaux plafonnés comme adel, branchée sur le réseau d'adel ; bloc `api.la-casbah.eu` ajouté au `Caddyfile` d'adel.
- `scripts/deploy-vps.sh` (check / deploy / logs), lancé depuis le Mac (SSH par mot de passe).
- Avant installation : vérification du VPS (80 % de disque) et nettoyage du cache de build Docker (−11,5 Go, 65 %).
- Vérifié : `/health`, disponibilités réelles, CORS, adel.markets toujours en ligne.

### 3. Interface marchand (commit `526a757`)
- **Pile en 3 colonnes** (À traiter / Aujourd'hui / À venir) sur un seul écran, chaque colonne défile seule. Vérifié : hauteur de page = hauteur d'écran.
- **Fenêtre de motif** à la charte à la place de `window.prompt` (refus, annulation) : motifs en un clic, texte libre, Échap. Motif enregistré dans l'historique de la réservation (vérifié en base).
- **E-mail de confirmation** refait, compatible Gmail : billet (date, heure, rituel, espace, personnes, référence), « À prévoir », lien d'annulation discret ; même billet pour « demande reçue » et le rappel. FR/EN/AR.
- Correction de contenu : « serviettes et savon noir fournis » retiré (non vérifié) au profit de la consigne existante.

### 4. E-mails réels avec Resend
- Domaine `la-casbah.eu` ajouté au compte Resend existant (celui d'adel.markets, domaines séparés), région Irlande, sans suivi des clics/ouvertures ; 4 enregistrements DNS ajoutés chez OVH ; vérifié en 2 minutes.
- Clé `casbah-api-vps` : envoi seulement, limitée à `la-casbah.eu` (ne peut pas envoyer au nom d'adel.markets).

### 5. Corrections après le premier test réel (commit `3790c32`)
- **CORS** : la page était ouverte sur `la-casbah.eu.` (point final) → origine refusée. Variantes ajoutées à `WEB_URL`.
- **Aucun e-mail client** : la case WhatsApp (cochée par défaut) faisait choisir WhatsApp au lieu de l'e-mail, alors que WhatsApp n'est pas configuré (message perdu en mode console). Nouvelle règle : e-mail toujours, WhatsApp seulement s'il est réellement configuré. L'alerte à Mohamed partait bien (vérifié dans le journal Resend).
- **Historique** : onglets par statut avec compteurs, ligne « Refusée par vous le … · Motif : … », tri par activité.

### 6. Relecture avant envoi (commit `b7c2e0b`)
- Cas réel : e-mail mal tapé (`souhailsouipro@gmail.com`) → confirmations parties à une mauvaise adresse.
- 5e étape « Tout est juste ? » : réservation + coordonnées (e-mail en grand, « La confirmation sera envoyée à cette adresse »), liens « Modifier » qui ramènent directement à la relecture.
- Suggestions de fautes de domaine (`gmial.com` → `gmail.com`, `gmail.con`, `hotmial.fr`, `gmail` sans extension…) dans `lib/email-check.ts`. Limite assumée : une faute avant l'@ n'est pas détectable, d'où la relecture.
- Pas de champ « confirmez votre e-mail » (pénible sur mobile, copier-coller de la même faute).

### 8. Message au client envoyé par l'API (ce commit)
- Constat : le bouton E-MAIL ouvrait la messagerie par défaut de l'appareil (`mailto:`) ; sur le Mac de Souhail, l'app Mail n'avait aucun compte → rien ne partait, et le message ne venait pas de l'adresse du restaurant.
- Nouveau : « Envoyer par e-mail » appelle `POST /admin/reservations/:id/message` (objet 3–150 caractères, texte 5–3000), qui envoie via Resend depuis `reservations@la-casbah.eu`, gabarit La Casbah + billet de la réservation, événement `reservation.message` journalisé et relançable (le texte est conservé dans le journal pour la relance).
- Tous les e-mails clients ont désormais une adresse de réponse vers le restaurant (`notifyEmail`).
- Fenêtre de confirmation avant l'envoi (destinataire, objet). WhatsApp reste un lien pré-rempli tant que l'API Meta n'est pas configurée.
- Vérifié en local : envoi depuis la fiche → ligne « Message · E-mail · client · envoyé ». Aperçu : `docs/apercus/email-message-libre.html`.

### 7. Garde-fous et contact client (commit `321aa79`)
- **Confirmation avant « Confirmer » et « Non venue »** (`ConfirmDialog`) : rappel client/date, et selon le cas « le client reçoit l'e-mail à … » ou « pas d'e-mail : prévenez-le par téléphone ».
- **Annulation par le restaurant** : e-mail dédié « Nous sommes désolés » avec motif, excuses et bouton pour reprendre un créneau ; plus d'alerte « annulation client » envoyée à tort à Mohamed. (Avant : même e-mail que si le client avait annulé, sans motif.)
- **Contacter le client** sur la fiche : modèles prêts et modifiables (annulation, autre créneau, rappel, libre), pré-remplis avec prénom, date, heure et motif, ouverts dans WhatsApp, la messagerie ou le téléphone. Fonctionne sans l'API WhatsApp.
- Vérifié en local (émulateurs) : confirmation via la fenêtre, annulation par le restaurant (aucune alerte marchand), modèle « annulation » proposé automatiquement avec le motif.

## 26 septembre 2026 — Back-end des réservations
Voir [PLAN-BACKEND-RESERVATIONS.md](PLAN-BACKEND-RESERVATIONS.md) : API Fastify, Firestore, notifications, interface marchand, Terraform Cloud Run (gardé en réserve).

## 24 septembre 2026 — Port Next.js
Maquette HTML portée en Next.js 15 (export statique), menu dans `apps/web/data/menu.ts`, traductions EN/AR.
