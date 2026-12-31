import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { ask, conversation, receive, REPLY_SIZE, rulesDigest, sealingKeys } from "./seal.mjs";

const model = createHash("sha256").update("manifest").digest();
const other = createHash("sha256").update("another manifest").digest();
const prompt = "Position: 2 ETH long. Sell half if it falls 3%?";

test("the prompt and the answer go both ways, and the carrier sees neither", () => {
  const machine = sealingKeys();
  const { sealed, open } = ask(machine.publicKey, model, prompt);
  const heard = receive(machine, model, sealed);
  assert.equal(heard.prompt, prompt);
  const reply = heard.reply("Sell 1 ETH. Harga naik, é.");
  assert.equal(open(reply), "Sell 1 ETH. Harga naik, é.");
  assert.ok(!sealed.includes(Buffer.from("Position")) && !reply.includes(Buffer.from("Sell")));
});

test("lengths do not tell what was said", () => {
  const machine = sealingKeys();
  const sizes = ["", "yes", "x".repeat(4092)].map((p) => ask(machine.publicKey, model, p).sealed.length);
  assert.deepEqual(sizes, [5232, 5232, 5232]);
  assert.equal(ask(machine.publicKey, model, "x".repeat(4093)).sealed.length, 5232 + 4096);
  const { reply } = receive(machine, model, ask(machine.publicKey, model, prompt).sealed);
  assert.deepEqual(["", "0", "x".repeat(REPLY_SIZE - 4)].map((a) => reply(a).length), Array(3).fill(REPLY_SIZE + 48));
  assert.throws(() => reply("x".repeat(REPLY_SIZE - 3)), /over 32 KB/);
});

test("a sealed prompt handed in twice does not put two answers under one key", () => {
  const machine = sealingKeys();
  const { sealed, open } = ask(machine.publicKey, model, prompt);
  const [a, b] = ["Sell 1 ETH.", "Sell 9 ETH."].map((answer) => receive(machine, model, sealed).reply(answer));
  assert.deepEqual([open(a), open(b)], ["Sell 1 ETH.", "Sell 9 ETH."]);
  // Under one key the boxes would differ in the one byte the answers differ in, and in the 16 of the tag.
  const differ = a.subarray(32).filter((x, i) => x !== b[32 + i]).length;
  assert.ok(differ > 30_000, `${differ} bytes differ`);
});

test("the two directions have keys of their own: a prompt cannot be handed back as an answer", () => {
  const machine = sealingKeys();
  const { sealed, open } = ask(machine.publicKey, model, prompt);
  assert.throws(() => open(Buffer.concat([Buffer.alloc(32), sealed.subarray(1120)])));
  assert.throws(() => open(sealed.subarray(1120)));
});

test("two sealings of one prompt share nothing", () => {
  const { publicKey } = sealingKeys();
  const [a, b] = [ask(publicKey, model, prompt).sealed, ask(publicKey, model, prompt).sealed];
  assert.notDeepEqual(a.subarray(0, 1120), b.subarray(0, 1120));
  assert.notDeepEqual(a.subarray(1120), b.subarray(1120));
});

test("another machine, another model and any changed byte are refused", () => {
  const machine = sealingKeys();
  const { sealed, open } = ask(machine.publicKey, model, prompt);
  assert.throws(() => receive(sealingKeys(), model, sealed));
  assert.throws(() => receive(machine, other, sealed));
  assert.throws(() => receive(machine, model, sealed.subarray(0, 1000)), /too short/);
  // One byte in the ML-KEM part, in the X25519 part, in the text and in the tag.
  for (const at of [5, 1100, 1125, sealed.length - 1]) {
    const changed = Buffer.from(sealed);
    changed[at] ^= 1;
    assert.throws(() => receive(machine, model, changed), `byte ${at}`);
  }
  const reply = receive(machine, model, sealed).reply("Hold.");
  for (const at of [0, 33, reply.length - 1]) {
    const changed = Buffer.from(reply);
    changed[at] ^= 1;
    assert.throws(() => open(changed), `byte ${at}`);
  }
});

test("what the chain sees of a conversation and of the rules needs its salt", () => {
  const salt = randomBytes(32);
  for (const name of [(s) => conversation(s, "a", "b"), (s) => rulesDigest(s, "a")]) {
    assert.deepEqual(name(salt), name(salt));
    assert.notDeepEqual(name(salt), name(randomBytes(32)));
    assert.throws(() => name(randomBytes(16)), /32 bytes/);
  }
  assert.notDeepEqual(conversation(salt, "ab", ""), conversation(salt, "a", "b"));
});
