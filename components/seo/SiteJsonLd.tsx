import { SITE } from "@/lib/site";

/**
 * Tells Google the site's name ("StudyRavenAI") so search results show it
 * instead of the bare domain or an old title. Google reads the WebSite name
 * from the home page only. No email, people or ratings in here on purpose.
 */
export default function SiteJsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE.url}/#website`,
        url: `${SITE.url}/`,
        name: SITE.name,
        alternateName: ["StudyRaven AI", "studyravenai.com"],
        publisher: { "@id": `${SITE.url}/#organization` },
        inLanguage: "en",
      },
      {
        "@type": "Organization",
        "@id": `${SITE.url}/#organization`,
        name: SITE.name,
        url: `${SITE.url}/`,
        logo: `${SITE.url}/brand/studyraven-logo-128.png`,
      },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}
