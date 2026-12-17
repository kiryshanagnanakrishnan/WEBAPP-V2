"use client";

import { AnimatePresence, motion } from "motion/react";
import { createPortal } from "react-dom";
import { createContext, use, useCallback, useRef, useState, type ReactNode } from "react";
import { ressort } from "@/components/ui/mouvement";
import { Verre } from "@/components/ui/Verre";

interface Avis { id: number; texte: string; action?: { label: string; faire: () => void } }

const Ctx = createContext<(texte: string, action?: Avis["action"]) => void>(() => {});
export const useAvis = () => use(Ctx);

/** Message bref en bas d'écran. Se balaie du doigt, s'efface seul après 5 s. */
export function FournisseurAvis({ children }: { children: ReactNode }) {
  const [avis, setAvis] = useState<Avis | null>(null);
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  const compteur = useRef(0);

  // Une fenêtre modale rend le reste de la page inerte : le message s'affiche alors dedans, sinon « Annuler » serait inaccessible.
  const [hote, setHote] = useState<Element | null>(null);

  const annoncer = useCallback((texte: string, action?: Avis["action"]) => {
    clearTimeout(minuterie.current);
    const fenetre = document.querySelector("dialog[open]");
    fenetre?.addEventListener("close", () => setHote(document.body), { once: true });
    setHote(fenetre ?? document.body);
    setAvis({ id: ++compteur.current, texte, action });
    minuterie.current = setTimeout(() => setAvis(null), 5000);
  }, []);

  return (
    <Ctx value={annoncer}>
      {children}
      {hote && createPortal(<div role="status" aria-live="polite" className="ecran pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[70] flex justify-center px-4 md:bottom-6">
        <AnimatePresence mode="popLayout">
          {avis && (
            <motion.div
              key={avis.id} initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={ressort} drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.1, bottom: 0.7 }}
              onDragEnd={(_, i) => { if (i.offset.y > 30 || i.velocity.y > 300) setAvis(null); }}
              className="pointer-events-auto relative isolate flex max-w-md items-center gap-3 rounded-full py-2 pr-2 pl-5 text-[0.9375rem] font-medium"
            >
              <Verre classe="verre-dense" />
              <span className={`py-1.5 ${avis.action ? "" : "pr-3"}`}>{avis.texte}</span>
              {avis.action && (
                <button className="bouton bouton-eclat min-h-10 px-4" onClick={() => { avis.action!.faire(); setAvis(null); }}>{avis.action.label}</button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>, hote)}
    </Ctx>
  );
}
