import { businessConfig, isConfirmedBusinessFact } from "@/config/business";
import { siteRoutes } from "@/config/site";
import { getSiteUrl } from "@/lib/site-url";

// LocalBusiness structured data so search engines can show the business name,
// phone, service area and services. Pending facts (street address, hours) are
// left out until they're confirmed in src/config/business.ts.
export function LocalBusinessSchema() {
  const siteUrl = getSiteUrl();
  const abs = (path: string) => new URL(path, siteUrl).toString();
  const { identity, contact, operations } = businessConfig;

  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": abs("/#business"),
    name: identity.name.value,
    url: abs(siteRoutes.home),
    image: abs("/images/OG-barnesImage.jpg"),
    logo: abs("/images/apple-touch-icon.png"),
    description:
      "Roll-off dumpster rentals and junk removal in Herriman, Utah, serving Southwest Salt Lake County and Northern Utah County.",
    priceRange: "$$",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Herriman",
      addressRegion: "UT",
      addressCountry: "US",
    },
    areaServed: isConfirmedBusinessFact(operations.serviceAreas)
      ? operations.serviceAreas.value.map((name) => ({ "@type": "Place", name: `${name}, UT` }))
      : undefined,
    telephone: isConfirmedBusinessFact(contact.phone) ? `+1-${contact.phone.value}` : undefined,
    email: isConfirmedBusinessFact(contact.email) ? contact.email.value : undefined,
    sameAs: isConfirmedBusinessFact(contact.facebookUrl) ? [contact.facebookUrl.value] : undefined,
    makesOffer: [
      {
        "@type": "Offer",
        itemOffered: { "@type": "Service", name: "Dumpster rental", url: abs(siteRoutes.dumpsterRental) },
      },
      {
        "@type": "Offer",
        itemOffered: { "@type": "Service", name: "Junk removal and hauling", url: abs(siteRoutes.junkRemoval) },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      // JSON.stringify output with "<" escaped so it can't close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
    />
  );
}
