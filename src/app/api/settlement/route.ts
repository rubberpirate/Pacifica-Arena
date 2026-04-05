import { revalidatePath } from "next/cache";
import { runPredictionSettlement } from "@/lib/markets";

export const dynamic = "force-dynamic";

async function settle() {
  const results = await runPredictionSettlement();

  revalidatePath("/markets");

  for (const result of results) {
    revalidatePath(`/markets/${result.id}`);
  }

  return Response.json({
    resolvedCount: results.length,
    results,
  });
}

export async function GET() {
  try {
    return await settle();
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Settlement run failed.",
      },
      { status: 500 },
    );
  }
}

export async function POST() {
  return GET();
}
