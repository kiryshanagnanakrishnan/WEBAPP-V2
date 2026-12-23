# Bascule

Bascule est une application web qui estime la rentabilité d'une formation de l'enseignement supérieur français : ce qu'elle coûte (frais de scolarité, intérêts d'un prêt) et ce qu'elle rapporte (salaire observé à la sortie). Elle calcule aussi ce qu'il reste pour vivre dans la ville choisie, une fois le loyer payé. Elle répond à un besoin peu couvert : les lycéens et leurs familles choisissent une formation sans pouvoir comparer son coût à son débouché, et les conseillers d'orientation manquent d'un outil neutre pour les accompagner.

Une formation plus chère finit-elle par rapporter plus, et à partir de quand ? Bascule compare deux parcours, par exemple une école privée et une alternance. Pour chacun, il calcule mois par mois l'argent accumulé : salaire, frais de scolarité, intérêts du prêt. La « bascule » est le mois où le parcours le plus coûteux passe devant pour de bon.

Les chiffres viennent de données publiques officielles (InserSup, INSEE, carte des loyers, France Travail), mises à jour chaque semaine. L'application propose trois écrans :

- **Duel** : les deux courbes et le mois de la bascule.
- **Budget** : le reste à vivre dans la ville choisie.
- **Marché** : la tension de recrutement du métier et les formations qui y mènent.

Projet réalisé par Kiryshana et Tsanta dans le cadre du cours d'initiation au DevOps (Master 2 MOSEF). Le rapport de projet (PDF) est envoyé par mail, avec le lien de ce dépôt.

Sommaire : [Lancer](#lancer) · [Architecture](#architecture) · [Vérifier](#vérifier) · [Travail en équipe et intégration continue](#travail-en-équipe-et-intégration-continue) · [Données](#données) · [Hypothèses à connaître](#hypothèses-à-connaître) · [Où est quoi](#où-est-quoi)

## Lancer

Deux façons au choix, qui donnent le même site sur http://localhost:3000.

### Avec Docker (recommandé)

Seuls Git et Docker sont nécessaires : Python, Node et les données sont préparés dans l'image. Depuis zéro, une seule ligne télécharge le projet, construit l'image et lance le site :

```bash
git clone https://github.com/kiryshanagnanakrishnan/WEBAPP-V2.git && cd WEBAPP-V2 && docker build -t bascule . && docker run -p 3000:3000 bascule
```

Puis ouvrir http://localhost:3000. Si le dépôt est déjà cloné, depuis son dossier :

```bash
docker build -t bascule .
docker run -p 3000:3000 bascule
```

- La première construction prend quelques minutes et a besoin d'internet : elle télécharge les sources publiques et relance tout le pipeline de données.
- Si une source ne répond pas pendant la construction, l'image reprend les données déjà présentes dans `src/data/` au lieu d'échouer.
- Pour arrêter le site : `Ctrl+C` dans le terminal.

### Sans Docker

Pour développer sur le projet, **sous macOS ou Linux uniquement**. Il faut `curl`, Python 3.10 ou plus et Node 22.

- **macOS** : `curl` est déjà installé. Python et Node s'installent depuis [python.org](https://www.python.org/downloads/) et [nodejs.org](https://nodejs.org/), ou avec Homebrew (`brew install python node@22`).
- **Windows** : utilisez Docker (ci-dessus). Les scripts attendent un environnement Python dans `.venv/bin/`, alors que Windows le crée dans `.venv/Scripts/` : ce mode n'y fonctionne pas pour l'instant.

```bash
bash install-local.sh      # une seule fois : environnement Python et dépendances du site
bash bin/run-local.sh      # à chaque lancement : met les données à jour, puis ouvre le site
```

Les simulations restent dans le navigateur (localStorage) et les liens de partage contiennent tous les réglages.

## Architecture

```
Sources ouvertes ──▶ EXTRACTION ──▶ donnees/brutes ──▶ CHARGEMENT ──▶ nettoyees.db
 (API et fichiers)      curl           fichiers           Python          SQLite
                                                                            │
 Site Next.js ◀── src/data/*.json ◀── EXPOSITION ◀── transformees.db ◀── TRANSFORMATION
                       JSON           Python            SQLite            Python et SQL
```

`pipeline/bin/run.sh` enchaîne les quatre modules et ne calcule rien. Chaque module a son propre `bin/run.sh`, et chaque programme une seule tâche.

| Module | Rôle | Ne fait jamais |
|---|---|---|
| `pipeline/extraction` | Un script `curl` par source | Modifier un fichier reçu |
| `pipeline/chargement` | Formats, accents, valeurs secrètes | Calculer un indicateur |
| `pipeline/transformation` | Un programme par indicateur | Écrire dans la base nettoyée, ouverte en lecture seule |
| `pipeline/exposition` | Dix-neuf contrôles, puis l'export JSON | Publier si un contrôle échoue |

```bash
npm run donnees                                    # réutilise les fichiers de moins de 7 jours
bash pipeline/bin/run.sh --forcer                  # retélécharge tout, environ 1 minute
bash pipeline/bin/run.sh --depuis transformation   # reprend à une étape
bash pipeline/bin/planifier.sh --installer         # chaque lundi à 6 h, via cron
```

Aucune promotion InserSup n'est écrite dans le code : `transformation/promotions.py` prend la plus récente dont tous les salaires de référence sont publiés (la promotion 2023 en décembre 2026, celle qu'utilise le rapport), et le taux d'emploi de la même promotion. Celui de la dernière promotion publiée est gardé à part, en option dans le classement. Quand les salaires suivants sortiront, le prochain passage les prendra seul.

