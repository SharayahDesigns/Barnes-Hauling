/**
 * Barnes Hauling & Disposal rental agreement text, built from Steve Barnes'
 * 15-yard and 20-yard contracts (Nov 6, 2026) and filled in from the booking.
 *
 * The rendered text is what the customer signs. It is stored verbatim with its
 * SHA-256 when they sign, so changing anything here only affects agreements
 * signed afterwards. Bump RENTAL_AGREEMENT_VERSION whenever the wording changes.
 */

export const RENTAL_AGREEMENT_VERSION = "barnes-rental-agreement-2026-11-06";

export const BUSINESS_LEGAL_NAME = "Barnes Hauling & Disposal LLC";

/** Cancellation terms as Steve wrote them (website info email, Nov 6, 2026). */
export const CANCELLATION_TERMS = {
  lateCancellationCents: 3500,
  failedOrBlockedCents: 10000,
} as const;

export const OVERAGE_CENTS_PER_TON = 5000;
export const RENTAL_PERIOD_DAYS = 5;

export type AgreementBookingDetails = {
  bookingNumber: number;
  customerName: string;
  phone: string;
  email: string;
  deliveryAddress: string;
  /** e.g. "Monday, December 14, 2026" */
  deliveryDate: string;
  scheduledPickup: string;
  /** Dumpster size in cubic yards, e.g. 15 or 20. */
  sizeYards: number | null;
  /** Option name, e.g. "15-Yard Dumpster — Heavy Materials". */
  optionName: string;
  rentalPriceCents: number;
  includedTons: number;
  heavyMaterials: boolean;
  placementNotes: string | null;
};

export type AgreementCustomerDetails = {
  billingAddress: string;
  siteHazards: string;
};

export type AgreementSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  rows?: Array<{ label: string; value: string }>;
};

export type RentalAgreement = {
  templateCode: string;
  version: string;
  title: string;
  subtitle: string;
  sections: AgreementSection[];
};

const USD = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatUsd(cents: number): string {
  return USD.format(cents / 100);
}

function formatTons(tons: number): string {
  return `${Number.isInteger(tons) ? tons : tons.toFixed(1)} tons`;
}

function sizeLabel(details: AgreementBookingDetails): string {
  return details.sizeYards ? `${details.sizeYards}-Yard Dumpster` : "Dumpster";
}

export function templateCodeFor(details: Pick<AgreementBookingDetails, "sizeYards" | "heavyMaterials">): string {
  const size = details.sizeYards ? `${details.sizeYards}_yard` : "dumpster";
  return details.heavyMaterials ? `${size}_heavy_materials` : size;
}

/** Weight examples like the ones in Steve's contracts. */
function weightExamples(priceCents: number, includedTons: number) {
  const steps = [0, 0.5, 1, 2, 3];
  return steps.map((extra) => ({
    label: formatTons(includedTons + extra),
    value: formatUsd(priceCents + Math.round(extra * OVERAGE_CENTS_PER_TON)),
  }));
}

