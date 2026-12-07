import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FALLBACK_API_MESSAGE, parseApiFailure } from "./api-failure";

describe("parseApiFailure", () => {
  it("reads a message-only body", () => {
    assert.deepEqual(parseApiFailure(400, { message: "Title is required." }), {
      status: 400,
      message: "Title is required.",
    });
  });

  it("reads a string map at errors", () => {
    const parsed = parseApiFailure(422, {
      message: "Check the form.",
      errors: { title: "Title is required.", slug: "Slug is taken." },
    });

    assert.equal(parsed.status, 422);
    assert.equal(parsed.message, "Check the form.");
    assert.deepEqual(parsed.fieldErrors, {
      title: "Title is required.",
      slug: "Slug is taken.",
    });
  });

  it("reads a string map at fieldErrors", () => {
    const parsed = parseApiFailure(400, {
      message: "Invalid artist.",
      fieldErrors: { name: "Name is required." },
    });

    assert.deepEqual(parsed.fieldErrors, { name: "Name is required." });
  });

  it("reads a string map at details", () => {
    const parsed = parseApiFailure(400, {
      message: "Invalid artwork.",
      details: { year: "Year must be a number." },
    });

    assert.deepEqual(parsed.fieldErrors, { year: "Year must be a number." });
  });

  it("uses the first string in a list value", () => {
    const parsed = parseApiFailure(422, {
      message: "Invalid fields.",
      errors: { title: ["Title is required.", "Title is too long."] },
    });

    assert.deepEqual(parsed.fieldErrors, { title: "Title is required." });
  });

  it("uses the fallback message for an empty body", () => {
    assert.deepEqual(parseApiFailure(500, null), {
      status: 500,
      message: FALLBACK_API_MESSAGE,
    });
  });

  it("uses the fallback message for an unrecognized body", () => {
    assert.deepEqual(parseApiFailure(502, "nope"), {
      status: 502,
      message: FALLBACK_API_MESSAGE,
    });

    assert.deepEqual(parseApiFailure(500, ["nope"]), {
      status: 500,
      message: FALLBACK_API_MESSAGE,
    });
  });
});
