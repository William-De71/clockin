# Clockin

**Le suivi de ton temps de travail, hébergé chez toi.** Heures, télétravail,
congés, tickets restaurant et trajets, depuis le PC ou le téléphone, **sur le
réseau local uniquement** : aucune donnée ne sort de la maison.

![Le mois, semaine par semaine](docs/images/mois.webp)

## Captures

Données fictives (voir « Essayer avec des données de démonstration »).

| Ma journée | Année (thème sombre) |
|---|---|
| ![Saisie de la journée](docs/images/accueil.webp) | ![Bilan de l'année](docs/images/annee.webp) |

Sur le téléphone :

<p>
  <img src="docs/images/accueil-mobile.webp" alt="Ma journée sur téléphone" width="190">
  <img src="docs/images/mois-mobile.webp" alt="Mois sur téléphone, thème sombre" width="190">
  <img src="docs/images/jour-mobile.webp" alt="Modification d'un jour sur téléphone" width="190">
  <img src="docs/images/annee-mobile.webp" alt="Année sur téléphone, thème sombre" width="190">
</p>

## Installation

Il faut une machine allumée en permanence, à **adresse IP fixe** : mini-serveur,
conteneur LXC ou VM Proxmox, NAS, Raspberry Pi (image amd64 et arm64). Les
commandes ci-dessous sont à lancer en `root` (sinon, avec `sudo`).

### 1. Installer Docker

Sur Debian ou Ubuntu, si Docker n'est pas déjà présent :

```bash
apt update && apt install -y curl ca-certificates
curl -fsSL https://get.docker.com | sh
docker run --rm hello-world       # vérifie que Docker fonctionne
docker compose version
```

**Conteneur LXC Proxmox** : active `nesting` et `keyctl`, depuis l'hôte Proxmox :

```bash
pct set <ID> --features nesting=1,keyctl=1
pct reboot <ID>
```

### 2. Récupérer les fichiers

Seuls `compose.yaml` et `.env` sont nécessaires, l'image est déjà construite :

```bash
mkdir -p /opt/clockin/data && cd /opt/clockin
U=https://raw.githubusercontent.com/William-De71/clockin/main
curl -fsSL $U/compose.yaml -o compose.yaml
curl -fsSL $U/.env.example -o .env
chown 1000:1000 data              # utilisateur du conteneur
chmod 600 .env                    # il contient le mot de passe
```

### 3. Configurer

Dans `.env` (`nano .env`), renseigne :

```bash
CLOCKIN_IMAGE=ghcr.io/william-de71/clockin:latest
APP_PASSWORD=ton-mot-de-passe
TLS_HOSTS=192.168.1.50            # IP fixe du serveur ; vide = HTTP simple
```

`latest` suit les versions publiées ; `1` ou `1.2.0` conviennent aussi. Le port se
change avec `CLOCKIN_PORT` (3004 par défaut).

### 4. Lancer

```bash
docker compose pull
docker compose up -d
docker compose ps                 # « healthy » après quelques secondes
```

Si `pull` répond `denied` ou `unauthorized`, l'image est encore privée sur
GitHub (voir « Intégration continue et versions »).

### 5. Installer le certificat et se connecter

Avec `TLS_HOSTS`, [installe le certificat](#installer-le-certificat) une fois sur
chaque appareil, puis ouvre `https://<ip-du-serveur>:3004`. Sans `TLS_HOSTS`,
ouvre simplement `http://<ip-du-serveur>:3004`.

Importe ensuite ton tableur LibreOffice (.ods), ou ajoute tes lieux de travail à la
main.

### Commandes utiles

| Commande | Effet |
|---|---|
| `docker compose pull && docker compose up -d` | Mettre à jour |
| `docker compose logs -f` | Voir les journaux |
| `docker compose up -d` | Appliquer un changement de `.env` |
| `docker compose down` | Arrêter (les données restent dans `data/`) |

### Construire l'image depuis les sources

```bash
git clone https://github.com/William-De71/clockin.git && cd clockin
cp .env.example .env              # choisir APP_PASSWORD, sans CLOCKIN_IMAGE
docker compose up -d --build      # à relancer après une modification du code
```

### Mettre à jour

Le serveur demande à GitHub, toutes les 6 heures, le numéro de la dernière version
(aucune donnée n'est envoyée). Une nouvelle version est signalée dans le menu, et
**Réglages › Mises à jour** permet de vérifier tout de suite. Sur le serveur :
`docker compose pull && docker compose up -d`.

Pour avoir le bouton **Mettre à jour maintenant**, active
[Watchtower](https://github.com/nicholas-fedor/watchtower) dans `.env`, puis relance
`docker compose up -d` :

```bash
CLOCKIN_IMAGE=ghcr.io/<propriétaire>/clockin:latest
COMPOSE_PROFILES=updater
WATCHTOWER_TOKEN=<jeton>      # openssl rand -hex 32
```

La base est sauvegardée avant chaque mise à jour. Watchtower a accès à Docker, donc
à tout le serveur : il n'est joignable que par Clockin, n'agit qu'à sa demande et
seulement sur lui. Le bouton demande une étiquette qui suit les versions (`latest`,
`1`), pas `1.0.0`, et une image publique.

### Essayer avec des données de démonstration

```bash
npm ci && npm run build
DATABASE_PATH=data/demo.db PORT=3010 node server.js   # crée la base, puis Ctrl+C
node scripts/demo-data.mjs data/demo.db
DATABASE_PATH=data/demo.db PORT=3010 node server.js   # http://localhost:3010
```

### Format du tableur

Une ligne par jour, avec une vraie date et les colonnes « Date », « Lieu travail »,
« Statut » (Congés, CA ou Ancienneté, RTT, Récup, Maladie, Férié, Absent, Fermé), « Matin » et « Après midi » (début et
fin côte à côte). « Total (HH:MM) », « Ticket restaurant » et « Trajet » sont
facultatives : elles servent à déduire les réglages de chaque lieu.

## Les pages

- **Accueil** : la journée en cours. Un bouton par moment (matin, midi, après
  manger, soir) note l'heure et enregistre ; « Horaires habituels » remplit tout.
  Les moments à pointer se choisissent dans les règles de calcul.
  Les jours oubliés des 60 derniers jours sont rappelés.
- **Mois** : indicateurs, détail par semaine, export CSV. « Remplir une période »
  pose des congés ou du télétravail sur plusieurs jours.
- **Année** : totaux, graphique, répartition par lieu, tableau des douze mois.
- **Congés et heures** (depuis Année) : jours de congés, de congés
  d'ancienneté et de RTT restants, temps de travail d'une journée, compteur d'heures et
  récups prises ou prévues.
- **Frais réels** (depuis Année) : montants à reporter dans la déclaration de
  revenus et rapport PDF, pour l'année choisie.
- **Réglages** : lieux, règles de calcul, import, sauvegardes, HTTPS, mises à jour.

## Règles de calcul

| Élément | Règle |
|---|---|
| Durée | matin + après-midi ; durée par défaut du lieu si aucun horaire (télétravail) ; une durée imposée l'emporte |
| Ticket restaurant | lieu qui y donne droit et durée ≥ seuil (5 h par défaut) |
| Trajet | un aller et un retour par jour, saisi avec ou sans horaires ; « je dors sur place » : un seul aller-retour pour des jours qui se suivent |
| Week-end | ni ticket ni trajet, sauf réglage contraire |
| Horaires habituels | ceux du lieu s'il en a (télétravail), sinon ceux des règles de calcul |
| Pointage | un moment non demandé prend l'horaire habituel ; un moment oublié aussi, avec un message |
| Demi-journée d'absence | posée sur un jour travaillé : compte 0,5 jour |
| Congés, ancienneté et RTT | droits + report − jours pris − jours prévus, par période (congés et ancienneté dès juin, RTT dès janvier, réglable) ; fériés non décomptés ; congés en jours ouvrés, ou ouvrables avec les samedis (l'ancienneté reste en jours ouvrés) |
| Écart d'heures | heures faites − temps de travail d'une journée ; rien n'est dû un jour de congé, ancienneté, RTT, maladie, férié, absence ou fermeture ; une récup d'heures retire du compteur une journée de travail, ou une demie ; un jour non saisi ne compte pas |
| Jours théoriques | lundi à vendredi, moins les fériés (France métropolitaine) |
| Jour férié | posé tout seul si le jour est vide, ou en télétravail sans horaires ; s'il est travaillé (horaires ou durée saisis), les heures comptent entièrement en plus |

Les totaux sont recalculés à chaque affichage. Pour un changement (nouvelle
distance, nouvelle durée de télétravail), choisis « À partir du » dans la fiche du
lieu : les jours d'avant gardent les anciennes valeurs.

## Frais réels

| Élément | Règle |
|---|---|
| Trajets | barème kilométrique selon la puissance (+ 20 % en électrique), 40 km par trajet au plus, sauf circonstances particulières à justifier |
| Télétravail | forfait par jour, plafonné par mois et par an ; rien si l'employeur verse une allocation |
| Repas sans justificatif | facultatif, s'il n'y a pas de cantine : un forfait par jour sur place, moins la part employeur du ticket restaurant |
| Repas avec justificatif | facultatif : prix payé moins la valeur d'un repas au foyer, moins la part employeur du ticket ; prix saisi dans la journée ou dans « Saisir le prix des repas » |
| Prix du ticket restaurant | part employeur et part salarié ; la part salarié n'entre pas dans le calcul |
| Participation de l'employeur au transport | à ajouter aux salaires |

Les barèmes sont dans `src/lib/fiscal.ts`, par année de revenus (2025 pour
l'instant). Pour une autre année, Clockin prend les plus proches et le signale.
C'est une aide au calcul : vérifie les règles sur impots.gouv.fr.

## Sauvegardes

Une copie de la base par jour dans `data/sauvegardes` (`BACKUP_KEEP`, 30 par
défaut), téléchargeable depuis les réglages.

**Copie sur un NAS** : monte un dossier sur `/copie` dans `compose.yaml`, mets
`BACKUP_COPY_DIR=/copie` dans `.env`, et crée dans ce dossier un fichier vide
`.clockin-copie` (il prouve que le NAS est bien monté).

**Restaurer** :

```bash
docker compose down
rm -f data/clockin.db-wal data/clockin.db-shm
cp data/sauvegardes/<sauvegarde>.db data/clockin.db
docker compose up -d
```

## HTTPS sur le réseau local

Avec `TLS_HOSTS` (IP fixe du serveur, et son nom local s'il en a un), Clockin génère
ses certificats dans `data/tls` : une **autorité locale**, valable 10 ans et limitée
à ces adresses, à installer une fois par appareil, et un certificat serveur
renouvelé tout seul. Le même port sert alors l'application en HTTPS ; une adresse en
`http://` y est redirigée, sauf la page `/certificat`.

Changer `TLS_HOSTS` crée une nouvelle autorité, à réinstaller sur les appareils. Ne
partage pas `data/tls/ca.key`, la clé de l'autorité.

### Installer le certificat

À faire une fois par appareil. Les mêmes étapes sont affichées dans l'application.

**1. Télécharger** `clockin-ca.cer` depuis `http://<ip-du-serveur>:3004/certificat`
(accessible sans connexion). Si le navigateur passe de lui-même en `https://`,
accepte l'avertissement cette fois-ci (Avancé › Continuer vers le site) : la page
propose le même fichier. Ou en ligne de commande :

```bash
curl -fo clockin-ca.cer http://<ip-du-serveur>:3004/certificat/clockin-ca.cer
```

**2. L'installer** selon l'appareil :

| Appareil | Étapes |
|---|---|
| **Android** | Paramètres, chercher « certificat CA » › Installer quand même › choisir le fichier |
| **iPhone, iPad** | Télécharger avec **Safari** › Réglages › Profil téléchargé › Installer, puis Réglages › Général › Informations › Réglages des certificats › **activer la confiance totale** |
| **Windows** | Double-clic › Installer le certificat › Utilisateur actuel › magasin « Autorités de certification racines de confiance » |
| **Fedora** | `sudo trust anchor --store clockin-ca.cer` |
| **Debian, Ubuntu** | Importer le fichier dans le navigateur (lignes Firefox et Chrome) |
| **Mac** | Double-clic › Trousseau « Session », puis Se fier › « Toujours approuver » |
| **Firefox**, si l'avertissement persiste | Paramètres › Vie privée et sécurité › Afficher les certificats › Autorités › Importer, cocher « identifier des sites web » |
| **Chrome, Chromium sous Linux**, si l'avertissement persiste | `chrome://certificate-manager` › importer dans les certificats de confiance |

**3. Vérifier** : ferme complètement le navigateur, puis ouvre
`https://<ip-du-serveur>:3004`. L'avertissement doit avoir disparu. Utilise
exactement une adresse de `TLS_HOSTS`, le certificat ne vaut que pour elles.

**4. Sur le téléphone**, ajoute ensuite (ou de nouveau) l'application à l'écran
d'accueil depuis l'adresse en `https://`.

## Sécurité

Filtre réseau (`ALLOWED_NETWORKS`), mot de passe (`APP_PASSWORD`), HTTPS local
facultatif (`TLS_HOSTS`), conteneur
non root en lecture seule. N'ouvre pas le port sur ta box.

## Développement

```bash
npm install
npm run dev                                   # http://localhost:5173
npm run check && npm test                     # types et règles de calcul
npm run build && bash scripts/smoke-test.sh   # essai de démarrage HTTP et HTTPS
npx drizzle-kit generate                      # après un changement du schéma
```

SvelteKit 3, Tailwind CSS 4, SQLite (better-sqlite3, Drizzle). Règles de calcul
dans `src/lib/calc.ts`, import dans `src/lib/server/import/ods.ts`.

### Intégration continue et versions

| Workflow | Quand | Ce qu'il fait |
|---|---|---|
| `ci.yml` | push sur `main`, pull request | types, règles de calcul, essai de démarrage, image Docker |
| `docker.yml` | push sur `main`, tag `v*` | publie `ghcr.io/<propriétaire>/clockin` (amd64 et arm64) |
| `release.yml` | tag `v*` | crée la release GitHub |

Pour une version, le tag (`v1.0.0`) doit correspondre à `version` dans
`package.json`. Au premier envoi, l'image est privée : elle se rend publique dans
les réglages du paquet sur GitHub.

## Licence

[MIT](LICENSE) © 2026 WiSaMaDe
