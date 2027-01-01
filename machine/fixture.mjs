// The manifest and the questions the tests share. Addresses are the ones live on Robinhood Chain.
import { encodeAbiParameters } from "viem";

export const WETH_ADAPTER = "0xcb7EE95d267676Cc875a64A293A353604d497F30";
export const TRANSFER = "0x9171159781C91133009EEfEb528397b256aEf347";
export const UNISWAP_V3 = "0x61DCf90FeE816EbD025766663cDF0598AE916f79";
export const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";
const T = (...types) => types.map((type) => ({ type }));

export const manifest = JSON.stringify({
  name: "a model for the tests",
  chainId: 4663,
  adapters: { weth: WETH_ADAPTER, transfer: TRANSFER, uniswapV3: UNISWAP_V3 },
  weth: "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73",
  tokens: {
    [USDG]: { symbol: "USDG", decimals: 6, money: true },
    "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73": { symbol: "WETH", decimals: 18, money: true },
    "0x0000000000000000000000000000000000000000": { symbol: "ETH", decimals: 18, money: true },
  },
});
export const wrap = (amount, into = true) => [{ adapter: WETH_ADAPTER, data: encodeAbiParameters(T("bool", "uint256"), [into, amount]) }];
export const send = (to, amount) => [{ adapter: TRANSFER, data: encodeAbiParameters(T("address", "address", "uint256"), [USDG, to, amount]) }];
export const sell = (amount, least) => [
  { adapter: UNISWAP_V3, data: encodeAbiParameters(T("address", "address", "uint24", "uint128", "uint128"), ["0x0000000000000000000000000000000000000000", USDG, 3000, amount, least]) },
];

/** The owner's rules as the machine reads them. */
export const rules = (limits, text = ["Wrap ETH when gas is low."]) =>
  JSON.stringify({ task: "Hold some WETH.", text, limits: { move: { ETH: "2", USDG: "1000" }, swap: [{ from: "ETH", into: "USDG", least: "2500" }], ...limits } });

/** A request as an agent sends it, with the parts a test does not care about filled in. */
export const request = (over) => ({
  agent: "0x1111111111111111111111111111111111111111",
  turn: 3,
  asked: Math.floor(Date.now() / 1000),
  rules: rules(),
  rulesSalt: `0x${"5a".repeat(32)}`,
  question: "Gas is low.",
  options: [wrap(4n * 10n ** 17n), sell(10n ** 18n, 3000_000000n)],
  ...over,
});
