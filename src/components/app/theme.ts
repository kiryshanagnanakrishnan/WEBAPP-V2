import { flushSync } from "react-dom";

const CLE = "bascule:theme";
const abonnes = new Set<() => void>();

export const theme = {
  sabonner: (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; },
  lire: () => (document.documentElement.dataset.theme === "sombre" ? "sombre" : "clair"),
  lireServeur: () => "clair" as const,
};

/** Le nouveau thème s'ouvre en cercle depuis le point touché, quand le navigateur sait le faire. */
export function basculerTheme(x?: number, y?: number) {
  const appliquer = () => {
    const suivant = theme.lire() === "sombre" ? "clair" : "sombre";
    document.documentElement.dataset.theme = suivant;
    try { localStorage.setItem(CLE, suivant); } catch { /* stockage refusé : le thème vaut pour la visite */ }
    flushSync(() => abonnes.forEach((f) => f()));
  };
  const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reduit || x === undefined || y === undefined) return appliquer();
  const rayon = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(appliquer).ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${rayon}px at ${x}px ${y}px)`] },
      { duration: 550, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
    );
  }).catch(() => { /* transition interrompue : le thème est déjà appliqué */ });
}
