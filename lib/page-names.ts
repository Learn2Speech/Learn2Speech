// Pages a login may send someone back to (?from=upload, Google's return cookie...). Only these names count, so
// a made-up value shows nothing and can't redirect anywhere else. A plain module so the server can read it too.
export const PAGE_NAMES: Record<string, string> = {
  // all three are "Practice" in the top bar
  upload: "Practice",
  record: "Practice",
  impromptu: "Practice",
  interview: "Interview practice",
  history: "History",
  progress: "Progress",
  contact: "Contact us",
  settings: "Settings",
  tips: "the tip form",
};

// hasOwn: so "constructor" (a built-in object key) doesn't count as a page
export const isKnownPage = (name: string | null | undefined): name is string => Boolean(name) && Object.hasOwn(PAGE_NAMES, name!);

// where to go after logging in: the tip form is far down its page
export const pagePath = (name: string) => (name === "tips" ? "/tips#suggest" : `/${name}`);

// /auth/callback reads this to send Google/Apple sign-ins back to the page they started from
export const RETURN_COOKIE = "l2s-return";

// Browser only. Where to land after Google/Apple: a 10-minute cookie, read once by /auth/callback. (A query on
// the return address could fail Supabase's allowed-redirect check and break the sign-in.) Unknown: cleared.
export function rememberReturnPage(from: string | null) {
  document.cookie = isKnownPage(from)
    ? `${RETURN_COOKIE}=${from}; path=/; max-age=600; samesite=lax; secure`
    : `${RETURN_COOKIE}=; path=/; max-age=0`;
}
