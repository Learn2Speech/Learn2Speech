// Privacy policy. Plain text only, so it stays a Server Component (no "use client").
// Like /terms it lives in (app) for the sidebar layout, and anyone can read it without logging in.
// Keep it honest: every line should match what the app really does. If the code changes
// (new data, new service, new way to delete), update this page and the date below.
import type { Metadata } from "next";
import Link from "next/link";
import ReadingPage from "@/components/reading-page";

export const metadata: Metadata = { title: "Privacy Policy" };

type Section = { id?: string; heading: string; body?: string; points?: string[] };

const SECTIONS: Section[] = [
  {
    heading: "The short version",
    points: [
      "We collect what the app needs to coach you: your email, your recordings, and the results we make from them.",
      "Only you can see your recordings and results. The database itself enforces this, and you can delete any recording at any time.",
      "We don't sell your data, show ads, or use tracking or analytics tools.",
      "Your audio is sent to AssemblyAI for transcription, and the transcript (plus your speech topic, the kind of speech you picked and parts of your script, if you add them) to Anthropic (Claude) for feedback. Nobody else gets it.",
      "Q&A practice answers are never saved as audio by us: each one goes from your browser through our server to AssemblyAI to be turned into text (see AssemblyAI below).",
    ],
  },
  {
    heading: "What we collect",
    points: [
      "Account: your email address and password. Your password is stored scrambled (hashed) by our login provider, Supabase; we never see it. If you sign in with Google, we receive your email address and name from Google, and use them only to create your account and log you in.",
      "Recordings: the audio files you upload or record in your browser, their original file names and sizes, and when you uploaded them.",
      "Results: the transcript of each recording (every word with its timing), your pace, filler word and pause measurements, the coaching feedback, and the speech topic, kind of speech and script you added, if any. When you redo a speech, the new results also note which earlier recording they redo, so the two can be shown side by side.",
      "Practice settings saved with your account: your weekly practice goal on the History page, the personal goals you set on the Progress page (pace, filler words and long pauses), and, if you use it, the date you started your progress chart fresh. If you turn on practice reminders: the day you picked, your next speech date if you add one, your time zone (so emails arrive on the right day), when you turned them on, and when we last emailed you. Also that you've seen the welcome shown to new accounts, and your app settings, so they're the same next time you log in: light or dark mode, button sounds, the Space shortcut, whether to show the impromptu introduction, your impromptu speech length, thinking time and time signals, the live filler counter, whether the side menu is hidden, and the two switches on the History page, whether results offer Q&A, and whether the Q&A coach speaks out loud and in which voice. Deleting your account deletes all of these. Your streak isn't saved anywhere; it's worked out from your recordings each time you open History.",
      "Q&A practice (only if you use it, after a recording): the questions the coach asked, the text of your spoken answers, how long each answer was, its filler word count, the coach's reply, scores, answer checklist, model answer and practice step, and the questions you flag to practice again. The audio of your answers is never stored. Deleting the recording, or your account, deletes them.",
      "Interview practice (only if you use it): the interview type you picked, what it's for if you type it, the questions, the text of your spoken answers, how long each was, its filler word count, the coach's reply and scores, and the interview questions you flag. Interview answers can be more personal than a speech, so we suggest leaving out things you want kept private, like health or family details; the coach is told never to ask about or repeat them. The audio is never stored. \"Delete my interview practice\" on the Interview page deletes all of it at once, and so does deleting your account.",
      "Feedback (only if you send it from the Contact page, or suggest a tip on the Speaking tips page, which counts as a Contact message below): what it's about, your message, and your account, so we can reply. Only our team can read it, and deleting your account deletes it.",
      "Small browser settings: one login cookie and a few settings saved in your browser. They're listed under Cookies and browser storage below.",
    ],
  },
  {
    heading: "How we use it",
    body: "Only to run Learn2Speech: to log you in, store your recordings, analyze them, and show you your results and history. We only email you about your account (like a sign-in code), in reply to messages you send us, or with practice reminders if you turn them on: they're off unless you choose them on the Progress page, come at most once a week, and every one has a one-click unsubscribe link. We never send marketing emails. We don't use your recordings or results for anything else, and we don't sell or rent your information to anyone.",
  },
  {
    // the cookie notice links here (/privacy#cookies), so keep this list exactly in step with the code
    id: "cookies",
    heading: "Cookies and browser storage",
    points: [
      "Login cookie: set by our login provider, Supabase, so you stay signed in. The app can't work without it, so it can't be turned off; logging out removes it.",
      "Settings saved in your browser (not cookies): the app settings listed under practice settings above, which login they belong to, when you were last active (to log you out after 30 minutes away), that you closed the cookie notice, whether you read the home page stop by stop or all at once, that you've seen the welcome for new accounts, your best time in the No-um game, and in Memorize mode the script you're learning, its round and the words you peeked at (it reaches us only if you record a final take). While you're logged in, the app settings are also saved with your account; logging out goes back to light mode and removes the others from the browser. While a recording is uploading, the address of the unfinished upload is also kept, so a dropped connection can carry on where it stopped; it's removed when the upload finishes. Clearing your browser's site data removes them.",
      "Sign-in return cookie: when you press Continue with Google, a cookie remembers for up to 10 minutes which Learn2Speech page to bring you back to, and is removed as soon as you're back.",
      "For one browser tab only: if the age check at sign-up doesn't pass, the tab remembers it until you close it.",
      "We don't use advertising, analytics or tracking cookies, and nothing follows you to other websites.",
      "Do Not Track: because we don't track you across sites or collect analytics, every visitor already gets what a Do Not Track signal asks for.",
    ],
  },
  {
    heading: "Services that handle your data",
    points: [
      "Supabase stores your account, recordings and results. Recordings are kept in a private storage area, and each person can only reach their own files and results.",
      "AssemblyAI turns your audio into text. We give it a temporary link to your recording that stops working after 10 minutes, and as soon as the transcript is done we ask AssemblyAI to delete its copy of the audio and text. Q&A practice answers are sent to AssemblyAI straight from our server's memory, without being stored on our side; if its one-request transcriber fails, they're uploaded to AssemblyAI directly and we ask it to delete the audio and text as soon as the transcript is done. If you pick one of the Q&A coach's natural voices, AssemblyAI also turns the coach's words (its questions, its first reply to each answer, and model answers you choose to hear) into speech. Only the coach's words are sent for this, never your voice, your name or your email, and we don't store the speech it sends back; your browser keeps it for a day so replays are free. AssemblyAI may use the audio and text we send it, including Q&A and interview answers and the coach's words, to improve its service, including to train its models.",
      "Anthropic (Claude) writes your coaching feedback from your transcript and speaking stats, checks the speech topic you type (if you add one) before feedback starts, writes the Q&A coach's questions from your speech's transcript and its reply to each answer (Q&A or interview practice) from that answer's text and, for interviews, the type and what it's for, and checks messages sent from the Contact page to filter out junk and sort them by topic. Once a week it also summarizes recent Contact messages for our team, without names or email addresses unless you typed them in the message. If you add a script, we compare it with your transcript on our own server and send Anthropic only the results of that comparison (short quotes of parts you skipped or added, and your pace per part), not the whole script. Anthropic handles this data under its commercial terms, which say it doesn't train its models on data sent through its API by default.",
      "Your browser's speech recognition, only while the live filler counter on the Record page is on. It starts on for Impromptu and off for free practice, and you can switch it either way. It only starts on by itself when your browser can recognize speech on your device, so nothing leaves it. If your browser would have to send your audio to its own speech service (for example Google in Chrome, Microsoft in Edge), the counter stays off until you turn it on, and the page tells you this first. Learn2Speech never receives or saves that live text. The No-um game uses the same speech recognition, only during a run: if your audio would have to leave your device, the game tells you first and starts only when you press Allow and start.",
      "Your browser's own voices, if you pick one for the Q&A coach (or if a natural voice isn't available). Only voices that run on your device are used, so those words don't leave it. You can also turn the coach's voice off, and the words are shown as text only.",
      "Resend sends each message you send from the Contact page, to our team inbox with your email address so we can reply, sends you an automatic reply to common messages, and sends practice reminder emails if you turn them on. It receives only the addresses and the email's text. Our team inbox is a Gmail account.",
      "Vercel hosts the website. Like any web host, it keeps short-term technical logs (for example, when a page was requested) so the site can run and errors can be fixed.",
    ],
  },
  {
    heading: "How we protect it",
    points: [
      "Everything is sent over encrypted connections (HTTPS).",
      "Row Level Security rules in our database only return a recording or result to the account that owns it, so even someone who guesses a link can't open your data.",
      "Uploaded files get random names, and the secret keys for our AI services are only used on our server, never in your browser.",
      "Our pages tell browsers not to let other sites embed them, and they block the camera and location, which the app never uses. The microphone is used only on the Record, Impromptu, Q&A practice, Interview practice and No-um game pages, only after you click Start (in Q&A, during the moment before each answer) and allow it in your browser, and it turns off when you stop. Nothing is recorded in the background.",
      "No system is perfectly secure, but we keep the data we hold to what the app needs.",
    ],
  },
  {
    heading: "Your voice",
    body: "We only measure how you speak: pace, filler words and pauses. We don't build a voiceprint, and we don't try to identify who is speaking or to recognize your voice later.",
  },
  {
    heading: "Recording other people",
    body: "Please only upload or record your own voice, or people who have agreed to be recorded and analyzed.",
  },
  {
    heading: "How long we keep it, downloading it and deleting it",
    body: "We keep your recordings and results until you delete them. You can download all of them, with your settings and goals (and your best No-um game time on the device you use), from the Settings page; for a copy of messages you sent us, email us. You can delete any recording yourself with the Delete recording button on its results page: this permanently removes the audio file (and any video from our earlier video test), transcript, measurements, feedback and Q&A practice from our storage and database. To delete your whole account, choose Delete account in the account menu (the round button with your letter) or on the Settings page: this permanently removes your account, recordings and results. We keep only the times analyses and Q&A answers ran, no longer linked to you, to limit costs. If the button doesn't work, email learn2speechteam@gmail.com from the address you signed up with.",
  },
  {
    heading: "Age",
    body: "You must be 13 or older to use Learn2Speech. At sign-up we ask for your birth month and year only to check this; we don't save them. If we learn that someone under 13 has created an account, we will delete it and its data.",
  },
  {
    heading: "Changes and contact",
    body: "If we change what we collect or who we share it with, we'll update this page and the date at the top. Questions or deletion requests: email learn2speechteam@gmail.com.",
  },
];

export default function PrivacyPage() {
  return (
    <ReadingPage title="Privacy Policy" updated="Last updated January 2, 2027" sections={SECTIONS}>
      Contact: <a href="mailto:learn2speechteam@gmail.com" className="font-medium text-foreground underline underline-offset-4">learn2speechteam@gmail.com</a>
      {" · "}See also our <Link href="/terms" className="font-medium text-foreground underline underline-offset-4">Terms and Conditions</Link>.
    </ReadingPage>
  );
}
