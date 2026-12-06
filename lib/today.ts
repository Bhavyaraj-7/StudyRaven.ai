import { seriesLabel, type Series } from "./papers";

/**
 * Today: one short plan for the day, built only from the student's own
 * data (marks due in Win back, their nearest exam, what they've already
 * done today). Three items at most, each ticked by real activity.
 */
export interface TodayInput {
  /** Every question due in Win back; marks counts only those not yet won back. */
  due: { count: number; marks: number };
  attemptsToday: number;
  drillToday: boolean;
  focusMinutesToday: number;
  paperToday: boolean;
  nextExam: { subject: string; days: number } | null;
  nextPaper: { year: number; series: Series } | null;
}

export interface TodayItem {
  key: "winback" | "drill" | "focus" | "paper";
  title: string;
  detail: string;
  href: string;
  minutes: number;
  done: boolean;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function buildToday(i: TodayInput): { items: TodayItem[]; done: number; minutesLeft: number } {
  const items: TodayItem[] = [];

  if (i.due.count > 0) {
    items.push({
      key: "winback",
      // Questions already won back come round again for review; their marks
      // aren't "to win back", so a queue of only those reads as a review.
      title: i.due.marks > 0 ? `Win back ${plural(i.due.marks, "mark", "marks")}` : `Review ${plural(i.due.count, "question", "questions")} you won back`,
      detail: `${plural(i.due.count, "question is", "questions are")} due. Retry each once.`,
      href: "/fix",
      minutes: Math.min(15, 3 * i.due.count),
      done: false,
    });
  } else if (i.attemptsToday > 0) {
    items.push({ key: "winback", title: "Win back: all caught up", detail: `${plural(i.attemptsToday, "retry", "retries")} done today.`, href: "/fix", minutes: 0, done: true });
  }

  items.push({
    key: "drill",
    title: "Daily drill",
    detail: i.nextExam ? `5 quick questions. ${i.nextExam.subject} is your nearest exam.` : "5 quick questions on a topic you pick.",
    href: "#drill",
    minutes: 5,
    done: i.drillToday,
  });

  const soon = i.nextExam && i.nextExam.days <= 30;
  if (soon && i.nextPaper) {
    items.push({
      key: "paper",
      title: `Past paper: ${seriesLabel(i.nextPaper.series)} ${i.nextPaper.year}`,
      detail: `${i.nextExam!.subject} exam in ${plural(i.nextExam!.days, "day", "days")}. Mark it with the scheme, then log it.`,
      href: "/tracker",
      minutes: 60,
      done: i.paperToday,
    });
  } else {
    items.push({
      key: "focus",
      title: i.nextExam ? `25 minutes of ${i.nextExam.subject}` : "One 25-minute focus session",
      detail: "Pick one task, start the timer, phone away.",
      href: "/focus",
      minutes: 25,
      done: i.focusMinutesToday >= 25,
    });
  }

  return {
    items,
    done: items.filter((x) => x.done).length,
    minutesLeft: items.filter((x) => !x.done).reduce((n, x) => n + x.minutes, 0),
  };
}
