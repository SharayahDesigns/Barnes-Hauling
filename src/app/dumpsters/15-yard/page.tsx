import { DumpsterSizePage } from "@/components/marketing/dumpster-size-page";
import { siteRoutes } from "@/config/site";
import { createPageMetadata } from "@/lib/page-metadata";

// Prices come from the live catalog; refresh at most once a minute.
export const revalidate = 60;

export const metadata = createPageMetadata(
  "15-Yard Dumpster Rental in Herriman, UT",
  "Rent a 15-yard roll-off dumpster in Herriman and the southwest Salt Lake valley. Current prices, included weight, rental lengths, and what can go in it, including dirt, sod, and concrete.",
  siteRoutes.dumpster15,
);

export default function FifteenYardPage() {
  return <DumpsterSizePage slug="15-yard" />;
}
