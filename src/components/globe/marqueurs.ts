import { BUDGET_DEFAUT, resteAVivre } from "@/lib/budget";
import { VILLES, salaireLocal } from "@/lib/donnees";
import type { Budget, Metier } from "@/types";
import type { Marqueur } from "./moteur";

/** Reste à vivre du métier dans chaque grande ville : la carte aide déjà à choisir. */
export function villesPour(metier: Metier | null, budget: Budget = BUDGET_DEFAUT) {
  const lignes = VILLES.map((ville) => ({
    ville,
    reste: metier ? (resteAVivre(salaireLocal(metier, ville.departement).montant, ville, budget)?.reste ?? null) : null,
  }));
  const valeurs = lignes.flatMap((l) => (l.reste === null ? [] : [l.reste]));
  const min = Math.min(...valeurs);
  const max = Math.max(...valeurs);
  const marqueurs: Marqueur[] = lignes.map(({ ville, reste }) => ({
    id: ville.insee, nom: ville.nom, lon: ville.lon, lat: ville.lat,
    valeur: reste === null || max === min ? 0.6 : (reste - min) / (max - min),
    rayon: 5 + Math.sqrt((ville.population ?? 1e5) / 1e6) * 4.5,
    // La petite couronne se superpose à Paris : ces villes ne s'étiquettent qu'au survol.
    etiquette: !["92", "93", "94", "95"].includes(ville.departement) && ville.nom !== "Villeurbanne",
  }));
  return { marqueurs, resteParVille: new Map(lignes.map((l) => [l.ville.insee, l.reste])), min, max };
}
