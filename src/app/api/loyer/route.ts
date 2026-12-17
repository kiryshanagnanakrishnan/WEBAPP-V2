import type { NextRequest } from "next/server";
import communes from "@/data/loyers-communes.json";
import { departement } from "@/lib/donnees";

const LOYERS = communes as unknown as Record<string, [number, number]>;

/** Loyer au m² d'une commune. Les 35 000 communes restent côté serveur pour ne pas alourdir la page. */
export async function GET(req: NextRequest) {
  const insee = req.nextUrl.searchParams.get("insee") ?? "";
  const dep = req.nextUrl.searchParams.get("departement") ?? "";
  const commune = LOYERS[insee];
  if (commune) return Response.json({ loyer_t1t2: commune[0], loyer_t3: commune[1], source_loyer: "commune" });
  const moyenne = departement(dep);
  if (!moyenne) return Response.json({ erreur: "Département inconnu." }, { status: 404 });
  return Response.json({ loyer_t1t2: moyenne.loyer_t1t2, loyer_t3: moyenne.loyer_t3, source_loyer: "departement" });
}
