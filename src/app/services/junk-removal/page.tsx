import {
  CtaBand,
  PageHero,
  marketingStyles as styles,
} from "@/components/marketing/marketing";
import { businessConfig, isConfirmedBusinessFact } from "@/config/business";
import { siteRoutes } from "@/config/site";
import { createPageMetadata } from "@/lib/page-metadata";

export const metadata = createPageMetadata(
  "Junk Removal & Hauling in Herriman, UT",
  "Junk removal, cleanouts, and item pickup in Herriman, Southwest Salt Lake County, and Northern Utah County. Request an estimate from Barnes Hauling and Disposal.",
  siteRoutes.junkRemoval,
);

export default function JunkRemovalPage() {
  const phone = businessConfig.contact.phone;
  const primaryAction = isConfirmedBusinessFact(phone)
    ? { label: "Call to Book", href: `tel:${phone.value}` }
    : { label: "See all services", href: siteRoutes.services };

  return (
    <>
      <PageHero
        eyebrow="Hauling & junk removal"
        title="When you want the loading handled."
        summary="Hauling is the better path for item pickup, cleanouts, and projects where labor, volume, weight, access, and material details need review before a price is confirmed."
        primaryAction={primaryAction}
        secondaryAction={{ label: "See all services", href: siteRoutes.services }}
      />
      <section className={styles.section}>
        <div className={styles.sectionInner}>
          <div className={styles.splitGrid}>
            <div className={styles.prose}>
              <h2>A project-based estimate, not a made-up flat rate.</h2>
              <p>
                Hauling prices can depend on item count, truck volume, labor,
                weight, stairs, access difficulty, distance, disposal fees, and
                specialty handling. Those inputs must be reviewed before a
                customer sees a final price.
              </p>
              <h3>Useful details for the future request</h3>
              <ul>
                <li>What needs to be removed and the approximate volume</li>
                <li>Where the material is located and how it can be accessed</li>
                <li>Heavy, mixed, or specialty materials</li>
                <li>Photos that help Barnes understand the project</li>
                <li>The service address and preferred timing</li>
              </ul>
            </div>
            <div className={styles.detailGrid}>
              <article className={styles.detailCard}>
                <h3>Best for reviewed estimates</h3>
                <p>
                  Cleanouts, mixed loads, uncertain volume, difficult access,
                  and projects that may need onsite confirmation.
                </p>
              </article>
              <article className={styles.detailCard}>
                <h3>No instant price yet</h3>
                <p>
                  Barnes has not confirmed public hauling prices or minimum
                  charges. This page will not invent them.
                </p>
              </article>
            </div>
          </div>
        </div>
      </section>
      <CtaBand
        title="Ready to clear the project?"
        text="Call to book your hauling, or compare dumpster rentals if you'd rather load it yourself."
        secondary={{ label: "Compare dumpster rentals", href: siteRoutes.dumpsterRental }}
      />
    </>
  );
}
