/**
 * Shared rules for payment rows that never took any money: a customer reached
 * Stripe Checkout and left. Mirrored by private.guard_payment_row in the
 * database, which has the final say on what may be deleted.
 */
const NEVER_CHARGED_STATUSES = new Set(["requires_payment", "canceled", "failed"]);

export type ChargeState = {
  status: string;
  succeeded_at: string | null;
  stripe_payment_intent_id: string | null;
};

export function wasNeverCharged(payment: ChargeState): boolean {
  return (
    NEVER_CHARGED_STATUSES.has(payment.status) &&
    payment.succeeded_at === null &&
    payment.stripe_payment_intent_id === null
  );
}

/** Quote bookings stay payable from the emailed link after a session expires. */
export function isQuotePayment(metadata: Record<string, unknown> | null): boolean {
  return metadata?.source === "quote_approval";
}
