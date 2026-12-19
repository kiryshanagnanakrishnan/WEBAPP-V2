"use client";

import { motion } from "motion/react";

/** Logo : deux courbes qui se croisent, comme les deux parcours au moment de la bascule. */
export function Logo({ taille = 28 }: { taille?: number }) {
  const trait = { fill: "none", strokeWidth: 4, strokeLinecap: "round" as const };
  return (
    <svg width={taille} height={taille} viewBox="0 0 32 32" aria-hidden>
      <motion.path {...trait} stroke="var(--a)" d="M4 11 C 13 11, 18 20, 28 21" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} />
      <motion.path {...trait} stroke="var(--b)" d="M4 25 C 14 25, 17 8, 28 6" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.22, 1, 0.36, 1] }} />
    </svg>
  );
}
