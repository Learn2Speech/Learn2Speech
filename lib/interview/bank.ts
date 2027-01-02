// Interview mode: the question bank, written here in code so starting a round costs nothing (no Claude call).
// Every question is about experiences, school, goals or skills. None asks about health, family, money, religion,
// politics, identity or immigration (the same rule the coach follows, lib/qa/prompts.ts). Pure, so it can be tested.
import { quickTopicProblem } from "@/lib/topic/check-topic";
import type { Difficulty } from "@/lib/qa/types";
import { cleanText } from "@/lib/qa/validate";

export type InterviewType = "college" | "job" | "scholarship" | "club";
export const INTERVIEW_TYPES: Record<InterviewType, { label: string; role: string }> = {
  college: { label: "College", role: "a college admissions interview" },
  job: { label: "First job", role: "an interview for a first part-time or summer job" },
  scholarship: { label: "Scholarship", role: "a scholarship interview" },
  club: { label: "Club role", role: "an interview for a club, team or student leadership role" },
};
export const INTERVIEW_TYPE_NAMES = Object.keys(INTERVIEW_TYPES) as InterviewType[];
export const isInterviewType = (x: unknown): x is InterviewType => typeof x === "string" && x in INTERVIEW_TYPES;

// The same three level keys as speech Q&A (so the database check doesn't change), with interview names
export const INTERVIEW_LEVELS: Record<Difficulty, { label: string; who: string }> = {
  friendly: { label: "Friendly", who: "A warm interviewer who helps you get going" },
  judge: { label: "Standard", who: "A typical interviewer who asks for examples" },
  grill: { label: "Tough", who: "A demanding interviewer who asks follow-up style questions" },
};

// warm: open, easy starts. probing: asks for a specific time, a weakness, or a reason you're the right pick.
type Bank = { warm: string[]; probing: string[] };
export const BANK: Record<InterviewType, Bank> = {
  college: {
    warm: [
      "Tell me a little about yourself.",
      "Why are you interested in this college?",
      "What subject do you enjoy most in school, and why?",
      "What do you like to do outside of class?",
      "What do you hope to study, and what draws you to it?",
      "Tell me about a book, article or video that made you think recently.",
      "What would you add to our campus community?",
      "What is an activity you have stuck with for a long time?",
      "Who is a teacher who has helped you, and how?",
      "What are you most looking forward to about college?",
      "How would your friends describe you?",
      "What do you want to get better at in the next few years?",
    ],
    probing: [
      "Tell me about a time you struggled in a class and what you did about it.",
      "Describe a time you changed your mind about something important.",
      "What is a mistake you made, and what did you learn from it?",
      "Tell me about a time you worked with someone you disagreed with.",
      "What is the hardest thing you have taught yourself?",
      "Why should we pick you over another strong student?",
      "Tell me about a project you led and what you would do differently.",
      "What is one weakness you are working on, and how?",
      "Describe a problem in your school or town you would like to help solve.",
      "Tell me about a time you took a risk and it didn't work out.",
      "What will you do if your first-choice major turns out to be wrong for you?",
      "What is something on your application you want to explain in more detail?",
    ],
  },
  job: {
    warm: [
      "Tell me a little about yourself.",
      "Why do you want to work here?",
      "What do you know about what we do?",
      "What are you good at?",
      "What hours and days are you able to work?",
      "What school subject or activity has prepared you for this job?",
      "How do you like to learn something new?",
      "What do you hope to get out of this job?",
      "How would a teacher or coach describe you?",
      "What makes a customer leave happy?",
      "Do you prefer working alone or with a team, and why?",
      "Where do you see yourself a year from now?",
    ],
    probing: [
      "Tell me about a time you had to deal with a difficult person.",
      "Describe a time you were very busy. How did you decide what to do first?",
      "Tell me about a mistake you made and how you fixed it.",
      "What would you do if a coworker wasn't doing their share?",
      "Tell me about a time you showed up for something even when it was hard.",
      "What would you do if a customer was upset about something that wasn't your fault?",
      "Tell me about a time you followed instructions carefully to get something right.",
      "What is one weakness you have, and what are you doing about it?",
      "Describe a time you went beyond what was expected.",
      "Why should we hire you instead of someone with more experience?",
      "Tell me about a time you got feedback you didn't like. What did you do?",
      "What would you do if you saw a coworker break a rule?",
    ],
  },
  scholarship: {
    warm: [
      "Tell me a little about yourself.",
      "Why did you apply for this scholarship?",
      "What are your goals after high school?",
      "What subject are you most excited to keep learning?",
      "Tell me about an activity you care about.",
      "Who has inspired you, and why?",
      "What are you proudest of in high school?",
      "How do you spend your free time?",
      "What does success look like to you in five years?",
      "What is a skill you have that people might not expect?",
      "How have you helped others in your school or community?",
      "What do you want us to remember about you?",
    ],
    probing: [
      "Tell me about a challenge you faced and how you got through it.",
      "Describe a time you led a group toward a goal.",
      "What is a failure that taught you something?",
      "How would this scholarship help you reach your goals?",
      "Tell me about a time you stood up for what was right.",
      "What problem in the world would you most like to work on, and why?",
      "Tell me about a time you had to balance many commitments.",
      "Why do you deserve this scholarship more than other applicants?",
      "Describe a time you made a difference for someone else.",
      "What is one thing you would change about your school, and how?",
      "Tell me about a time you had to keep going after a setback.",
      "How will you give back once you reach your goals?",
    ],
  },
  club: {
    warm: [
      "Tell me a little about yourself.",
      "Why do you want this role?",
      "What do you enjoy about this club or team?",
      "What skills would you bring to the group?",
      "How much time can you give to this role each week?",
      "What is one idea you have for the group this year?",
      "Who is a leader you admire, and why?",
      "What have you learned from being a member so far?",
      "How do you keep yourself organized?",
      "How would you help new members feel welcome?",
      "What does a good team meeting look like to you?",
      "What would you like the group to be known for?",
    ],
    probing: [
      "Tell me about a time you led others. What went well and what didn't?",
      "What would you do if two members were in a conflict?",
      "Describe a time you had to motivate people who had lost interest.",
      "Tell me about a time you made a decision some people didn't like.",
      "What would you do if a project was falling behind before a deadline?",
      "What is one weakness you would need to work on in this role?",
      "Tell me about a time you had to admit you were wrong.",
      "How would you handle a member who keeps missing meetings?",
      "Why are you a better fit for this role than other candidates?",
      "Describe a time you balanced this group with schoolwork.",
      "What is something the group does now that you would change, and why?",
      "Tell me about a time you helped someone else improve.",
    ],
  },
};

