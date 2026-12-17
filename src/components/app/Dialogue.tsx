"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Fenêtre modale native : piège le focus, se ferme avec Échap ou en touchant le fond. */
export function Dialogue({ ouvert, onFermer, label, className, children }: { ouvert: boolean; onFermer: () => void; label: string; className: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (ouvert && !d.open) d.showModal();
    if (!ouvert && d.open) d.close();
  }, [ouvert]);
  return (
    <dialog
      ref={ref} aria-label={label} onClose={onFermer} onClick={(e) => { if (e.target === ref.current) onFermer(); }}
      className={`ecran text-encre backdrop:bg-black/25 dark:backdrop:bg-black/50 ${className}`}
    >
      {ouvert && children}
    </dialog>
  );
}
