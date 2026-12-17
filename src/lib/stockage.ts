import type { Simulation } from "@/types";

const CLE = "bascule:simulations";
const MAX = 20;
const abonnes = new Set<() => void>();
const VIDE: Simulation[] = [];
let memoire: Simulation[] | null = null;

const valide = (s: unknown): s is Simulation => {
  const x = s as Partial<Simulation> | null;
  return !!x && typeof x.id === "string" && typeof x.metierId === "string" && !!x.ville?.insee && !!x.a?.pret && !!x.b?.pret && !!x.budget;
};

function lire(): Simulation[] {
  if (memoire) return memoire;
  try {
    const brut: unknown = JSON.parse(localStorage.getItem(CLE) ?? "[]");
    memoire = Array.isArray(brut) ? brut.filter(valide) : [];
  } catch {
    memoire = [];
  }
  return memoire;
}

/** Renvoie false si le navigateur refuse l'écriture (navigation privée, quota). */
function ecrire(liste: Simulation[]): boolean {
  memoire = liste;
  abonnes.forEach((f) => f());
  try {
    localStorage.setItem(CLE, JSON.stringify(liste));
    return true;
  } catch {
    return false;
  }
}

/** Compatible avec useSyncExternalStore. */
export const simulations = {
  sabonner(f: () => void) {
    const autreOnglet = (e: StorageEvent) => {
      if (e.key === CLE) { memoire = null; f(); }
    };
    abonnes.add(f);
    addEventListener("storage", autreOnglet);
    return () => { abonnes.delete(f); removeEventListener("storage", autreOnglet); };
  },
  instantane: lire,
  instantaneServeur: () => VIDE,
  ajouter: (s: Simulation) => ecrire([s, ...lire()].slice(0, MAX)),
  supprimer: (id: string) => ecrire(lire().filter((s) => s.id !== id)),
  restaurer: (s: Simulation) => ecrire([s, ...lire()].slice(0, MAX)),
};
