import { NextResponse, type NextRequest } from "next/server";
import { getViewer } from "@/lib/auth";
import { SITE_URL } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/** Sends a signed-in buyer to the seller's WhatsApp. The database checks consent and limits requests. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const back = new URL(`/listing/${encodeURIComponent(id)}`, request.nextUrl.origin);
  if (!(await getViewer())) {
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(back.pathname)}`, request.nextUrl.origin));
  }
  const supabase = await createClient();
  const [phone, listing] = await Promise.all([
    supabase.rpc("get_seller_whatsapp", { p_listing: id }),
    supabase.from("listings").select("title").eq("id", id).maybeSingle(),
  ]);
  if (!phone.data || !listing.data) return NextResponse.redirect(back);

  const target = new URL(`https://wa.me/${phone.data}`);
  target.searchParams.set("text", `السلام عليكم، شفت إعلانك «${listing.data.title}» في لُقطة. هل الغرض متوفر؟\n${SITE_URL}/listing/${id}`);
  return NextResponse.redirect(target, { headers: { "Cache-Control": "no-store" } });
}
