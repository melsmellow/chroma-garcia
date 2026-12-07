import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { pageFailureAction } from "./page-failure";

describe("pageFailureAction", () => {
  it("maps the specified statuses", () => {
    assert.equal(pageFailureAction(404), "not-found");
    assert.equal(pageFailureAction(403), "forbidden");
    assert.equal(pageFailureAction(401), "login");
    assert.equal(pageFailureAction(400), "screen");
    assert.equal(pageFailureAction(422), "screen");
    assert.equal(pageFailureAction(500), "screen");
    assert.equal(pageFailureAction(502), "screen");
  });
});
