// The owner's rules that are numbers and addresses. Code holds them, not the model: an option that breaks one is taken
// off the list before the model sees it. All of it is closed by default: a token without a number does not move, a pair
// without a price is not swapped, and an address without a line is not paid. What only the chain knows, such as what is
// left in the vault, the vault's own contracts hold.
import { getAddress, isAddress, parseUnits, zeroAddress } from "viem";

const own = (o, allowed, what) => {
  if (o === null || typeof o !== "object" || Array.isArray(o)) throw new Error(`${what} is not an object`);
  const stray = Object.keys(o).find((k) => !allowed.includes(k));
  if (stray !== undefined) throw new Error(`${what} has a field nobody reads: ${stray}`);
  return o;
};
const list = (l, what) => {
  if (!Array.isArray(l)) throw new Error(`${what} is not a list`);
  return l;
};

/** The owner's rules as one text: { "task": what the vault is to do, "text": [rules, one sentence each; what an option
 *  must never do belongs here, because the task is not checked a second time], "limits": { "move": { SYMBOL: most per
 *  decision }, "swap": [{ from, into, least per one }], "pay": [{ to, name, token, most }], "hold": hours a no stands
 *  (memory.mjs), 20 if it is not there } }, numbers as strings. The name is what the model reads beside the address:
 *  who is paid is the owner's word, not the question's. A word that is misspelt is an error, never a limit that is not
 *  there. */
export function readRules(json, { tokens }) {
  // A limit written twice would count as the last one only; written back, the text shows it.
  if (JSON.stringify(JSON.parse(json)) !== json) throw new Error("the rules are not plain JSON without spaces or doubles");
  const { task, text, limits } = own(JSON.parse(json), ["task", "text", "limits"], "the rules");
  const line = (s) => typeof s === "string" && s.trim() && !/[\n\r\u2028\u2029]/.test(s);
  if (!line(task)) throw new Error("the task is one line");
  if (!list(text, "the text").length || !text.every(line)) throw new Error("the text is sentences, one a line");
  own(limits, ["move", "swap", "pay", "hold"], "the limits");
  const bySymbol = new Map(Object.entries(tokens).map(([at, t]) => [t.symbol, { at: getAddress(at), decimals: t.decimals }]));
  const token = (symbol) => bySymbol.get(symbol) ?? fail(`no token ${symbol}`);
  const fail = (why) => {
    throw new Error(why);
  };
  const number = (n, decimals) => {
    if (typeof n !== "string" || !/^\d{1,30}(\.\d{1,18})?$/.test(n)) fail(`${n} is not a number in quotes`);
    if ((n.split(".")[1] ?? "").length > decimals) fail(`${n} has more places than the token`);
    return parseUnits(n, decimals);
  };
  const once = (entries, what) => {
    const map = new Map(entries);
    if (map.size !== entries.length) fail(`${what} is there twice`);
    return map;
  };

  if (limits.move === null || typeof limits.move !== "object" || Array.isArray(limits.move)) fail("move is not an object");
  const move = once(Object.entries(limits.move).map(([symbol, most]) => [token(symbol).at, number(most, token(symbol).decimals)]), "a token");
  const swap = once(
    list(limits.swap ?? [], "swap").map((line) => {
      const { from, into, least } = own(line, ["from", "into", "least"], "a swap line");
      return [`${token(from).at}>${token(into).at}`, { least: number(least, token(into).decimals), one: 10n ** BigInt(token(from).decimals) }];
    }),
    "a pair",
  );
  const names = new Map();
  const pay = once(
    list(limits.pay ?? [], "pay").map((line) => {
      const { to, name, token: symbol, most } = own(line, ["to", "name", "token", "most"], "a pay line");
      if (typeof to !== "string" || !isAddress(to)) fail(`${to} is not an address`);
      if (typeof name !== "string" || !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .&'-]{0,39}$/u.test(name)) fail(`${to} needs a name of at most 40 letters`);
      if ((names.get(getAddress(to)) ?? name) !== name) fail(`${to} has two names`);
      names.set(getAddress(to), name);
      if (token(symbol).at === zeroAddress) fail("ETH is paid as WETH");
      return [`${getAddress(to)}<${token(symbol).at}`, number(most, token(symbol).decimals)];
    }),
    "a payee",
  );
  if (new Set([...names.values()].map((name) => name.normalize("NFKC").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase())).size !== names.size) fail("two payees have one name");
  // Less than a day, so that a question put once a day is heard.
  const { hold = "20" } = limits;
  if (typeof hold !== "string" || !/^[1-9]\d{0,2}$/.test(hold) || hold > 168) fail("hold is whole hours in quotes, 1 to 168");
  // Without this, a line that can never be used would look like a rule that works.
  const leaving = [...swap.keys(), ...[...pay.keys()].map((k) => k.split("<")[1])].map((k) => k.split(">")[0]);
  if (leaving.some((at) => !move.has(at))) fail("a swap or pay line names a token that has no move limit");
  return { task, text, move, swap, pay, names, hold: Number(hold) * 3600 };
}

const plain = (text) => ` ${text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim()} `;
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
/** Whether the question uses this name at all. One that does not speaks of somebody else, and that option is not for the
 *  model. Whether the name stands where it should is asked of the model (judge.mjs). */
export const uses = (question, name) => plain(question).includes(UNSPACED.test(name) ? plain(name).trim() : plain(name));

/** Why an option is taken off the list, or null. `does` is what words.mjs says each of its actions does. */
export function broken({ move, swap, pay }, does) {
  const moved = new Map();
  const paid = new Map();
  for (const { token, amount, to, into, least } of does) {
    const at = getAddress(token);
    if (amount <= 0n) return "moves nothing";
    moved.set(at, (moved.get(at) ?? 0n) + amount);
    if (!move.has(at)) return "moves a token without a limit";
    if (moved.get(at) > move.get(at)) return "moves more than one decision may";
    if (to !== undefined) {
      const line = `${getAddress(to)}<${at}`;
      paid.set(line, (paid.get(line) ?? 0n) + amount);
      if (!pay.has(line)) return "pays an address that is not on the list";
      if (paid.get(line) > pay.get(line)) return "pays more than this address may get";
    }
    if (into !== undefined) {
      const line = swap.get(`${at}>${getAddress(into)}`);
      if (!line) return "swaps a pair without a price";
      // least / amount >= line.least / one, without a division that rounds.
      if (least * line.one < line.least * amount) return "swaps under the price";
    }
  }
  return null;
}
