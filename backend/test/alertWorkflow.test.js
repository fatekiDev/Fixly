import test from "node:test";
import assert from "node:assert/strict";
import {
  assertAlertAvailableToManager,
  closureUpdate,
  moderationUpdate,
} from "../src/domain/alertWorkflow.js";
import { calculateMemberPoints } from "../src/domain/memberPoints.js";

test("new member starts with zero points", () => {
  assert.equal(calculateMemberPoints(0), 0);
});

test("each approved closure adds ten points", () => {
  assert.equal(calculateMemberPoints(1), 10);
  assert.equal(calculateMemberPoints(3), 30);
});

test("admin approval publishes a pending alert", () => {
  assert.deepEqual(
    moderationUpdate({ moderationStatus: "pending", status: "new" }, true),
    { moderationStatus: "approved", status: "new" },
  );
});

test("admin rejection declines a pending alert", () => {
  assert.deepEqual(
    moderationUpdate({ moderationStatus: "pending", status: "new" }, false),
    { moderationStatus: "declined", status: "declined" },
  );
});

test("moderation cannot be repeated", () => {
  assert.throws(
    () => moderationUpdate({ moderationStatus: "approved", status: "new" }, true),
    { status: 409 },
  );
});

test("moderation cannot be used after a manager starts handling a report", () => {
  assert.throws(
    () =>
      moderationUpdate(
        { moderationStatus: "pending", status: "awaiting_review" },
        true,
      ),
    {
      status: 409,
      message: "Esta publicación ya está en gestión. Revisa el caso desde la pestaña de cierres.",
    },
  );
});

test("managers can only accept an approved new alert", () => {
  assert.doesNotThrow(() =>
    assertAlertAvailableToManager({
      moderationStatus: "approved",
      status: "new",
    }),
  );
  assert.throws(
    () =>
      assertAlertAvailableToManager({
        moderationStatus: "pending",
        status: "new",
      }),
    { status: 409 },
  );
});

test("approved closure moves to the approved state", () => {
  assert.deepEqual(
    closureUpdate({ status: "awaiting_review" }, true),
    { status: "approved" },
  );
});

test("rejected closure returns to manager work", () => {
  assert.deepEqual(
    closureUpdate({ status: "awaiting_review" }, false),
    { status: "in_progress" },
  );
});

test("closure review cannot be repeated", () => {
  assert.throws(
    () => closureUpdate({ status: "approved" }, true),
    { status: 409 },
  );
});
