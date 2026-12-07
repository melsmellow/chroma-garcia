export type FieldErrors = Record<string, string>;

const GENERIC_FORM_MESSAGE = "Something went wrong. Please try again.";

/**
 * Turn an API failure into one inline form message and per-field messages.
 * A message that names exactly one known field, such as a duplicate slug,
 * is shown on that field instead of a separate banner.
 */
export function presentFormError(
  message: string | undefined,
  fields: FieldErrors | undefined,
  knownFields: readonly string[],
): { formError: string | null; fieldErrors: FieldErrors } {
  const fieldErrors: FieldErrors = {};
  const unknown: string[] = [];

  for (const [key, value] of Object.entries(fields ?? {})) {
    if (!value.trim()) {
      continue;
    }

    if (knownFields.includes(key)) {
      fieldErrors[key] = value;
    } else {
      unknown.push(value);
    }
  }

  const text = message?.trim() || GENERIC_FORM_MESSAGE;
  const namedField = knownFields.filter((field) =>
    new RegExp(`\\b${field}\\b`, "i").test(text),
  );

  if (namedField.length === 1 && !fieldErrors[namedField[0]]) {
    fieldErrors[namedField[0]] = text;

    const extra = unknown.join(" ");

    return {
      formError: extra || null,
      fieldErrors,
    };
  }

  const formError = [text, ...unknown].filter(Boolean).join(" ");

  return {
    formError,
    fieldErrors,
  };
}

export function clearFieldError(errors: FieldErrors, name: string): FieldErrors {
  if (!errors[name]) {
    return errors;
  }

  const next = { ...errors };
  delete next[name];
  return next;
}
