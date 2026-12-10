// Server only. Sends one plain email through Resend's API, if it's set up (RESEND_API_KEY and EMAIL_FROM,
// from an address on a domain verified in Resend). Returns false when it isn't set up or the send fails,
// so callers can carry on: the results page shows the same warning either way.
export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  if (!emailConfigured()) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text }),
    });
    if (!response.ok) {
      console.error(`Email send failed: ${response.status}`); // never log the address or the body
      return false;
    }
    return true;
  } catch {
    console.error("Email send failed: no response");
    return false;
  }
}

// The site's own address for links in emails (Vercel sets VERCEL_PROJECT_PRODUCTION_URL by itself)
export function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}
