"use client";

import { Check, Search } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFlottant } from "./flottant";
import { Verre } from "./Verre";

export interface Option { id: string; titre: string; detail?: string; }

/** Liste déroulante avec recherche, utilisable entièrement au clavier (motif combobox ARIA). */
export function Recherche<T extends Option>({ label, placeholder, options, onSaisie, onChoix, selection, etat, icone }: {
  label: string; placeholder: string; options: T[]; onSaisie: (q: string) => void; onChoix: (o: T) => void;
  selection: string; etat?: ReactNode; icone?: ReactNode;
}) {
  const id = useId();
  const [ouvert, setOuvert] = useState(false);
  const [saisie, setSaisie] = useState<string | null>(null);
  const [actif, setActif] = useState(0);
  const boite = useRef<HTMLDivElement>(null);
  const liste = useRef<HTMLUListElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const menu = useFlottant<HTMLDivElement>(boite, ouvert, { cote: "bas", hauteur: 300 });

  const fermer = () => { setOuvert(false); setSaisie(null); };

  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: PointerEvent) => { if (!boite.current?.contains(e.target as Node)) fermer(); };
    addEventListener("pointerdown", dehors);
    return () => removeEventListener("pointerdown", dehors);
  }, [ouvert]);

  useEffect(() => {
    if (ouvert) liste.current?.children[actif]?.scrollIntoView({ block: "nearest" });
  }, [actif, ouvert]);

  const ouvrir = () => { if (!ouvert) { setOuvert(true); setActif(0); onSaisie(""); } };
  const choisir = (o: T) => { onChoix(o); fermer(); champ.current?.blur(); };

  return (
    <div ref={boite} className="relative">
      <label htmlFor={id} className="mb-1.5 block text-[0.9375rem] font-medium text-encre-2">{label}</label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-encre-3">{icone ?? <Search size={18} aria-hidden />}</span>
        <input
          ref={champ} id={id} role="combobox" aria-expanded={ouvert} aria-controls={`${id}-liste`} aria-autocomplete="list"
          aria-activedescendant={ouvert && options[actif] ? `${id}-${actif}` : undefined}
          autoComplete="off" spellCheck={false} placeholder={placeholder}
          value={saisie ?? selection}
          onFocus={(e) => { ouvrir(); e.target.select(); }}
          onClick={ouvrir}
          onChange={(e) => { setSaisie(e.target.value); setActif(0); setOuvert(true); onSaisie(e.target.value); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); ouvrir(); setActif((i) => Math.min(options.length - 1, i + 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActif((i) => Math.max(0, i - 1)); }
            else if (e.key === "Enter" && ouvert && options[actif]) { e.preventDefault(); choisir(options[actif]); }
            else if (e.key === "Escape") fermer();
            else if (e.key === "Tab") fermer();
          }}
          className="h-14 w-full rounded-2xl bg-carte/80 pr-4 pl-12 text-[1.0625rem] font-medium text-encre shadow-[inset_0_0_0_1px_var(--voile-fort)] transition-shadow duration-200 ease-vif outline-none placeholder:font-normal placeholder:text-encre-3 focus:shadow-[inset_0_0_0_2px_var(--action),0_0_0_4px_color-mix(in_oklab,var(--action)_22%,transparent)]"
        />
      </div>
      {ouvert && (
        <div ref={menu} popover="manual" className="fixed inset-auto isolate m-0 flex h-auto flex-col overflow-hidden rounded-3xl border-0 bg-transparent p-0 text-encre shadow-petite">
          <Verre classe="verre-dense" flou={24} />
          <ul ref={liste} id={`${id}-liste`} role="listbox" aria-label={label} className="min-h-0 flex-initial empty:hidden overflow-y-auto overscroll-contain scroll-pb-5 mask-[linear-gradient(#000_calc(100%-1rem),transparent)] p-1.5 pb-4">
            {options.map((o, i) => (
              <li
                key={o.id} id={`${id}-${i}`} role="option" aria-selected={o.titre === selection}
                onPointerMove={() => setActif(i)}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choisir(o)}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-2xl px-3.5 py-1.5 ${i === actif ? "bg-action text-white *:*:text-white" : ""}`}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{o.titre}</span>
                  {o.detail && <span className="block truncate text-[0.8125rem] text-encre-3">{o.detail}</span>}
                </span>
                {o.titre === selection && <Check size={16} className={`shrink-0 ${i === actif ? "text-white" : "text-action-texte"}`} aria-hidden />}
              </li>
            ))}
          </ul>
          {etat && <div role="status" className="shrink-0 border-t border-ligne px-4 py-3 text-[0.875rem] text-encre-3">{etat}</div>}
        </div>
      )}
    </div>
  );
}
