"use client";

import { BadgeCheck, CircleDashed, PencilLine } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useFlottant } from "./flottant";
import { Verre } from "./Verre";

const SOURCES = {
  insersup: { Icone: BadgeCheck, label: "Donnée officielle InserSup", court: "InserSup", classe: "bg-ok-doux text-ok" },
  officiel: { Icone: BadgeCheck, label: "Donnée officielle", court: "Officiel", classe: "bg-ok-doux text-ok" },
  publie: { Icone: BadgeCheck, label: "Tarif publié", court: "Publié", classe: "bg-ok-doux text-ok" },
  ajuste: { Icone: CircleDashed, label: "Estimation d'après InserSup", court: "Estimation", classe: "bg-note text-encre" },
  estimation: { Icone: CircleDashed, label: "Estimation moyenne", court: "Estimation", classe: "bg-note text-encre" },
  manuel: { Icone: PencilLine, label: "Valeur que vous avez saisie", court: "Votre valeur", classe: "bg-creux text-encre-2" },
} as const;

/** Une seule bulle ouverte à la fois. */
let fermerOuverte: (() => void) | null = null;

/** Distingue partout la donnée publiée de ce que nous estimons. Le détail s'ouvre au survol, au focus ou au toucher. */
export function BadgeSource({ source, detail, court, cote = "gauche" }: {
  source: keyof typeof SOURCES; detail?: string; court?: boolean; cote?: "gauche" | "droite";
}) {
  const id = useId();
  const [ouvert, setOuvert] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  const fermer = useCallback(() => setOuvert(false), []);
  const bulle = useFlottant<HTMLSpanElement>(bouton, ouvert, { cote: "haut", ecart: 4, aligne: cote, onPerdu: fermer });

  useEffect(() => {
    if (!ouvert) return;
    if (fermerOuverte !== fermer) fermerOuverte?.();
    fermerOuverte = fermer;
    // Sur téléphone, toucher ailleurs ne retire pas toujours le focus.
    const dehors = (e: PointerEvent) => { if (!bouton.current?.contains(e.target as Node)) fermer(); };
    const touche = (e: KeyboardEvent) => { if (e.key === "Escape") fermer(); };
    addEventListener("pointerdown", dehors);
    addEventListener("keydown", touche);
    return () => {
      removeEventListener("pointerdown", dehors);
      removeEventListener("keydown", touche);
      if (fermerOuverte === fermer) fermerOuverte = null;
    };
  }, [ouvert, fermer]);

  const s = SOURCES[source];
  const contenu = (
    <>
      <s.Icone size={14} strokeWidth={2.25} aria-hidden />
      {court ? s.court : s.label}
    </>
  );
  const classe = `inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.8125rem] font-medium ${s.classe}`;
  if (!detail) return <span className={classe}>{contenu}</span>;
  return (
    <span className="inline-flex">
      <button
        ref={bouton} type="button" aria-describedby={id} className="-my-1.5 cursor-help rounded-full py-1.5"
        onClick={() => setOuvert(true)} onFocus={() => setOuvert(true)} onBlur={fermer}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") setOuvert(true); }}
        onPointerLeave={(e) => { if (e.pointerType === "mouse") fermer(); }}
      >
        <span className={classe}>{contenu}</span>
      </button>
      <span
        ref={bulle} popover="manual" role="tooltip" id={id}
        className="pointer-events-none fixed inset-auto isolate m-0 w-64 max-w-[calc(100vw-1.5rem)] overflow-visible rounded-2xl border-0 bg-transparent p-3.5 text-left text-[0.8125rem] leading-snug font-normal text-encre transition-opacity duration-200 ease-vif starting:opacity-0"
      >
        <Verre classe="verre-dense" />
        {detail}
      </span>
    </span>
  );
}
