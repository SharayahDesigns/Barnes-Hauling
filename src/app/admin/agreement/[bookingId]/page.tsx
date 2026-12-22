import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";

import { requireStaff } from "@/lib/auth/staff";
import { createAdminClient } from "@/lib/supabase/admin";

import { PrintButton } from "./print-button";
import styles from "./agreement-view.module.scss";

type SignedAgreement = {
  bookingNumber: number;
  signerName: string | null;
  content: string;
  sha256: string | null;
};

/**
 * The stored copy the customer signed. Staff-only: this page sits outside the
 * dashboard layout so it prints cleanly, so it does its own staff check.
 */
const loadSignedAgreement = cache(
  async (bookingId: string): Promise<SignedAgreement | null> => {
    await requireStaff();
    if (!z.string().uuid().safeParse(bookingId).success) return null;

    const { data, error } = await createAdminClient()
      .from("rental_agreements")
      .select("status, signer_name, signed_content, signed_content_sha256, bookings(booking_number)")
      .eq("booking_id", bookingId)
      .maybeSingle();
    if (error) throw new Error("Could not load the signed agreement.");

    const row = data as unknown as {
      status: string;
      signer_name: string | null;
      signed_content: string | null;
      signed_content_sha256: string | null;
      bookings: { booking_number: number } | null;
    } | null;
    if (!row || row.status !== "signed_online" || !row.signed_content || !row.bookings) {
      return null;
    }

    return {
      bookingNumber: row.bookings.booking_number,
      signerName: row.signer_name,
      content: row.signed_content,
      sha256: row.signed_content_sha256,
    };
  },
);

type PageProps = { params: Promise<{ bookingId: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const agreement = await loadSignedAgreement((await params).bookingId);
  return {
    // Browsers use the page title as the suggested PDF file name.
    title: agreement
      ? {
          absolute: [
            `Rental agreement - Booking ${agreement.bookingNumber}`,
            agreement.signerName,
          ]
            .filter(Boolean)
            .join(" - "),
        }
      : "Rental agreement",
    robots: { index: false, follow: false },
  };
}

export default async function SignedAgreementPage({ params }: PageProps) {
  const agreement = await loadSignedAgreement((await params).bookingId);
  if (!agreement) notFound();

  // The wording is shown exactly as stored; only headings are styled.
  const [title, subtitle, ...lines] = agreement.content.split("\n");

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <p className={styles.toolbarTitle}>Booking #{agreement.bookingNumber}</p>
        <PrintButton className={styles.printButton} />
      </div>
      <article className={styles.sheet}>
        <header className={styles.sheetHeader}>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </header>
        {lines.map((line, index) => {
          if (line === "") return <div key={index} className={styles.gap} />;
          if (/^\d+\. /.test(line) && line === line.toUpperCase()) {
            return <h2 key={index}>{line}</h2>;
          }
          return (
            <p key={index} className={line.startsWith("- ") ? styles.bullet : undefined}>
              {line}
            </p>
          );
        })}
        {agreement.sha256 ? (
          <p className={styles.fingerprint}>
            Document fingerprint (SHA-256): {agreement.sha256}
          </p>
        ) : null}
      </article>
    </div>
  );
}
