import { NextResponse, type NextRequest } from "next/server";

import { resoudreImagePartage } from "@/features/seo/services/image-partage.service";
import { rendreImageOg } from "@/shared/seo/image-og";
import { limiterDebit } from "@/shared/services/limitation-debit/limitation-debit";

interface Contexte {
  params: Promise<{ image: string[] }>;
}

/** GET /og/defaut, /og/rga/commune/<slug>… : image d'aperçu des liens partagés (Open Graph). */
export async function GET(request: NextRequest, { params }: Contexte) {
  const refus = limiterDebit(request, "lecture");
  if (refus) return refus;

  const options = resoudreImagePartage((await params).image);
  if (!options) return NextResponse.json({ error: "Image inconnue" }, { status: 404 });

  return rendreImageOg(options);
}
