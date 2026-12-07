"use client";

import { useEffect, useRef } from "react";

function fieldContainer(node: HTMLElement) {
  const parent = node.parentElement;

  if (!parent) {
    return node;
  }

  const tag = parent.tagName;

  if (tag === "FORM" || tag === "BODY" || tag === "MAIN") {
    return node;
  }

  return parent;
}

function isVisibleControl(control: HTMLElement) {
  const type = control.getAttribute("type");

  if (type === "file" || type === "submit" || type === "hidden") {
    return false;
  }

  if (control.tabIndex < 0) {
    return false;
  }

  const style = window.getComputedStyle(control);

  return style.display !== "none" && style.visibility !== "hidden";
}

function focusControl(container: HTMLElement, fallback: HTMLElement) {
  const controls = container.querySelectorAll<HTMLElement>(
    "input, textarea, select, button",
  );

  for (const control of controls) {
    if (!isVisibleControl(control)) {
      continue;
    }

    control.focus({ preventScroll: true });
    return;
  }

  fallback.focus({ preventScroll: true });
}

function isFullyVisible(node: HTMLElement) {
  const rect = node.getBoundingClientRect();

  return rect.top >= 0 && rect.bottom <= window.innerHeight;
}

function revealInlineError(node: HTMLElement) {
  const first = document.querySelector("[data-inline-error]");

  if (first !== node) {
    return;
  }

  const target = fieldContainer(node);
  focusControl(target, node);

  if (isFullyVisible(node)) {
    return;
  }

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  target.scrollIntoView({
    behavior: reduceMotion ? "auto" : "smooth",
    block: "center",
  });
}

function useRevealInlineError<T extends HTMLElement>(message?: string | null) {
  const ref = useRef<T>(null);

  useEffect(() => {
    if (!message || !ref.current) {
      return;
    }

    revealInlineError(ref.current);
  }, [message]);

  useEffect(() => {
    const node = ref.current;
    const form = node?.closest("form");

    if (!node || !form) {
      return;
    }

    function onSubmit() {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!ref.current?.isConnected) {
            return;
          }

          revealInlineError(ref.current);
        });
      });
    }

    form.addEventListener("submit", onSubmit);

    return () => form.removeEventListener("submit", onSubmit);
  }, [message]);

  return ref;
}

export function InlineFieldError({
  id,
  message,
}: {
  id: string;
  message?: string;
}) {
  const ref = useRevealInlineError<HTMLParagraphElement>(message);

  if (!message) {
    return null;
  }

  return (
    <p
      ref={ref}
      id={id}
      role="alert"
      tabIndex={-1}
      data-inline-error=""
      className="text-sm text-coral outline-none"
    >
      {message}
    </p>
  );
}

export function InlineFormError({ message }: { message?: string | null }) {
  const ref = useRevealInlineError<HTMLDivElement>(message);

  if (!message) {
    return null;
  }

  return (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      data-inline-error=""
      className="border border-coral/40 bg-coral/10 px-4 py-3 text-sm text-coral outline-none"
    >
      {message}
    </div>
  );
}
