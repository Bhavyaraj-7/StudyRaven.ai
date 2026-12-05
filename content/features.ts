/**
 * One honest line or two for every feature that exists today, used by the
 * About page. Keep it true: if a feature changes or is removed, change it
 * here in the same pull request.
 */
export type Access = "Free" | "Free, 5 AI uses a day" | "Free, 15 messages a day" | "Free, 3 retries a day" | "Free, 2 photos a day" | "Pro";

export interface Feature {
  name: string;
  href: string;
  brief: string;
  access: Access;
}

export interface FeatureGroup {
  title: string;
  intro: string;
  features: Feature[];
}

export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    title: "Practise and get marked",
    intro: "Answer real exam-style questions and see exactly where the marks went.",
    features: [
      {
        name: "Mock tests",
        href: "/mocks",
        brief:
          "A timed one-hour paper on any topic, or from a past paper you upload. Type your answers and get a score, topic-by-topic breakdown and feedback against the mark scheme.",
        access: "Free, 5 AI uses a day",
      },
      {
        name: "Snap and mark",
        href: "/snap",
        brief:
          "Photograph a question and your handwritten answer. Check what we read, then see every mark won and lost against the mark scheme; lost marks go into Win back. Photos are never stored.",
        access: "Free, 2 photos a day",
      },
      {
        name: "Win back marks",
        href: "/fix",
        brief:
          "Every mark you drop in a mock comes back for another go after 1, 3, 7 and 21 days, marked the same way each time, until it's yours for good.",
        access: "Free, 3 retries a day",
      },
      {
        name: "Mark schemes",
        href: "/marks",
        brief:
          "What examiners want for each command word (state, describe, explain, evaluate) and how many points each mark needs, so you stop losing marks to wording.",
        access: "Free",
      },
      {
        name: "AI tutor",
        href: "/papers",
        brief:
          "Ask a doubt, paste a question or attach a paper from your library, and get a step-by-step explanation of what the mark scheme is looking for.",
        access: "Pro",
      },
      {
        name: "Daily drill",
        href: "/dashboard",
        brief: "Five quick questions a day on a subject and topic you pick, with a streak to keep you coming back.",
        access: "Free",
      },
    ],
  },
  {
    title: "Learn and remember",
    intro: "Turn your notes into material you can actually revise from.",
    features: [
      {
        name: "Studio",
        href: "/studio",
        brief:
          "Give a topic, upload your notes or paste a link to a web page, and get a study guide, summary, slides, flashcards, a mind map and a quiz from the same material. Summaries and flashcards can be read aloud.",
        access: "Free, 5 AI uses a day",
      },
      {
        name: "Flashcards",
        href: "/flashcards",
        brief: "Review your saved decks with keyboard shortcuts and shuffle. Cards you miss come back sooner until you know them.",
        access: "Free",
      },
      {
        name: "Focus",
        href: "/focus",
        brief: "A 25-minute focus timer with 5-minute breaks. Pick a subject; every finished session is saved to your study log.",
        access: "Free",
      },
    ],
  },
  {
    title: "Plan and track",
    intro: "Know what to do today and how far you've come.",
    features: [
      {
        name: "Home",
        href: "/dashboard",
        brief: "Your day at a glance: exam countdowns, this week's plan and your open tasks.",
        access: "Free",
      },
      {
        name: "Rook, your study sidekick",
        href: "/dashboard",
        brief:
          "Tap the raven on any page (or press Ctrl+J) and ask what to study next, to plan your week, to explain a topic or to quiz you. Rook reads your own subjects, mocks and plan, and can add a task, make flashcards, log your time or set up a focus session or mock, only when you tap. Anything it saves can be undone.",
        access: "Free, 15 messages a day",
      },
      {
        name: "Subjects",
        href: "/subjects",
        brief: "Add your subjects and exam dates once. Everything else uses them.",
        access: "Free",
      },
      {
        name: "Schedule",
        href: "/schedule",
        brief: "Generate a study plan around your test dates, set deadline reminders, email it to yourself, and add every exam date and deadline to Google, Apple or Outlook calendar.",
        access: "Free",
      },
      {
        name: "Paper tracker",
        href: "/tracker",
        brief:
          "Log each past paper you sit and the mark you gave it. A year-by-series grid shows what you've covered, and it suggests the next paper to try.",
        access: "Free",
      },
      {
        name: "Study log",
        href: "/log",
        brief: "Twelve weeks of your studying as a heatmap: focus sessions, time you add, mocks, drills and past papers, with time per subject.",
        access: "Free",
      },
      {
        name: "Stats",
        href: "/stats",
        brief: "Your average mock score, predicted grade, study streak and tasks done, with progress for each subject.",
        access: "Free",
      },
      {
        name: "Gmail and Google Classroom",
        href: "/dashboard",
        brief: "Connect them to bring school deadlines and assignments in automatically. In beta.",
        access: "Free",
      },
    ],
  },
  {
    title: "Beyond exams",
    intro: "For students already thinking about university.",
    features: [
      {
        name: "College guide",
        href: "/college",
        brief:
          "A readiness score, a roadmap from your grade to applications, a GPA calculator, an admissions counsellor to chat with, an application tracker, scholarships and live opportunities.",
        access: "Pro",
      },
      {
        name: "Essay coach",
        href: "/college",
        brief:
          "Feedback on your own essay drafts: structure, clarity and what's missing. It never writes the essay for you.",
        access: "Pro",
      },
    ],
  },
];

export const PRINCIPLES: { title: string; body: string }[] = [
  {
    title: "Honest marks",
    body: "Predicted grades always say they are predictions. We never invent numbers, reviews or results.",
  },
  {
    title: "Your work stays yours",
    body: "Other students can never see your answers. We don't sell data, run ads or use trackers.",
  },
  {
    title: "We help you learn, not cheat",
    body: "StudyRavenAI explains, marks and coaches. It will not write your essays or coursework.",
  },
  {
    title: "Priced for students in India",
    body: "Most of StudyRavenAI is free. Pro is ₹299 a month or ₹2,499 a year, and you can cancel anytime.",
  },
];
