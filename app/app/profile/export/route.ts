import { requireUser } from "../../../../lib/application/data";
import { personalAccountExport } from "../../../../lib/application/personal-export";

export const dynamic = "force-dynamic";
export async function GET() {
  const { db, user } = await requireUser();
  const { data, error } = await db.rpc("export_my_personal_data");
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (error || !data)
    return Response.json(
      {
        error:
          "Personal data export is unavailable. Please contact hello@actmodo.xyz.",
      },
      { status: 503, headers },
    );
  return Response.json(personalAccountExport(user, data), {
    headers: {
      ...headers,
      "Content-Disposition":
        'attachment; filename="actmodo-personal-data.json"',
    },
  });
}
