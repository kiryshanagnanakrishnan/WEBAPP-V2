/** Espaces insécables partout : un nombre ne se sépare jamais de son unité en fin de ligne. */
const entier = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 0 });

export const euros = (v: number) => `${entier.format(Math.round(v) || 0)}\u00a0€`;
export const eurosSignes = (v: number) => (Math.round(v) > 0 ? `+${euros(v)}` : euros(v));
export const eurosCompacts = (v: number) => `${compact.format(v)}\u00a0€`;
export const nombre = (v: number) => entier.format(v);
export const pourcent = (v: number) => `${entier.format(v)}\u00a0%`;
/** 0,021 → "+2,1 %" */
export const taux = (v: number) => `${(v * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1, signDisplay: "exceptZero" })}\u00a0%`;

/** 75 → "6 ans et 3 mois" */
export function duree(mois: number): string {
  const m = Math.abs(Math.round(mois));
  const ans = Math.floor(m / 12);
  const reste = m % 12;
  const a = ans ? `${ans}\u00a0an${ans > 1 ? "s" : ""}` : "";
  const r = reste ? `${reste}\u00a0mois` : "";
  return a && r ? `${a} et ${r}` : a || r || "0\u00a0mois";
}

export const deVille = (nom: string) =>
  /^Le /.test(nom) ? `au ${nom.slice(3)}` : /^Les /.test(nom) ? `aux ${nom.slice(4)}` : `à ${nom}`;

export const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Recherche insensible aux accents et à la casse. */
export const normaliser = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[-']/g, " ").trim();

/** Met l'initiale en minuscule, sauf pour un sigle ou un nom comme « JavaScript ». */
export const enPhrase = (s: string) => (/^\S+[A-Z]/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
