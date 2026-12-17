"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { euros } from "@/lib/format";

/** Nombre qui roule vers sa nouvelle valeur. Le lecteur d'écran ne reçoit que la valeur finale. */
export function Nombre({ valeur, format = euros, className }: { valeur: number; format?: (v: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const affiche = useRef(valeur);
  const reduit = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduit || affiche.current === valeur) {
      affiche.current = valeur;
      el.textContent = format(valeur);
      return;
    }
    const controle = animate(affiche.current, valeur, {
      duration: 0.7, ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => { affiche.current = v; el.textContent = format(v); },
    });
    return () => controle.stop();
  }, [valeur, format, reduit]);

  return (
    <span className={`chiffres ${className ?? ""}`}>
      <span ref={ref} aria-hidden>{format(valeur)}</span>
      <span className="sr-only">{format(valeur)}</span>
    </span>
  );
}
