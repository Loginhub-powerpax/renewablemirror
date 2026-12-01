import { NextResponse, type NextRequest } from "next/server";
import { WP_URL } from "@/lib/config";

/** Proxies Contact Form 7 submissions from Elementor pages to WordPress. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ status: "error", message: "Invalid form" }, { status: 400 });

  const form = await req.formData();
  const res = await fetch(`${WP_URL}/wp-json/contact-form-7/v1/contact-forms/${id}/feedback`, {
    method: "POST",
    body: form,
    headers: {
      "User-Agent": "RenewableMirror-NextFrontend/1.0",
      "X-Forwarded-For": req.headers.get("x-forwarded-for") || "",
    },
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({ status: "error", message: "The form service is unavailable." }));
  return NextResponse.json(data, { status: res.ok ? 200 : res.status });
}
