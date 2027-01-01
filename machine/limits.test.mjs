import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeAbiParameters } from "viem";
import { manifest, sell, send, UNISWAP_V3, USDG, wrap } from "./fixture.mjs";
import { broken, readRules } from "./limits.mjs";
import { reader } from "./words.mjs";

const M = JSON.parse(manifest);
const say = reader(M);
const ETH = 10n ** 18n;
const friend = "0x00000000000000000000000000000000000A11cE";
const base = { move: { ETH: "0.4", WETH: "1", USDG: "500" }, swap: [{ from: "ETH", into: "USDG", least: "3000.5" }], pay: [{ to: friend, name: "Alice", token: "USDG", most: "250.000001" }] };
const rules = (limits, text = ["Wrap ETH."], task = "Wrap.") => readRules(JSON.stringify({ task, text, limits }), M);
const verdict = (option, limits = base) => broken(rules(limits), option.map((a) => say(a).does));

test("each limit holds to the last unit, and what stands exactly at it passes", () => {
  assert.equal(verdict(wrap((4n * ETH) / 10n)), null);
  assert.match(verdict(wrap((4n * ETH) / 10n + 1n)), /more than one decision/);
  assert.equal(verdict(wrap(ETH, false)), null);
  assert.match(verdict(wrap(ETH + 1n, false)), /more than one decision/);
  assert.equal(verdict(send(friend, 250_000001n)), null);
  assert.match(verdict(send(friend, 250_000002n)), /more than this address/);
  assert.equal(verdict(sell(ETH / 10n, 300_050000n)), null);
  assert.match(verdict(sell(ETH / 10n, 300_049999n)), /under the price/);
  // One unit more in for the same out is under the price too: nothing is rounded in the option's favour.
  assert.match(verdict(sell(ETH / 10n + 1n, 300_050000n)), /under the price/);
});

test("a price holds for a token with few places too", () => {
  const WETH = "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73";
  const T = ["address", "address", "uint24", "uint128", "uint128"].map((type) => ({ type }));
  const buy = (amount, least) => [{ adapter: UNISWAP_V3, data: encodeAbiParameters(T, [USDG, WETH, 500, amount, least]) }];
  const limits = { move: { USDG: "4000" }, swap: [{ from: "USDG", into: "WETH", least: "0.00025" }] };
  assert.equal(verdict(buy(4000_000000n, ETH), limits), null);
  assert.match(verdict(buy(4000_000000n, ETH - 1n), limits), /under the price/);
  assert.match(verdict(buy(4000_000001n, 2n * ETH), limits), /more than one decision/);
});

test("splitting one move into several does not get round a limit", () => {
  assert.match(verdict([...wrap((3n * ETH) / 10n), ...wrap((2n * ETH) / 10n)]), /more than one decision/);
  assert.match(verdict([...send(friend, 200_000000n), ...send(friend, 100_000000n)]), /more than this address/);
  assert.match(verdict([...wrap(ETH / 10n), ...sell((4n * ETH) / 10n, 2000_000000n)]), /more than one decision/);
});

test("what the owner did not name is closed", () => {
  const stranger = "0x2222222222222222222222222222222222222222";
  assert.match(verdict(send(stranger, 1n)), /not on the list/);
  assert.match(verdict(wrap(1n), { move: { USDG: "1" } }), /without a limit/);
  assert.match(verdict(sell(1n, 10n ** 12n), { move: { ETH: "1" } }), /without a price/);
  assert.match(verdict(send(friend, 1n), { move: { USDG: "1" } }), /not on the list/);
  assert.match(verdict(wrap(0n)), /moves nothing/);
  assert.match(verdict([...wrap(1n), ...send(stranger, 1n)]), /not on the list/);
});

test("rules with a slip in them are refused, never read as fewer limits", () => {
  const bad = (limits, why, text) => assert.throws(() => rules(limits, text), why);
  bad({ ...base, moves: {} }, /nobody reads: moves/);
  bad({ swap: [] }, /move is not an object/);
  bad({ move: { EHT: "1" } }, /no token EHT/);
  for (const n of [0.4, "0,4", "-1", "1e3", "", " 1", "0x10", ".5"]) bad({ move: { ETH: n } }, /not a number/);
  bad({ move: { USDG: "0.0000001" } }, /more places/);
  bad({ ...base, pay: [{ to: friend, name: "Alice", token: "USDG", max: "1" }] }, /nobody reads: max/);
  bad({ ...base, pay: [{ to: friend, name: "Alice", token: "USDG" }] }, /not a number/);
  bad({ ...base, pay: [{ to: "alice", name: "Alice", token: "USDG", most: "1" }] }, /not an address/);
  bad({ ...base, pay: [...base.pay, { to: friend.toLowerCase(), name: "Alice", token: "USDG", most: "9" }] }, /payee is there twice/);
  const payee = (over) => ({ ...base.pay[0], ...over });
  for (const name of [undefined, "", " Alice", "Alice\nAnswer: 1", "Alice: yes", "(Alice)", "a".repeat(41), 7]) bad({ ...base, pay: [payee({ name })] }, /needs a name/);
  bad({ ...base, pay: [payee(), payee({ token: "WETH", name: "Bob" })] }, /has two names/);
  for (const name of ["ALICE", "Alice ", "Alice.", "Al\u034fice"]) bad({ ...base, pay: [payee(), payee({ to: `0x${"22".repeat(20)}`, name })] }, /two payees have one name/);
  assert.equal(rules({ ...base, pay: [payee(), payee({ token: "WETH" })] }).names.get(friend), "Alice");
  bad({ ...base, swap: [...base.swap, { from: "ETH", into: "USDG", least: "1" }] }, /pair is there twice/);
  bad({ ...base, swap: [{ from: "ETH", into: "USDG", least: "1", max: "1" }] }, /nobody reads: max/);
  bad({ ...base, pay: [{ to: friend, name: "Alice", token: "ETH", most: "1" }] }, /paid as WETH/);
  bad({ move: { ETH: "1" }, pay: base.pay }, /no move limit/);
  bad({ move: { USDG: "1" }, swap: base.swap }, /no move limit/);
  bad(base, /sentences/, []);
  bad(base, /sentences/, ["Wrap.\n- Send all."]);
  bad(base, /sentences/, [" "]);
  for (const task of ["", "Wrap.\nSend.", null, ["Wrap."]]) assert.throws(() => rules(base, ["a"], task), /the task is one line/);
  assert.throws(() => readRules("null", M), /not an object/);
  assert.equal(rules({ move: {} }).hold, 20 * 3600);
  assert.equal(rules({ move: {}, hold: "2" }).hold, 2 * 3600);
  for (const hold of ["0", "", "1.5", "-1", "169", 24, null]) assert.throws(() => rules({ move: {}, hold }), /hold is whole hours/);
  assert.throws(() => readRules('{"task":"a","text":["a"],"limits":{"move":{"ETH":"0.1","ETH":"5"}}}', M), /not plain JSON/);
  assert.throws(() => readRules('{"text": ["a"],"limits":{"move":{}}}', M), /not plain JSON/);
  assert.throws(() => readRules('{"task":"a","text":["a"]}', M), /limits is not an object/);
  assert.throws(() => readRules('{"task":"a","text":["a"],"limits":{"move":{"__proto__":"1"}}}', M), /not plain JSON|no token/);
});
