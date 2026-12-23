// The speaking tips pages (/tips and /tips/<slug>): one entry here is one page, one card on the hub and one line in
// the sitemap. Plain advice only: no statistics, no promises, and what it says about the app comes from the code.
import { LONG_END_MS } from "@/lib/metrics/pause-quality";
import { MAX_LENGTH, MIN_LENGTH } from "@/lib/impromptu/topics";
import { DEFAULT_PACE, SPEECH_TYPES, type PaceRange } from "@/lib/topic/speech-types";

export type Tip = {
  slug: string;
  name: string; // on the hub card
  title: string;
  description: string; // for search results
  answer: string; // the short version, under the heading and on the card
  sections: { heading: string; body?: string; points?: string[] }[];
  action?: { href: string; label: string }; // defaults to recording
};

const range = (pace: PaceRange) => `${pace.low} to ${pace.high} words a minute`;

export const TIPS: Tip[] = [
  {
    slug: "class-presentation",
    name: "Class presentations",
    title: "How to give a class presentation",
    description: "Open clearly, stop reading from your slides and finish on time: a simple plan and drill for your next class presentation.",
    answer: "Tell them your point early, talk to the room instead of the screen, and time it before the day.",
    sections: [
      { heading: "A shape that works", points: [
        "Open with a question or a fact your classmates will care about.",
        "Say your main point, and how many parts are coming.",
        "Give each part its own slide and one example.",
        "End by saying the main point again, then stop.",
      ] },
      { heading: "An opening line", body: "Example: “Who here slept less than seven hours last night? I want to show you what that does to your memory, in three parts.”" },
      { heading: "Don't read your slides", body: "If the slide has full sentences, you'll read them and your audience will too. Put a few words or a picture on each one, and say the sentences yourself." },
      { heading: "A five-minute drill", points: [
        "Record your opening and your first slide.",
        "Listen for where you sound like you're reading.",
        "Close your notes and record it again, explaining it as you would to a friend.",
        "Time the whole presentation once, and cut something if it runs over.",
      ] },
      { heading: "Your pace", body: `If you add your topic and Learn2Speech reads it as a presentation, it aims for ${range(SPEECH_TYPES.presentation.pace)}.` },
    ],
  },
  {
    slug: "debate",
    name: "Debate",
    title: "Debate speaking tips",
    description: "Make each argument easy to follow, answer the other side directly and stay clear when you speed up.",
    answer: "Label your points, explain why each one matters and answer what the other side actually said.",
    sections: [
      { heading: "Build each argument", points: [
        "Claim: what you're saying, in one sentence.",
        "Reason: why it's true, with your evidence.",
        "Impact: why it matters for the round.",
      ] },
      { heading: "An argument, start to finish", body: "Example: “Schools should start later. Teenagers tend to fall asleep late, so an early bell cuts their sleep short. That matters because tired students remember less of what we pay schools to teach.”" },
      { heading: "Answer the other side", points: [
        "Say which argument you're answering before you answer it.",
        "State their point fairly and briefly, then say why it fails or matters less than yours.",
        "Tell the judge where you are: “On their second point.”",
      ] },
      { heading: "A drill", points: [
        "Pick a claim and give yourself one minute to argue it, on a recording.",
        "Now argue against yourself for one minute.",
        "Listen for a claim with no reason or no impact, and fix that one first.",
      ] },
      { heading: "Speed", body: `Debaters often talk fast, but a point nobody catches doesn't count for much. If you add your topic and Learn2Speech reads it as debate, it aims for ${range(SPEECH_TYPES.debate.pace)}. Formats, speech times and judging differ, so check your event's rules.` },
    ],
  },
  {
    slug: "model-un",
    name: "Model UN",
    title: "Model UN speech tips",
    description: "How to open, structure and practice a short Model UN speech so other delegates remember your country's position.",
    answer: "Say who you are, give one clear position and end with what you want other delegates to do.",
    sections: [
      { heading: "A short speech has one job", body: "You rarely have time for everything you researched. Choose the one thing you want the room to remember and build the speech around it." },
      { heading: "A shape that works", points: [
        "One line that shows why the issue matters now.",
        "Your country's position, in plain words.",
        "One thing your country has done or proposes.",
        "An invitation: what you want to work on, and with whom.",
      ] },
      { heading: "An opening line", body: "Example: “Honorable delegates, for our island nation, rising seas are not a forecast. We ask this committee to fund coastal defenses, and we invite other coastal states to draft with us.”" },
      { heading: "Sound like a delegate", points: [
        "Speak for the country (“our delegation believes”), not for yourself.",
        "Look up at the end of each sentence.",
        "Practice from four or five words of notes, not a full script.",
      ] },
      { heading: "A drill", body: "Set a timer for your committee's speaking time and record your speech. If you run over, cut a whole idea instead of talking faster. Procedure and speaking times vary by conference, so check yours." },
    ],
  },
  {
    slug: "job-interview",
    name: "Job interviews",
    title: "How to speak well in a job interview",
    description: "Answer interview questions clearly without memorizing a script: a simple answer shape and a practice routine.",
    answer: "Prepare a few true stories, answer the question first and stop when you're done.",
    sections: [
      { heading: "Answer, then show", points: [
        "Answer the question in one sentence.",
        "Give one real example: what was happening and what you did.",
        "Say how it turned out, or what you learned.",
        "Stop. Let them ask the next question.",
      ] },
      { heading: "An answer", body: "Example: “Yes, I work well in a team. On a class project two of us disagreed about the plan, so I suggested we try both on one small part. We picked the better one and finished on time.”" },
      { heading: "Stories to prepare", points: [
        "A time you solved a problem.",
        "A time you made a mistake and fixed it.",
        "A time you worked with someone difficult.",
        "Why you want this job or this program.",
      ] },
      { heading: "Practice out loud", body: "Have someone ask you a question you didn't pick, or write questions on slips and draw one. Record your answer, then listen: did the first sentence answer it? Practice the stories, not exact wording, so you don't sound rehearsed." },
    ],
  },
  {
    slug: "impromptu",
    name: "Impromptu speaking",
    title: "How to give an impromptu speech",
    description: "What to say when you're asked to speak with no preparation: a simple structure and a way to practice it.",
    answer: "Pick a side fast, give two reasons or one story, then repeat your answer and stop.",
    sections: [
      { heading: "Point, reason, example, point", points: [
        "Point: your answer to the topic.",
        "Reason: why you think so.",
        "Example: something you've seen or done.",
        "Point: say your answer again to close.",
      ] },
      { heading: "All four, on a surprise topic", body: "Example: “Should people learn to cook? Yes. It saves money. When my cousin moved out, takeout ate most of their budget until they learned three meals. So yes, learn to cook.”" },
      { heading: "If your mind goes blank", body: "Say the topic in your own words and take a breath. You can also split it: then and now, or for and against. Any simple split gives you a next sentence." },
      { heading: "A drill", body: `Do three topics in a row without restarting any of them. Learn2Speech's impromptu mode picks a surprise topic and lets you choose a length from ${MIN_LENGTH} seconds to ${MAX_LENGTH / 60} minutes.` },
    ],
    action: { href: "/impromptu", label: "Try a surprise topic" },
  },
  {
    slug: "speaking-pace",
    name: "Speaking pace",
    title: "How fast should you speak?",
    description: "A comfortable speaking speed in words per minute, how to tell if you're rushing and how to slow down.",
    answer: `For most speeches, ${range(DEFAULT_PACE)} is comfortable to follow.`,
    sections: [
      { heading: "It depends on the speech", body: `These are rules of thumb, the same ones Learn2Speech uses when you add a topic: stories ${range(SPEECH_TYPES.storytelling.pace)}, informative talks ${range(SPEECH_TYPES.informative.pace)}, persuasive speeches ${range(SPEECH_TYPES.persuasive.pace)} and poems ${range(SPEECH_TYPES.dramatic.pace)}.` },
      { heading: "If you rush", points: [
        "Finish each sentence, then breathe before the next.",
        "Mark a slash in your notes where you'll stop.",
        "Slow down most on the sentence you want remembered.",
      ] },
      { heading: "If you drag", points: [
        "Know your next idea before you finish the current one.",
        "Cut words that add nothing, such as “basically” or “in order to”.",
      ] },
      { heading: "Measure it yourself", body: "Record one minute of your speech, then count the words in what you said. That's your words per minute. The app does the same count for you." },
    ],
  },
  {
    slug: "pauses",
    name: "Pauses",
    title: "How to use pauses in a speech",
    description: "Where to pause in a speech so you sound sure of yourself, and which pauses sound like you lost your place.",
    answer: "Pause at the end of an idea, not in the middle of one.",
    sections: [
      { heading: "Where a pause helps", points: [
        "Before your most important sentence.",
        "Right after it, so it can land.",
        "Between one main point and the next.",
      ] },
      { heading: "Where it hurts", body: `A stop in the middle of a sentence can sound like you're searching for words. A very long one, over ${LONG_END_MS / 1000} seconds, can sound like you lost your place unless you meant it.` },
      { heading: "Mark them", body: "Example: “We lose two hours of sleep a night. / That is ten hours a week. // So what can we do?” One slash is a breath, two is a longer stop." },
      { heading: "A drill", body: "Read a short paragraph with your slashes and record it. Listen back: did each pause come where you marked it? The app shows where your long pauses fell, going by the punctuation in the transcript, which can be wrong." },
    ],
  },
];

export const findTip = (slug: string) => TIPS.find((tip) => tip.slug === slug);
