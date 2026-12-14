// Privacy policy. Plain text only, so it stays a Server Component (no "use client").
// Like /terms it lives in (app) for the sidebar layout, and anyone can read it without logging in.
// Keep it honest: every line should match what the app really does. If the code changes
// (new data, new service, new way to delete), update this page and the date below.
import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/page-header";

export const metadata: Metadata = { title: "Privacy Policy" };

type Section = { id?: string; heading: string; body?: string; points?: string[] };

const SECTIONS: Section[] = [
  {
    heading: "The short version",
    points: [
      "We collect what the app needs to coach you: your email, your recordings, and the results we make from them.",
      "Only you can see your recordings and results. The database itself enforces this, and you can delete any recording at any time.",
      "We don't sell your data, show ads, or use tracking or analytics tools.",
      "Your audio is sent to AssemblyAI for transcription, and the transcript (plus your speech topic and parts of your script, if you add them) to Anthropic (Claude) for feedback. Nobody else gets it.",
      "If you practice with video, your body is tracked on your own device, the video is stored privately for 90 days, and only numbers (plus up to 4 small still frames, unless you turn them off) go to Claude. The video itself is never sent to an AI.",
    ],
  },
  {
    heading: "What we collect",
    points: [
      "Account: your email address and password. Your password is stored scrambled (hashed) by our login provider, Supabase; we never see it. If you sign in with Google, we receive your email address and name from Google, and use them only to create your account and log you in.",
      "Recordings: the audio files you upload or record in your browser, their original file names and sizes, and when you uploaded them.",
      "Videos (only if you choose video practice): a smaller copy of your video, made on your device before upload, and a body-tracking file with the positions of 19 points (like your shoulders, elbows and wrists) about 10 times a second. The original file you picked never leaves your device.",
      "Results: the transcript of each recording (every word with its timing), your pace, filler word and pause measurements, the coaching feedback, and the speech topic and script you added, if any. When you redo a speech, the new results also note which earlier recording they redo, so the two can be shown side by side.",
      "Feedback (only if you send it from the Contact page): what it's about, your message, and your account, so we can reply. Only our team can read it, and deleting your account deletes it.",
      "Small browser settings: one login cookie and a few settings saved in your browser. They're listed under Cookies and browser storage below.",
    ],
  },
  {
    heading: "How we use it",
    body: "Only to run Learn2Speech: to log you in, store your recordings, analyze them, and show you your results and history. We don't use your recordings or results for anything else, and we don't sell or rent your information to anyone.",
  },
  {
    // the cookie notice links here (/privacy#cookies), so keep this list exactly in step with the code
    id: "cookies",
    heading: "Cookies and browser storage",
    points: [
      "Login cookie: set by our login provider, Supabase, so you stay signed in. The app can't work without it, so it can't be turned off; logging out removes it.",
      "Settings saved in your browser (not cookies, and never sent to us): light or dark mode, whether button sounds are on, that you closed the cookie notice, that you chose not to see the impromptu introduction again, that you agreed to the video terms, and whether still frames from your videos may go to Claude. Clearing your browser's site data removes them.",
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
      "AssemblyAI turns your audio into text. We give it a temporary link to your recording that stops working after 10 minutes, and as soon as the transcript is done we ask AssemblyAI to delete its copy of the audio and text.",
      "Anthropic (Claude) writes your coaching feedback from your transcript and speaking stats, checks the speech topic you type (if you add one) before feedback starts, and checks messages sent from the Contact page to filter out junk. If you add a script, we compare it with your transcript on our own server and send Anthropic only the results of that comparison (short quotes of parts you skipped or added, and your pace per part), not the whole script. Anthropic handles this data under its commercial terms, which say it doesn't train its models on data sent through its API by default.",
      "Your browser's speech recognition, only while the live filler counter on the Record page is on. It starts on for Impromptu and off for free practice, and you can switch it either way. It only starts on by itself when your browser can recognize speech on your device, so nothing leaves it. If your browser would have to send your audio to its own speech service (for example Google in Chrome, Microsoft in Edge), the counter stays off until you turn it on, and the page tells you this first. Learn2Speech never receives or saves that live text.",
      "Video body tracking runs entirely in your browser, using Google's MediaPipe software, which our own site serves. Your video is never sent to Google for this.",
      "Still frames (video only): unless you turn them off, up to 4 small pictures from your video, taken at the moments that were flagged, go to Anthropic (Claude) with the body-tracking numbers so it can write better feedback. We don't store them. With them off, Claude only gets the numbers.",
      "Resend sends our emails, if we've turned email on: one email a week before a video is deleted, to the address on your account, and each message you send from the Contact page, to our team inbox with your email address so we can reply. It receives only the addresses and the email's text.",
      "Vercel hosts the website. Like any web host, it keeps short-term technical logs (for example, when a page was requested) so the site can run and errors can be fixed.",
    ],
  },
  {
    heading: "How we protect it",
    points: [
      "Everything is sent over encrypted connections (HTTPS).",
      "Row Level Security rules in our database only return a recording or result to the account that owns it, so even someone who guesses a link can't open your data.",
      "Uploaded files get random names, and the secret keys for our AI services are only used on our server, never in your browser.",
      "Our pages tell browsers not to let other sites embed them, and they block location, which the app never uses. The microphone (and the camera, only when you turn on Camera) is used only on the Record and Impromptu pages, only after you click Start and allow it in your browser, and it turns off when you stop. Nothing is recorded in the background.",
      "Videos are kept in a separate private storage area. You can't be sent a public link to one: playing or downloading it uses a link our server makes for you that stops working after 10 minutes. Uploads only work through a one-time link our server gives out after checking your login, your limits and the file.",
      "No system is perfectly secure, but we keep the data we hold to what the app needs.",
    ],
  },
  {
    heading: "Your voice and body",
    body: "We only measure how you speak and move: pace, filler words, pauses, and (for videos) where your head, arms, body and legs are. We don't build a voiceprint or a faceprint, and we don't try to identify who you are or to recognize your voice or face later.",
  },
  {
    heading: "Recording other people",
    body: "Please only upload or record your own voice and video, or people who have agreed to be recorded and analyzed.",
  },
  {
    heading: "How long we keep it, and deleting it",
    body: "We keep your recordings and results until you delete them, except videos: a video and its body-tracking file are deleted automatically 90 days after upload (the results page shows the date from 14 days before, and we email you a week before if email is on), while its feedback stays. You can delete any recording yourself with the Delete recording button on its results page: this permanently removes the audio file (and video, if any), transcript, measurements and feedback from our storage and database. To delete your whole account, choose Delete account in the account menu (the round button with your letter): this permanently removes your account, recordings, videos and results. We keep only the times analyses ran, no longer linked to you, to limit costs. If the button doesn't work, email learn2speechteam@gmail.com from the address you signed up with.",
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
    <main className="mx-auto w-full max-w-[70ch] px-6 py-10">
      <PageHeader title="Privacy Policy" description="Last updated December 13, 2026" />
      <div className="space-y-6">
        {SECTIONS.map((section) => (
          <section key={section.heading} id={section.id} className="scroll-mt-20 space-y-2">
            <h2 className="text-lg font-semibold">{section.heading}</h2>
            {section.body && <p className="leading-relaxed text-muted-foreground">{section.body}</p>}
            {section.points && (
              <ul className="list-disc space-y-1.5 pl-5 leading-relaxed text-muted-foreground marker:text-brand">
                {section.points.map((point) => <li key={point}>{point}</li>)}
              </ul>
            )}
          </section>
        ))}
        <p className="text-sm text-muted-foreground">
          Contact: <a href="mailto:learn2speechteam@gmail.com" className="font-medium text-foreground underline underline-offset-4">learn2speechteam@gmail.com</a>
          {" · "}See also our <Link href="/terms" className="font-medium text-foreground underline underline-offset-4">Terms and Conditions</Link>.
        </p>
      </div>
    </main>
  );
}
