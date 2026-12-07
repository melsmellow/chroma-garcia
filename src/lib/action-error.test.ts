import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { caughtMutationFailure, toMutationFailure } from "./action-error";

describe("mutation failures", () => {
  it("carries a field map from a rejected body", () => {
    const result = toMutationFailure(
      422,
      {
        message: "Check the form.",
        errors: { title: ["Title is required."] },
      },
      "Failed to save.",
    );

    assert.equal(result.success, false);
    assert.equal(result.message, "Check the form.");
    assert.deepEqual(result.fieldErrors, { title: "Title is required." });
  });

  it("does not convert a redirect into a failed mutation", () => {
    const redirectError = Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT;replace;/login;307;",
    });

    assert.throws(() => caughtMutationFailure(redirectError, "Failed to save."));
  });

  it("returns a failure for an ordinary thrown error", () => {
    const result = caughtMutationFailure(new Error("network"), "Failed to save.");

    assert.deepEqual(result, {
      success: false,
      message: "Failed to save.",
    });
  });
});
