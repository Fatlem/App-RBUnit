import { NextRequest, NextResponse } from "next/server";
import { getPublicSettings, setSetting } from "@/lib/db";

export async function GET() {
  return NextResponse.json({ settings: await getPublicSettings() });
}

export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      gemini_api_key?: string;
      clear_gemini_key?: boolean;
      gemini_model?: string;
      institution_name?: string;
      default_year?: number;
    };

    if (body.clear_gemini_key) {
      await setSetting("gemini_api_key", "");
    } else if (
      typeof body.gemini_api_key === "string" &&
      body.gemini_api_key.trim().length > 0
    ) {
      await setSetting("gemini_api_key", body.gemini_api_key.trim());
    }

    if (body.gemini_model) {
      await setSetting("gemini_model", body.gemini_model.trim());
    }
    if (body.institution_name) {
      await setSetting("institution_name", body.institution_name.trim());
    }
    if (body.default_year) {
      await setSetting("default_year", String(body.default_year));
    }

    return NextResponse.json({ settings: await getPublicSettings() });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal menyimpan pengaturan",
      },
      { status: 500 }
    );
  }
}
