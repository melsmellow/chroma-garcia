import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  clientFallbackExplanation,
  getStatusCopy,
  serverFallbackExplanation,
} from "./http-status";

const SPECIFIC_CODES = [400, 403, 404, 408, 409, 429, 500, 502, 503, 504];

describe("http status catalog", () => {
  it("gives each listed status its own explanation", () => {
    const explanations = SPECIFIC_CODES.map(
      (status) => getStatusCopy(status).explanation,
    );

    assert.equal(new Set(explanations).size, SPECIFIC_CODES.length);

    for (const status of SPECIFIC_CODES) {
      const copy = getStatusCopy(status);
      assert.equal(copy.status, status);
      assert.equal(copy.fallback, false);
      assert.notEqual(copy.explanation, clientFallbackExplanation);
      assert.notEqual(copy.explanation, serverFallbackExplanation);
    }
  });

  it("uses a known page for 404 and retry for server statuses", () => {
    assert.equal(getStatusCopy(404).recovery, "known-page");

    for (const status of [500, 502, 503, 504]) {
      assert.equal(getStatusCopy(status).recovery, "retry");
    }
  });

  it("shows 418 with the client fallback", () => {
    const copy = getStatusCopy(418);

    assert.equal(copy.status, 418);
    assert.equal(copy.fallback, true);
    assert.equal(copy.explanation, clientFallbackExplanation);
    assert.equal(copy.recovery, "known-page");
  });

  it("shows 507 with the server fallback and retry", () => {
    const copy = getStatusCopy(507);

    assert.equal(copy.status, 507);
    assert.equal(copy.fallback, true);
    assert.equal(copy.explanation, serverFallbackExplanation);
    assert.equal(copy.recovery, "retry");
  });
});
