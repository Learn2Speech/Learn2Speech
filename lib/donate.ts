// The donation page's address (set in Vercel once an adult or a fiscal sponsor has opened the account), or null.
export const DONATE_URL = process.env.NEXT_PUBLIC_DONATE_URL?.startsWith("https://") ? process.env.NEXT_PUBLIC_DONATE_URL : null;
