import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { loadScoreConfig, recomputePassportScore } from "@/lib/passport-score.server";
import { normalizeScoreConfig, scoreConfigErrors } from "@/lib/trust-score";

async function assertAdmin(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", ctx.userId)
    .in("role", ["admin", "passport_verifier"] as any);
  if (error || !data || data.length === 0) throw new Error("Forbidden: admin only");
}

async function assertSuperAdmin(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase
    .from("user_roles").select("role").eq("user_id", ctx.userId).eq("role", "admin");
  if (error || !data || data.length === 0) throw new Error("Forbidden: admin only");
}

export const listPassportApplications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select("id, display_name, passport_application_status, passport_application_submitted_at, passport_generated_at, passport_serial, passport_score, home_city, passport_city, monthly_income_net, employment_type")
      .in("passport_application_status", ["submitted", "approved"])
      .limit(1000)
      .order("passport_application_submitted_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

/** Everything the audit view shows: profile, system history and the point breakdown. */
export const getPassportAudit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const config = await loadScoreConfig();
    const scored = await recomputePassportScore(data.userId, config);
    if (!scored) throw new Error("Nie znaleziono profilu.");
    const { data: profile } = await supabaseAdmin.from("profiles")
      .select("id,display_name,first_name,last_name,linkedin_url,social_facebook_url,instagram_username,instagram_account_created_at,linkedin_review_status,facebook_review_status,instagram_review_status,passport_admin_notes,passport_count")
      .eq("id", data.userId).maybeSingle();
    const { data: history } = await supabaseAdmin.from("lease_history_entries")
      .select("id,city,date_from,date_to,property_kind,references_available")
      .eq("user_id", data.userId).order("date_from", { ascending: false });
    return {
      profile,
      history: history ?? [],
      // JSON round-trip: the view is plain data, typed loosely by the database client.
      view: JSON.parse(JSON.stringify(scored.view)) as Record<string, any>,
      result: scored.result,
      params: config.params,
    };
  });

export const saveAdminNotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid(), notes: z.string().max(2000) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("profiles")
      .update({ passport_admin_notes: data.notes }).eq("id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// -------- Social media verification queue --------

const SOCIAL_COLUMNS = {
  linkedin: { status: "linkedin_review_status", verified: "passport_linkedin_verified" },
  instagram: { status: "instagram_review_status", verified: "passport_instagram_verified" },
  facebook: { status: "facebook_review_status", verified: "passport_facebook_verified" },
} as const;

export const listSocialQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("profiles")
      .select("id,display_name,first_name,last_name,passport_serial,linkedin_url,social_facebook_url,instagram_username,instagram_account_created_at,linkedin_review_status,facebook_review_status,instagram_review_status,passport_application_submitted_at")
      .or("linkedin_review_status.eq.pending,facebook_review_status.eq.pending,instagram_review_status.eq.pending")
      .order("passport_application_submitted_at", { ascending: true })
      .limit(200);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const decideSocialProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    userId: z.string().uuid(),
    channel: z.enum(["linkedin", "instagram", "facebook"]),
    approve: z.boolean(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: cur } = await supabaseAdmin.from("profiles")
      .select("linkedin_url,social_facebook_url,instagram_username,passport_linkedin_verified,passport_instagram_verified,passport_facebook_verified")
      .eq("id", data.userId).maybeSingle();
    if (!cur) throw new Error("Nie znaleziono profilu.");
    const handle = { linkedin: cur.linkedin_url, instagram: cur.instagram_username, facebook: cur.social_facebook_url }[data.channel];
    if (!handle?.trim()) throw new Error("Najemca nie podał tego profilu.");
    const verified = {
      linkedin: cur.passport_linkedin_verified, instagram: cur.passport_instagram_verified, facebook: cur.passport_facebook_verified,
      [data.channel]: data.approve,
    };
    const columns = SOCIAL_COLUMNS[data.channel];
    const { error } = await supabaseAdmin.from("profiles").update({
      [columns.status]: data.approve ? "approved" : "rejected",
      [columns.verified]: data.approve,
      passport_social_verified: verified.linkedin || verified.instagram || verified.facebook,
    } as never).eq("id", data.userId);
    if (error) throw new Error(error.message);
    const scored = await recomputePassportScore(data.userId);
    return { score: scored?.result.total ?? 0 };
  });

// -------- Name change requests --------

