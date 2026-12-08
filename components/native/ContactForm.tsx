"use client";

// The contact form: posts to the site's own Worker, which stores the message
// in D1 and answers; the status line says what happened. The contract hooks
// (data-shipsite-contact, data-shipsite-status) stay exactly as named.
import { useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";

type Status = "idle" | "missing" | "sending" | "stored" | "failed";

export function ContactForm({ ui }: { ui: UiStrings }) {
  const [status, setStatus] = useState<Status>("idle");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = form.elements as typeof form.elements & {
      name: HTMLInputElement;
      email: HTMLInputElement;
      message: HTMLTextAreaElement;
    };
    const payload = {
      name: fields.name.value.trim(),
      email: fields.email.value.trim(),
      message: fields.message.value.trim(),
    };
    if (!payload.email || !payload.message) {
      setStatus("missing");
      return;
    }
    setStatus("sending");
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`contact ${res.status}`);
      setStatus("stored");
      form.reset();
    } catch {
      setStatus("failed");
    }
  }

  return (
    <form className="contact-form" data-shipsite-contact onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="cf-name">{ui.contactNameLabel}</label>
        <input className="input" id="cf-name" name="name" type="text" autoComplete="name" lang="en" />
      </div>
      <div className="field">
        <label htmlFor="cf-email">{ui.contactEmailLabel}</label>
        <input className="input" id="cf-email" name="email" type="email" autoComplete="email" lang="en" />
      </div>
      <div className="field">
        <label htmlFor="cf-message">{ui.contactMessageLabel}</label>
        <textarea className="input" id="cf-message" name="message" rows={6} lang="en" />
      </div>
      <button className="btn btn-primary" type="submit" aria-busy={status === "sending"} disabled={status === "sending"}>
        {status === "sending" ? ui.contactSending : ui.contactSubmit}
      </button>
      <p
        className={`form-status${status === "stored" ? " ok" : status === "failed" || status === "missing" ? " err" : ""}`}
        data-shipsite-status
        role="status"
        aria-live="polite"
      >
        {status === "missing" ? ui.contactMissingFields : status === "stored" ? ui.contactStored : status === "failed" ? ui.contactFailed : ""}
      </p>
    </form>
  );
}
