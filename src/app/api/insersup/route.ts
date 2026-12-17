import type { NextRequest } from "next/server";
import exposees from "@/data/formations.json";
import { metierParId } from "@/lib/donnees";
import type { Formation, ReponseFormations } from "@/types";

/** Formations d'un métier, telles que la chaîne de données les a exposées (pipeline/exposition). */
const PAR_METIER = exposees.metiers as unknown as Record<string, Record<"ensemble" | "apprentissage", Formation[]>>;

export async function GET(req: NextRequest) {
  const metier = metierParId(req.nextUrl.searchParams.get("metier"));
  if (!metier) return Response.json({ erreur: "Métier inconnu." }, { status: 400 });
  const regime = req.nextUrl.searchParams.get("regime") === "apprentissage" ? "apprentissage" : "ensemble";
  const reponse: ReponseFormations = { formations: PAR_METIER[metier.id]?.[regime] ?? [], extraitLe: exposees.extraitLe };
  return Response.json(reponse);
}
