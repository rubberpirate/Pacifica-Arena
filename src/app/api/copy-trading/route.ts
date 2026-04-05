import { revalidatePath } from "next/cache";
import { runCopyTradingCycle } from "@/lib/copy-trading";

export const dynamic = "force-dynamic";

async function run() {
  const results = await runCopyTradingCycle();

  revalidatePath("/leaderboard");
  revalidatePath("/portfolio");

  return Response.json({
    copiedCount: results.filter((result) => result.status === "executed").length,
    results,
  });
}

export async function GET() {
  try {
    return await run();
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Copy-trading poll failed.",
      },
      { status: 500 },
    );
  }
}

export async function POST() {
  return GET();
}
