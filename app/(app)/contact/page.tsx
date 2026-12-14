// /contact: one place for feedback, problems, questions and sponsoring. The form (components/contact) opens the
// person's email app with it filled in; we don't store anything here.
import type { Metadata } from "next";
import PageHeader from "@/components/page-header";
import ContactForm from "@/components/contact/contact-form";

export const metadata: Metadata = { title: "Contact us" };

export default function ContactPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-12">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
        <div>
          <PageHeader title="Contact us" description="Feedback, a problem, a question or sponsoring: it all goes to our team inbox." />
          <ContactForm />
        </div>
        <p aria-hidden="true" className="text-[clamp(6rem,18vw,12rem)] leading-[0.8] font-black tracking-[-0.04em] text-(--brand) max-lg:hidden">Hi.</p>
      </div>
    </main>
  );
}