export function buildRentalAgreement(
  details: AgreementBookingDetails,
  customer?: AgreementCustomerDetails,
): RentalAgreement {
  const size = sizeLabel(details);
  const price = formatUsd(details.rentalPriceCents);
  const included = formatTons(details.includedTons);
  const blank = "To be provided";

  const sections: AgreementSection[] = [
    {
      heading: "1. Customer information",
      paragraphs: [],
      rows: [
        { label: "Customer name / company", value: details.customerName },
        { label: "Phone", value: details.phone || blank },
        { label: "Email", value: details.email || blank },
        { label: "Billing address", value: customer?.billingAddress || blank },
        { label: "Dumpster delivery address", value: details.deliveryAddress },
        { label: "Delivery date", value: details.deliveryDate },
        { label: "Scheduled pickup", value: details.scheduledPickup },
        { label: "Booking", value: `#${details.bookingNumber}` },
        { label: "Rental", value: details.optionName },
      ],
    },
    {
      heading: "2. Rental price and payment",
      paragraphs: [
        `The standard rental rate is ${price} for ${RENTAL_PERIOD_DAYS} calendar days.`,
        `The rental price includes delivery, pickup, and disposal fees for up to ${included} of accepted material.`,
        `Loads exceeding ${included} will be charged ${formatUsd(OVERAGE_CENTS_PER_TON)} per additional ton, prorated proportionally, based on the disposal facility's certified weight ticket.`,
        "Weight charge examples (total weight → total rental cost):",
      ],
      rows: weightExamples(details.rentalPriceCents, details.includedTons),
      bullets: [
        "Final weight charges will be calculated using the certified weight ticket from the disposal facility.",
        "Payment due: at booking (paid online).",
        "Payment method: card. The card used at checkout is saved for documented weight overage and the fees in this agreement.",
      ],
    },
    {
      heading: "3. Rental period and extensions",
      paragraphs: [
        `The rental period is ${RENTAL_PERIOD_DAYS} calendar days beginning on the delivery date. A shorter rental costs the same as the full ${RENTAL_PERIOD_DAYS} days.`,
        `There is no maximum rental length. Rentals longer than ${RENTAL_PERIOD_DAYS} days are billed at the standard rental rate for each additional ${RENTAL_PERIOD_DAYS}-day period.`,
        `Extensions must be approved by ${BUSINESS_LEGAL_NAME} before the scheduled pickup.`,
        "The customer must keep the dumpster accessible for safe delivery and pickup. Blocked access or customer-requested rescheduling may require a new pickup appointment.",
      ],
    },
    {
      heading: "4. Accepted and prohibited materials",
      paragraphs: [
        ...(details.heavyMaterials
          ? ["This rental is for heavy materials only: dirt, sod, and concrete. Heavy materials are only allowed in 15-yard dumpsters."]
          : ["Dirt, sod, and concrete are not allowed in this rental. Heavy materials are only allowed in a 15-yard heavy-material rental."]),
        `Only materials accepted by ${BUSINESS_LEGAL_NAME} and the disposal facility may be placed in the dumpster. Unless specifically approved in writing, prohibited materials include:`,
      ],
      bullets: [
        "Hazardous waste and chemicals",
        "Liquids, paint, oils, and fuels (paint is accepted only if fully dried out)",
        "Propane cylinders and pressurized tanks",
        "Batteries and tires",
        "Asbestos-containing materials",
        "Medical waste",
        "Hot ashes or burning materials",
      ],
    },
    {
      heading: "",
      paragraphs: [
        `The customer must notify ${BUSINESS_LEGAL_NAME} about unusual or potentially prohibited materials before loading. Prohibited materials will not be accepted.`,
      ],
    },
    {
      heading: "5. Loading and placement",
      paragraphs: ["The customer agrees:"],
      bullets: [
        "Not to overfill the dumpster or load material above its top rim or designated fill line.",
        "Not to exceed safe or legal weight limits or create an unsafe load.",
        "To provide a suitable, accessible placement area.",
        "To identify known underground utilities, sprinklers, septic systems, soft ground, and other site hazards before delivery.",
        "To obtain any permits or permissions required for placement.",
      ],
    },
    {
      heading: "",
      paragraphs: [
        `${BUSINESS_LEGAL_NAME} may refuse delivery or pickup when access or loading conditions are unsafe or unlawful.`,
      ],
      rows: [
        { label: "Placement notes", value: details.placementNotes?.trim() || "None provided" },
        { label: "Known site hazards", value: customer?.siteHazards?.trim() || "None reported" },
      ],
    },
    {
      heading: "6. Additional charges and damage",
      paragraphs: [
        "Additional charges may apply for approved rental extensions, special handling, blocked access, or other additional services. Such charges will be disclosed and agreed upon before they are incurred, where required by law.",
        "The customer may be responsible, to the extent permitted by law, for damage caused by misuse, negligence, fire, unauthorized movement, or prohibited materials.",
      ],
    },
    {
      heading: "7. Cancellation and rescheduling",
      paragraphs: ["Cancellation or rescheduling terms:"],
      bullets: [
        `Late cancellations will be charged ${formatUsd(CANCELLATION_TERMS.lateCancellationCents)}.`,
        `If the dumpster cannot be delivered, or the dumpster is blocked, the charge is ${formatUsd(CANCELLATION_TERMS.failedOrBlockedCents)}.`,
      ],
    },
    {
      heading: "8. Agreement and signature",
      paragraphs: [
        `By signing, the customer acknowledges that they have read and agree to the terms of this ${size.toLowerCase()} rental agreement, including the ${formatTons(details.includedTons).replace(" tons", "-ton")} allowance and the ${formatUsd(OVERAGE_CENTS_PER_TON)}-per-additional-ton prorated charge.`,
      ],
    },
  ];

  return {
    templateCode: templateCodeFor(details),
    version: RENTAL_AGREEMENT_VERSION,
    title: `${BUSINESS_LEGAL_NAME.toUpperCase()}`,
    subtitle: `${size.toUpperCase()} RENTAL AGREEMENT · Standard Rental: ${price} · ${RENTAL_PERIOD_DAYS} Calendar Days`,
    sections,
  };
}

/** Plain-text form of the agreement: what is stored and hashed when signed. */
export function renderAgreementText(
  agreement: RentalAgreement,
  signature?: { signerName: string; signedAt: string },
): string {
  const lines: string[] = [agreement.title, agreement.subtitle, ""];
  for (const section of agreement.sections) {
    if (section.heading) lines.push(section.heading.toUpperCase());
    for (const paragraph of section.paragraphs) lines.push(paragraph);
    for (const row of section.rows ?? []) lines.push(`${row.label}: ${row.value}`);
    for (const bullet of section.bullets ?? []) lines.push(`- ${bullet}`);
    lines.push("");
  }
  if (signature) {
    lines.push(`Customer signature (typed): ${signature.signerName}`);
    lines.push(`Signed electronically: ${signature.signedAt}`);
  }
  lines.push(`Agreement version: ${agreement.version}`);
  return lines.join("\n");
}
