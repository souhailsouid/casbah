# La Casbah — Journal des développements

_Ce qui a été fait, pourquoi, et ce qui a été vérifié. Du plus récent au plus ancien. Exploitation courante : [EXPLOITATION.md](EXPLOITATION.md)._

## 1er janvier 2027 — Une page par activité
Retours d'Eden (messages vocaux du 27 décembre) : la page unique était trop longue.
- Pages `/hammam`, `/restaurant`, `/tarifs`, `/offrir`, `/groupes`, `/contact` (dossier `app/(site)`, cadre commun dans `layout.tsx`). L'accueil garde le titre, quatre portes d'entrée (`Portes.tsx`), les avis et la fidélité.
- « Défiler » et le grand texte défilant entre les bains et la table sont retirés, ainsi que les mentions « Chapitre ».
- Anciens liens (`/#bains` dans les e-mails, etc.) redirigés vers la bonne page : `AnciensLiens.tsx`.
- Téléphone : le bouton du menu sortait de l'écran (déjà le cas en ligne). RÉSERVER passe dans le menu sous 560 px.
- Suite à l'audit d'interface du même jour : bouton « Réserver » visible sur chaque offre ; températures sur une rangée au téléphone ; horaires femmes / hommes sur la page hammam et horaires du restaurant sur sa page (`Horaires.tsx`) ; bas de page réduit ; petits textes agrandis ; menu « Cartes cadeaux » et « Groupes » ; écran d'ouverture une seule fois par visite ; menu en « burger » sous 1300 px.
- Page hammam : titre et températures sur une même ligne, cartes resserrées ; les trois offres, leurs prix et « Réserver » tiennent sans défiler sur ordinateur (vérifié à 1920 × 958 et 1366 × 660).
- Retirés de l'accueil : les trois avis et la note Google, qui étaient inventés (`Avis.tsx` gardé pour de vrais avis). La page cadeaux ne promet plus un envoi immédiat par e-mail. « [TÉLÉPHONE] » n'apparaît plus tant que le numéro manque.
- En attente du restaurant : salon et salon homme, réservation de table, téléphone et e-mail, histoire de la maison.

## 27 décembre 2026 — Section « Tarifs et formules », modifiable dans l'admin

- **Site** : nouvelle section après « Les Bains » (`components/Tarifs.tsx`), lien « Tarifs » dans les menus et le pied de page, en français, anglais et arabe.
- **Prix d'exemple** : la capture fournie ne donnait que la mise en forme ; ses prix sont affichés à titre d'exemple, à remplacer par l'établissement (`DEFAULT_TARIFS`, `packages/shared/src/tarifs.ts`). Là où ils recoupent l'offre en ligne, c'est elle qui prime : accès 29 €, bains et gommage 40 € (Rituel Signature), gommage 15 €, massage à partir de 35 €, bain froid et non jacuzzi.
- **Admin** : page « Tarifs » : ajouter, modifier, supprimer et déplacer formules, rubriques, lignes et intertitres ; case « dès » ; « Annuler les changements » tant que rien n'est enregistré. `restaurants/la-casbah.tarifs`, `GET /tarifs`. Tout supprimer masque la section et ses liens.
- **À savoir** : les offres (Réglages) et les tarifs sont indépendants ; un prix commun se change aux deux endroits. Les textes réécrits dans l'admin restent en français dans les autres langues.
- Menu du haut : passe en menu « burger » sous 1120 px (980 avant) pour loger le nouveau lien.
- Demande la mise à jour de l'API (`scripts/deploy-vps.sh deploy`).

## 26 décembre 2026 — Devis groupes réel, adresse

