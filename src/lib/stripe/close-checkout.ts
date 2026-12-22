import "server-only";

import Stripe from "stripe";

import { getStripe } from "./client";

/**
 * Makes sure an unpaid Checkout Session can no longer be paid. Sessions stay
 * open for up to 24 hours, so cancelling or deleting a booking without this
 * could still let the customer be charged for it.
 *
 * "paid" means the customer finished checkout, whatever our own rows say yet.
 */
export async function closeUnpaidCheckout(
  sessionId: string,
): Promise<"closed" | "paid" | "unknown"> {
  const stripe = getStripe();
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.status === "complete") return "paid";
    if (session.status === "open") await stripe.checkout.sessions.expire(sessionId);
    return "closed";
  } catch (error) {
    // A session from the other Stripe mode (test vs live) does not exist here.
    if (
      error instanceof Stripe.errors.StripeInvalidRequestError &&
      error.code === "resource_missing"
    ) {
      return "closed";
    }
    console.error("Could not close checkout session", error);
    return "unknown";
  }
}
