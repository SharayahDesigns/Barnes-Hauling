import type { Metadata } from "next";
import { notFound } from "next/navigation";

import type { RentalAgreement } from "@/lib/agreements/content";
import { loadAgreementByToken } from "@/lib/agreements/records";
import { createAdminClient } from "@/lib/supabase/admin";

import formStyles from "../../book/booking-flow.module.scss";
import { AgreementSignForm } from "./agreement-sign-form";
import styles from "./agreement.module.scss";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Rental agreement",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const DENVER_DATE_TIME = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Denver",
  month: "long",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

function AgreementDocument({ agreement }: { agreement: RentalAgreement }) {
  return (
    <article className={styles.document}>
      <header className={styles.docHeader}>
        <p className={styles.docTitle}>{agreement.title}</p>
        <p className={styles.docSubtitle}>{agreement.subtitle}</p>
      </header>
      {agreement.sections.map((section, index) => (
        <section key={`${section.heading}-${index}`} className={styles.docSection}>
          {section.heading && <h2 className={styles.docHeading}>{section.heading}</h2>}
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {section.rows && section.rows.length > 0 && (
            <dl className={styles.docRows}>
              {section.rows.map((row) => (
                <div key={row.label} className={styles.docRow}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {section.bullets && section.bullets.length > 0 && (
            <ul className={styles.docList}>
              {section.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </article>
  );
}

export default async function RentalAgreementPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const loaded = await loadAgreementByToken(createAdminClient(), token);
  if (!loaded) notFound();

  const { row, details, agreement, bookingStatus } = loaded;

  return (
    <div className={formStyles.wrapper}>
      <div className={formStyles.panel}>
        <div className={formStyles.stepHeader}>
          <p className={formStyles.stepEyebrow}>Booking #{details.bookingNumber}</p>
          <h1 className={formStyles.stepTitle}>Rental agreement</h1>
        </div>

        {row.status === "signed_online" && (
          <>
            <p className={formStyles.stepSummary}>
              Signed by {row.signer_name} on{" "}
              {row.signed_at ? DENVER_DATE_TIME.format(new Date(row.signed_at)) : "—"}. A
              copy was emailed to you. Nothing else is needed before delivery.
            </p>
            <pre className={styles.signedText}>{row.signed_content}</pre>
          </>
        )}

        {row.status === "signed_on_paper" && (
          <p className={formStyles.stepSummary}>
            This agreement was signed in person with Barnes Hauling &amp; Disposal.
            Questions? Call or text 385-246-4219.
          </p>
        )}

        {row.status === "pending" && bookingStatus === "cancelled" && (
          <p className={formStyles.stepSummary}>
            This booking was cancelled, so there&apos;s nothing to sign. Questions? Call
            or text 385-246-4219.
          </p>
        )}

        {row.status === "pending" && bookingStatus !== "cancelled" && (
          <>
            <p className={formStyles.stepSummary}>
              Your agreement is filled in from your booking. Read it through, add the
              last few details at the bottom, and type your name to sign. If you&apos;d
              rather sign on paper, Barnes will bring a copy at delivery.
            </p>
            <AgreementDocument agreement={agreement} />
            <AgreementSignForm token={token} deliveryAddress={details.deliveryAddress} />
          </>
        )}
      </div>
    </div>
  );
}
