// /contact: one place for feedback, problems, questions and sponsoring. The form (components/contact) sends it
// to app/api/contact, which filters junk, saves it and emails the team inbox.
import type { Metadata } from "next";
import ContactForm from "@/components/contact/contact-form";

export const metadata: Metadata = { title: "Contact us" };

export default function ContactPage() {
  return (
    <main className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-12 sm:py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
      <div>
        <h1 className="text-4xl leading-[1.02] font-bold sm:text-6xl">Contact us</h1>
        <p className="mt-4 max-w-[36ch] text-lg text-muted-foreground sm:text-xl">Feedback, a problem, a question or sponsoring: send it here and our team reads it.</p>
        <p aria-hidden="true" className="bubble from-you say mt-12 w-fit bg-teal px-12 pt-8 pb-10 text-9xl leading-none font-extrabold tracking-[-0.05em] text-teal-foreground max-lg:hidden">Hi.</p>
      </div>
      <div className="bubble from-coach self-start bg-accent p-5 sm:p-9">
        <ContactForm />
      </div>
    </main>
  );
}
