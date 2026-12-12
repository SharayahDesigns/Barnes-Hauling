"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";

import { type SignAgreementState, signRentalAgreement } from "@/lib/agreements/actions";

import styles from "../../book/booking-flow.module.scss";

const INITIAL_STATE: SignAgreementState = { status: "idle" };

export function AgreementSignForm({
  token,
  deliveryAddress,
}: {
  token: string;
  deliveryAddress: string;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(signRentalAgreement, INITIAL_STATE);
  const [billingSame, setBillingSame] = useState(true);

  // The page shows the signed copy once the server has saved it.
  useEffect(() => {
    if (state.status === "signed") router.refresh();
  }, [state.status, router]);

  const fieldErrors = state.status === "error" ? (state.fieldErrors ?? {}) : {};

  return (
    <form action={formAction} className={styles.agreementCard} noValidate>
      <input type="hidden" name="token" value={token} />
      <h2 className={styles.agreementTitle}>Finish and sign</h2>

      <div className={styles.checkRow}>
        <input
          id="billingSameAsDelivery"
          name="billingSameAsDelivery"
          type="checkbox"
          checked={billingSame}
          onChange={(event) => setBillingSame(event.target.checked)}
        />
        <label className={styles.checkLabel} htmlFor="billingSameAsDelivery">
          <span className={styles.checkLabelTitle}>
            Billing address is the same as the delivery address
          </span>
          <span className={styles.checkLabelText}>{deliveryAddress}</span>
        </label>
      </div>

      {!billingSame && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="billingAddress">
            Billing address
          </label>
          <input
            id="billingAddress"
            name="billingAddress"
            className={fieldErrors.billingAddress ? `${styles.input} ${styles.inputError}` : styles.input}
            autoComplete="street-address"
            aria-invalid={Boolean(fieldErrors.billingAddress)}
          />
          {fieldErrors.billingAddress && (
            <p className={styles.errorText}>{fieldErrors.billingAddress}</p>
          )}
        </div>
      )}

      <div className={styles.field}>
        <label className={styles.label} htmlFor="siteHazards">
          Underground utilities, sprinklers, septic, soft ground, or other hazards near
          the drop spot <span className={styles.optional}>(optional)</span>
        </label>
        <textarea
          id="siteHazards"
          name="siteHazards"
          rows={3}
          className={styles.textarea}
          placeholder="e.g. Sprinkler heads along the left edge of the driveway"
        />
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="signerName">
          Type your full name to sign
        </label>
        <input
          id="signerName"
          name="signerName"
          className={fieldErrors.signerName ? `${styles.input} ${styles.inputError}` : styles.input}
          autoComplete="name"
          aria-invalid={Boolean(fieldErrors.signerName)}
        />
        {fieldErrors.signerName && <p className={styles.errorText}>{fieldErrors.signerName}</p>}
      </div>

      <div className={styles.checkRow}>
        <input id="agreeTerms" name="agreeTerms" type="checkbox" />
        <label className={styles.checkLabel} htmlFor="agreeTerms">
          <span className={styles.checkLabelTitle}>
            I have read and agree to this rental agreement.
          </span>
        </label>
      </div>
      {fieldErrors.agreeTerms && <p className={styles.errorText}>{fieldErrors.agreeTerms}</p>}

      <div className={styles.checkRow}>
        <input id="esignConsent" name="esignConsent" type="checkbox" />
        <label className={styles.checkLabel} htmlFor="esignConsent">
          <span className={styles.checkLabelTitle}>
            I agree to sign electronically.
          </span>
          <span className={styles.checkLabelText}>
            My typed name is my signature, with the same effect as signing on paper.
            I&apos;ll get a copy by email.
          </span>
        </label>
      </div>
      {fieldErrors.esignConsent && (
        <p className={styles.errorText}>{fieldErrors.esignConsent}</p>
      )}

      {state.status === "error" && (
        <p className={styles.formError} role="alert">
          {state.message}
        </p>
      )}
      {state.status === "signed" && (
        <p className={styles.helpText} role="status">
          Signed. Loading your copy…
        </p>
      )}

      <button className={styles.primaryButton} type="submit" disabled={pending}>
        {pending ? "Signing…" : "Sign agreement"}
      </button>
    </form>
  );
}
