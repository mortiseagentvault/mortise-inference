import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { keccak256, toHex } from "viem";
import { openMachine, readCard, readDecision, sha256 } from "./machine.mjs";
import { REVIEW } from "./judge.mjs";
import { ask } from "./seal.mjs";
import { serve } from "./serve.mjs";
import { manifest, request, wrap } from "./fixture.mjs";

test("a question and its answer cross the network sealed, and the door refuses the rest", async (t) => {
  let asked = 0;
  const machine = openMachine({ manifest, think: async (system, user) => (system === REVIEW ? { check: "", pick: /keep to/.test(user) ? 1 : 0 } : (asked++, { check: "", pick: 1 })) });
  const server = await serve(machine, { port: 0 });
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (body) => fetch(`${url}/ask`, { method: "POST", body });

  const card = await (await fetch(`${url}/card`)).json();
  const { seal, model } = readCard(card, { keyHash: keccak256(card.sign), model: toHex(sha256(manifest)) });
  const body = request({ options: [wrap(1n)] });
  const { sealed, open } = ask(seal, model, JSON.stringify(body));
  const answered = await post(sealed);
  assert.equal(answered.status, 200);
  assert.deepEqual(readDecision(card, body, JSON.parse(open(Buffer.from(await answered.arrayBuffer())))).actions, wrap(1n));

  assert.equal((await post(randomBytes(2000))).status, 400);
  assert.equal((await post(Buffer.alloc(0))).status, 400);
  assert.equal((await post(Buffer.alloc(65 * 1024))).status, 413);
  assert.equal((await fetch(`${url}/log`)).status, 404);
  assert.equal(asked, 1);
});
