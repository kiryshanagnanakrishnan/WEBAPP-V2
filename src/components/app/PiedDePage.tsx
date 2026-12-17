import Link from "next/link";

export function PiedDePage() {
  return (
    <footer className="mt-20 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 border-t border-ligne pt-6 text-[0.9375rem] text-encre-3">
      <p className="max-w-[60ch]">Simulation indicative, en euros nets avant impôt. Elle ne remplace pas un conseiller d&apos;orientation.</p>
      <Link href="/methode" target="_blank" className="inline-flex min-h-11 items-center font-semibold text-encre underline decoration-ligne underline-offset-4 transition-colors duration-200 hover:decoration-encre">Méthode et sources</Link>
    </footer>
  );
}
