import { NextResponse, type NextRequest } from "next/server";
import { getT } from "@/lib/i18n/server";
import { getViewer } from "@/lib/auth";
import { SITE_URL } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/** Sends a signed-in buyer to the seller's WhatsApp. The database checks consent and limits requests. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const { id } = await params;
  const back = new URL(t.path(`/listing/${encodeURIComponent(id)}`), request.nextUrl.origin);
  if (!(await getViewer())) {
    return NextResponse.redirect(new URL(t.path(`/login?next=${encodeURIComponent(back.pathname)}`), request.nextUrl.origin));
  }
  const supabase = await createClient();
  const [phone, listing] = await Promise.all([
    supabase.rpc("get_seller_whatsapp", { p_listing: id }),
    supabase.from("listings").select("title").eq("id", id).maybeSingle(),
  ]);
  if (!phone.data || !listing.data) return NextResponse.redirect(back);

  const target = new URL(`https://wa.me/${phone.data}`);
  target.searchParams.set("text", t("السلام عليكم، شفت إعلانك «{0}» في لُقطة. هل الغرض متوفر؟\n{1}/listing/{2}", listing.data.title, SITE_URL, id));
  return NextResponse.redirect(target, { headers: { "Cache-Control": "no-store" } });
}