- **Devis groupes / CSE** : le formulaire envoie vraiment la demande (`POST /groupes`, 5 par 10 min et par IP, pot de miel, idempotent). Enregistrée d'abord dans `restaurants/la-casbah/groupRequests`, puis e-mail au restaurant (« Répondre » écrit au client) et accusé de réception au client s'il a donné un e-mail (fr, en, ar). E-mail en échec : relancé par le cron existant (`retry-notifications`), 3 essais au total. Contact contrôlé : téléphone ou e-mail lisible obligatoire.
- **Devis, contact** : comme pour les réservations, téléphone obligatoire, case WhatsApp, e-mail facultatif (l'ancien champ unique reste accepté par l'API). Bouton « Répondre sur WhatsApp » dans l'alerte et dans l'admin ; pas d'envoi WhatsApp automatique (API Meta non configurée). Le mode démo du formulaire est supprimé : sans API, l'envoi affiche une erreur.
- **Admin** : page « Devis » en temps réel, compteur dans la barre. « Répondre » ouvre un message prêt et modifiable, dans la langue du client : demande en cours, devis (prix obligatoire), confirmation, refus. Envoi par e-mail (`POST /admin/groupes/:id/reply`, le statut ne change que si l'e-mail part), lien WhatsApp prérempli, ou appel noté. Trois listes : à traiter, en cours, terminées. « Classer sans message » ne prévient pas le client.
- **Anglais et arabe** : pages fidélité et annulation traduites (elles étaient en français seulement), noms des offres, prix (€18.90), heures (09:00) et « ? » au format de la langue. E-mails de fidélité envoyés dans la langue choisie à l'inscription (cartes déjà créées : français). `apps/web/scripts/check-traductions.mjs` tourne avant chaque construction du site et la refuse s'il manque une traduction. Les textes modifiés dans l'admin restent en français dans les autres langues.
- **Adresse** : 2A rue Denis Papin (le 2 est Peugeot), 77680 Roissy-en-Brie (pied de page, section « Nous trouver » avec lien vers le plan, fichier d'agenda des confirmations). Modifiable dans Réglages.
- Vérifié en local (émulateurs) : envoi, doublon, contact illisible, panne d'e-mail puis relance. La carte cadeau reste en démonstration.
- Demande la mise à jour de l'API (`scripts/deploy-vps.sh deploy`).

## 26 décembre 2026 — Carte modifiable dans l'admin, infos pratiques et accès

- **Carte** : mise à jour d'après le nouveau menu imprimé (« Chorba de Mima », « Brick cigare » 3 pièces sans mention de garniture ; prix inchangés), image `public/menu.jpg` remplacée. Nouvelle page admin « Carte » : noms, descriptions, prix, ajout, retrait, ordre, choix des plats montrés sur l'accueil, formule déjeuner. Enregistrée dans `restaurants/la-casbah.menu`, lue par `GET /menu` ; carte par défaut dans `packages/shared/src/menu.ts` (remplace `apps/web/data/menu.ts`).
- **Infos pratiques** (Réglages) : linge compris ou non, rendez-vous, type de massage, adresse, voiture, transports, stationnement. `restaurants/la-casbah.infos`, `GET /infos`. Aucun texte par défaut : une ligne vide n'est pas affichée. Lien vers le plan (pas de carte intégrée, donc pas de cookies tiers).
- **Fidélité** : phrase sur le parrainage retirée du bandeau d'accueil ; le parrainage lui-même fonctionne toujours.
- **À savoir** : l'image du menu illustré ne suit pas les changements faits dans l'admin. Les textes écrits par le marchand ne sont pas traduits. Demande la mise à jour de l'API (`scripts/deploy-vps.sh deploy`).

## 22 décembre 2026 — Retouches de textes de l'accueil, horaires jour par jour

- Bouton du haut de page : réserve le Rituel Signature (et non plus l'Évasion), prix lu dans les offres.
- Titres : « Les Bains » seul ; « La table aux saveurs d'Orient ». Formule déjeuner : « Plats à base d'agneau + 2 euros ».
- Groupes : « l'offre idéale pour les entreprises ».
- Bandeau fidélité : nouveau titre et texte ; la phrase « Après N visites, profitez de… » reprend le nombre de tampons et la récompense réglés dans l'admin (non traduite en anglais et en arabe).
- Horaires : une ligne par jour pour les femmes et pour les hommes (mardi « Fermé » côté hommes). Toujours écrits en dur dans `components/Infos.tsx`, pas reliés aux réglages de l'admin.
- Pied de la carte du restaurant : passe à la ligne à toutes les largeurs (débordait vers 1024 px).

## 21 décembre 2026 — Offres modifiables, créneaux à la minute, devis daté

Demande du client : fond noir partout, les 3 offres de l'accueil modifiables par le marchand, nouveaux prix, horaires à la demi-heure, vraie date dans le devis groupes, lien Instagram.

- **Fond** : le passage au vert sur le chapitre « La Table » est retiré (`Effects.tsx`, `globals.css`) ; la page reste noire.
- **Offres** : titre, description, prix, durée affichée et 2 à 4 caractéristiques se règlent dans Réglages (`restaurants/la-casbah.offers`). Valeurs par défaut dans `packages/shared` (`DEFAULT_OFFERS`) : 29 €, 65 €, 80 €. Lecture publique par `GET /offers` ; le site garde les valeurs par défaut si l'API ne répond pas. Le prix réglé sert au total des réservations, au bouton du haut de page, aux cartes cadeaux (prix des 3 offres + évasion pour deux) et aux e-mails. Cartes de même hauteur quel que soit le nombre de lignes (`grid-auto-rows: 1fr`).
- **Horaires** : premier et dernier créneau au quart d'heure (deux listes : heure, minutes). Un créneau par heure à partir du premier, et le dernier créneau réglé est toujours proposé (15 h → 20 h 30 donne 15 h, …, 20 h, 20 h 30). `hour` devient une heure décimale (20.5) ; clé du compteur inchangée pour les heures rondes (`slotKey`), `formatHour` partout (site, admin, e-mails, .ics).
- **Devis groupes** : champ date natif (pas de date passée) et choix du moment (en matinée, le midi, l'après-midi, en soirée). Seul « en soirée » existait déjà (dans l'ancien exemple du champ) ; les trois autres sont nouveaux, à valider avec le client. Le devis reste une démo (rien n'est envoyé).
- **Instagram** : `https://www.instagram.com/lacasbah_hammam` (`INSTAGRAM_URL`, `data/site.ts`). Le lien Facebook n'est pas encore fourni.
- **Mobile** : la page s'élargissait au-delà de l'écran (carte du restaurant, montants de carte cadeau, bandeau sous la carte) ; corrigé.
- **Vérifié** en local (émulateurs) : défilement complet en 375 px et 1280 px, cartes alignées avec 2, 3 et 4 lignes, offre modifiée dans l'admin et visible sur l'accueil, dernier créneau à 20 h 30 proposé puis réservé (compteur, total au prix réglé, e-mail « 20h30 »), 19 h 30 refusé. Tests : 26 (shared) + 4 (API).
- **À savoir** : le site part en ligne à chaque push ; l'API demande `scripts/deploy-vps.sh deploy`. Tant que l'API n'est pas mise à jour, le site affiche les nouveaux prix par défaut, mais l'admin ne peut pas enregistrer les offres (message affiché) et les totaux des nouvelles réservations restent calculés aux anciens prix.
- **Non vérifié** : durées affichées (2H, 2H30, 3H) reprises telles quelles ; traductions anglaise et arabe des nouvelles lignes non relues par un locuteur.

## 15 décembre 2026 — Carte de fidélité

Demande : une carte de fidélité comme celle des barbiers vue sur Instagram (tampons, rappel des clients absents, parrainage), adaptée au hammam. Choix validés : le **personnel** tamponne (pas le client seul), récompense et seuil **réglés par Mohamed**, carte en **page web** (pas de Wallet Apple/Google), les trois volets dans la première version.

- **Client** : `/fidelite` (inscription prénom + e-mail, suggestion de faute de domaine, rappel facultatif, pot de miel), puis la carte : tampons, récompense en attente, QR à montrer à l'accueil, lien de parrainage partageable, choix des rappels, historique. Le lien est gardé sur l'appareil (localStorage) pour rouvrir la carte. Bandeau sur l'accueil, visible seulement si le programme est ouvert.
- **Accueil** : onglet « Fidélité » (recherche, création au comptoir), fiche ouverte par le scan du QR (ajouter un tampon, récompense utilisée, retirer un tampon avec motif, renvoyer la carte). Barre admin sur deux lignes sur téléphone.
- **Règles** (`packages/shared/src/loyalty.ts`, testées) : chaque palier complet devient une récompense et la carte repart de zéro ; bonus de parrainage d'un tampon pour chacun à la première visite du filleul ; une seule relance par absence ; garde-fou contre le double tampon.
- **API** : `routes/loyalty.ts`, `domain/loyalty.ts`, `infra/notifications/loyalty-emails.ts`, cron `/cron/loyalty-reminders` (ajouté à `deploy/vps/crontab`, 11 h).
- **Tests** : 13 tests unitaires (shared) ; scénario de bout en bout ajouté à `apps/api/scripts/smoke.sh` (programme fermé → 403, inscription, doublon d'e-mail, mauvais jeton, parrainage, tampon refusé sans compte, double tampon, récompense, correction, relance unique, désinscription). Le smoke test était cassé à l'étape d'annulation (le journal console ne contient plus le lien) : le jeton est maintenant recalculé dans le script.
- Vérifié dans le navigateur en local (émulateurs) : réglages → inscription → carte avec QR → fiche admin → tampon → confirmation du second tampon.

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
