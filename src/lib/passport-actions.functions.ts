import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { recomputePassportScore } from "@/lib/passport-score.server";

type Ctx = { supabase: any; userId: string };

const PASSPORT_VALID_DAYS = 90;
const PAYMENT_VALID_MS = 7 * 86_400_000;

const optionalText = (max: number) =>
  z.string().trim().max(max).nullish().transform((value) => (value ? value : null));

const applySchema = z.object({
  firstName: optionalText(100),
  lastName: optionalText(100),
  homeCity: z.string().trim().min(2).max(80),
  linkedinUrl: optionalText(300),
  facebookUrl: optionalText(300),
  instagramUsername: optionalText(60),
  instagramCreatedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish().transform((v) => v ?? null),
  linkedinConfirmed: z.boolean(),
  facebookConfirmed: z.boolean(),
  instagramConfirmed: z.boolean(),
  occasionalLease: z.boolean(),
  deposit: z.boolean(),
  hasInsurance: z.boolean(),
  willingInsurance: z.boolean(),
  guarantor: z.boolean(),
  petsKind: z.enum(["none", "has"]).nullable(),
  petsDetails: optionalText(120),
  smoking: z.enum(["non_smoker", "outside_only"]).nullable(),
  household: z.enum(["single", "couple", "family", "roommates"]).nullable(),
  workMode: z.enum(["onsite", "hybrid", "remote"]).nullable(),
  student: z.boolean(),
  incomeSource: z.enum(["uop", "zlecenie", "dzielo", "dzialalnosc", "rodzina"]).nullable(),
  avatarUrl: optionalText(2000),
  bio: optionalText(1500),
});

function hostMatches(url: string, pattern: RegExp): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && pattern.test(parsed.hostname);
  } catch {
    return false;
  }
}

/** Status of a social profile after an application: unchanged approved handles stay approved. */
function reviewStatus(next: string | null, previous: string | null, previousStatus: string | null) {
  if (!next) return null;
  if (next === previous && (previousStatus === "approved" || previousStatus === "rejected")) return previousStatus;
  return "pending";
}

/**
 * Generates or updates the tenant passport from the declarative form: assigns
 * a serial when there is none, sends changed social profiles to manual review
 * and stores the recalculated score.
 */
export const applyForPassport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => applySchema.parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as Ctx;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: current, error: readError } = await supabaseAdmin.from("profiles")
      .select("first_name,last_name,passport_serial,passport_count,passport_application_status,passport_renewal_requested,passport_last_paid_at,linkedin_url,social_facebook_url,instagram_username,linkedin_review_status,facebook_review_status,instagram_review_status")
      .eq("id", ctx.userId).maybeSingle();
    if (readError || !current) throw new Error("Nie znaleziono profilu.");

    const issued = current.passport_application_status === "approved" && !!current.passport_serial;
    if (issued && !current.passport_renewal_requested) {
      throw new Error("Paszport jest już wydany. Aby go zaktualizować, złóż wniosek o nowy paszport.");
    }
    // The first passport is free; every later one needs a recent payment.
    if ((current.passport_count ?? 0) >= 1) {
      const paidAt = current.passport_last_paid_at ? new Date(current.passport_last_paid_at).getTime() : 0;
      if (!paidAt || Date.now() - paidAt > PAYMENT_VALID_MS) {
        throw new Error("Kolejny paszport wymaga opłaty. Opłać wniosek i wyślij go ponownie.");
      }
    }

    const nameLocked = !!current.first_name?.trim() && !!current.last_name?.trim();
    if (!nameLocked && (!data.firstName || !data.lastName)) throw new Error("Podaj imię i nazwisko.");

    if (data.linkedinUrl && !hostMatches(data.linkedinUrl, /(^|\.)linkedin\.com$/i)) throw new Error("Podaj link do profilu w domenie linkedin.com.");
    if (data.facebookUrl && !hostMatches(data.facebookUrl, /(^|\.)(facebook\.com|fb\.com)$/i)) throw new Error("Podaj link do profilu w domenie facebook.com.");
    const instagram = data.instagramUsername?.replace(/^@/, "") ?? null;
    if (instagram && !/^[A-Za-z0-9._]{1,30}$/.test(instagram)) throw new Error("Podaj samą nazwę użytkownika Instagram, bez linku.");
    if ((data.linkedinUrl && !data.linkedinConfirmed) || (data.facebookUrl && !data.facebookConfirmed) || (instagram && !data.instagramConfirmed)) {
      throw new Error("Potwierdź przy każdym podanym profilu społecznościowym, że należy do Ciebie.");
    }
    const storageBase = process.env["SUPABASE_URL"];
    if (data.avatarUrl && !(storageBase && data.avatarUrl.startsWith(`${storageBase}/storage/`))) {
      throw new Error("Wgraj zdjęcie ponownie.");
    }

    const linkedinStatus = reviewStatus(data.linkedinUrl, current.linkedin_url, current.linkedin_review_status);
    const facebookStatus = reviewStatus(data.facebookUrl, current.social_facebook_url, current.facebook_review_status);
    const instagramStatus = reviewStatus(instagram, current.instagram_username, current.instagram_review_status);

    let serial = current.passport_serial;
    if (!serial) {
      const { data: generated, error: serialError } = await supabaseAdmin.rpc("gen_passport_serial");
      if (serialError || !generated) throw new Error("Nie udało się nadać numeru paszportu.");
      serial = generated;
    }
    const now = new Date();
    const expires = new Date(now.getTime() + PASSPORT_VALID_DAYS * 86_400_000);

    const { error } = await supabaseAdmin.from("profiles").update({
      ...(nameLocked ? {} : { first_name: data.firstName, last_name: data.lastName }),
      home_city: data.homeCity,
      passport_city: data.homeCity,
      linkedin_url: data.linkedinUrl,
      social_facebook_url: data.facebookUrl,
      instagram_username: instagram,
      instagram_account_created_at: instagram ? data.instagramCreatedAt : null,
      linkedin_verified_self: !!data.linkedinUrl && data.linkedinConfirmed,
      facebook_verified_self: !!data.facebookUrl && data.facebookConfirmed,
      instagram_verified_self: !!instagram && data.instagramConfirmed,
      linkedin_review_status: linkedinStatus,
      facebook_review_status: facebookStatus,
      instagram_review_status: instagramStatus,
      passport_linkedin_verified: linkedinStatus === "approved",
      passport_facebook_verified: facebookStatus === "approved",
      passport_instagram_verified: instagramStatus === "approved",
      passport_social_verified: [linkedinStatus, facebookStatus, instagramStatus].includes("approved"),
      // The declarative passport verifies no documents: clear flags of the previous model.
      passport_name_verified: false,
      passport_income_verified: false,
      passport_contract_valid: false,
      accepts_notarial_lease: data.occasionalLease,
      accepts_one_month_deposit: data.deposit,
      has_tenant_insurance: data.hasInsurance,
      willing_tenant_insurance: data.willingInsurance,
      has_guarantor: data.guarantor,
      pets_kind: data.petsKind,
      pets_details: data.petsKind === "has" ? data.petsDetails : null,
      smoking: data.smoking,
      household: data.household,
      work_mode: data.workMode,
      is_student: data.student,
      income_source: data.incomeSource,
      avatar_url: data.avatarUrl,
      personal_bio_pl: data.bio,
      passport_application_status: "approved",
      passport_application_submitted_at: now.toISOString(),
      passport_serial: serial,
      passport_issued_at: now.toISOString(),
      passport_generated_at: now.toISOString(),
      passport_expires_at: expires.toISOString(),
      passport_count: (current.passport_count ?? 0) + 1,
      passport_renewal_requested: false,
      passport_last_paid_at: null,
    }).eq("id", ctx.userId);
    if (error) {
      console.error("[passport] apply failed", error);
      throw new Error("Nie udało się zapisać wniosku. Spróbuj ponownie.");
    }

    const scored = await recomputePassportScore(ctx.userId);
    return {
      serial,
      score: scored?.result.total ?? 0,
      socialsInReview: [linkedinStatus, facebookStatus, instagramStatus].filter((s) => s === "pending").length,
    };
  });

