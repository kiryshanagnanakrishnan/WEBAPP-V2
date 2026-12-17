"use client";

import { ArrowUpRight, Bookmark, Check, FileDown, ImageDown, Link2, Printer } from "lucide-react";
import { useState } from "react";
import { useApp } from "@/components/app/etat";
import { useActions } from "@/components/app/useActions";
import { lienAlternance, lienCompteFormation } from "@/lib/liens";
import { vibrer } from "@/components/ui/mouvement";
import { enPhrase, deVille } from "@/lib/format";

export function PassageAction({ etapes }: { etapes: string[] }) {
  const { etat } = useApp();
  const { sauvegarder, partager, partagerImage, telechargerMarkdown } = useActions();
  const [faites, setFaites] = useState<string[]>([]);
  const { metier, ville } = etat;
  if (!metier || !ville) return null;
  const liens = [
    { href: lienAlternance(metier, ville, "offres"), titre: "Offres en alternance", detail: `La bonne alternance, ${enPhrase(metier.titre)}, 30 km` },
    { href: lienAlternance(metier, ville, "formations"), titre: "Formations en alternance", detail: `La bonne alternance, autour de ${ville.nom}` },
    { href: lienCompteFormation(metier, ville), titre: "Formations finançables", detail: "Mon Compte Formation, selon vos droits" },
  ];
  return (
    <section className="mt-16" aria-labelledby="titre-action">
      <h2 id="titre-action" className="text-3xl">Passez à l&apos;action {deVille(ville.nom)}</h2>
      <div className="mt-6 grid gap-x-12 gap-y-10 lg:grid-cols-2">
        <div>
          <h3 className="text-xl">Votre feuille de route</h3>
          <ol className="mt-3">
            {etapes.map((e) => {
              const ok = faites.includes(e);
              return (
                <li key={e} className="border-b border-ligne">
                  <label className="relative flex cursor-pointer gap-3.5 py-3.5 has-focus-visible:outline-2 has-focus-visible:outline-a">
                    <input type="checkbox" className="sr-only" checked={ok} onChange={() => { vibrer(); setFaites((f) => (ok ? f.filter((x) => x !== e) : [...f, e])); }} />
                    <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors duration-200 ${ok ? "border-action bg-action text-white" : "border-encre-3"}`}>{ok && <Check size={13} strokeWidth={4} aria-hidden />}</span>
                    <span className={`transition-opacity duration-200 ${ok ? "line-through opacity-55" : ""}`}>{e}</span>
                  </label>
                </li>
              );
            })}
          </ol>
        </div>
        <div>
          <h3 className="text-xl">Recherches déjà filtrées</h3>
          <ul className="mt-3">
            {liens.map((l) => (
              <li key={l.href} className="border-b border-ligne">
                <a href={l.href} target="_blank" rel="noopener noreferrer" className="group flex items-center justify-between gap-4 py-3.5">
                  <span><span className="block font-semibold underline-offset-4 group-hover:underline">{l.titre}</span><span className="block text-[0.875rem] text-encre-3">{l.detail}</span></span>
                  <ArrowUpRight size={20} aria-hidden className="shrink-0 text-encre-3 transition-transform duration-200 ease-vif group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-encre" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        <button className="bouton bouton-plein max-sm:w-full" onClick={sauvegarder}><Bookmark size={17} aria-hidden /> Sauvegarder ce scénario</button>
        <button className="bouton max-sm:flex-1" onClick={partager}><Link2 size={17} aria-hidden /> Copier le lien</button>
        <button className="bouton max-sm:flex-1" onClick={partagerImage}><ImageDown size={17} aria-hidden /> Image</button>
        <button className="bouton max-sm:flex-1" onClick={() => print()}><Printer size={17} aria-hidden /> Imprimer</button>
        <button className="bouton max-sm:flex-1" onClick={telechargerMarkdown}><FileDown size={17} aria-hidden /> Markdown</button>
      </div>
    </section>
  );
}
