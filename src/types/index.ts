export type Secteur = "public" | "prive" | "inconnu";
export type Csp = "cadres" | "intermediaires";

export interface ParcoursType {
  intitule: string;
  duree: number;
  /** €/an */
  frais: number;
  /** € net/mois pendant les études (alternance) */
  remuneration?: number;
  /** Nombre d'écoles dont les frais sont la médiane. Absent : ordre de grandeur choisi par nous. */
  ecoles?: number;
}

export interface Metier {
  id: string;
  titre: string;
  categorie: string;
  code_rome: string;
  note?: string;
  csp: Csp;
  /** Grille nationale de la fonction publique : pas d'ajustement au département. */
  salaire_national?: boolean;
  salaire_debutant_net_fallback: number;
  salaire_q1: number | null;
  salaire_q3: number | null;
  taux_emploi: number | null;
  source_salaire: "insersup" | "estimation";
  diplome_reference: string | null;
  /** Le même intitulé, en minuscules et accentué */
  diplome_lisible: string | null;
  type_reference: string | null;
  /** 1 (détendu) à 5 (très tendu), au niveau national */
  tension_marche: 1 | 2 | 3 | 4 | 5;
  mots_cles_insersup: {
    libelles: string[];
    specialites_ingenieur: string[];
    ecoles_de_commerce: boolean;
  };
  competences_cles: string[];
  parcours_types: { public: ParcoursType; alternance: ParcoursType; prive: ParcoursType };
}

export interface Ville {
  insee: string;
  nom: string;
  departement: string;
  code_postal: string;
  lon: number;
  lat: number;
  population?: number;
  /** € par m², charges comprises */
  loyer_t1t2: number | null;
  loyer_t3: number | null;
  /** "departement" quand la commune n'a pas d'indicateur propre */
  source_loyer?: "commune" | "departement";
}

export interface Departement {
  nom: string;
  /** Même orthographe que le champ reg_nom d'InserSup */
  region: string;
  loyer_t1t2: number | null;
  loyer_t3: number | null;
  indice_cadres: number | null;
  indice_intermediaires: number | null;
}

/** Tarif publié d'une formation (pipeline/transformation/frais.py). */
export interface Frais {
  /** Prix des dernières années d'études, de la plus ancienne à celle du diplôme. */
  annees: number[];
  /** Prix annuel le plus bas et le plus haut quand il suit les revenus de la famille : `annees` en est alors le milieu. */
  bornes?: [number, number];
  rentree: number;
  /** "ecole" : médiane de l'établissement, le prix du diplôme n'étant pas publié. "national" : tarif des écoles d'ingénieurs publiques. */
  portee: "formation" | "ecole" | "national";
  source: string;
}

/** Une formation InserSup, après nettoyage et dédoublonnage. */
export interface Formation {
  id: string;
  etablissement: string;
  diplome: string;
  typeDiplome: string;
  region: string;
  secteur: Secteur;
  /** % de sortants en emploi salarié en France à 18 mois, pour la même promotion que le salaire */
  tauxEmploi: number | null;
  salaireQ1: number | null;
  salaireMedian: number | null;
  salaireQ3: number | null;
  sortants: number | null;
  /** Salaire médian de la promotion précédente, quand il est publié. */
  salairePrecedent: number | null;
  /** Promotion du salaire, vide s'il n'est pas publié. Deux années : InserSup les a cumulées, faute d'effectif. */
  promosSalaire: string[];
  promosEmploi: string[];
  tauxPrecedent: number | null;
  /** Même taux pour la dernière promotion publiée, dont le salaire n'est pas encore connu. */
  tauxRecent: number | null;
  promosRecent: string[];
  sortantsRecent: number | null;
  tauxRecentPrecedent: number | null;
  /** Servent à l'ordre du classement, jamais à l'affichage (pipeline/transformation/classement.py). */
  noteSalaire: number | null;
  noteEmploi: number | null;
  noteRecent: number | null;
  /** Hausse de salaire de l'école par rapport à celles du même type (0,03 = 3 points), tempérée selon l'effectif. Null si non mesurée. */
  avance: number | null;
  /** La même avant tempérament, et le nombre de sortants mesurés. */
  avanceBrute: number | null;
  avanceSortants: number | null;
  /** Absent : aucun tarif publié, ou tarif national de l'université. */
  frais?: Frais;
  /** Quart du bas, médiane et quart du haut publiés pour l'autre régime : les apprentis, ou tous les diplômés. Absent si non publiés. */
  autreRegime?: [number | null, number, number | null];
}

/** Hausse du salaire après le diplôme, hors inflation. */
export interface Evolution {
  /** Première année, avance de l'école comprise (0,05 = 5 %). */
  premiere: number;
  /** Chaque année suivante. */
  ensuite: number;
  /** Avance mesurée de l'école, null quand le parcours suit la moyenne nationale. */
  avance: number | null;
}

export type RegimeInscription = "ensemble" | "apprentissage";

export interface ReponseFormations {
  formations: Formation[];
  /** Date du téléchargement InserSup par la chaîne de données */
  extraitLe: string;
}

export interface Parcours {
  intitule: string;
  type: "public" | "alternance" | "prive";
  /** années, 1 à 5 */
  duree: number;
  /** Années après le bac validées par le diplôme : 3 pour une licence, 5 pour un master. */
  niveau?: number;
  fraisAnnuels: number;
  remuneration: number;
  pret: { montant: number; taux: number; dureeAnnees: number };
  salaireSortie: number;
  /** "ajuste" : médiane InserSup corrigée du niveau de salaire du département, donc une estimation. */
  sourceSalaire: "insersup" | "ajuste" | "estimation" | "manuel";
  /** Spécialité d'un master, ou celle prêtée à une grande école pour comparer le même métier. Null : toutes. */
  specialite?: string | null;
  /** Présent quand le parcours est une formation réelle du classement, et pas un parcours type. */
  formation?: {
    /** Région dont les salaires marquent ceux de ses diplômés. Null pour une grande école ou une école d'ingénieurs : ils partent partout en France. */
    region: string | null;
    frais?: Frais;
    /** Salaires du quart du bas et du quart du haut rapportés à la médiane (0,9 = 10 % de moins). Publiés par InserSup. */
    quarts?: [number, number];
    /** Salaire médian et quarts de ses seuls apprentis, quand InserSup les publie. */
    apprentis?: { salaire: number; quarts?: [number, number] };
  };
  /** Présent en alternance : le même parcours sans contrat, rendu tel quel quand on retire l'alternance. */
  horsAlternance?: Parcours;
  /** Grande école : salaire toutes spécialités réunies, publié ou médian pour l'école type. */
  salaireEcole?: number;
  /** Absente des anciennes sauvegardes : la moyenne nationale s'applique. */
  evolution?: Evolution;
  /** Valeurs de départ, pour annuler les réglages. Absentes des anciennes sauvegardes. */
  origine?: Chiffres;
}

export type Chiffres = Pick<Parcours, "duree" | "fraisAnnuels" | "remuneration" | "pret" | "salaireSortie" | "sourceSalaire" | "evolution" | "specialite">;

export type TailleLogement = "studio" | "t2" | "t3";

export interface Budget {
  logement: TailleLogement;
  energie: number;
  transport: number;
  assurances: number;
}

export interface Simulation {
  id: string;
  creeLe: string;
  metierId: string;
  ville: Ville;
  a: Parcours;
  b: Parcours;
  budget: Budget;
  competences: number[];
}
