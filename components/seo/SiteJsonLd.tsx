import JsonLd from "@/components/seo/JsonLd";
import { PRICES_INR } from "@/lib/analytics/metrics";
import { liveFeatureGroups } from "@/lib/features-live";
import { HOME_DESCRIPTION } from "@/lib/seo";
import { SITE } from "@/lib/site";

/**
 * Home page structured data: the site's name (so Google shows "StudyRavenAI"
 * instead of the bare domain), the organisation, and the app itself with
 * its real prices and features, for search and AI answer engines. No email,
 * people, ratings or reviews in here on purpose: we never invent them.
 */
export default function SiteJsonLd() {
  const home = `${SITE.url}/`;
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${home}#website`,
        url: home,
        name: SITE.name,
        alternateName: ["StudyRaven AI", "studyravenai.com"],
        description: HOME_DESCRIPTION,
        publisher: { "@id": `${home}#organization` },
        inLanguage: "en",
      },
      {
        "@type": "Organization",
        "@id": `${home}#organization`,
        name: SITE.name,
        url: home,
        logo: `${SITE.url}/brand/studyraven-logo-128.png`,
        description: "StudyRavenAI is an independent study app for IGCSE and IB students, made by IGCSE students in India.",
      },
      {
        "@type": "WebApplication",
        "@id": `${home}#app`,
        name: SITE.name,
        url: home,
        description: HOME_DESCRIPTION,
        applicationCategory: "EducationalApplication",
        operatingSystem: "Any (runs in a web browser)",
        browserRequirements: "Requires a modern web browser with JavaScript.",
        inLanguage: "en",
        publisher: { "@id": `${home}#organization` },
        audience: {
          "@type": "EducationalAudience",
          educationalRole: "student",
          audienceType: "IGCSE and IB students in Grades 8 to 12",
        },
        educationalLevel: ["IGCSE", "International GCSE", "IB Diploma"],
        featureList: liveFeatureGroups().flatMap((g) => g.features.map((f) => `${f.name}: ${f.brief}`)),
        offers: [
          {
            "@type": "Offer",
            name: "Free",
            price: 0,
            priceCurrency: "INR",
            description: "Most features, with daily limits on AI use. No card needed.",
          },
          {
            "@type": "Offer",
            name: "Pro (monthly)",
            price: PRICES_INR.monthly,
            priceCurrency: "INR",
            priceSpecification: { "@type": "UnitPriceSpecification", price: PRICES_INR.monthly, priceCurrency: "INR", billingDuration: "P1M" },
          },
          {
            "@type": "Offer",
            name: "Pro (yearly)",
            price: PRICES_INR.yearly,
            priceCurrency: "INR",
            priceSpecification: { "@type": "UnitPriceSpecification", price: PRICES_INR.yearly, priceCurrency: "INR", billingDuration: "P1Y" },
          },
        ],
      },
    ],
  };
  return <JsonLd data={data} />;
}
