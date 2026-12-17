import type { Transition } from "motion/react";

/** Une seule famille de mouvement pour toute l'application. */
export const ressort: Transition = { type: "spring", stiffness: 400, damping: 34 };
export const pose: Transition = { type: "spring", stiffness: 200, damping: 26 };
export const vif: Transition = { duration: 0.3, ease: [0.22, 1, 0.36, 1] };

/** Entrée commune : montée de 20 px, décalée selon l'ordre de lecture. */
export const entree = (rang = 0) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { ...pose, delay: Math.min(rang, 6) * 0.07 },
});

/** Les navigateurs refusent la vibration tant que la personne n'a rien touché. */
export const vibrer = (ms = 8) => {
  if (typeof navigator !== "undefined" && "vibrate" in navigator && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms);
};