// How many probing questions a round gets at each level
const PROBING_SHARE: Record<Difficulty, number> = { friendly: 0, judge: 0.5, grill: 0.75 };

// `count` questions: the level's mix of warm and probing, none from `avoid` (the last round's) unless the bank runs
// out. The first is always warm, so every round starts easy. `random` returns 0 <= x < 1 (Math.random by default).
export function pickQuestions(type: InterviewType, difficulty: Difficulty, count: number, avoid: string[] = [], random = Math.random): string[] {
  const bank = BANK[type];
  const avoided = new Set(avoid);
  const shuffle = (list: string[]) => {
    const fresh = list.filter((q) => !avoided.has(q)), old = list.filter((q) => avoided.has(q));
    const mix = (a: string[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    return [...mix(fresh), ...mix(old)];
  };
  const probing = Math.min(count - 1, Math.round(count * PROBING_SHARE[difficulty]));
  const warm = shuffle(bank.warm).slice(0, count - probing);
  const hard = shuffle(bank.probing).slice(0, probing);
  // warm first, then the probing ones, so the round gets harder as it goes
  return [...warm, ...hard];
}

export const MAX_PURPOSE_CHARS = 120;

// "What is it for?": optional. Cleaned, capped and given the free typed-topic check. null = fine, else a message.
export function cleanPurpose(raw: unknown): string {
  return typeof raw === "string" ? cleanText(raw).replace(/[{}[\]`\\]/g, "").slice(0, MAX_PURPOSE_CHARS).trim() : "";
}
export function purposeProblem(purpose: string): string | null {
  if (!purpose) return null;
  return quickTopicProblem(purpose) ? "That doesn't say what the interview is for. Add a few words, like \"Biology major at a state college\", or leave it empty." : null;
}

export type InterviewContext = { type: InterviewType; purpose: string | null };

// The saved context (jsonb), checked before use
export function readInterviewContext(x: unknown): InterviewContext | null {
  const c = x as { type?: unknown; purpose?: unknown } | null;
  if (!c || !isInterviewType(c.type)) return null;
  const purpose = cleanPurpose(c.purpose);
  return { type: c.type, purpose: purpose || null };
}