/** Brings the owner's stored score up to date with the current system history. */
export const refreshMyPassportScore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const scored = await recomputePassportScore((context as Ctx).userId);
    return { score: scored?.result.total ?? 0 };
  });

/**
 * Recalculates the tenant's score after an event on a lease (contract signed,
 * late payment reported or withdrawn, rating added). Callable by either party.
 */
export const refreshLeasePassportScore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ transactionId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as Ctx;
    // Read as the caller: row-level security returns the lease only to its parties.
    const { data: lease } = await ctx.supabase.from("lease_transactions")
      .select("tenant_id,landlord_id").eq("id", data.transactionId).maybeSingle();
    if (!lease || (lease.tenant_id !== ctx.userId && lease.landlord_id !== ctx.userId)) return { ok: false };
    await recomputePassportScore(lease.tenant_id);
    return { ok: true };
  });

/** Sends a request to change the locked name and surname, with a supporting document. */
export const requestNameChange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    firstName: z.string().trim().min(1).max(100),
    lastName: z.string().trim().min(1).max(100),
    reason: optionalText(1000),
    documentPath: z.string().min(5).max(500),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as Ctx;
    if (!data.documentPath.startsWith(`${ctx.userId}/name-change-`) || data.documentPath.includes("..")) {
      throw new Error("Załącz dokument potwierdzający zmianę.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin.from("name_change_requests")
      .select("id", { count: "exact", head: true }).eq("user_id", ctx.userId).eq("status", "pending");
    if ((count ?? 0) > 0) throw new Error("Masz już wniosek oczekujący na rozpatrzenie.");
    const { error } = await supabaseAdmin.from("name_change_requests").insert({
      user_id: ctx.userId,
      requested_first_name: data.firstName,
      requested_last_name: data.lastName,
      reason: data.reason,
      document_path: data.documentPath,
    });
    if (error) {
      console.error("[passport] name change request failed", error);
      throw new Error("Nie udało się wysłać wniosku. Spróbuj ponownie.");
    }
    return { ok: true };
  });

/**
 * Unlocks the form of an issued passport for a new application. The next
 * passport is paid: the form asks for payment before it is sent.
 */
export const startPassportRenewal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as Ctx;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("profiles")
      .update({ passport_renewal_requested: true }).eq("id", ctx.userId);
    if (error) throw new Error("Nie udało się odblokować formularza. Spróbuj ponownie.");
    return { ok: true };
  });
