import type { NextRequest } from "next/server";

/**
 * Offres d'alternance via l'API officielle (api.apprentissage.beta.gouv.fr).
 * Prêt à l'emploi : ajoutez LBA_API_KEY dans .env.local. Sans clé, la route répond 501
 * et l'interface garde les liens directs vers La bonne alternance.
 */
const API = "https://api.apprentissage.beta.gouv.fr/api/job/v1/search";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const rome = q.get("rome") ?? "";
  const [lat, lon] = [Number(q.get("lat")), Number(q.get("lon"))];
  if (!/^[A-N]\d{4}$/.test(rome) || !Number.isFinite(lat) || !Number.isFinite(lon) || !q.get("lat") || !q.get("lon"))
    return Response.json({ erreur: "Paramètres attendus : rome, lat, lon." }, { status: 400 });

  const cle = process.env.LBA_API_KEY;
  if (!cle) return Response.json({ erreur: "LBA_API_KEY absente de .env.local." }, { status: 501 });

  try {
    const params = new URLSearchParams({ romes: rome, latitude: String(lat), longitude: String(lon), radius: "30" });
    const res = await fetch(`${API}?${params}`, { headers: { Authorization: `Bearer ${cle}` }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`La bonne alternance HTTP ${res.status}`);
    return Response.json(await res.json());
  } catch (erreur) {
    console.error("La bonne alternance indisponible", erreur);
    return Response.json({ erreur: "La bonne alternance ne répond pas pour le moment." }, { status: 502 });
  }
}
