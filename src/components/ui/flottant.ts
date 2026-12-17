"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

const MARGE = 12;
/** Hauteur réservée aux capsules du haut de page. */
const ENTETE = 76;
/** Sous cette hauteur, une liste s'ouvre de l'autre côté s'il y a plus de place. */
const CONFORT = 160;

/**
 * Affiche un menu ou une bulle au premier plan du navigateur (`popover`) : aucun parent ne peut le rogner
 * ni passer devant. Sa position suit son ancre, du côté où il y a la place, sans jamais sortir de l'écran.
 * L'élément visé doit porter `popover="manual"`.
 */
export function useFlottant<T extends HTMLElement>(ancre: RefObject<HTMLElement | null>, ouvert: boolean, { cote, ecart = 8, hauteur, aligne = "gauche", onPerdu }: {
  /** Côté préféré. */
  cote: "haut" | "bas";
  ecart?: number;
  /** Pour une liste : hauteur maximale. Elle prend alors la largeur de l'ancre et défile si la place manque. */
  hauteur?: number;
  aligne?: "gauche" | "droite";
  /** Appelé quand l'ancre quitte l'écran. */
  onPerdu?: () => void;
}) {
  const ref = useRef<T>(null);
  const perdu = useRef(onPerdu);
  useLayoutEffect(() => { perdu.current = onPerdu; });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!ouvert || !el) return;
    // Navigateur sans `popover` : l'élément reste affichable, simplement sans passer au premier plan.
    el.showPopover?.();
    let image = 0, avant = "";

    const placer = () => {
      const a = ancre.current?.getBoundingClientRect();
      if (!a) return;
      // La zone visible exclut le clavier du téléphone.
      const vue = window.visualViewport;
      const haut = vue?.offsetTop ?? 0, bas = haut + (vue?.height ?? innerHeight), large = document.documentElement.clientWidth;
      if (a.bottom < haut || a.top > bas) perdu.current?.();

      const dessous = bas - a.bottom - ecart - MARGE;
      let dessus = a.top - ecart - haut - ENTETE;
      const l = hauteur ? a.width : el.offsetWidth;
      const voulue = hauteur ? CONFORT : el.offsetHeight;
      // Téléphone couché : une liste lisible vaut mieux que des capsules dégagées.
      if (hauteur && Math.max(dessus, dessous) < CONFORT) dessus += ENTETE - MARGE;
      const versLeBas = cote === "bas" ? dessous >= voulue || dessous >= dessus : dessus < voulue && dessous > dessus;
      const gauche = Math.max(MARGE, Math.min(aligne === "droite" ? a.right - l : a.left, large - MARGE - l));
      const y = versLeBas ? a.bottom + ecart : a.top - ecart;
      const max = hauteur ? Math.max(96, Math.min(hauteur, versLeBas ? dessous : dessus)) : 0;

      const apres = [gauche, y, versLeBas, l, max].join();
      if (apres === avant) return;
      avant = apres;
      Object.assign(el.style, { left: `${gauche}px`, top: `${y}px`, translate: versLeBas ? "none" : "0 -100%" });
      if (hauteur) Object.assign(el.style, { width: `${l}px`, maxHeight: `${max}px` });
    };

    // L'ancre bouge avec le défilement, mais aussi avec les animations de son panneau : on la suit image par image.
    const suivre = () => { placer(); image = requestAnimationFrame(suivre); };
    suivre();
    return () => { cancelAnimationFrame(image); if (el.isConnected) el.hidePopover?.(); };
  }, [ouvert, ancre, cote, ecart, hauteur, aligne]);

  return ref;
}
