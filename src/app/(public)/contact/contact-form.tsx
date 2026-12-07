"use client";

import { useState } from "react";

import {
  InlineFieldError,
  InlineFormError,
} from "@/components/admin/InlineFieldError";
import { readApiResult } from "@/lib/api-error";
import { clearFieldError, presentFormError } from "@/lib/form-error";

const CONTACT_FIELDS = ["name", "email", "message"] as const;

type Status = "idle" | "submitting" | "sent";

export default function ContactForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("submitting");
    setFormError(null);
    setFieldErrors({});

    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await readApiResult(response);

      if (!result.ok) {
        const presented = presentFormError(
          result.message,
          result.fields,
          CONTACT_FIELDS,
        );
        setFormError(presented.formError);
        setFieldErrors(presented.fieldErrors);
        setStatus("idle");
        return;
      }

      setFormError(null);
      setFieldErrors({});
      setStatus("sent");
      form.reset();
    } catch {
      setFormError("Something went wrong. Please try again.");
      setFieldErrors({});
      setStatus("idle");
    }
  }

  function clearField(name: string) {
    setFieldErrors((previous) => clearFieldError(previous, name));
  }

  const inputClass =
    "w-full border border-line bg-gesso px-4 py-3 text-sm focus:border-ink";

  if (status === "sent") {
    return (
      <div className="border border-line px-6 py-10 text-center">
        <p className="font-display text-2xl">Message sent.</p>
        <p className="text-ink-soft mt-2">
          Someone from the group will get back to you soon.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label htmlFor="name" className="font-mono-label text-xs uppercase text-ink-soft">
          Name
        </label>
        <input
          id="name"
          name="name"
          required
          aria-invalid={Boolean(fieldErrors.name) || undefined}
          aria-describedby={fieldErrors.name ? "name-error" : undefined}
          onChange={() => clearField("name")}
          className={`${inputClass} mt-2`}
        />
        <InlineFieldError id="name-error" message={fieldErrors.name} />
      </div>
      <div>
        <label htmlFor="email" className="font-mono-label text-xs uppercase text-ink-soft">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          aria-invalid={Boolean(fieldErrors.email) || undefined}
          aria-describedby={fieldErrors.email ? "email-error" : undefined}
          onChange={() => clearField("email")}
          className={`${inputClass} mt-2`}
        />
        <InlineFieldError id="email-error" message={fieldErrors.email} />
      </div>
      <div>
        <label htmlFor="message" className="font-mono-label text-xs uppercase text-ink-soft">
          Message
        </label>
        <textarea
          id="message"
          name="message"
          required
          rows={5}
          aria-invalid={Boolean(fieldErrors.message) || undefined}
          aria-describedby={fieldErrors.message ? "message-error" : undefined}
          onChange={() => clearField("message")}
          className={`${inputClass} mt-2`}
        />
        <InlineFieldError id="message-error" message={fieldErrors.message} />
      </div>

      <InlineFormError message={formError} />

      <button
        type="submit"
        disabled={status === "submitting"}
        className="bg-ink text-gesso px-6 py-3 font-mono-label text-xs uppercase hover:bg-coral transition-colors disabled:opacity-50"
      >
        {status === "submitting" ? "Sending…" : "Send Message"}
      </button>
    </form>
  );
}
