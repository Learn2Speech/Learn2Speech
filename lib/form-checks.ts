// Small checks shared by the forms.
export const OFFLINE = "Could not reach the server. Check your connection and try again.";
export const BLANK_PASSWORD = "Your password can't be only spaces.";

// What to show for a login error. A dropped connection comes back as "Failed to fetch", which means nothing to anyone.
export const authErrorText = (error: { name?: string; message: string }) =>
  error.name === "AuthRetryableFetchError" ? OFFLINE : error.message;

// The 6 digits of an emailed code, from whatever was typed or pasted ("123 456", or Arabic and Persian digits)
export const codeDigits = (text: string) =>
  text.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 15)).replace(/\D/g, "").slice(0, 6);
