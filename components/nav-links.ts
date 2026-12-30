// Every place the site lists its pages (top bar, side menu, practice switch, footer) reads them from here, so the
// names and the order always match. Record and Upload are one pair everywhere: the same speech, spoken here or
// brought in as a file. The menus draw them together on an orange tint (bg-pair in globals.css).
import { AudioWaveform, Brain, BriefcaseBusiness, GraduationCap, Hourglass, Heart, History, Info, Lightbulb, MessageCircle, Mic, Shuffle, Timer, TrendingUp, Upload, type LucideIcon } from "lucide-react";

export type NavItem = { title: string; href: string; Icon: LucideIcon; hint: string; isNew?: boolean };

// what you do first, so it is always listed first
export const WARM_UP: NavItem = { title: "Warm up", href: "/warm-up", Icon: AudioWaveform, hint: "Three minutes before you speak" };
export const OWN_SPEECH: NavItem[] = [
  { title: "Record", href: "/record", Icon: Mic, hint: "Say it here, in your browser" },
  { title: "Upload", href: "/upload", Icon: Upload, hint: "Already recorded? Send the file" },
];
export const OTHER_WAYS: NavItem[] = [
  { title: "Impromptu", href: "/impromptu", Icon: Shuffle, hint: "Speak on a surprise topic", isNew: true },
  { title: "No-um game", href: "/no-um", Icon: Hourglass, hint: "Talk until your first um" },
  { title: "Memorize", href: "/memorize", Icon: Brain, hint: "Learn a script by heart" },
  { title: "Timer", href: "/timer", Icon: Timer, hint: "Time cards for a speaker" },
  { title: "Interview", href: "/interview", Icon: BriefcaseBusiness, hint: "Answer interview questions out loud" },
];
export const YOURS: NavItem[] = [
  { title: "History", href: "/history", Icon: History, hint: "Every recording and its feedback" },
  { title: "Progress", href: "/progress", Icon: TrendingUp, hint: "Trends, goals and reminders" },
];
export const HELP: NavItem[] = [
  { title: "Tutorial", href: "/demo", Icon: GraduationCap, hint: "Walk through a sample result" },
  { title: "Speaking tips", href: "/tips", Icon: Lightbulb, hint: "Help with each kind of speech" },
  { title: "Contact us", href: "/contact", Icon: MessageCircle, hint: "Ask a question or report a problem" },
  { title: "Support us", href: "/support", Icon: Heart, hint: "Help keep Learn2Speech free" },
  { title: "About", href: "/about", Icon: Info, hint: "Why we built this" },
];

// each tips page, listed under "Speaking tips" in the Help menu. Written out here so the top bar doesn't ship the
// whole text of lib/tips/tips.ts to the browser; tests/tips.test.ts fails if the two drift apart.
export const TIP_GROUPS = [
  { name: "For any speech", pages: [
    { title: "Filler words", href: "/how-to-stop-saying-um" },
    { title: "Pauses", href: "/tips/pauses" },
    { title: "Pace", href: "/tips/speaking-pace" },
    { title: "Impromptu", href: "/tips/impromptu" },
  ] },
  // the more specific ones go last
  { name: "For a certain occasion", pages: [
    { title: "Class talks", href: "/tips/class-presentation" },
    { title: "Interviews", href: "/tips/job-interview" },
    { title: "Debate", href: "/tips/debate" },
    { title: "Model UN", href: "/tips/model-un" },
  ] },
];
export const TIP_PAGES = TIP_GROUPS.flatMap((group) => group.pages);
