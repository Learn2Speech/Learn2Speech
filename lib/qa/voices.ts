// The Q&A coach's voices. Natural voices are AssemblyAI's text-to-speech (the same account and key as the
// transcriber, $15 per million characters): human-sounding, made on their server from the coach's words only, never
// from anything you said aloud. Device voices are the browser's own (speechSynthesis, on-device only): free and
// private, but robotic. The choice is a setting, qa_voice_id (lib/settings/settings.ts).
export type NaturalVoice = { id: string; name: string; note: string };

// Picked from AssemblyAI's English voices for being clear and easy to listen to as a coach (assemblyai.com/docs/tts/voices)
export const NATURAL_VOICES: NaturalVoice[] = [
  { id: "aai-selena", name: "Selena", note: "Warm and clear, American" },
  { id: "aai-peter", name: "Peter", note: "Calm and even, American" },
  { id: "aai-charlotte", name: "Charlotte", note: "Warm storyteller, American" },
  { id: "aai-gregorio", name: "Gregorio", note: "Deep and warm, American" },
  { id: "aai-nancy", name: "Nancy", note: "Crisp, British" },
  { id: "aai-hoyt", name: "Hoyt", note: "Warm and theatrical, American" },
  { id: "aai-darla", name: "Darla", note: "Rich and friendly, American" },
  { id: "aai-brayden", name: "Brayden", note: "Young and upbeat, Irish" },
  { id: "aai-ernest", name: "Ernest", note: "Quick and clear, American" },
  { id: "aai-montgomery", name: "Montgomery", note: "Deep and calm, American" },
  { id: "aai-kendra", name: "Kendra", note: "Low and slow, American" },
  { id: "aai-irwin", name: "Irwin", note: "Deep storyteller, American" },
];
export const DEFAULT_VOICE = "aai-selena";
export const DEVICE_VOICE = "device"; // the browser's own voice; "device:<name>" picks one of them

export const isNaturalVoice = (id: string) => NATURAL_VOICES.some((v) => v.id === id);
export const isVoiceSetting = (v: string) =>
  isNaturalVoice(v) || v === DEVICE_VOICE || (v.startsWith("device:") && v.length <= 120 && !/[\u0000-\u001f]/.test(v));

// What a voice preview says (the same words every time, so the browser can keep the clip)
export const SAMPLE_TEXT = "Hi, I'm your coach. I'll ask about your speech, then tell you what worked and what to fix.";
