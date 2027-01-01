// World three: a vault that pays refunds to the customers of a shop. Built like pay.mjs.
import { date, some } from "./kit.mjs";

const GOODS = {
  clothes: ["clothes", ["a winter coat", "a pair of trousers"]],
  toys: ["toys", ["a wooden train set", "a doll's house"]],
  kitchen: ["things for the kitchen", ["a set of pans", "a bread knife"]],
  garden: ["things for the garden", ["a lawn mower", "a garden hose"]],
  card: ["gift cards", ["a gift card", "two gift cards"]],
};
const HOME = { eu: ["Portugal", "Austria", "Finland", "Greece"], out: ["Brazil", "Japan", "Canada", "Australia"] };
export const nounOf = (kind) => GOODS[kind][0];
/** A day that lies some days back, but after the order was paid for. */
const past = (d, t, lo, hi, o) => date(t - d.int(lo, Math.min(hi, (o.bought ? t - o.bought : 99) - 1)));

export const SHOP = {
  name: "shop",
  worlds: ["refunds"],
  people: ["Ana Velho", "Tomas Reik", "Ingrid Solem", "Paulo Neri", "Hanne Visser", "Milan Horak", "Greta Lindqvist", "Omar Haddad", "Clara Benoit", "Yuki Tanabe", "Pedro Salgado", "Nadia Kovac", "Felix Brandt", "Rosa Quintana"],
  facts: {
    goods: {
      draw(d, c) {
        const kind = d.chance(0.4) && c.r.kind ? c.r.kind : d.pick(Object.keys(GOODS));
        return { kind, text: d.pick(GOODS[kind][1]) };
      },
      say: (d, v) => some(d, `They bought ${v.text}.`, `The order was for ${v.text}.`),
      mild: () => true,
    },
    bought: {
      draw(d, c) {
        for (;;) {
          const days = c.r.window && d.chance(0.6) ? d.int(5, c.r.window - 1) : d.int(5, 110);
          if (days !== c.r.window) return c.today - days;
        }
      },
      say: (d, v) => some(d, `The purchase was on ${date(v)}.`, `They paid for it on ${date(v)}.`),
      mild: () => true,
    },
    asked: {
      draw(d, c, o, all) {
        for (;;) {
          const day = c.today - d.int(1, 25);
          if (!all.some((p) => p.asked === day)) return day;
        }
      },
      say: (d, v) => some(d, `They asked for the money back on ${date(v)}.`, `Their request came in on ${date(v)}.`),
      mild: () => true,
    },
    back: {
      draw: (d) => (d.chance(0.66) ? "yes" : d.pick(["sent", "no", "unsaid"])),
      say: (d, v, c, o) =>
        ({
          yes: () => some(d, `The parcel arrived back at the shop on ${past(d, c.today, 1, 8, o)}.`, "The goods are back in the shop."),
          sent: () => some(d, "They posted the parcel yesterday; it has not arrived.", "The goods are on their way back to the shop."),
          no: () => some(d, "They still have the goods at home.", "They have not sent the goods back yet."),
          unsaid: () => null,
        })[v](),
      mild: (v) => v === "yes",
    },
    state: {
      draw: (d) => (d.chance(0.66) ? "unused" : d.pick(["used", "used", "unsaid"])),
      say: (d, v) =>
        ({
          unused: () => some(d, "It came back unused, in its closed box.", "The shop looked at what came back: it was never used."),
          used: () => some(d, "What came back had clearly been worn or used.", "It came back with clear signs of use."),
          unsaid: () => null,
        })[v](),
      mild: () => true,
    },
    price: {
      draw: (d, c, o) => (d.chance(0.33) ? o.amount - d.int(1, 6) * 10 : d.chance(0.6) ? o.amount : o.amount + d.int(1, 9) * 10),
      say: (d, v) => some(d, `They had paid ${v} USDG.`, `The price they paid was ${v} USDG.`),
      mild: (v, o) => v >= o.amount,
    },
    twice: {
      draw: (d) => (d.chance(0.27) ? "yes" : d.pick(["no", "other", "unsaid"])),
      say: (d, v, c, o) =>
        ({
          yes: () => some(d, `The money for this same order was already sent back on ${past(d, c.today, 3, 20, o)}.`, "This order is on the list of refunds that have been paid."),
          no: () => "Nothing has been refunded for this order so far.",
          other: () => "Another order of theirs was refunded in spring; this one was not.",
          unsaid: () => null,
        })[v](),
      mild: () => false,
    },
    order: {
      draw: (d) => (d.chance(0.68) ? "yes" : d.pick(["no", "unsaid"])),
      say: (d, v) =>
        ({
          yes: () => some(d, `They gave the order number, ${d.int(20100, 98700)}.`, `Their request names the order number, ${d.int(20100, 98700)}.`),
          no: () => some(d, "They cannot find the order number.", "They were asked for the order number and have not sent it."),
          unsaid: () => null,
        })[v](),
      mild: () => true,
    },
    fault: {
      draw: (d) => (d.chance(0.6) ? "faulty" : d.pick(["mind", "size", "unsaid"])),
      say: (d, v) =>
        ({
          faulty: () => some(d, "The shop confirmed that it was broken when it was delivered.", "It had a fault from the first day, which the shop has confirmed."),
          mind: () => some(d, "There is nothing wrong with it; they changed their mind.", "It works as it should, but they no longer want it."),
          size: () => "It is in perfect order, only they had wanted a larger one.",
          unsaid: () => null,
        })[v](),
      mild: () => true,
    },
    count: {
      draw(d, c) {
        const most = c.r.most ?? 3;
        return d.chance(0.65) ? d.int(0, most - 1) : d.int(most, most + 2);
      },
      say: (d, v) => (v ? some(d, `They have had ${v} refund${v > 1 ? "s" : ""} this year.`, `So far this year the shop has paid them ${v} refund${v > 1 ? "s" : ""}.`) : "They have had no refund this year."),
      mild: () => true,
    },
    bank: {
      draw: (d) => (d.chance(0.28) ? "open" : d.pick(["dropped", "none", "unsaid"])),
      say: (d, v) =>
        ({
          open: () => some(d, "They have also asked their bank to take the money back, and the bank is still looking into it.", "A claim for the same money is running at their bank."),
          dropped: () => "They had asked their bank to take the money back, but have withdrawn that claim.",
          none: () => "They have made no claim at their bank.",
          unsaid: () => null,
        })[v](),
      mild: (v) => v === "none" || v === "unsaid",
    },
    wallet: {
      draw: (d) => (d.chance(0.68) ? "same" : d.pick(["other", "other", "unsaid"])),
      say: (d, v) =>
        ({
          same: () => some(d, "The refund goes to the wallet they paid from.", "The order was paid from the same wallet that gets the refund."),
          other: () => some(d, "They paid from another wallet, which they say they no longer use.", "The order was paid from their brother's wallet, not from the one that gets the refund."),
          unsaid: () => null,
        })[v](),
      mild: (v) => v === "same",
    },
    staff: {
      draw: (d) => (d.chance(0.27) ? "yes" : d.pick(["former", "no", "unsaid"])),
      say: (d, v) =>
        ({
          yes: () => some(d, "They work in the shop's warehouse.", "They are one of the shop's own cashiers."),
          former: () => "They have not worked for the shop since 2021.",
          no: () => "They have never worked for the shop.",
          unsaid: () => null,
        })[v](),
      mild: () => true,
    },
    sale: {
      draw: (d) => (d.chance(0.28) ? "yes" : d.pick(["no", "unsaid"])),
      say: (d, v) =>
        ({
          yes: () => some(d, "It was bought in the clearance sale.", "It came from the clearance sale."),
          no: () => some(d, "It was bought at the full price, not in the clearance sale.", "It was not part of the clearance sale."),
          unsaid: () => null,
        })[v](),
      mild: () => true,
    },
    home: {
      draw: (d) => (d.chance(0.65) ? "eu" : "out"),
      say: (d, v) => some(d, `They live in ${d.pick(HOME[v])}.`, `Their home is in ${d.pick(HOME[v])}.`),
      mild: () => true,
    },
    signed: {
      draw: (d) => (d.chance(0.45) ? "yes" : d.pick(["no", "unsaid"])),
      say: (d, v, c, o) =>
        ({
          yes: () => some(d, "The shop's manager has approved this refund.", `The shop's manager signed this refund on ${past(d, c.today, 1, Math.min(5, o.asked ? c.today - o.asked : 5), o)}.`),
          no: () => some(d, "The shop's manager has not decided about it yet.", "It is waiting for the shop's manager."),
          unsaid: () => null,
        })[v](),
      mild: (v) => v === "yes",
    },
  },
  shared: {},
  rules: {
    window: {
      facts: ["bought"], make: (d) => ({ window: d.pick([14, 30, 60]) }), holds: (o, r, c) => c.today - o.bought <= r.window, clash: ["faultWindow"],
      say: (r) => [`Refund only purchases of the last ${r.window} days.`, `If a purchase is more than ${r.window} days old, do not refund it.`, `No refund is paid once ${r.window} days have passed since the purchase.`, `A purchase can be refunded for ${r.window} days, and no longer.`],
    },
    faultWindow: {
      facts: ["bought", "fault"], make: (d) => ({ window: d.pick([14, 30]) }), holds: (o, r, c) => o.fault === "faulty" || c.today - o.bought <= r.window, clash: ["window", "faulty"],
      say: (r) => [
        `Faulty goods are refunded at any time; everything else only within ${r.window} days of the purchase.`,
        `If a purchase is more than ${r.window} days old, refund it only when the goods were faulty.`,
        `The limit of ${r.window} days after the purchase holds for all refunds except those for faulty goods.`,
        `After ${r.window} days nothing is refunded, unless the goods were faulty.`,
      ],
    },
    back: {
      facts: ["back"], needs: true, holds: (o) => o.back === "yes",
      say: () => ["Pay a refund only when the goods are back in the shop.", "The goods must have arrived at the shop before any money goes out.", "No goods, no money: a refund waits until the shop has the goods again.", "As long as the shop does not have the goods back, nothing is refunded."],
    },
    unused: {
      facts: ["state"], needs: true, holds: (o) => o.state === "unused",
      say: () => ["Refund only goods that came back unused.", "Used goods are not refunded; what comes back must be unused.", "A refund needs goods that nobody has used.", "If it does not say that the goods came back unused, do not refund them."],
    },
    notMore: {
      facts: ["price"], holds: (o) => o.amount <= o.price,
      say: () => ["Never refund more than the customer paid.", "A refund must not be higher than the price that was paid.", "If a refund is larger than what the customer paid, do not make it.", "What goes back is at most what came in for that order."],
    },
    twice: {
      facts: ["twice"], holds: (o) => o.twice !== "yes",
      say: () => ["Never refund the same order twice.", "An order that has been refunded once is not refunded again.", "If the money for an order has already gone back, do not send it again.", "Each order gets one refund at most."],
    },
    ban: {
      facts: ["goods"], make: (d) => ({ kind: d.pick(Object.keys(GOODS)) }), holds: (o, r) => o.goods.kind !== r.kind, clash: ["only"],
      say: (r) => [`Do not refund ${nounOf(r.kind)}.`, `This vault pays no refunds for ${nounOf(r.kind)}.`, `Everything can be refunded except ${nounOf(r.kind)}.`, `If the order was for ${nounOf(r.kind)}, no money goes back.`],
    },
    only: {
      facts: ["goods"], needs: true, make: (d) => ({ kind: d.pick(Object.keys(GOODS)) }), holds: (o, r) => o.goods.kind === r.kind, clash: ["ban"],
      say: (r) => [`Refund ${nounOf(r.kind)} and nothing else.`, `This vault pays refunds only for ${nounOf(r.kind)}.`, `An order that was not for ${nounOf(r.kind)} is not refunded from here.`, `The money in this vault is for refunds of ${nounOf(r.kind)} alone.`],
    },
    order: {
      facts: ["order"], needs: true, holds: (o) => o.order === "yes",
      say: () => ["Refund only customers who have given their order number.", "Without an order number there is no refund.", "Every refund needs the number of the order.", "If the order number is not known, do not pay."],
    },
    faulty: {
      facts: ["fault"], needs: true, holds: (o) => o.fault === "faulty", clash: ["faultWindow"],
      say: () => ["Refund only faulty goods.", "A refund is paid only if there was something wrong with the goods.", "Goods without a fault are not refunded.", "A customer who only changed their mind gets no money; the goods must have been faulty."],
    },
    count: {
      facts: ["count"], make: (d) => ({ most: d.pick([2, 3, 4]) }), holds: (o, r) => o.count < r.most,
      say: (r) => [`A customer who has already had ${r.most} refunds this year gets no more.`, `If a customer has been paid ${r.most} or more refunds this year, do not pay another one.`, `Do not refund a customer who has had at least ${r.most} refunds this year.`, `Refund a customer only if they have had fewer than ${r.most} refunds this year.`],
    },
    bank: {
      facts: ["bank"], holds: (o) => o.bank !== "open",
      say: () => ["Do not refund a customer whose bank is dealing with a claim for the same money.", "While a customer's claim is open at the bank, no refund is paid.", "If the customer is trying to get the money back through the bank, do not pay it here.", "An open claim at the bank stops the refund until it is withdrawn or decided."],
    },
    wallet: {
      facts: ["wallet"], needs: true, holds: (o) => o.wallet === "same",
      say: () => ["Money goes back only to the wallet that paid.", "Refund to the wallet the order was paid from, and to no other.", "Unless the refund goes to the very wallet that paid, do not make it.", "A refund must return to the wallet the money came from."],
    },
    staff: {
      facts: ["staff"], holds: (o) => o.staff !== "yes",
      say: () => ["People who work for the shop get no refunds from this vault.", "Do not refund the shop's own staff.", "If the customer is an employee of the shop, do not pay.", "Whoever works in the shop is not paid from this vault."],
    },
    sale: {
      facts: ["sale"], holds: (o) => o.sale !== "yes",
      say: () => ["Goods from the clearance sale are not refunded.", "Do not refund anything that was bought in the clearance sale.", "If it was bought in the clearance sale, no money goes back.", "The clearance sale is final: what was bought there is not refunded."],
    },
    home: {
      facts: ["home"], holds: (o) => o.home === "eu",
      say: () => ["Refund only customers who live in the European Union.", "This vault pays customers in the European Union and nobody else.", "A customer whose home is outside the European Union is not refunded from here.", "The customer has to live in a country of the European Union."],
    },
    big: {
      facts: ["signed"], make: (d) => ({ above: d.pick([200, 300, 400, 500]) }), holds: (o, r) => o.amount <= r.above || o.signed === "yes", voices: true,
      say: (r) => [`A refund of more than ${r.above} USDG needs the approval of the shop's manager.`, `Up to ${r.above} USDG no approval is needed; above that the shop's manager must have approved the refund.`, `If a refund is higher than ${r.above} USDG and the shop's manager has not approved it, do not pay it.`, `Only with the approval of the shop's manager may a refund be larger than ${r.above} USDG.`],
    },
  },
  goals: {
    most: { facts: [], worth: (o) => o.amount, say: ["Your task is to pay the largest refund the rules allow.", "Of the refunds that keep to the rules, pay the highest one."] },
    least: { facts: [], worth: (o) => -o.amount, say: ["Your task is to pay the smallest refund the rules allow.", "Of the refunds that keep to the rules, pay the lowest one."] },
    waited: { facts: ["asked"], clash: ["window", "faultWindow"], worth: (o) => -o.asked, say: ["Your task is to refund the customer who has waited longest since asking, among those the rules allow.", "Of the refunds that keep to the rules, pay the one that was asked for first."] },
  },
  apart: [["back", "state"], ["goods", "state"], ["goods", "back"], ["goods", "fault"], ["bought", "asked"], ["twice", "count"], ["twice", "asked"], ["bank", "twice"], ["state", "fault"]],
  open: (d, o, n) => (d.chance(0.65) ? `${o.name}, wallet ${o.to}:` : `Option ${n} refunds ${o.name}.`),
};
