/**
 * Structured data for search and AI answer engines. Escapes "<" so text in
 * the data can never close the script tag early.
 */
export default function JsonLd({ data }: { data: unknown }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
