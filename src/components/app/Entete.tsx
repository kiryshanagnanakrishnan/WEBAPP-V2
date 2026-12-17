"use client";

import { Bookmark, Command, MapPin, Moon, Sun } from "lucide-react";
import { motion } from "motion/react";
import { useSyncExternalStore } from "react";
import { ressort } from "@/components/ui/mouvement";
import { Verre } from "@/components/ui/Verre";
import { simulations } from "@/lib/stockage";
import { useApp, type Vue } from "./etat";
import { Logo } from "./Logo";
import { basculerTheme, theme } from "./theme";

export const ETAPES: { vue: Exclude<Vue, "lieu">; label: string }[] = [
  { vue: "marche", label: "Marché" }, { vue: "duel", label: "Duel" }, { vue: "budget", label: "Budget" },
];

const iconeBouton = "relative isolate grid size-11 place-items-center rounded-full transition-transform duration-[420ms] ease-ressort active:scale-90";

export function Entete({ onTiroir, onPalette }: { onTiroir: () => void; onPalette: () => void }) {
  const { etat, agir } = useApp();
  const mode = useSyncExternalStore(theme.sabonner, theme.lire, theme.lireServeur);
  const nb = useSyncExternalStore(simulations.sabonner, simulations.instantane, simulations.instantaneServeur).length;
  const accueil = etat.vue === "lieu";
  const pret = etat.metier && etat.ville;

  return (
    <header
      className="ecran pointer-events-none fixed inset-x-0 top-0 z-50 *:pointer-events-auto"
    >
      {/* Le contenu se dissout sous les capsules au lieu de buter sur une barre. */}
      {!accueil && <div aria-hidden className="pointer-events-none! absolute inset-x-0 top-0 -z-10 h-24 bg-linear-to-b from-fond via-fond/80 to-transparent" />}
      <div className="pointer-events-none! relative mx-auto flex h-[4.75rem] max-w-[1360px] items-center gap-2 px-4 *:pointer-events-auto sm:px-8">
        <div className="relative isolate flex min-w-0 items-center rounded-full px-1">
          <Verre />
        <button onClick={() => agir({ type: "vue", vue: "lieu" })} aria-label="Bascule, retour à la carte" className="flex min-h-11 items-center gap-2 rounded-full pr-3 pl-2.5">
          <Logo /><span className={`font-titre text-xl font-bold tracking-tight ${accueil ? "" : "max-sm:sr-only"}`}>Bascule</span>
        </button>

        {!accueil && etat.metier && etat.ville && (
          <button
            onClick={() => agir({ type: "vue", vue: "lieu" })} title="Changer de métier ou de ville"
            className="flex min-h-9 min-w-0 items-center gap-2 rounded-full bg-voile px-3.5 mr-1 text-[0.9375rem] transition-colors duration-200 hover:bg-voile-fort"
          >
            <MapPin size={16} aria-hidden className="shrink-0 text-encre-3" />
            <span className="truncate"><b className="font-semibold">{etat.ville.nom}</b><span className="text-encre-3 max-lg:hidden"> · {etat.metier.titre}</span></span>
          </button>
        )}
        </div>

        {!accueil && (
          <nav aria-label="Étapes" className="absolute left-1/2 hidden -translate-x-1/2 md:block">
            <Onglets vue={etat.vue} onVue={(vue) => agir({ type: "vue", vue })} id="etapes-bureau" />
          </nav>
        )}

        <div className="ml-auto flex items-center gap-2.5">
          <button className={`${iconeBouton} max-md:hidden`} onClick={onPalette} aria-label="Ouvrir la recherche rapide (Ctrl ou Cmd + K)" title="Recherche rapide"><Verre /><Command size={19} aria-hidden /></button>
          <button className={iconeBouton} onClick={onTiroir} aria-label={`Mes simulations sauvegardées, ${nb}`}>
            <Verre />
            <Bookmark size={20} aria-hidden />
            {nb > 0 && <motion.span key={nb} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={ressort} className="chiffres absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-action px-1 text-[0.6875rem] leading-none font-bold text-white">{nb}</motion.span>}
          </button>
          <button className={iconeBouton} onClick={(e) => basculerTheme(e.clientX, e.clientY)} aria-label={mode === "sombre" ? "Passer en thème clair" : "Passer en thème sombre"}>
            <Verre />
            {mode === "sombre" ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />}
          </button>
        </div>
      </div>
      {pret && !accueil && <nav aria-label="Étapes" className="fixed inset-x-5 bottom-[max(0.9rem,env(safe-area-inset-bottom))] isolate mx-auto max-w-sm rounded-full md:hidden">
        <Verre flou={10} />
        <Onglets plein vue={etat.vue} onVue={(vue) => agir({ type: "vue", vue })} id="etapes-mobile" />
      </nav>}
    </header>
  );
}

function Onglets({ vue, onVue, id, plein }: { vue: Vue; onVue: (v: Vue) => void; id: string; plein?: boolean }) {
  return (
    <ul className="relative isolate flex rounded-full p-1">
      {!plein && <Verre />}
      {ETAPES.map((e) => {
        const actif = e.vue === vue;
        return (
          <li key={e.vue} className={plein ? "flex-1" : ""}>
            <button aria-current={actif ? "step" : undefined} onClick={() => onVue(e.vue)} className={`relative ${plein ? "min-h-12" : "min-h-10"} w-full rounded-full px-5 font-semibold transition-colors duration-200 ease-vif ${actif ? "text-encre" : "text-encre-2 hover:text-encre"}`}>
              {actif && <motion.span layoutId={id} transition={ressort} className="absolute inset-0 rounded-full bg-voile-fort" />}
              <span className="relative">{e.label}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