Les fichiers `src/data/*.json` enregistrés dans Git viennent d'un passage plus ancien (promotion 2022). Ils servent de base de secours : `docker build` et `bin/run-local.sh` relancent le pipeline et les remplacent par les données du jour, donc par la promotion 2023.

Si une source tombe en panne, la copie précédente sert et le journal (`pipeline/journaux/`) le signale. Si elle change de format, la publication s'arrête et le site garde ses données. La table `journal` de `nettoyees.db` dit d'où vient chaque donnée et de quand.

Le site lit ces fichiers au moment de sa compilation : en production, relancez `npm run build` (ou `docker build`) après une mise à jour. Sur macOS, cron doit avoir l'accès complet au disque pour lire un projet rangé dans Téléchargements.

Deux services restent interrogés en direct, car ils répondent à une saisie : la recherche de commune (API Adresse) et les offres d'alternance.

Deux variables facultatives, dans `.env.local` :

| Variable | Rôle |
|---|---|
| `LBA_API_KEY` | Active `/api/alternance` (API La bonne alternance). Sans clé, la route répond 501 et les liens directs suffisent. |
| `SITE_URL` | Adresse publique du site, pour les aperçus de partage. |

## Vérifier

```bash
npm run typecheck
npm run lint
npm test                # calculs financiers et placement des diplômes
npm run test:donnees    # nettoyage et indicateurs
```

Ces commandes demandent l'installation sans Docker (`bash install-local.sh`), donc macOS ou Linux. On compte 74 tests pour le site (Vitest) et 35 pour le pipeline (unittest).

## Travail en équipe et intégration continue

**Branches (GitFlow).** `main` contient la version stable, `develop` rassemble les fonctionnalités terminées. Chaque changement est développé sur sa propre branche `feature/…`, puis fusionné dans `develop` par une pull request relue par l'autre membre du binôme. `develop` passe ensuite dans `main` par une autre pull request. Les versions livrées portent une étiquette : `v1.0`, puis `v1.1`.

**Intégration continue.** À chaque push ou pull request sur `main` ou `develop`, GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) lance deux vérifications en parallèle :

- **Site** : installation (`npm ci`), génération des types Next.js, `typecheck`, `lint` et tests Vitest ;
- **Pipeline** : Python 3.13 et tests unittest.

Une pull request dont une vérification échoue se voit tout de suite sur GitHub, avant la fusion.

## Données

| Source | Usage |
|---|---|
| InserSup, à 18 mois | Salaires et emploi par formation, sur la même promotion |
| InserSup, de 12 à 30 mois | Hausse de salaire propre à chaque école |
| Formations du supérieur (Onisep) | Frais de scolarité école par école |
| Génération 2017 (Céreq) et indice des prix (INSEE) | Hausse des années suivantes, hors inflation |
| Base Tous salariés 2024 (INSEE) | Niveau de salaire du département |
| Carte des loyers 2025 | Loyer de la commune |
| Besoins en main-d'œuvre 2026 (France Travail) | Tension du métier |
| Principaux établissements (MESR) | Statut public ou privé |
| geo.api.gouv.fr | Population et position des communes |

Chaque montant affiche son origine : donnée officielle, estimation d'après InserSup, estimation moyenne ou valeur saisie. Un montant officiel corrigé devient une estimation.

## Hypothèses à connaître

L'essentiel en quatre points :

- tous les montants sont comptés hors inflation (2 % par an) ;
- le salaire de sortie vient d'InserSup, la hausse des années suivantes du Céreq ;
- seuls les intérêts du prêt comptent comme une perte, pas le capital ;
- ce sont des médianes passées, pas une prévision pour une personne.

