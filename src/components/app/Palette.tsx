"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Verre } from "@/components/ui/Verre";
import { METIERS, VILLES } from "@/lib/donnees";
import { normaliser } from "@/lib/format";
import { Dialogue } from "./Dialogue";
import { ETAPES } from "./Entete";
import { useApp } from "./etat";
import { basculerTheme } from "./theme";
import { useActions } from "./useActions";

interface Commande { id: string; titre: string; groupe: string; faire: () => void }

/** Ouverte au clavier des dizaines de fois par jour : aucune animation, elle doit être instantanée. */
export function Palette({ ouvert, onFermer, onTiroir }: { ouvert: boolean; onFermer: () => void; onTiroir: () => void }) {
  return (
    <Dialogue ouvert={ouvert} onFermer={onFermer} label="Recherche rapide" className="mx-auto mt-[12dvh] mb-0 w-[min(38rem,calc(100vw-2rem))] rounded-[1.75rem] bg-transparent p-0 shadow-petite">
      <Contenu onFermer={onFermer} onTiroir={onTiroir} />
    </Dialogue>
  );
}

function Contenu({ onFermer, onTiroir }: { onFermer: () => void; onTiroir: () => void }) {
  const { etat, agir } = useApp();
  const { sauvegarder, partager, partagerImage, telechargerMarkdown } = useActions();
  const [q, setQ] = useState("");
  const [actif, setActif] = useState(0);
  const pret = !!etat.metier && !!etat.ville;

  const commandes = useMemo<Commande[]>(() => [
    ...(pret ? ETAPES.map((e) => ({ id: e.vue, titre: `Aller à ${e.label}`, groupe: "Écrans", faire: () => agir({ type: "vue", vue: e.vue }) })) : []),
    { id: "carte", titre: "Ouvrir la carte", groupe: "Écrans", faire: () => agir({ type: "vue", vue: "lieu" }) },
    ...(pret ? [
      { id: "sauver", titre: "Sauvegarder ce scénario", groupe: "Actions", faire: sauvegarder },
      { id: "lien", titre: "Copier le lien de partage", groupe: "Actions", faire: partager },
      { id: "image", titre: "Créer une image à partager", groupe: "Actions", faire: partagerImage },
      { id: "md", titre: "Exporter en Markdown", groupe: "Actions", faire: telechargerMarkdown },
    ] : []),
    { id: "sims", titre: "Voir mes simulations", groupe: "Actions", faire: onTiroir },
    { id: "theme", titre: "Changer de thème", groupe: "Actions", faire: () => basculerTheme() },
    ...METIERS.map((m) => ({ id: m.id, titre: m.titre, groupe: "Métiers", faire: () => agir({ type: "metier", metier: m }) })),
    ...VILLES.map((v) => ({ id: v.insee, titre: v.nom, groupe: "Villes", faire: () => agir({ type: "ville", ville: v, garderVue: true }) })),
  ], [pret, agir, sauvegarder, partager, partagerImage, telechargerMarkdown, onTiroir]);

  const n = normaliser(q);
  const visibles = commandes.filter((c) => (n ? normaliser(c.titre).includes(n) : c.groupe === "Écrans" || c.groupe === "Actions")).slice(0, 12);
  const lancer = (c?: Commande) => { if (c) { onFermer(); c.faire(); } };

  return (
    <div className="relative isolate rounded-[1.75rem]" onKeyDown={(e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); setActif((i) => Math.min(visibles.length - 1, i + 1)); }
      if (e.key === "ArrowUp") { e.preventDefault(); setActif((i) => Math.max(0, i - 1)); }
      if (e.key === "Enter") { e.preventDefault(); lancer(visibles[actif]); }
    }}>
      <Verre classe="verre-dense" flou={26} />
      <div className="flex items-center gap-3 border-b border-ligne px-5">
        <Search size={18} className="text-encre-3" aria-hidden />
        <input
          autoFocus role="combobox" aria-expanded aria-controls="palette-liste" aria-activedescendant={visibles[actif] ? `cmd-${visibles[actif].id}` : undefined} aria-label="Rechercher un métier, une ville ou une action"
          placeholder="Un métier, une ville, une action…" value={q} onChange={(e) => { setQ(e.target.value); setActif(0); }}
          className="h-14 flex-1 bg-transparent text-lg outline-none placeholder:text-encre-3"
        />
      </div>
      <ul id="palette-liste" role="listbox" aria-label="Résultats" className="max-h-[50dvh] overflow-y-auto p-2">
        {visibles.map((c, i) => (
          <li key={c.id} id={`cmd-${c.id}`} role="option" aria-selected={i === actif} onPointerMove={() => setActif(i)} onClick={() => lancer(c)} className={`flex min-h-11 cursor-pointer items-center justify-between rounded-2xl px-3.5 ${i === actif ? "bg-action text-white" : ""}`}>
            <span className="font-medium">{c.titre}</span><span className={`text-[0.8125rem] ${i === actif ? "" : "text-encre-3"}`}>{c.groupe}</span>
          </li>
        ))}
        {!visibles.length && <li className="px-3 py-4 text-encre-3">Aucun résultat pour « {q} ».</li>}
      </ul>
    </div>
  );
}
