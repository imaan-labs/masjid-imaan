"use client";

import { useState } from "react";

const CONTACT_EMAIL = "info@imaanmasjid.org";
const MAPS_URL = "https://maps.app.goo.gl/8Jn9t21YQ51UicqH8";
const WHATSAPP_FORM =
  "https://docs.google.com/forms/d/1aQT8UFFkeKrnGlhWZCJ5KrTdQM1OcqaGD5ijvXumkz8";

const cardClass =
  "flex flex-col rounded-3xl border border-slate-200/80 bg-white p-8 text-slate-900 shadow-sm transition-all duration-300 hover:border-slate-300 hover:shadow-xl";
const badgeClass =
  "w-fit rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800";
const buttonClass =
  "inline-flex w-fit items-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-slate-800";

export default function ContactCard() {
  const [copied, setCopied] = useState(false);

  async function copyEmail() {
    let copiedOk = false;
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      copiedOk = true;
    } catch {
      const field = document.createElement("textarea");
      field.value = CONTACT_EMAIL;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.left = "-9999px";
      document.body.appendChild(field);
      field.select();
      copiedOk = document.execCommand("copy");
      field.remove();
    }
    if (!copiedOk) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section id="contact" className="scroll-mt-24">
      <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand-teal">
            Visit &amp; Contact
          </p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Get in Touch with Imaan Masjid
          </h2>
          <p className="mt-3 text-base leading-7 text-slate-600">
            Questions about prayer times, community programs, excuse letters, or
            visiting the masjid? We&apos;re glad to hear from you.
          </p>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          <article className={cardClass}>
            <p className={badgeClass}>General Inquiries</p>
            <h3 className="mt-4 text-xl font-bold tracking-tight">Email</h3>
            <p className="mt-1 text-sm font-semibold text-brand-teal">
              {CONTACT_EMAIL}
            </p>
            <p className="mt-3 flex-1 text-sm leading-6 text-slate-600">
              Reach out for general questions, pledges, facility inquiries, or
              community announcements.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <a href={`mailto:${CONTACT_EMAIL}`} className={buttonClass}>
                Email Us →
              </a>
              <button
                type="button"
                onClick={copyEmail}
                className="rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-800 transition-all hover:bg-slate-900 hover:text-white"
                aria-label={`Copy ${CONTACT_EMAIL}`}
              >
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>
            <p className="sr-only" aria-live="polite">
              {copied ? `Copied ${CONTACT_EMAIL}` : ""}
            </p>
          </article>

          <article className={cardClass}>
            <p className={badgeClass}>Melissa, TX</p>
            <h3 className="mt-4 text-xl font-bold tracking-tight">Location</h3>
            <p className="mt-1 text-sm font-semibold text-slate-700">
              1010 Milrany Ln, Melissa, TX 75454
            </p>
            <p className="mt-3 flex-1 text-sm leading-6 text-slate-600">
              Open for all five daily prayers, both Friday Jumu&apos;ah shifts,
              and weekend learning sessions.
            </p>
            <div className="mt-6">
              <a
                href={MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass}
              >
                Get Directions →
              </a>
            </div>
          </article>

          <article className={cardClass}>
            <p className={badgeClass}>Verified Group</p>
            <h3 className="mt-4 text-xl font-bold tracking-tight">
              Official WhatsApp
            </h3>
            <p className="mt-1 text-sm font-medium text-slate-500">
              Community Announcements
            </p>
            <p className="mt-3 flex-1 text-sm leading-6 text-slate-600">
              Complete quick verification to receive prayer schedule updates,
              Eid announcements, and event flyers.
            </p>
            <div className="mt-6">
              <a
                href={WHATSAPP_FORM}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass}
              >
                Request Invite ↗
              </a>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
