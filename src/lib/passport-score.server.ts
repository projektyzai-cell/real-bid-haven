import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { computePassportScore, normalizeScoreConfig, type ScoreResult } from "@/lib/trust-score";
import { passportFromView, passportScoreInput } from "@/lib/passport-presentation";

export async function loadScoreConfig() {
  const { data, error } = await supabaseAdmin
    .from("trust_score_weights").select("passport_weights").eq("singleton", true).maybeSingle();
  if (error) throw new Error("Nie udało się wczytać wag punktacji.");
  return normalizeScoreConfig(data?.passport_weights);
}

/**
 * Recalculates the score from the database passport view and stores it for an
 * issued passport. Returns null when the profile does not exist.
 */
export async function recomputePassportScore(
  userId: string,
  config?: Awaited<ReturnType<typeof loadScoreConfig>>,
): Promise<{ view: Record<string, unknown>; result: ScoreResult } | null> {
  const { data: view, error } = await supabaseAdmin.rpc("passport_view", { _user_id: userId });
  if (error) throw new Error("Nie udało się wczytać danych paszportu.");
  if (!view || typeof view !== "object" || Array.isArray(view)) return null;
  const record = view as Record<string, unknown>;
  const { weights, params } = config ?? (await loadScoreConfig());
  const result = computePassportScore(passportScoreInput(passportFromView(record)), weights, params);
  if (record["status"] === "approved" && record["serial"] && Number(record["score"]) !== result.total) {
    const { error: saveError } = await supabaseAdmin
      .from("profiles").update({ passport_score: result.total }).eq("id", userId);
    if (saveError) throw new Error("Nie udało się zapisać wyniku paszportu.");
    record["score"] = result.total;
  }
  return { view: record, result };
}
