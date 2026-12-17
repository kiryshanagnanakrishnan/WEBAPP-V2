"use client";

import { Briefcase, MapPin } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Recherche } from "@/components/ui/Recherche";
import { METIERS, VILLES } from "@/lib/donnees";
import { normaliser } from "@/lib/format";
import { chercherCommunes, completer, type CommuneTrouvee } from "@/lib/villes";
import type { Metier, Ville } from "@/types";

export function SelecteurMetier({ metier, onChoix }: { metier: Metier | null; onChoix: (m: Metier) => void }) {
  const [q, setQ] = useState("");
  const options = useMemo(() => {
    const n = normaliser(q);
    return METIERS.filter((m) => !n || normaliser(`${m.titre} ${m.categorie}`).includes(n))
      .map((m) => ({ id: m.id, titre: m.titre, detail: m.categorie, metier: m }));
  }, [q]);
  return (
    <Recherche
      label="Votre futur métier" placeholder="Développeur, infirmière, juriste…" icone={<Briefcase size={18} aria-hidden />}
      selection={metier?.titre ?? ""} options={options} onSaisie={setQ} onChoix={(o) => onChoix(o.metier)}
      etat={options.length ? null : "Aucun des 25 métiers ne correspond. Essayez un mot plus court."}
    />
  );
}

const suggestions: CommuneTrouvee[] = VILLES.slice(0, 12);

export function SelecteurVille({ ville, onChoix }: { ville: Ville | null; onChoix: (v: Ville) => void }) {
  const [q, setQ] = useState("");
  const [trouvees, setTrouvees] = useState<CommuneTrouvee[]>(suggestions);
  const [etat, setEtat] = useState<"repos" | "cherche" | "erreur">("repos");

  useEffect(() => {
    const abandon = new AbortController();
    const minuterie = setTimeout(async () => {
      // L'API Adresse exige au moins 3 caractères.
      if (q.trim().length < 3) {
        const n = normaliser(q);
        setTrouvees(n ? VILLES.filter((v) => normaliser(v.nom).startsWith(n)) : suggestions);
        setEtat("repos");
        return;
      }
      setEtat("cherche");
      try {
        setTrouvees(await chercherCommunes(q.trim(), abandon.signal));
        setEtat("repos");
      } catch {
        if (abandon.signal.aborted) return;
        // Service indisponible : les 40 grandes villes restent utilisables.
        setTrouvees(VILLES.filter((v) => normaliser(v.nom).includes(normaliser(q))));
        setEtat("erreur");
      }
    }, q.trim().length < 3 ? 0 : 180);
    return () => { clearTimeout(minuterie); abandon.abort(); };
  }, [q]);

  const choisir = async (c: CommuneTrouvee) => {
    try { onChoix(await completer(c)); } catch { setEtat("erreur"); }
  };

  const message =
    etat === "erreur" ? "La recherche d'adresse ne répond pas. Les 40 plus grandes villes restent disponibles."
    : etat === "cherche" && !trouvees.length ? "Recherche en cours…"
    : !trouvees.length ? "Aucune commune trouvée. Vérifiez l'orthographe." : null;

  return (
    <Recherche
      label="Votre ville" placeholder="Lyon, Rennes, votre commune…" icone={<MapPin size={18} aria-hidden />}
      selection={ville?.nom ?? ""} onSaisie={setQ} etat={message}
      options={trouvees.map((c) => ({ id: c.insee, titre: c.nom, detail: c.code_postal, commune: c }))}
      onChoix={(o) => choisir(o.commune)}
    />
  );
}
