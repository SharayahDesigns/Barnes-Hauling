"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { requireStaff } from "@/lib/auth/staff";
import { sendRentalAgreementSignedEmails } from "@/lib/resend/send";
import { getSiteUrl } from "@/lib/site-url";
import { createAdminClient } from "@/lib/supabase/admin";

import { buildRentalAgreement, renderAgreementText } from "./content";
import {
  agreementPath,
  getOrCreateRentalAgreement,
  loadAgreementByToken,
} from "./records";

export type SignAgreementState =
  | { status: "idle" }
  | { status: "error"; message: string; fieldErrors?: Record<string, string> }
  | { status: "signed" };

const signSchema = z
  .object({
    token: z.string().min(32).max(128),
    billingSameAsDelivery: z.literal("on").optional(),
    billingAddress: z.string().trim().max(300).optional(),
    siteHazards: z.string().trim().max(1000).optional(),
    signerName: z
      .string()
      .trim()
      .min(2, "Type your full name to sign.")
      .max(120, "Name is too long."),
    agreeTerms: z.literal("on", { message: "Please confirm you agree to the rental agreement." }),
    esignConsent: z.literal("on", { message: "Please agree to sign electronically." }),
  })
  .superRefine((value, ctx) => {
    if (!value.billingSameAsDelivery && !value.billingAddress) {
      ctx.addIssue({
        code: "custom",
        path: ["billingAddress"],
        message: "Enter your billing address, or tick “same as delivery address”.",
      });
    }
  });

const SIGNED_AT_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Denver",
  month: "long",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function signRentalAgreement(
  _previous: SignAgreementState,
  formData: FormData,
): Promise<SignAgreementState> {
  const parsed = signSchema.safeParse({
    token: formData.get("token") ?? "",
    billingSameAsDelivery: formData.get("billingSameAsDelivery") ?? undefined,
    billingAddress: formData.get("billingAddress") ?? undefined,
    siteHazards: formData.get("siteHazards") ?? undefined,
    signerName: formData.get("signerName") ?? "",
    agreeTerms: formData.get("agreeTerms") ?? undefined,
    esignConsent: formData.get("esignConsent") ?? undefined,
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= issue.message;
    }
    return { status: "error", message: "Please fix the highlighted fields.", fieldErrors };
  }

  const input = parsed.data;
  const supabase = createAdminClient();
  const loaded = await loadAgreementByToken(supabase, input.token);
  if (!loaded) {
    return { status: "error", message: "This agreement link isn't valid. Call or text 385-246-4219." };
  }
  if (loaded.row.status !== "pending") return { status: "signed" };
  if (loaded.bookingStatus === "cancelled") {
    return { status: "error", message: "This booking was cancelled, so there's nothing to sign." };
  }

  const customerDetails = {
    billingAddress: input.billingSameAsDelivery
      ? `Same as delivery address (${loaded.details.deliveryAddress})`
      : (input.billingAddress ?? ""),
    siteHazards: input.siteHazards ?? "",
  };

  const signedAt = new Date();
  const agreement = buildRentalAgreement(loaded.details, customerDetails);
  const signedContent = renderAgreementText(agreement, {
    signerName: input.signerName,
    signedAt: SIGNED_AT_FORMAT.format(signedAt),
  });

  const requestHeaders = await headers();
  const signerIp =
    requestHeaders.get("cf-connecting-ip") ??
    requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    null;

  const update = await supabase
    .from("rental_agreements")
    .update({
      status: "signed_online",
      template_code: agreement.templateCode,
      template_version: agreement.version,
      signed_content: signedContent,
      signed_content_sha256: await sha256Hex(signedContent),
      customer_details: customerDetails,
      signer_name: input.signerName,
      esign_consent: true,
      signed_at: signedAt.toISOString(),
      signer_ip: signerIp,
      signer_user_agent: requestHeaders.get("user-agent")?.slice(0, 500) ?? null,
    })
    .eq("id", loaded.row.id)
    .eq("status", "pending")
    .select("id");

  if (update.error) {
    console.error("Rental agreement signing failed", update.error);
    return { status: "error", message: "We couldn't save your signature. Please try again." };
  }
  // Nothing updated: it was signed in another tab a moment ago.
  if (!update.data?.length) return { status: "signed" };

  try {
    await sendRentalAgreementSignedEmails({
      bookingNumber: loaded.details.bookingNumber,
      customerName: loaded.details.customerName,
      email: loaded.details.email || null,
      signerName: input.signerName,
      signedAtLabel: SIGNED_AT_FORMAT.format(signedAt),
      agreementText: signedContent,
      agreementUrl: new URL(agreementPath(input.token), getSiteUrl()).toString(),
    });
  } catch (error) {
    // The signature is saved; a failed email must not undo it.
    console.error("Signed agreement email failed", error);
  }

  revalidatePath(agreementPath(input.token));
  revalidatePath(`/admin/leads/${loaded.row.booking_id}`);
  return { status: "signed" };
}

/** Staff: the customer signed Steve's paper agreement at delivery. */
export async function markRentalAgreementSignedOnPaper(formData: FormData): Promise<void> {
  const staff = await requireStaff();
  const bookingId = String(formData.get("bookingId") ?? "");
  if (!z.string().uuid().safeParse(bookingId).success) return;

  const supabase = createAdminClient();
  const agreement = await getOrCreateRentalAgreement(supabase, bookingId, { anyBookingStatus: true });
  if (!agreement || agreement.status !== "pending") {
    revalidatePath(`/admin/leads/${bookingId}`);
    return;
  }

  const update = await supabase
    .from("rental_agreements")
    .update({
      status: "signed_on_paper",
      paper_marked_at: new Date().toISOString(),
      paper_marked_by: staff.userId,
    })
    .eq("id", agreement.id)
    .eq("status", "pending");
  if (update.error) console.error("Marking agreement signed on paper failed", update.error);

  revalidatePath(`/admin/leads/${bookingId}`);
}