Le détail :

- L'ordre du classement n'est pas celui des chiffres bruts : `transformation/classement.py` ajoute la promotion précédente (comptée pour moitié) et retire une marge d'incertitude liée au nombre de sortants. Même règle pour tous les métiers. Elle annonce l'ordre de la promotion suivante dans 87,2 % des duels de formations, contre 85,1 % avec le dernier salaire seul. Les chiffres affichés restent ceux d'InserSup.
- Le salaire d'une ville reprend la moitié de l'écart entre son département et la France.
- Chaque parcours a sa propre hausse de salaire (`transformation/progressions.py`), hors inflation : une première année mesurée par InserSup, avance de l'école comprise, puis le rythme commun du Céreq.
- L'avance d'une école est réduite selon son effectif. La force de la réduction est choisie par validation croisée entre promotions : elle prévoit 20 % des écarts pour les grandes écoles, 1 % pour les masters, rien pour les licences, qui n'ont donc pas d'avance.
- Une grande école publie un seul salaire, toutes spécialités réunies. Dans le duel, elle prend la spécialité du master d'en face (`transformation/specialites.py`), mesurée à l'intérieur des universités : le salaire devient alors une estimation.
- Si un parcours n'est pas rentable en 10 ans, le calcul continue jusqu'à 25 ans pour dire quand il le serait.
- Aucune source publique ne suit les salaires par école après 30 mois : l'avance est gardée, jamais prolongée.
- Les revenus du Céreq sont relevés à la main dans `extraction/conf/cereq-generation-2017.csv`, faute de fichier à télécharger. La série de prix de l'INSEE s'arrête en décembre 2025. Elle suffit pour les salaires de la promotion 2023, mais pas pour mesurer sa hausse de première année (de 12 à 30 mois) : celle-ci reprend donc les promotions précédentes. Il faudra remplacer la série pour l'ajouter.
- Seuls les intérêts du prêt comptent comme une perte, jamais le capital. Ils sont comptés hors inflation (2 % par an), comme les salaires.
- Le duel se lit à trois niveaux de salaire (quart du bas, médiane, quart du haut), toujours le même pour les deux parcours. Les imprévus touchent aussi les deux.
- Dans le duel, un parcours type placé face à une formation réelle prend la même base de salaire qu'elle : sa région (`transformation/regions.py`), ou la France entière pour une grande école ou une école d'ingénieurs.
- Les frais viennent de l'Onisep (`transformation/frais.py`), qui les publie en texte libre. Un texte ambigu est écarté. Les liens entre écoles et les trois relevés à la main sont dans `transformation/conf/frais-ecoles.json`. Quand le prix dépend des revenus, on prend le milieu de la fourchette.
- Sans salaire publié pour un type d'école privée, le duel ne rend pas de verdict : il donne le salaire à partir duquel elle serait rentable.
- L'alternance suppose un contrat signé, qui couvre au plus les deux dernières années. Certaines formations sont sous contrat dès la première : ajustez les frais. La probabilité d'en trouver un n'est pas modélisée.
- Le salaire infirmier est une estimation : ce diplôme est absent d'InserSup.
- Les établissements absents du fichier ministériel ont été classés public ou privé à la main.

La page `/methode` présente tout cela aux utilisateurs.

## Où est quoi

- `Dockerfile` : construction en trois étapes (données, site, image finale sans droits d'administrateur)
- `install-local.sh`, `bin/run-local.sh` : installation et lancement sans Docker
- `pipeline/` : les quatre modules (`extraction`, `chargement`, `transformation`, `exposition`), leurs scripts dans `bin/`, les journaux dans `journaux/`
- `pipeline/tests/` : tests du pipeline ; les tests du site sont à côté du code (`src/lib/*.test.ts`)
- `.github/workflows/ci.yml` : intégration continue
- `src/data/` : les indicateurs exportés en JSON, lus par le site
- `src/lib/finance.ts` : calcul mensuel, bascule, seuils, imprévus
- `src/lib/parcours.ts` : comparaison de diplômes de niveaux différents
- `pipeline/transformation/conf/metiers.json` : le catalogue des 25 métiers
- `src/components/globe/` : la Terre en WebGL (`surface.ts`), la carte et les noms en canvas (`moteur.ts`). La végétation et les fonds marins sont une illustration, peinte par `npm run build:texture`
- `src/components/duel/SceneDuel.tsx` : l'écran partagé dont la barre est la ligne du temps
- `src/app/globals.css` : couleurs, ombres et courbes d'animation
- `src/components/ui/Verre.tsx` : le verre liquide. Chrome et Edge réfractent les bords ; Safari et Firefox gardent flou et reflets
