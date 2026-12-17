import type { Metier, Ville } from "@/types";

/** La bonne alternance : offres d'emploi ou formations, filtrées par code ROME et autour de la ville. */
export function lienAlternance(metier: Metier, ville: Ville, mode: "offres" | "formations"): string {
  const q = new URLSearchParams({
    romes: metier.code_rome, lat: String(ville.lat), lon: String(ville.lon), radius: "30",
    address: ville.nom, job_name: metier.titre,
  });
  if (mode === "formations") q.set("mode", "formations");
  return `https://labonnealternance.apprentissage.beta.gouv.fr/recherche?${q}`;
}

/** Le site écrit ses communes en capitales, sans accent ni trait d'union : "SAINT ETIENNE". */
const nomPostal = (nom: string) => nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[-']/g, " ").toUpperCase();

/**
 * Mon Compte Formation cherche les mots exacts : un intitulé de métier trop précis ne renvoie rien.
 * On cherche donc le domaine quand le titre est trop étroit.
 */
const MOTS_CPF: Record<string, string> = {
  "developpeur-full-stack": "développeur web", "data-analyst": "data", "technicien-cybersecurite": "cybersécurité",
  "webmarketeur": "marketing digital", "chef-produit-marketing": "marketing", "charge-communication": "communication",
  "commercial-b2b": "commercial", "acheteur": "achats", "comptable": "comptabilité", "auditeur-financier": "audit",
  "controleur-de-gestion": "contrôle de gestion", "conseiller-bancaire": "banque", "charge-rh": "ressources humaines",
  juriste: "droit", "ingenieur-genie-civil": "génie civil", "conducteur-de-travaux": "conducteur de travaux",
  "architecte": "architecture", "ingenieur-mecanique": "mécanique", "automaticien": "automatisme",
  "technicien-maintenance": "maintenance industrielle", "charge-qhse": "QHSE", "responsable-logistique": "logistique",
  "infirmiere": "infirmier", "psychologue": "psychologie", "professeur-des-ecoles": "enseignement",
};

/** Mon Compte Formation lit sa recherche dans un paramètre JSON, format relevé sur le site en décembre 2026. */
export function lienCompteFormation(metier: Metier, ville: Ville): string {
  const q = {
    ou: {
      modality: "EN_CENTRE_MIXTE", type: "CP",
      ville: { nom: nomPostal(ville.nom), codePostal: ville.code_postal, codeInsee: ville.insee, coordonnee: { longitude: ville.lon, latitude: ville.lat }, eligibleCpf: true },
    },
    debutPagination: 1, nombreOccurences: 10, contexteFormation: "ACTIVITE_PROFESSIONNELLE", distance: "50", quoi: MOTS_CPF[metier.id] ?? metier.titre.split(",")[0],
  };
  return `https://www.moncompteformation.gouv.fr/espace-prive/html/#/formation/recherche/resultats?q=${encodeURIComponent(JSON.stringify(q))}`;
}
