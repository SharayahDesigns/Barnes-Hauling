import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";

import {
  type AgreementBookingDetails,
  buildRentalAgreement,
  RENTAL_AGREEMENT_VERSION,
  templateCodeFor,
} from "./content";

type AdminClient = ReturnType<typeof createAdminClient>;

export type RentalAgreementStatus = "pending" | "signed_online" | "signed_on_paper";

export type RentalAgreementRow = {
  id: string;
  booking_id: string;
  access_token: string;
  status: RentalAgreementStatus;
  template_code: string;
  template_version: string;
  signed_content: string | null;
  signed_content_sha256: string | null;
  customer_details: Record<string, unknown>;
  signer_name: string | null;
  signed_at: string | null;
  paper_marked_at: string | null;
};

const AGREEMENT_COLUMNS =
  "id, booking_id, access_token, status, template_code, template_version, signed_content, signed_content_sha256, customer_details, signer_name, signed_at, paper_marked_at";

const DENVER_LONG_DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Denver",
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});

export function formatDenverLongDate(iso: string | null): string {
  return iso ? DENVER_LONG_DATE.format(new Date(iso)) : "To be confirmed";
}

/** 32 random bytes, base64url: the private part of the customer's link. */
function newAccessToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function isWellFormedAccessToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{32,128}$/.test(token);
}

export function agreementPath(accessToken: string): string {
  return `/agreement/${accessToken}`;
}

type BookingForAgreement = {
  id: string;
  booking_number: number;
  status: string;
  scheduled_start_at: string | null;
  scheduled_end_at: string | null;
  customer_instructions: string | null;
  customers: {
    first_name: string;
    last_name: string;
    email: string | null;
    phone: string | null;
  } | null;
  customer_addresses: {
    address_line_1: string;
    address_line_2: string | null;
    city: string;
    region: string;
    postal_code: string;
  } | null;
  service_items: {
    code: string;
    name: string;
    rental_price_cents: number | null;
    max_weight_tons: number | string | null;
    dumpster_sizes: { capacity_cubic_yards: number | string | null } | null;
  } | null;
};

/** Bookings that have been paid for and can be signed. */
const SIGNABLE_BOOKING_STATUSES = new Set([
  "pending_review",
  "confirmed",
  "scheduled",
  "in_progress",
  "completed",
]);

export async function loadAgreementBookingDetails(
  supabase: AdminClient,
  bookingId: string,
): Promise<{ details: AgreementBookingDetails; bookingStatus: string } | null> {
  const result = await supabase
    .from("bookings")
    .select(
      "id, booking_number, status, scheduled_start_at, scheduled_end_at, customer_instructions, customers(first_name, last_name, email, phone), customer_addresses!bookings_service_address_id_fkey(address_line_1, address_line_2, city, region, postal_code), service_items(code, name, rental_price_cents, max_weight_tons, dumpster_sizes(capacity_cubic_yards))",
    )
    .eq("id", bookingId)
    .maybeSingle();

  const booking = result.data as unknown as BookingForAgreement | null;
  if (!booking || !booking.customers || !booking.customer_addresses || !booking.service_items) {
    return null;
  }

  const address = booking.customer_addresses;
  const item = booking.service_items;
  const sizeYards = item.dumpster_sizes?.capacity_cubic_yards != null
    ? Math.round(Number(item.dumpster_sizes.capacity_cubic_yards))
    : null;

  return {
    bookingStatus: booking.status,
    details: {
      bookingNumber: booking.booking_number,
      customerName: `${booking.customers.first_name} ${booking.customers.last_name}`.trim(),
      phone: booking.customers.phone ?? "",
      email: booking.customers.email ?? "",
      deliveryAddress: [
        address.address_line_1,
        address.address_line_2,
        `${address.city}, ${address.region} ${address.postal_code}`,
      ]
        .filter(Boolean)
        .join(", "),
      deliveryDate: formatDenverLongDate(booking.scheduled_start_at),
      scheduledPickup: formatDenverLongDate(booking.scheduled_end_at),
      sizeYards,
      optionName: item.name,
      rentalPriceCents: item.rental_price_cents ?? 0,
      includedTons: item.max_weight_tons != null ? Number(item.max_weight_tons) : 3,
      heavyMaterials: item.code.includes("heavy"),
      placementNotes: booking.customer_instructions,
    },
  };
}

/**
 * Returns the booking's agreement, creating it on first call. Safe to call from
 * both the Stripe webhook and the confirmation page: a race on the unique
 * booking_id resolves to whichever row was written first.
 */
export async function getOrCreateRentalAgreement(
  supabase: AdminClient,
  bookingId: string,
  options: { anyBookingStatus?: boolean } = {},
): Promise<RentalAgreementRow | null> {
  const existing = await supabase
    .from("rental_agreements")
    .select(AGREEMENT_COLUMNS)
    .eq("booking_id", bookingId)
    .maybeSingle();
  if (existing.data) return existing.data as RentalAgreementRow;

  const loaded = await loadAgreementBookingDetails(supabase, bookingId);
  if (!loaded) return null;
  // Online links only go to paid bookings; staff can record paper for any booking.
  if (!options.anyBookingStatus && !SIGNABLE_BOOKING_STATUSES.has(loaded.bookingStatus)) {
    return null;
  }

  const inserted = await supabase
    .from("rental_agreements")
    .insert({
      booking_id: bookingId,
      access_token: newAccessToken(),
      template_code: templateCodeFor(loaded.details),
      template_version: RENTAL_AGREEMENT_VERSION,
    })
    .select(AGREEMENT_COLUMNS)
    .maybeSingle();
  if (inserted.data) return inserted.data as RentalAgreementRow;

  // Lost a race with another request: read the winner.
  const retry = await supabase
    .from("rental_agreements")
    .select(AGREEMENT_COLUMNS)
    .eq("booking_id", bookingId)
    .maybeSingle();
  if (retry.error || !retry.data) {
    console.error("Rental agreement could not be created", inserted.error ?? retry.error);
    return null;
  }
  return retry.data as RentalAgreementRow;
}

export async function loadAgreementByToken(supabase: AdminClient, token: string) {
  if (!isWellFormedAccessToken(token)) return null;

  const row = await supabase
    .from("rental_agreements")
    .select(AGREEMENT_COLUMNS)
    .eq("access_token", token)
    .maybeSingle();
  const agreementRow = row.data as RentalAgreementRow | null;
  if (!agreementRow) return null;

  const loaded = await loadAgreementBookingDetails(supabase, agreementRow.booking_id);
  if (!loaded) return null;

  return {
    row: agreementRow,
    details: loaded.details,
    bookingStatus: loaded.bookingStatus,
    agreement: buildRentalAgreement(loaded.details),
  };
}
