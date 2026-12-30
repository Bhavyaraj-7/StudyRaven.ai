/**
 * The public FAQ (/faq), its FAQPage structured data and /llms.txt all read
 * from here, so search engines, AI answer engines and students see the same
 * words. Every answer must stay true: start with the direct answer, keep it
 * under ~80 words, no invented numbers, and change it in the same pull
 * request as the feature it describes. Snap and mark is not mentioned while
 * its flag is off.
 */
import { PRICES_INR } from "@/lib/analytics/metrics";

export interface Faq {
  id: string;
  q: string;
  a: string;
  /** Optional follow-up link shown under the answer on /faq. */
  link?: { href: string; label: string };
}

export interface FaqGroup {
  title: string;
  items: Faq[];
}

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export const FAQ_GROUPS: FaqGroup[] = [
  {
    title: "The basics",
    items: [
      {
        id: "what-is-studyravenai",
        q: "What is StudyRavenAI?",
        a: "StudyRavenAI is a study app for IGCSE and IB students in Grades 8 to 12. It builds study plans around your exam dates, marks your mock tests against the mark scheme, brings back the marks you lose until you get them right, turns your notes into flashcards and quizzes, and includes a college guide. It's made by IGCSE students.",
        link: { href: "/about", label: "See every feature" },
      },
      {
        id: "which-exams",
        q: "Which exams and grades does StudyRavenAI cover?",
        a: "Cambridge IGCSE, Pearson Edexcel International GCSE and the IB Diploma, for students in Grades 8 to 12. You choose your board and subjects when you sign up, and add your exam dates once.",
      },
      {
        id: "who-makes-it",
        q: "Who makes StudyRavenAI?",
        a: "StudyRavenAI is made by IGCSE students in India who wanted a better way to revise for the exams they sit too. It is independent and not affiliated with Cambridge, Pearson Edexcel or the IB.",
      },
    ],
  },
  {
    title: "Price and plans",
    items: [
      {
        id: "is-it-free",
        q: "Is StudyRavenAI free?",
        a: "Yes. Most of StudyRavenAI is free, including mock tests, study plans, Win back marks, Studio, flashcards, the focus timer and Rook, the study sidekick. AI features have a daily limit on the free plan, for example 5 AI uses a day for mocks and Studio. You don't need a card to start.",
      },
      {
        id: "pro-price",
        q: "How much does StudyRavenAI Pro cost?",
        a: `Pro costs ${inr(PRICES_INR.monthly)} a month or ${inr(PRICES_INR.yearly)} a year. It removes the daily limit on AI uses for mocks and Studio, raises the other daily limits, and adds the AI tutor, the college guide and the essay coach.`,
        link: { href: "/#pricing", label: "Compare Free and Pro" },
      },
      {
        id: "cancel-refund",
        q: "How do I cancel Pro, and can I get a refund?",
        a: "You can cancel anytime in Settings, then Cancel plan. Cancelling stops the next renewal, and Pro stays active until the end of the period you've already paid for. Our refund and cancellation policy explains the cases where we refund a payment.",
        link: { href: "/refunds", label: "Read the refund policy" },
      },
    ],
  },
  {
    title: "Marking and revision",
    items: [
      {
        id: "how-marking-works",
        q: "How does StudyRavenAI mark mock tests?",
        a: "You sit a timed one-hour mock on any topic, or from a past paper you upload, and type your answers. StudyRavenAI marks each answer point by point against the mark scheme and shows which point earned or lost each mark, with a topic-by-topic breakdown and feedback.",
      },
      {
        id: "can-marking-be-wrong",
        q: "Can the AI marking be wrong?",
        a: "Yes, AI marking can make mistakes, so every mark comes with a receipt showing the mark-scheme point it was given for. If a mark looks wrong, tap Flag this mark and we review it. Predicted grades are always labelled as predictions.",
      },
      {
        id: "win-back-marks",
        q: "What is Win back marks?",
        a: "Every mark you drop in a mock comes back as a retry after 1, 3, 7 and 21 days, marked the same way each time, until you get it right. The free plan includes 3 retries a day.",
      },
      {
        id: "command-words",
        q: "What do command words like describe, explain and evaluate mean?",
        a: "State means give a fact with no reason. Describe means say what happens or what the data shows. Explain means say why or how, and each linked reason usually earns a mark. Evaluate means weigh both sides and finish with a judgement. StudyRavenAI's mark schemes page shows what examiners want for each command word.",
      },
      {
        id: "notes-to-flashcards",
        q: "Can StudyRavenAI turn my notes into flashcards and quizzes?",
        a: "Yes. In Studio you give a topic, upload your notes or paste a link to a web page, and get a study guide, summary, slides, flashcards, a mind map and a quiz from the same material. For very long documents, Studio uses the first part of the text. The free plan includes 5 AI uses a day.",
      },
      {
        id: "study-plan",
        q: "Can StudyRavenAI make a study plan around my exam dates?",
        a: "Yes. Add your subjects and exam dates once, and StudyRavenAI builds a 7-day plan with three tasks a day, weighted towards your nearest exams. You can also add every exam date and deadline to Google, Apple or Outlook calendar.",
      },
    ],
  },
  {
    title: "Trust and privacy",
    items: [
      {
        id: "essays",
        q: "Will StudyRavenAI write my essays or coursework?",
        a: "No. StudyRavenAI explains, marks and coaches, but it will not write essays or coursework for you. The essay coach gives feedback on your own drafts: structure, clarity and what's missing.",
      },
      {
        id: "data",
        q: "Is my data safe on StudyRavenAI?",
        a: "Other students can never see your answers. We don't sell data, run ads or use trackers. You can export or delete your data from Settings at any time.",
        link: { href: "/privacy", label: "Read the privacy policy" },
      },
      {
        id: "affiliation",
        q: "Is StudyRavenAI affiliated with Cambridge, Pearson Edexcel or the IB?",
        a: "No. Cambridge, IGCSE, Pearson Edexcel and IB are trademarks of their owners. StudyRavenAI is independent and not endorsed by or affiliated with them.",
      },
      {
        id: "contact",
        q: "How do I contact StudyRavenAI?",
        a: "Email us about your account, billing, your data, a mark you think is wrong, or anything else. The contact page has our email address.",
        link: { href: "/contact", label: "Contact us" },
      },
    ],
  },
];

export const ALL_FAQS: Faq[] = FAQ_GROUPS.flatMap((g) => g.items);
