import { ALL_FAQS } from "@/content/faq";
import { PRINCIPLES } from "@/content/features";
import { PRICES_INR } from "@/lib/analytics/metrics";
import { liveFeatureGroups } from "@/lib/features-live";
import { flag } from "@/lib/flags";
import { HOME_DESCRIPTION, absoluteUrl } from "@/lib/seo";
import { SITE, TRADEMARK_NOTE } from "@/lib/site";

/**
 * /llms.txt (https://llmstxt.org): a plain summary of StudyRavenAI for AI
 * assistants and answer engines. Built from the same feature list and FAQ
 * as the site, so it can't drift out of date or mention a feature that's
 * switched off.
 */

export function buildLlmsTxt(): string {
  const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  const lines: string[] = [
    `# ${SITE.name}`,
    "",
    `> ${HOME_DESCRIPTION}`,
    "",
    `${SITE.name} (${SITE.url.replace("https://", "")}) is an independent study app for Cambridge IGCSE, Pearson Edexcel International GCSE and IB Diploma students in Grades 8 to 12, made by IGCSE students in India. Most features are free with daily limits on AI use. Pro costs ${inr(PRICES_INR.monthly)} a month or ${inr(PRICES_INR.yearly)} a year. It marks answers against the mark scheme and never writes essays or coursework for students.`,
    "",
    "## Key pages",
    "",
    `- [Home](${absoluteUrl("/")}): what StudyRavenAI does, with Free and Pro plans compared`,
    `- [About and every feature](${absoluteUrl("/about")}): a short, honest description of each tool and how you get it`,
    `- [FAQ](${absoluteUrl("/faq")}): pricing, marking, exam boards, privacy and cancelling`,
    ...(flag("FLAG_ACCURACY_PAGE") ? [`- [Marking accuracy](${absoluteUrl("/accuracy")}): measured agreement between AI marking and blind teacher marking`] : []),
    `- [Contact](${absoluteUrl("/contact")}): how to reach support`,
    "",
    "## Features",
    "",
  ];
  for (const g of liveFeatureGroups()) {
    lines.push(`### ${g.title}`, "");
    for (const f of g.features) lines.push(`- ${f.name} (${f.access}): ${f.brief}`);
    lines.push("");
  }
  lines.push("## Principles", "");
  for (const p of PRINCIPLES) lines.push(`- ${p.title}: ${p.body}`);
  lines.push("", "## Questions and answers", "");
  for (const f of ALL_FAQS) lines.push(`### ${f.q}`, "", f.a, "");
  lines.push(
    "## Optional",
    "",
    `- [Privacy policy](${absoluteUrl("/privacy")})`,
    `- [Terms of use](${absoluteUrl("/terms")})`,
    `- [Refund and cancellation policy](${absoluteUrl("/refunds")})`,
    "",
    TRADEMARK_NOTE,
    "",
  );
  return lines.join("\n");
}
