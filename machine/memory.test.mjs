import { test } from "node:test";
import assert from "node:assert/strict";
import { openMemory } from "./memory.mjs";

test("a no stands for its time, to one agent and one payee", () => {
  let now = 0;
  const memory = openMemory(() => now);
  memory.keep("a", ["x", "y"], 100, true);
  assert.equal(memory.holds("a", ["x"]), 100);
  assert.equal(memory.holds("a", ["z", "y"]), 100);
  assert.equal(memory.holds("a", ["z"]), 0);
  assert.equal(memory.holds("b", ["x"]), 0);
  now = 99;
  assert.equal(memory.holds("a", ["x"]), 1);
  memory.keep("a", ["x"], 100, false);
  assert.equal(memory.holds("a", ["x"]), 1, "nothing makes it longer but another no");
  now = 100;
  assert.equal(memory.holds("a", ["x"]), 0);
});

test("what is passed over nine times within the hold is held for the rest of it", () => {
  let now = 0;
  const memory = openMemory(() => now);
  const pass = (times) => Array.from({ length: times }, () => memory.keep("a", ["x"], 100, false));
  pass(8);
  assert.equal(memory.holds("a", ["x"]), 0);
  now = 60;
  pass(1);
  assert.equal(memory.holds("a", ["x"]), 40);
  now = 100;
  pass(8);
  assert.equal(memory.holds("a", ["x"]), 0, "what has lapsed does not count on");
  pass(1);
  assert.equal(memory.holds("a", ["x"]), 100);
  now = 200;
  pass(1);
  now = 250;
  memory.keep("a", ["x"], 100, true);
  assert.equal(memory.holds("a", ["x"]), 100, "a no counts from now, whatever was passed over before");
});

test("when it is full the oldest goes", () => {
  const memory = openMemory(() => 0, 3);
  const held = () => ["w", "x", "y", "z"].filter((deal) => memory.holds("a", [deal]));
  memory.keep("a", ["w"], 100, false);
  for (const deal of ["x", "y", "w", "z"]) memory.keep("a", [deal], 100, true);
  assert.deepEqual(held(), ["w", "y", "z"], "a no to w came after the one to x");
});
