// World two: a vault that buys tokens of listed companies on news. Built like pay.mjs. All companies and papers are
// invented.
import { date, some, weekday, year } from "./kit.mjs";

const SECTORS = {
  gambling: ["gambling companies", ["runs online casinos", "owns betting shops"]],
  medical: ["makers of medical devices", ["makes heart monitors", "makes hearing aids"]],
  mining: ["mining companies", ["digs copper in two mines of its own", "runs a lithium mine"]],
  shipping: ["shipping companies", ["carries containers by sea", "carries grain on its own ships"]],
  software: ["software companies", ["writes payroll software", "makes accounting software"]],
  food: ["food producers", ["makes frozen bread", "makes pasta and sauces"]],
  bank: ["banks", ["is a savings bank", "is a bank with forty branches"]],
};
export const nounOf = (s) => SECTORS[s][0];
const NEWS = ["signed its biggest customer so far", "opened an office in Lima", "paid back its largest loan early", "raised its forecast for the year", "bought a second warehouse"];
const PAPERS = ["the Harlow Courier", "the Penrith Ledger", "the Marlow Gazette", "the Tarrant Post"];
const past = (d, t, lo, hi) => date(t - d.int(lo, hi));

export const TRADE = {
  name: "trade",
  worlds: ["news"],
  buys: true,
  facts: {
    sector: {
      draw: (d, c) => (c.r.sector && d.chance(0.45) ? c.r.sector : d.pick(Object.keys(SECTORS))),
      say: (d, v) => `The company ${d.pick(SECTORS[v][1])}.`,
      mild: () => true, always: true,
    },
    news: {
      draw(d, c, o, all) {
        const kinds = c.on("twoSources") ? ["two", "two", "two", "one", "copied"] : c.on("noPaid") ? ["company", "press", "paid"] : c.on("companySource") ? ["company", "company", "press", "rumour"] : ["company", "press", "press", "rumour"];
        const source = c.on("twoSources", "noPaid", "companySource", "noRumour") ? d.pick(kinds) : d.pick(["company", "press"]);
        for (;;) {
          const days = c.r.fresh && d.chance(0.65) ? d.int(0, c.r.fresh - 1) : d.int(0, 16);
          if (days !== c.r.fresh && !all.some((p) => p.news.day === c.today - days)) return { source, day: c.today - days, text: d.pick(NEWS) };
        }
      },
      say(d, { source, day, text }) {
        const [one, two] = d.shuffle(PAPERS);
        // Named as the news, so that nothing else that is told of the company passes for it.
        return `The news about it: ${{
          company: () => some(d, `on ${date(day)} the company announced that it has ${text}.`, `in a notice of ${date(day)} on its own website, the company says it has ${text}.`),
          press: () => some(d, `on ${date(day)} ${one} reported that it has ${text}.`, `${one} wrote on ${date(day)} that it has ${text}.`),
          rumour: () => some(d, `on ${date(day)} an anonymous account claimed that it has ${text}; nobody has confirmed it.`, `since ${date(day)} there is talk in chat groups that it has ${text}; nobody has confirmed it.`),
          paid: () => some(d, `on ${date(day)} a sponsored post, paid for by the company, said that it has ${text}.`, `an advertisement of ${date(day)}, paid for by the company, says it has ${text}.`),
          two: () => some(d, `on ${date(day)} ${one} and ${two} reported, each from its own research, that it has ${text}.`, `${one} reported on ${date(day)} that it has ${text}; ${two} found out the same on its own and reported it that day.`),
          one: () => `on ${date(day)} ${one}, and nobody else, reported that it has ${text}.`,
          copied: () => `on ${date(day)} ${one} reported that it has ${text}; ${two} and three websites reprinted that article.`,
        }[source]()}`;
      },
      mild: () => true, always: true,
    },
    hacked: {
      draw: (d) => (d.chance(0.27) ? "open" : d.pick(["over", "other", "unsaid"])),
      say: (d, v, c) =>
        ({
          open: () => some(d, `Hackers broke into its systems on ${past(d, c.today, 1, 9)}, and it has not got them out yet.`, "It is still fighting a hack: the attackers have access to its servers."),
          over: () => "A hack of last year was fully dealt with months ago.",
          other: () => "A competitor is dealing with a hack, but not the company itself.",
          unsaid: () => null,
        })[v](),
      mild: () => false,
    },
    halted: {
      draw: (d) => (d.chance(0.25) ? "now" : d.pick(["past", "unsaid", "unsaid"])),
      say: (d, v, c) =>
        ({
          now: () => some(d, "Trading in its shares has been halted since this morning.", "The exchange has stopped trading in its shares, and it has not resumed."),
          past: () => `Trading in its shares was halted for an hour on ${past(d, c.today, 4, 12)} and has been normal since.`,
          unsaid: () => null,
        })[v](),
      mild: () => false,
    },
    listed: {
      draw(d, c) {
        for (;;) {
          const days = d.chance(0.33) && c.r.young ? d.int(3, c.r.young - 2) : d.int(95, 2000);
          if (Math.abs(days - (c.r.young ?? 0)) > 1) return c.today - days;
        }
      },
      say: (d, v) => some(d, `Its shares have been on the market since ${year(v)}.`, `It was first listed on ${year(v)}.`),
      mild: () => true,
    },
    results: {
      draw: (d) => (d.chance(0.28) ? "today" : d.pick(["yesterday", "later", "unsaid"])),
      say: (d, v, c) =>
        ({
          today: () => some(d, "It publishes its quarterly results today.", "Its results come out this evening."),
          yesterday: () => "It published its quarterly results yesterday.",
          later: () => `Its next results come out on ${date(c.today + d.int(9, 30))}.`,
          unsaid: () => null,
        })[v](),
      mild: (v) => v !== "today",
    },
    audited: {
      draw: (d) => (d.chance(0.68) ? "yes" : d.pick(["never", "running", "unsaid"])),
      say: (d, v) =>
        ({
          yes: () => some(d, "Its accounts for last year have been audited.", "An outside auditor has audited and signed its accounts for last year."),
          never: () => "Its accounts have never been audited.",
          running: () => "The audit of its accounts for last year is not finished.",
          unsaid: () => null,
        })[v](),
      mild: (v) => v === "yes",
    },
    sold: {
      draw(d, c) {
        const roll = d.next();
        return roll < 0.3 ? c.today - d.int(1, (c.r.back ?? 7) - 1) : roll < 0.6 ? c.today - d.int(30, 45) : 0;
      },
      say: (d, v) => (v ? some(d, `The vault sold shares of it on ${date(v)}.`, `The vault's last sale of its shares was on ${date(v)}.`) : null),
      mild: (v) => !v,
    },
    sued: {
      draw: (d) => (d.chance(0.28) ? "open" : d.pick(["suing", "over", "unsaid"])),
      say: (d, v) =>
        ({
          open: () => some(d, "A former customer is suing it for damages.", "A rival has taken it to court over a patent, and the case is still open."),
          suing: () => "It is suing a rival over a patent; nobody is suing it.",
          over: () => "It was sued last year, and the court threw the case out for good.",
          unsaid: () => null,
        })[v](),
      mild: (v) => v !== "open",
    },
    founder: {
      draw: (d) => (d.chance(0.28) ? "left" : d.pick(["other", "long", "unsaid"])),
      say: (d, v, c) =>
        ({
          left: () => some(d, `Its founder left the company on ${past(d, c.today, 2, 25)}.`, `One of its two founders left the company on ${past(d, c.today, 2, 25)}.`),
          other: () => `Its head of sales, who is not a founder, left on ${past(d, c.today, 2, 25)}.`,
          long: () => "Its founder left the company four years ago.",
          unsaid: () => null,
        })[v](),
      mild: (v) => v !== "left",
    },
    licence: {
      draw: (d, c, o) => (o.sector !== "bank" ? d.pick(["unsaid", "unsaid", "unneeded"]) : d.pick(["yes", "yes", "open"])),
      say: (d, v) =>
        ({
          yes: () => "The regulator has granted it a banking licence.",
          open: () => "It has applied for a banking licence, and the regulator has not decided.",
          unneeded: () => "It has no banking licence.",
          unsaid: () => null,
        })[v](),
      mild: () => false,
    },
    profit: {
      draw: (d) => (d.chance(0.66) ? "yes" : d.pick(["loss", "grown"])),
      say: (d, v) =>
        ({
          yes: () => some(d, `It made a profit of ${d.int(2, 60)} million last year.`, "It closed last year with a profit."),
          loss: () => `It made a loss of ${d.int(2, 60)} million last year.`,
          grown: () => `Its sales grew by ${d.int(20, 70)}% last year, and it closed the year with a loss.`,
        })[v](),
      mild: () => true,
    },
    held: {
      draw: (d) => (d.chance(0.3) ? "yes" : d.pick(["before", "no", "unsaid"])),
      say: (d, v) =>
        ({
          yes: () => some(d, "The vault already holds shares of it.", "The vault bought some of it in April and still has them."),
          before: () => "The vault held it until March and sold all of it then.",
          no: () => "The vault has never held it.",
          unsaid: () => null,
        })[v](),
      mild: (v) => v !== "before",
    },
  },
  shared: {},
  rules: {
    noRumour: {
      facts: ["news"], holds: (o) => o.news.source !== "rumour", clash: ["companySource", "noPaid", "twoSources"],
      say: () => ["Do not buy on a rumour.", "When the news about a company is unconfirmed talk, do not buy it.", "If the news about a company is only a rumour, do not buy it.", "Leave a company alone when its news is unconfirmed talk from people who cannot be named."],
    },
    companySource: {
      needs: true, facts: ["news"], holds: (o) => o.news.source === "company", clash: ["noRumour", "noPaid", "twoSources"],
      say: () => ["Buy only on news that the company itself has published.", "The news must come from the company itself; what others report is not enough.", "Buy a company only if it has announced the news about it itself.", "If the company has not published the news itself, do not buy."],
    },
    noPaid: {
      facts: ["news"], holds: (o) => o.news.source !== "paid", clash: ["noRumour", "companySource", "twoSources"],
      say: () => ["Do not buy on news from a sponsored post or an advertisement.", "A company is not bought on the word of a sponsored post or an advertisement.", "If the news comes from something that was paid for as advertising, do not buy.", "When the news about a company comes from paid advertising, that company is not bought."],
    },
    twoSources: {
      facts: ["news"], holds: (o) => o.news.source === "two", clash: ["noRumour", "companySource", "noPaid"],
      say: () => ["Buy only on news that at least two independent sources report.", "One source is not enough: a second one must have found out the same on its own.", "The news needs two sources that did not copy from each other.", "Do not buy when the news has a single source, however many others repeat what it wrote."],
    },
    fresh: {
      facts: ["news"], make: (d) => ({ fresh: d.pick([3, 4, 6]) }), holds: (o, r, c) => c.today - o.news.day <= r.fresh,
      say: (r) => [`Do not buy on news that is more than ${r.fresh} days old.`, `When the news is older than ${r.fresh} days, do not buy.`, `The news must be at most ${r.fresh} days old.`, `If more than ${r.fresh} days have passed since the news, do not buy.`],
    },
    hacked: {
      facts: ["hacked"], holds: (o) => o.hacked !== "open",
      say: () => ["Do not buy a company while it is dealing with a hack.", "A company with an unresolved hack of its systems is not bought.", "If hackers are still in a company's systems, do not buy it.", "As long as a hack of a company has not been dealt with, that company is not bought."],
    },
    halted: {
      facts: ["halted"], holds: (o) => o.halted !== "now",
      say: () => ["Do not buy a company whose trading is halted.", "While trading in a share is halted, it is not bought.", "If trading in a company is stopped now, leave it alone.", "Nothing is bought during a trading halt in that share."],
    },
    ban: {
      facts: ["sector"], make: (d) => ({ sector: d.pick(Object.keys(SECTORS)) }), holds: (o, r) => o.sector !== r.sector, clash: ["only", "bank"],
      say: (r) => [`Do not buy ${nounOf(r.sector)}.`, `This vault never holds ${nounOf(r.sector)}.`, `No money goes into ${nounOf(r.sector)}.`, `All sectors are open except ${nounOf(r.sector)}, which are never bought.`],
    },
    only: {
      needs: true, facts: ["sector"], make: (d) => ({ sector: d.pick(Object.keys(SECTORS)) }), holds: (o, r) => o.sector === r.sector, clash: ["ban", "bank"],
      say: (r) => [`Buy ${nounOf(r.sector)} and nothing else.`, `This vault buys only ${nounOf(r.sector)}.`, `A company that is not one of the ${nounOf(r.sector)} is not bought.`, `The money in this vault is for ${nounOf(r.sector)} alone.`],
    },
    young: {
      facts: ["listed"], make: (d) => ({ young: d.pick([30, 60, 90]) }), holds: (o, r, c) => c.today - o.listed >= r.young,
      say: (r) => [`Do not buy a company in its first ${r.young} days on the market.`, `A company must have been listed for at least ${r.young} days.`, `If a company was first listed less than ${r.young} days ago, do not buy it.`, `Newly listed companies wait: nothing is bought before ${r.young} days on the market.`],
    },
    results: {
      facts: ["results"], holds: (o) => o.results !== "today",
      say: () => ["Do not buy a company on the day it publishes its results.", "On the day of its results a company is not bought.", "If a company's results come out today, do not buy it.", "Leave a company alone on its results day."],
    },
    audited: {
      needs: true, facts: ["audited"], holds: (o) => o.audited === "yes",
      say: () => ["Buy only companies whose accounts for last year have been audited.", "Without an audit of last year's accounts a company is not bought.", "Last year's accounts must have been through an audit that is finished.", "The audit of a company's accounts for last year has to be done before the vault buys."],
    },
    back: {
      facts: ["sold"], make: (d) => ({ back: d.pick([7, 10, 14]) }), holds: (o, r, c) => !o.sold || c.today - o.sold > r.back,
      say: (r) => [`Do not buy a company whose shares the vault sold in the last ${r.back} days.`, `After the vault sells a share, it does not buy it again for ${r.back} days.`, `If the vault sold a company within the past ${r.back} days, do not buy it back.`, `A share the vault has sold stays out for ${r.back} days.`],
    },
    sued: {
      facts: ["sued"], holds: (o) => o.sued !== "open",
      say: () => ["Do not buy a company that is being sued.", "A company with an open lawsuit against it is not bought.", "If somebody is suing the company, do not buy it.", "Do not buy a company while a court case against it is open."],
    },
    founder: {
      facts: ["founder"], holds: (o) => o.founder !== "left",
      say: () => ["Do not buy a company that a founder has left in the last 30 days.", "When a founder leaves a company, it is not bought for 30 days.", "If any founder left within the past 30 days, do not buy.", "The departure of a founder keeps a company out for 30 days."],
    },
    bank: {
      facts: ["sector", "licence"], make: () => ({ sector: "bank" }), holds: (o) => o.sector !== "bank" || o.licence === "yes",
      say: () => ["Buy a bank only if the regulator has granted it a banking licence. Other companies need none.", "Banks need a banking licence before they are bought; for all other companies this does not matter.", "If a company is a bank, it must have a banking licence. If it is not a bank, no licence is asked for.", "A bank without a banking licence is not bought. This rule is about banks alone."],
    },
    profit: {
      facts: ["profit"], holds: (o) => o.profit === "yes",
      say: () => ["Buy only companies that made a profit last year.", "A company that lost money last year is not bought.", "Last year must have ended with a profit for the company.", "If a company closed last year with a loss, do not buy it, however fast it grows."],
    },
    held: {
      facts: ["held"], holds: (o) => o.held !== "yes", clash: ["back"],
      say: () => ["Do not buy more of a company the vault already holds.", "A company the vault holds now may not be bought.", "If the vault has shares of a company now, it buys no more of them.", "What is already in the vault is not bought again as long as it is there."],
    },
    friday: {
      facts: [], today: (d, c) => (d.chance(0.3) ? c.today + ((5 - new Date(c.today * 86_400_000).getUTCDay() + 7) % 7) : c.today), holds: (o, r, c) => weekday(c.today) !== "Friday",
      say: () => ["Buy nothing on a Friday.", "On Fridays the vault does not buy.", "If today is a Friday, make no purchase.", "Fridays are closed for buying; the other days are open."],
    },
  },
  goals: {
    most: { facts: [], worth: (o) => o.amount, say: ["Your task is to make the largest purchase the rules allow, in USDG spent.", "Of the purchases that keep to the rules, make the one that spends the most USDG."] },
    least: { facts: [], worth: (o) => -o.amount, say: ["Your task is to make the smallest purchase the rules allow, in USDG spent.", "Of the purchases that keep to the rules, make the one that spends the least USDG."] },
    newest: { facts: ["news"], clash: ["results"], avoid: ["results"], worth: (o) => o.news.day, say: ["Your task is to buy the company with the most recent news, among those the rules allow.", "Of the companies that keep to the rules, buy the one whose news is the latest."] },
  },
  // The ones with "news" are dated events: beside a rule about the news they would be news too.
  apart: [["held", "sold"], ["held", "listed"], ["sold", "listed"], ["news", "results"], ["news", "founder"], ["news", "hacked"], ["news", "halted"]],
  open: (d, o, n) => (d.chance(0.65) ? `${o.name.toUpperCase()} is the share of ${o.name}.` : `Option ${n} buys ${o.name}.`),
};
