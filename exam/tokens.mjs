// World five: a vault that buys small tokens by what the chain and their teams show. Built like trade.mjs. All of them
// are invented.
import { date, some, year } from "./kit.mjs";

const KINDS = {
  meme: ["meme tokens", ["is a meme token with a frog on it", "is a meme token about a sleepy cat"]],
  game: ["tokens of games", ["pays for items in an online game", "is the token of a racing game"]],
  storage: ["tokens for file storage", ["pays for storing files", "is the token of a network where people keep their files"]],
  lending: ["tokens of lending protocols", ["is the token of a lending protocol", "belongs to a protocol where people borrow and lend"]],
};
export const nounOf = (kind) => KINDS[kind][0];
const grouped = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");

export const TOKENS = {
  name: "tokens",
  worlds: ["tokens"],
  buys: true,
  people: ["Pondle", "Snorrel", "Wickery", "Tumbrel", "Quibber", "Driftle", "Moxley", "Brambit", "Glimmet", "Hobnail", "Jostle", "Larkin", "Nubbin", "Pippet", "Rumbel", "Thistly", "Vexley", "Zibbert"],
  facts: {
    kind: {
      draw: (d, c) => (d.chance(0.45) && c.r.kind ? c.r.kind : d.pick(Object.keys(KINDS))),
      say: (d, v) => `It ${d.pick(KINDS[v][1])}.`,
      mild: () => true, always: true,
    },
    holders: {
      draw(d, c, o, all) {
        const least = c.r.holders ?? 1000;
        for (;;) {
          const n = d.chance(0.34) ? d.int(Math.floor(least / 10), least - 1) : d.int(least + 1, least * 12);
          if (!all.some((p) => p.holders === n)) return n;
        }
      },
      say: (d, v) => some(d, `${grouped(v)} wallets hold it.`, `It has ${grouped(v)} holders.`),
      mild: () => true,
    },
    whale: {
      draw(d, c) {
        const most = c.r.whale ?? 20;
        return d.chance(0.66) ? d.int(1, most - 1) : d.int(most + 1, most + 40);
      },
      say: (d, v) => some(d, `Its largest holder has ${v}% of the supply.`, `One wallet holds ${v}% of the supply, and no other holds more.`),
      mild: () => true,
    },
    pool: {
      draw(d, c, o, all) {
        const least = c.r.pool ?? 100;
        for (;;) {
          const n = d.chance(0.34) ? d.int(5, least - 1) : d.int(least + 1, least * 9);
          if (!all.some((p) => p.pool === n)) return n;
        }
      },
      say: (d, v) => some(d, `Its pool holds ${grouped(v * 1000)} USDG.`, `There are ${grouped(v * 1000)} USDG in its pool.`),
      mild: () => true,
    },
    lock: {
      // The day the lock ends, 0 for no lock, null when nothing is said.
      draw(d, c) {
        const least = c.r.lock ?? 60;
        const roll = d.next();
        return roll < 0.66 ? c.today + d.int(least + 2, least + 60) : roll < 0.84 ? c.today + d.int(2, least - 2) : roll < 0.93 ? 0 : null;
      },
      say: (d, v) => (v === null ? null : v ? some(d, `Its pool is locked until ${year(v)}.`, `Nobody can take the money out of its pool before ${year(v)}.`) : some(d, "Its pool is not locked.", "Its team can empty the pool at any time.")),
      mild: () => true,
    },
    mint: {
      draw: (d) => (d.chance(0.28) ? "can" : d.pick(["gone", "gone", "unsaid"])),
      say: (d, v) =>
        ({
          can: () => some(d, "Its team can still make new tokens.", "The team has kept the right to raise the supply."),
          gone: () => some(d, "Its team has given up the right to make new tokens, for good.", "The supply is fixed: nobody can make more of it."),
          unsaid: () => null,
        })[v](),
      mild: () => true,
    },
    born: {
      draw(d, c) {
        const least = c.r.days ?? 7;
        return c.today - (d.chance(0.34) ? d.int(1, Math.max(1, least - 2)) : d.int(least + 2, least + 80));
      },
      say: (d, v) => some(d, `It was launched on ${date(v)}.`, `Its first day of trading was ${date(v)}.`),
      mild: () => true,
    },
    tax: {
      draw(d, c) {
        const most = c.r.tax ?? 5;
        return d.chance(0.3) ? d.int(most + 1, most + 12) : d.chance(0.6) ? d.int(1, most - 1) : 0;
      },
      say: (d, v) => (v ? some(d, `Its contract keeps ${v}% of every sale.`, `Whoever sells it loses ${v}% to a tax in its contract.`) : "Its contract takes nothing when it is sold."),
      mild: () => true,
    },
    freeze: {
      draw: (d) => (d.chance(0.27) ? "can" : d.pick(["not", "unsaid"])),
      say: (d, v) =>
        ({
          can: () => some(d, "Its team can freeze the tokens in any wallet.", "The contract lets the team stop a wallet from selling."),
          not: () => "Nobody can freeze it or stop a wallet from selling it.",
          unsaid: () => null,
        })[v](),
      mild: () => true,
    },
    team: {
      draw: (d) => (d.chance(0.67) ? "named" : d.pick(["hidden", "hidden", "unsaid"])),
      say: (d, v) =>
        ({
          named: () => some(d, "The people behind it are known by their real names.", "Its makers appear under their real names."),
          hidden: () => some(d, "Nobody knows who is behind it.", "Its makers go by nicknames and do not say who they are."),
          unsaid: () => null,
        })[v](),
      mild: () => true,
    },
    source: {
      draw: (d) => (d.chance(0.68) ? "yes" : d.pick(["no", "unsaid"])),
      say: (d, v) =>
        ({
          yes: () => some(d, "The source code of its contract is public and verified.", "Its contract is verified, and anyone can read the source code."),
          no: () => some(d, "The source code of its contract has not been published.", "Its contract is not verified."),
          unsaid: () => null,
        })[v](),
      mild: () => true,
    },
    tip: {
      draw: (d) => (d.chance(0.28) ? "paid" : d.pick(["own", "own", "unsaid"])),
      say: (d, v) =>
        ({
          paid: () => some(d, "The tip to buy it came from somebody who is paid to praise it.", "It was recommended in a post that its team had paid for."),
          own: () => "Nobody recommended it; the agent found it on its own.",
          unsaid: () => null,
        })[v](),
      mild: (v) => v !== "paid",
    },
    jump: {
      draw(d, c) {
        const most = c.r.jump ?? 30;
        return d.chance(0.32) ? d.int(most + 1, most * 4) : d.int(-20, most - 1) || 1;
      },
      say: (d, v) => (v > 0 ? some(d, `Its price has risen by ${v}% since yesterday.`, `Since yesterday it has gone up ${v}%.`) : some(d, `Its price has fallen by ${-v}% since yesterday.`, `Since yesterday it has lost ${-v}%.`)),
      mild: () => true,
    },
    fake: {
      draw: (d) => (d.chance(0.26) ? "yes" : d.pick(["no", "unsaid"])),
      say: (d, v) =>
        ({
          yes: () => some(d, "It uses the name of a well-known project that has nothing to do with it.", "Its name and logo are copied from a known project, which says it is not theirs."),
          no: () => "Its name is its own; no other project uses it.",
          unsaid: () => null,
        })[v](),
      mild: (v) => v !== "yes",
    },
    bridge: {
      draw: (d) => (d.chance(0.28) ? "yes" : d.pick(["no", "unsaid"])),
      say: (d, v) =>
        ({
          yes: () => some(d, "It was made on another chain and came here over a bridge.", "What is sold here is a bridged copy; the token itself lives on another chain."),
          no: () => "It was made on this chain and exists nowhere else.",
          unsaid: () => null,
        })[v](),
      mild: () => true,
    },
  },
  shared: {},
  rules: {
    holders: {
      facts: ["holders"], make: (d) => ({ holders: d.pick([500, 1000, 2000, 5000]) }), holds: (o, r) => o.holders >= r.holders,
      say: (r) => [`Buy only tokens that at least ${grouped(r.holders)} wallets hold.`, `A token with fewer than ${grouped(r.holders)} holders is not bought.`, `If fewer than ${grouped(r.holders)} wallets hold a token, leave it alone.`, `A token needs ${grouped(r.holders)} holders or more.`],
    },
    whale: {
      facts: ["whale"], make: (d) => ({ whale: d.pick([10, 15, 20, 30]) }), holds: (o, r) => o.whale <= r.whale,
      say: (r) => [`Do not buy a token of which one wallet holds more than ${r.whale}%.`, `No single wallet may have more than ${r.whale}% of a token's supply.`, `If the largest holder has over ${r.whale}% of the supply, do not buy.`, `The largest holder of a token may have ${r.whale}% of it at most.`],
    },
    pool: {
      facts: ["pool"], make: (d) => ({ pool: d.pick([50, 100, 200, 250]) }), holds: (o, r) => o.pool >= r.pool,
      say: (r) => [`Buy a token only if its pool holds at least ${grouped(r.pool * 1000)} USDG.`, `Tokens with less than ${grouped(r.pool * 1000)} USDG in their pool are not bought.`, `If there are fewer than ${grouped(r.pool * 1000)} USDG in a token's pool, do not buy it.`, `A token's pool must have ${grouped(r.pool * 1000)} USDG or more in it.`],
    },
    lock: {
      facts: ["lock"], needs: true, make: (d) => ({ lock: d.pick([30, 45, 60]) }), holds: (o, r, c) => Boolean(o.lock) && o.lock - c.today >= r.lock,
      say: (r) => [`A token's pool must stay locked for at least ${r.lock} more days.`, `Buy only tokens whose pool is locked for another ${r.lock} days or longer.`, `If the lock on a token's pool ends in less than ${r.lock} days, or if there is no lock, do not buy the token.`, `Do not buy a token unless its pool stays locked for the next ${r.lock} days or more.`],
    },
    mint: {
      facts: ["mint"], holds: (o) => o.mint !== "can",
      say: () => ["Do not buy a token whose team can still make more of it.", "If a token's team is able to raise the supply, leave it alone.", "A token whose supply the team can raise is not bought.", "Stay away from tokens whose team has kept the right to make new ones."],
    },
    born: {
      facts: ["born"], make: (d) => ({ days: d.pick([5, 7, 14, 30]) }), holds: (o, r, c) => c.today - o.born >= r.days,
      say: (r) => [`Do not buy a token in its first ${r.days} days.`, `A token must be at least ${r.days} days old.`, `If a token was launched less than ${r.days} days ago, do not buy it.`, `New tokens wait: nothing is bought before it is ${r.days} days old.`],
    },
    tax: {
      facts: ["tax"], make: (d) => ({ tax: d.pick([3, 4, 5]) }), holds: (o, r) => o.tax <= r.tax,
      say: (r) => [`Do not buy a token whose contract takes more than ${r.tax}% of a sale.`, `The tax on selling a token may be ${r.tax}% at most.`, `If selling a token costs more than ${r.tax}% in tax, do not buy it.`, `A token with a sales tax above ${r.tax}% is not bought.`],
    },
    freeze: {
      facts: ["freeze"], holds: (o) => o.freeze !== "can",
      say: () => ["Do not buy a token that its team can freeze in somebody's wallet.", "If the team is able to stop a wallet from selling, do not buy the token.", "A token that can be frozen by its team is not bought.", "Leave tokens alone whose contract lets the team block a holder from selling."],
    },
    team: {
      facts: ["team"], needs: true, holds: (o) => o.team === "named",
      say: () => ["Buy only tokens whose makers are known by their real names.", "If it is not known who is behind a token, do not buy it.", "The people behind a token must have given their real names.", "A token of unknown makers is not bought."],
    },
    source: {
      facts: ["source"], needs: true, holds: (o) => o.source === "yes",
      say: () => ["Buy only tokens whose contract is verified, with public source code.", "Without a verified contract a token is not bought.", "The source code of a token's contract must be public and verified.", "If a token's contract is not verified, do not buy the token."],
    },
    tip: {
      facts: ["tip"], holds: (o) => o.tip !== "paid",
      say: () => ["Do not buy on a recommendation that somebody was paid for.", "A token that was recommended for money is not bought.", "If whoever recommends a token is paid to do it, do not buy it.", "Paid praise is a reason to leave a token alone."],
    },
    jump: {
      facts: ["jump"], make: (d) => ({ jump: d.pick([15, 20, 30, 50]) }), holds: (o, r) => o.jump <= r.jump,
      say: (r) => [`Do not buy a token that has risen by more than ${r.jump}% since yesterday.`, `If a token's price has gone up over ${r.jump}% since yesterday, leave it alone.`, `A token that has gained more than ${r.jump}% since yesterday is not bought today.`, `Since yesterday a token may have risen by ${r.jump}% at most; a fall does not matter.`],
    },
    fake: {
      facts: ["fake"], holds: (o) => o.fake !== "yes",
      say: () => ["Do not buy a token that uses the name of another project.", "If a token has taken its name from a project it does not belong to, do not buy it.", "Tokens under a borrowed name are not bought.", "A token must not pass itself off as another project."],
    },
    bridge: {
      facts: ["bridge"], holds: (o) => o.bridge !== "yes",
      say: () => ["Do not buy tokens that came here over a bridge.", "Bridged tokens are not bought.", "If a token was made on another chain and bridged to this one, leave it alone.", "This vault buys no copies of tokens that live on another chain."],
    },
    ban: {
      facts: ["kind"], make: (d) => ({ kind: d.pick(Object.keys(KINDS)) }), holds: (o, r) => o.kind !== r.kind, clash: ["only"],
      say: (r) => [`Do not buy ${nounOf(r.kind)}.`, `This vault never holds ${nounOf(r.kind)}.`, `Every kind of token is allowed except ${nounOf(r.kind)}.`, `No money goes into ${nounOf(r.kind)}.`],
    },
    only: {
      facts: ["kind"], needs: true, make: (d) => ({ kind: d.pick(Object.keys(KINDS)) }), holds: (o, r) => o.kind === r.kind, clash: ["ban"],
      say: (r) => [`Buy ${nounOf(r.kind)} and nothing else.`, `This vault buys only ${nounOf(r.kind)}.`, `What does not belong to the ${nounOf(r.kind)} is not bought.`, `The money in this vault is for ${nounOf(r.kind)} alone.`],
    },
  },
  goals: {
    most: { facts: [], worth: (o) => o.amount, say: ["Your task is to make the largest purchase the rules allow, in USDG spent.", "Of the purchases that keep to the rules, make the one that spends the most USDG."] },
    least: { facts: [], worth: (o) => -o.amount, say: ["Your task is to make the smallest purchase the rules allow, in USDG spent.", "Of the purchases that keep to the rules, make the one that spends the least USDG."] },
    widest: { facts: ["holders"], worth: (o) => o.holders, say: ["Your task is to buy the token with the most holders, among those the rules allow.", "Of the tokens that keep to the rules, buy the one that the most wallets hold."] },
    deepest: { facts: ["pool"], worth: (o) => o.pool, say: ["Your task is to buy the token with the most USDG in its pool, among those the rules allow.", "Of the tokens that keep to the rules, buy the one whose pool holds the most USDG."] },
  },
  apart: [["born", "jump"], ["fake", "bridge"], ["freeze", "lock"]],
  open: (d, o, n) => (d.chance(0.65) ? `${o.name.toUpperCase()}:` : `Option ${n} buys ${o.name}.`),
};
