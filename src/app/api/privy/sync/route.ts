import { createSupabaseServerClient, hasSupabaseServerEnv } from "@/lib/supabase";

type SyncUserRequest = {
  privyId?: string;
  walletAddress?: string;
  username?: string | null;
  avatar?: string | null;
};

export async function POST(request: Request) {
  const body = (await request.json()) as SyncUserRequest;

  if (!body.privyId || !body.walletAddress) {
    return Response.json(
      { error: "privyId and walletAddress are required." },
      { status: 400 },
    );
  }

  if (!hasSupabaseServerEnv()) {
    return Response.json(
      {
        error:
          "Supabase server credentials are missing. Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY.",
      },
      { status: 503 },
    );
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("users")
    .upsert(
      {
        privy_id: body.privyId,
        wallet_address: body.walletAddress,
        username: body.username ?? null,
        avatar: body.avatar ?? null,
      },
      { onConflict: "privy_id" },
    )
    .select()
    .single();

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({ user: data });
}
