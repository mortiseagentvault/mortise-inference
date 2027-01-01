// What an action does, in words the machine works out from the action itself. The operator's own description is never
// shown to the model: a decision is worth its signature only if the model knew what it was deciding on. An action this
// file cannot read is refused.
import { decodeAbiParameters, encodeAbiParameters, formatUnits, getAddress, zeroAddress } from "viem";

const T = (...types) => types.map((type) => ({ type }));
const ETH = zeroAddress;
// Each kind: the values in its bytes, the words for them, what the limits look at (limits.mjs), and who and what the
// question has to call by name.
const KINDS = {
  weth: [
    T("bool", "uint256"),
    ([wrap, amount]) => `${wrap ? "wrap" : "unwrap"} ${formatUnits(amount, 18)} ETH`,
    ([wrap, amount], weth) => ({ token: wrap ? ETH : weth, amount }),
    () => [],
  ],
  transfer: [
    T("address", "address", "uint256"),
    ([token, to, amount], of, names) => `send ${of(token, amount)} to ${names?.has(to) ? `${names.get(to)} (${to})` : to}`,
    ([token, to, amount]) => {
      if (token === ETH) throw new Error("the transfer adapter sends tokens, not ETH");
      return { token, amount, to };
    },
    ([token, to], names, symbol) => [{ name: names?.get(to), at: to }, { name: symbol(token) }],
  ],
  uniswapV3: [
    T("address", "address", "uint24", "uint128", "uint128"),
    ([from, to, fee, amount, least], of) =>
      `swap ${of(from, amount)} for at least ${of(to, least)} on Uniswap v3 (fee ${Number(fee) / 10_000}%)`,
    ([from, to, , amount, least]) => ({ token: from, amount, into: to, least }),
    ([from, to], _, symbol) => [{ name: symbol(from) }, { name: symbol(to) }],
  ],
};

/** A map by address that refuses to hold one address twice, however it is written. */
function byAddress(entries, what) {
  const map = new Map(entries.map(([at, value]) => [getAddress(at), value]));
  if (map.size !== entries.length) throw new Error(`the manifest names one ${what} twice`);
  return map;
}

/** `adapters`: { weth, transfer, uniswapV3 } addresses. `tokens`: { address: { symbol, decimals, money } }, `weth` one of
 *  them; `money` is what things are paid with, which a question need not name. All belong to the machine's manifest, so
 *  whoever lists the machine has seen them. Gives, for one action and the names the owner has for payees (limits.mjs), its
 *  words, what it does ({ token, amount } leaving, with `to` for a payment and `into`, `least` for a swap), and
 *  whom and what it deals with: { name, at } for a payee, { name } for a token that is not money. */
export function reader({ adapters, tokens, weth }) {
  const kinds = byAddress(
    Object.entries(adapters).map(([kind, at]) => {
      if (!Object.hasOwn(KINDS, kind)) throw new Error(`no words for ${kind}`);
      return [at, KINDS[kind]];
    }),
    "adapter",
  );
  const known = byAddress(Object.entries(tokens), "token");
  for (const { symbol, decimals, money = false } of known.values()) {
    if (typeof symbol !== "string" || !/^[\w.]{1,16}$/.test(symbol) || !Number.isInteger(decimals) || typeof money !== "boolean") throw new Error("a token needs a symbol and its decimals");
  }
  if (new Set([...known.values()].map((t) => t.symbol)).size !== known.size) throw new Error("two tokens have one symbol");
  if (adapters.weth && !known.has(getAddress(weth))) throw new Error("the manifest does not say which token is WETH");
  const of = (token, amount) => {
    const t = known.get(getAddress(token));
    if (!t) throw new Error(`unknown token ${token}`);
    return `${formatUnits(amount, t.decimals)} ${t.symbol}`;
  };
  const named = (token) => (known.get(getAddress(token)).money ? null : known.get(getAddress(token)).symbol);
  return ({ adapter, data }, names) => {
    const kind = kinds.get(getAddress(adapter));
    if (!kind) throw new Error(`no words for adapter ${adapter}`);
    const [types, say, effect, calls] = kind;
    const values = decodeAbiParameters(types, data);
    // One reading per action: bytes after the ones that were read would reach the chain unseen.
    if (encodeAbiParameters(types, values) !== data.toLowerCase() || !data.startsWith("0x")) throw new Error("the action has bytes nobody read");
    return { words: say(values, of, names), does: effect(values, weth && getAddress(weth)), about: calls(values, names, named).filter(({ name }) => name) };
  };
}