export const listNameChangeRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("name_change_requests")
      .select("id,user_id,requested_first_name,requested_last_name,reason,document_path,status,created_at")
      .eq("status", "pending").order("created_at", { ascending: true }).limit(200);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    const ids = [...new Set(rows.map((row) => row.user_id))];
    const { data: profiles } = ids.length
      ? await supabaseAdmin.from("profiles").select("id,first_name,last_name,passport_serial").in("id", ids)
      : { data: [] };
    return Promise.all(rows.map(async (row) => {
      const { data: signed } = await supabaseAdmin.storage.from("passport-docs").createSignedUrl(row.document_path, 60 * 60);
      const current = (profiles ?? []).find((p) => p.id === row.user_id);
      return {
        id: row.id,
        requestedFirstName: row.requested_first_name,
        requestedLastName: row.requested_last_name,
        reason: row.reason,
        createdAt: row.created_at,
        currentFirstName: current?.first_name ?? null,
        currentLastName: current?.last_name ?? null,
        serial: current?.passport_serial ?? null,
        documentUrl: signed?.signedUrl ?? null,
      };
    }));
  });

export const decideNameChange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), approve: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as any;
    await assertAdmin(ctx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: request } = await supabaseAdmin.from("name_change_requests")
      .select("id,user_id,requested_first_name,requested_last_name,status,document_path").eq("id", data.id).maybeSingle();
    if (!request || request.status !== "pending") throw new Error("Wniosek został już rozpatrzony.");
    if (data.approve) {
      const { error: nameError } = await supabaseAdmin.from("profiles").update({
        first_name: request.requested_first_name,
        last_name: request.requested_last_name,
      }).eq("id", request.user_id);
      if (nameError) throw new Error(nameError.message);
    }
    const { error } = await supabaseAdmin.from("name_change_requests").update({
      status: data.approve ? "approved" : "rejected",
      decided_by: ctx.userId,
      decided_at: new Date().toISOString(),
    }).eq("id", data.id);
    if (error) throw new Error(error.message);
    // The supporting document is needed only for the decision.
    await supabaseAdmin.storage.from("passport-docs").remove([request.document_path]);
    return { ok: true };
  });

export const passportStatsRows = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select("display_name, passport_serial, passport_city, passport_generated_at, passport_issued_at, passport_expires_at, passport_score")
      .eq("passport_application_status", "approved")
      .order("passport_generated_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

// -------- Scoring weights (100-point model) --------

export const getScoreConfig = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as any);
    const { data: roles, error } = await context.supabase.from("user_roles")
      .select("role").eq("user_id", context.userId).eq("role", "admin");
    if (error) throw new Error("Nie udało się sprawdzić uprawnień do edycji wag.");
    return { ...(await loadScoreConfig()), canEdit: !!roles?.length };
  });

const weightValue = z.number().min(0).max(100);

export const updateScoreConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    items: z.record(z.string(), weightValue),
    params: z.object({
      ratingThreshold: z.number().min(1).max(10),
      minAvgLeaseDays: z.number().min(0).max(3650),
      externalSinglePoints: weightValue,
      firstLeasePoints: weightValue,
    }),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context as any);
    const errors = scoreConfigErrors(data.items, data.params);
    if (errors.length) throw new Error(errors.join(" "));
    const config = normalizeScoreConfig(data);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("trust_score_weights").update({
      passport_weights: { items: config.weights, params: config.params },
      updated_at: new Date().toISOString(),
      updated_by: (context as any).userId,
    }).eq("singleton", true).select("id").single();
    if (error) throw new Error(error.message);

    // Issued passports follow the new weights straight away.
    let lastId: string | undefined;
    let recalculated = 0;
    let failed = 0;
    for (;;) {
      let query = supabaseAdmin.from("profiles").select("id")
        .eq("passport_application_status", "approved").not("passport_serial", "is", null)
        .order("id").limit(50);
      if (lastId) query = query.gt("id", lastId);
      const { data: issued, error: readError } = await query;
      if (readError) throw new Error("Wagi zapisano, ale nie udało się wczytać paszportów do przeliczenia. Zapisz ponownie, aby ponowić przeliczenie.");
      if (!issued?.length) break;
      for (let i = 0; i < issued.length; i += 4) {
        const results = await Promise.allSettled(issued.slice(i, i + 4).map((row) => recomputePassportScore(row.id, config)));
        for (const result of results) {
          if (result.status === "fulfilled" && result.value) recalculated++;
          else failed++;
        }
      }
      lastId = issued[issued.length - 1]?.id;
    }
    return { recalculated, failed };
  });
