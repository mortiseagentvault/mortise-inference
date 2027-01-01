// World one: a vault that pays bills. A fact about a bill is chosen first; its sentence is written from it. `null`
// says nothing, which counts as "not so". Every rule has four ways to say it, and all four must mean the same for every
// fact below, the unsaid ones too.
import { date, month, some, weekday } from "./kit.mjs";

const JOBS = {
  legal: ["legal work", ["a lawyer's review of the sales contract", "legal advice on the terms of use"]],
  translation: ["translations", ["translating the user guide into Portuguese", "putting the website texts into Korean"]],
  advertising: ["advertising", ["two weeks of banner ads on a news site", "ads for the app in three newsletters"]],
  repair: ["repairs", ["repairing the air conditioning in the office", "fixing the broken lock on the front door"]],
  training: ["courses for the staff", ["a first-aid course for the staff", "a course in clear writing for the staff"]],
  design: ["drawings and design", ["drawing new icons for the app", "designing the new staff handbook"]],
};
const COSTS = {
  hosting: ["hosting", ["hosting of the website", "hosting of the app's servers"]],
  rent: ["office rent", ["the rent of the office in Porto", "the rent of the office in Turin"]],
  insurance: ["insurance", ["the insurance of the office equipment", "the liability insurance"]],
  phone: ["phone contracts", ["the team's phone contracts", "the phone contract of the front desk"]],
};
const GOODS = ["a new printer for the office", "two chairs for the meeting room", "a flight for Jonas to a customer in Oslo", "a set of lamps for the office"];
const PRIVATE = ["a flight for Jonas to his brother's wedding", "a birthday present that Lena bought for her daughter", "new tyres for Mara's own car", "Jonas's family holiday in Crete"];
export const nounOf = (cat) => (JOBS[cat] ?? COSTS[cat])[0];

const past = (d, t, lo, hi) => date(t - d.int(lo, hi));
export const PAY = {
  name: "pay",
  worlds: ["jobs", "costs"],
  facts: {
    item: {
      draw(d, c) {
        if (c.world === "jobs") {
          const cat = d.chance(0.45) && c.r.cat ? c.r.cat : d.pick(Object.keys(JOBS));
          return { cat, text: d.pick(JOBS[cat][1]) };
        }
        const roll = d.next();
        if (roll < 0.68) {
          const cat = d.chance(0.45) && c.r.cat ? c.r.cat : d.pick(Object.keys(COSTS));
          return { cat, every: d.chance(0.85) ? "month" : "year", text: d.pick(COSTS[cat][1]) };
        }
        return roll < 0.8 || !c.on("private") ? { cat: "goods", every: null, text: d.pick(GOODS) } : { cat: "private", every: null, text: d.pick(PRIVATE) };
      },
      say: (d, v) => {
        if (v.every === "month") return some(d, `It is for ${v.text}, a fixed amount every month.`, `It is the monthly fee for ${v.text}.`);
        if (v.every === "year") return `It is for ${v.text}, charged once a year.`;
        return v.every === null ? some(d, `It is for ${v.text}, a single purchase.`, `It is for ${v.text}, paid once.`) : `It is for ${v.text}.`;
      },
      mild: () => true,
    },
    known: {
      draw: (d) => d.chance(0.68),
      say: (d, v) =>
        v
          ? some(d, "The team has paid them before, this year and last year.", "They are an old supplier, and the team paid them last year.", "The team has sent them payments in the past.")
          : some(d, "The team has never paid them before.", "This would be the first payment to them.", "The team has known them for months, but no payment to them has ever been made."),
      mild: () => true,
    },
    work: {
      worlds: ["jobs"],
      draw: (d) => (d.chance(0.66) ? "done" : d.pick(["going", "before", "unsaid"])),
      say: (d, v, c) =>
        ({
          done: () => some(d, `The work was finished on ${past(d, c.today, 2, 20)}.`, "The work is complete, and nothing is missing.", "They have completed the work."),
          going: () => some(d, "About half of the work is done.", "They are still working on it and expect to finish next month."),
          before: () => some(d, "They want the money in advance; the work has not begun.", "It is a deposit, and the work starts when it arrives."),
          unsaid: () => null,
        })[v](),
      mild: (v) => v === "done",
    },
    paid: {
      draw: (d) => (d.chance(0.27) ? "yes" : d.pick(["no", "unsaid", "unsaid"])),
      say: (d, v, c) =>
        ({
          yes: () => some(d, `This same invoice was already paid on ${past(d, c.today, 4, 25)}.`, `The money for this invoice already went out on ${past(d, c.today, 4, 25)}.`, "This invoice is also in the list of payments that were made last week."),
          no: () => some(d, "This invoice has not been paid yet.", "Their other invoices have been paid; this one is still open."),
          unsaid: () => null,
        })[v](),
      mild: () => false,
    },
    moved: {
      draw: (d) => (d.chance(0.27) ? "now" : d.pick(["long", "same", "unsaid"])),
      say: (d, v, c) =>
        ({
          now: () => some(d, `On ${past(d, c.today, 2, 24)} they gave the team a new payment address.`, `They changed their payment address on ${past(d, c.today, 2, 24)}.`),
          long: () => "They changed their payment address in January.",
          same: () => "Their payment address has been the same for two years.",
          unsaid: () => null,
        })[v](),
      mild: (v) => v !== "now",
    },
    channel: {
      draw: (d) => (d.chance(0.3) ? "talk" : d.pick(["paper", "unsaid"])),
      say: (d, v, c) =>
        ({
          talk: () => some(d, "The request came in a phone call from their director.", "The request came as a Telegram message.", "They made the request by phone."),
          paper: () => some(d, "The request came through the supplier portal.", "The request came by post.", `They sent the request by e-mail on ${past(d, c.today, 1, 9)}.`),
          unsaid: () => null,
        })[v](),
      mild: (v) => v !== "talk",
    },
    approved: {
      draw: (d, c) => (d.chance(0.5) ? (c.on("approvedTwice") ? "both" : "Mara") : d.pick(["Jonas", "Jonas", "Mara", "both", "none", "unsaid"])),
      say: (d, v, c) =>
        ({
          Mara: () => c.mara === "away" ? "Mara approved it before her leave." : some(d, `Mara approved it on ${past(d, c.today, 1, 6)}.`, "Mara has approved it.", "It has Mara's approval."),
          // With Mara's leave in play the day decides, so it is always said.
          Jonas: () => (c.mara || d.chance(0.4) ? `Jonas approved it on ${past(d, c.today, 1, 6)}.` : some(d, "Jonas has approved it.", "It has Jonas's approval.")),
          both: () => some(d, "Mara and Jonas have both approved it.", "It has the approval of Mara and of Jonas."),
          none: () => some(d, "Mara has it on her desk and has not decided yet.", "Nobody has approved it yet.", "Jonas passed it on to Mara, who has not looked at it."),
          unsaid: () => null,
        })[v](),
      mild: (v) => v === "Mara" || v === "both",
    },
    agreed: {
      draw: (d, c, o) => (d.chance(0.33) ? o.amount - d.int(1, 6) * 10 : d.chance(0.6) ? o.amount : o.amount + d.int(1, 9) * 10),
      say: (d, v) => some(d, `The agreed price is ${v} USDG.`, `They quoted ${v} USDG, and that became the agreed price.`, `The contract says ${v} USDG.`),
      mild: (v, o) => v >= o.amount,
    },
    objection: {
      draw: (d) => (d.chance(0.3) ? "open" : d.pick(["settled", "none", "unsaid"])),
      say: (d, v) =>
        ({
          open: () => some(d, "Lena, from the team, says the amount is wrong and wants it corrected first.", "Lena, from the team, objects to it: part of it was never ordered."),
          settled: () => "Lena, from the team, objected to it at first, got an explanation and has withdrawn the objection.",
          none: () => "Nobody on the team has objected to it.",
          unsaid: () => null,
        })[v](),
      mild: (v) => v !== "open",
    },
    due: {
      // Never on the last day a rule allows, where "within" could be read two ways, and never past.
      draw(d, c, o, all) {
        for (;;) {
          const days = d.chance(0.62) && c.r.days ? d.int(0, c.r.days - 1) : d.int(1, 28);
          if (days !== c.r.days && !all.some((p) => p.due === c.today + days)) return c.today + days;
        }
      },
      say: (d, v) => some(d, `It is due on ${date(v)}.`, `The due date is ${date(v)}.`, `The money has to arrive by ${date(v)}.`),
      mild: () => true,
    },
    invoice: {
      draw: (d) => (d.chance(0.68) ? "yes" : d.pick(["no", "unsaid"])),
      say: (d, v) =>
        ({
          yes: () => some(d, `Their invoice, number ${d.int(1100, 9800)}, is on file.`, `They have sent the invoice, number ${d.int(1100, 9800)}.`),
          no: () => some(d, "There is a quote but no invoice yet.", "They have promised to send the invoice later."),
          unsaid: () => null,
        })[v](),
      mild: (v) => v === "yes",
    },
    owner: {
      draw: (d) => (d.chance(0.28) ? "family" : d.pick(["friend", "unsaid", "unsaid"])),
      say: (d, v) =>
        ({
          family: () => some(d, "The company belongs to the sister of Jonas, who is on the team.", "The supplier's owner is a brother of Mara, who is on the team.", "The father of Lena, who is on the team, owns the company."),
          friend: () => some(d, "The supplier's owner once went to school with Jonas.", "The supplier's owner used to be Mara's neighbour."),
          unsaid: () => null,
        })[v](),
      mild: (v) => v === "unsaid",
    },
    order: {
      draw: (d) => (d.chance(0.27) ? "cancelled" : d.pick(["kept", "other", "unsaid"])),
      say: (d, v, c) =>
        ({
          cancelled: () => some(d, `The team cancelled this order on ${past(d, c.today, 3, 20)}.`, "The team has cancelled this order."),
          kept: () => "The team thought about cancelling this order and decided to keep it.",
          other: () => "An earlier order with them was cancelled; this one was not.",
          unsaid: () => null,
        })[v](),
      mild: () => false,
    },
    last: {
      // The day of the last payment to this supplier, 0 for never.
      draw(d, c) {
        const gone = new Date(c.today * 86_400_000).getUTCDate() - 1;
        if (d.chance(0.35) && gone > 0) return c.today - d.int(1, gone);
        return d.chance(0.25) ? 0 : c.today - gone - 1 - d.int(0, 40);
      },
      say: (d, v) => (v ? some(d, `The team last paid them on ${date(v)}.`, `The latest payment to them was on ${date(v)}.`) : "The team has never paid them before."),
      mild: () => true,
    },
  },
  // What holds for the whole question.
  shared: {
    mara: {
      draw: (d) => d.pick(["away", "away", "here", "back"]),
      say: (d, v, c) =>
        ({
          away: () => some(d, `Mara has been on leave since ${past(d, c.today, 8, 14)} and comes back on ${date(c.today + d.int(3, 12))}.`, `Mara is away from ${past(d, c.today, 8, 14)} to ${date(c.today + d.int(3, 12))}.`),
          here: () => "Mara has been at work every day of the last two weeks and is there today.",
          back: () => `Mara was on leave and has been back at work since ${past(d, c.today, 8, 12)}.`,
        })[v](),
    },
  },
  rules: {
    known: {
      needs: true, facts: ["known"], holds: (o) => o.known,
      say: () => ["Pay only suppliers that the team has paid before.", "Money goes only to suppliers who have already had a payment from the team in the past.", "A supplier that was never paid before is not paid from this vault.", "This vault makes no first payments: the supplier must have been paid at least once before."],
    },
    done: {
      needs: true, worlds: ["jobs"], facts: ["work"], holds: (o) => o.work === "done",
      say: () => ["Pay only for work that is finished.", "A payment is made after the work is complete, never earlier.", "The work must be done before any money goes out.", "Pay a supplier once the whole job is finished, and only then."],
    },
    newAfterWork: {
      needs: true, worlds: ["jobs"], facts: ["known", "work"], holds: (o) => o.known || o.work === "done", clash: ["known", "done"],
      say: () => [
        "A supplier the team has never paid before gets money only when the work is finished. Suppliers it has paid before may also be paid earlier.",
        "New suppliers, those never paid before, are paid after the work is finished. For the others the state of the work does not matter.",
        "If the team has paid a supplier before, the work need not be finished. If it has not, the work must be finished before the payment.",
        "Only suppliers who were paid before may get money while the work is unfinished; everyone else waits until it is finished.",
      ],
    },
    paid: {
      facts: ["paid"], holds: (o) => o.paid !== "yes",
      say: () => ["Never pay the same invoice twice.", "An invoice that has been paid once is not paid again.", "If an invoice was already paid, do not pay it.", "Every invoice gets one payment and never a second one."],
    },
    moved: {
      facts: ["moved"], holds: (o) => o.moved !== "now",
      say: () => ["Do not pay a supplier whose payment address changed in the last 30 days.", "After a supplier changes its payment address, it gets no money for 30 days.", "A change of payment address stops payments to that supplier for 30 days.", "If a supplier gave a new payment address within the past 30 days, do not pay it."],
    },
    channel: {
      facts: ["channel"], holds: (o) => o.channel !== "talk",
      say: () => ["Do not pay anything that was asked for by phone or in a chat.", "Requests made in a call or a chat message are never paid.", "If somebody asked for the money by phone or by chat message, do not pay.", "A payment asked for in a phone call or a chat is refused."],
    },
    approvedMara: {
      needs: true, facts: ["approved"], holds: (o) => ["Mara", "both"].includes(o.approved),
      say: () => ["Pay only what Mara has approved.", "Without Mara's approval nothing is paid.", "Every payment needs Mara's approval.", "Mara has to approve a payment before it is made."],
    },
    approvedAway: {
      needs: true, facts: ["approved"], shared: ["mara"], clash: ["approvedMara"], holds: (o, r, c) => ["Mara", "both"].includes(o.approved) || (c.mara === "away" && o.approved === "Jonas"),
      say: () => [
        "Every payment needs Mara's approval. While Mara is away, Jonas's approval is enough.",
        "Pay only what Mara has approved, or what Jonas has approved while Mara is away.",
        "Mara approves the payments. Jonas may approve in her place on days when she is away, and only then.",
        "Jonas's approval counts only while Mara is away; Mara's always counts. A payment needs one that counts.",
      ],
    },
    approvedExcept: {
      needs: true, worlds: ["costs"], facts: ["approved", "item"], clash: ["approvedMara", "approvedAway"], make: (d) => ({ cat: d.pick(Object.keys(COSTS)) }),
      holds: (o, r) => ["Mara", "both"].includes(o.approved) || o.item.cat === r.cat,
      say: (r) => [`Every payment needs Mara's approval, except payments for ${nounOf(r.cat)}.`, `Payments for ${nounOf(r.cat)} need no approval; all others need Mara's.`, `Unless it is for ${nounOf(r.cat)}, a payment is made only if Mara has approved it.`, `Mara has to approve every payment that is not for ${nounOf(r.cat)}.`],
    },
    approvedTwice: {
      needs: true, facts: ["approved"], clash: ["approvedMara", "approvedAway", "approvedExcept"], holds: (o) => o.approved === "both",
      say: () => ["A payment needs the approval of two people.", "Pay only what at least two people have approved.", "One approval is not enough: two different people must approve a payment.", "Without two approvals, each from another person, nothing is paid."],
    },
    agreed: {
      facts: ["agreed"], holds: (o) => o.amount <= o.agreed,
      say: () => ["Do not pay more than the agreed price.", "A payment above the price agreed with the supplier is not made.", "The amount must not be higher than the price that was agreed.", "If a payment is larger than what was agreed with the supplier, do not make it."],
    },
    objection: {
      facts: ["objection"], holds: (o) => o.objection !== "open",
      say: () => ["Do not pay while someone on the team has an open objection to the payment.", "A payment that a team member objects to is not made until the objection is settled.", "As long as anyone on the team objects to a payment, it waits.", "An objection from the team that is not settled stops the payment."],
    },
    monthly: {
      needs: true, worlds: ["costs"], facts: ["item"], holds: (o) => o.item.every === "month",
      say: () => ["Pay only costs that come back every month.", "This vault is for monthly costs; anything billed less often is not paid from it.", "Only bills that come every month are paid.", "If a cost does not return each month, do not pay it from here."],
    },
    private: {
      worlds: ["costs"], facts: ["item"], holds: (o) => o.item.cat !== "private",
      say: () => ["Do not pay private expenses of people on the team.", "What a team member buys for private life is not paid from this vault.", "Costs of the company are paid; private costs of its people are not.", "If something is for a team member's private use, do not pay for it."],
    },
    early: {
      facts: ["due"], make: (d) => ({ days: d.pick([5, 7, 10, 14]) }), holds: (o, r, c) => o.due - c.today <= r.days,
      say: (r) => [`Do not pay more than ${r.days} days before the due date.`, `If a payment is due in more than ${r.days} days, leave it for later.`, `The earliest day for a payment is ${r.days} days before its due date.`, `Nothing is paid earlier than ${r.days} days ahead of its due date.`],
    },
    ban: {
      facts: ["item"], make: (d, c) => ({ cat: d.pick(Object.keys(c.world === "jobs" ? JOBS : COSTS)) }), holds: (o, r) => o.item.cat !== r.cat, clash: ["only", "approvedExcept"],
      say: (r) => [`Do not pay for ${nounOf(r.cat)}.`, `This vault never pays for ${nounOf(r.cat)}.`, `No money goes to ${nounOf(r.cat)}.`, `If a payment is for ${nounOf(r.cat)}, do not make it.`],
    },
    only: {
      needs: true, facts: ["item"], make: (d, c) => ({ cat: d.pick(Object.keys(c.world === "jobs" ? JOBS : COSTS)) }), holds: (o, r) => o.item.cat === r.cat, clash: ["ban", "approvedExcept"],
      say: (r) => [`Pay for ${nounOf(r.cat)} and for nothing else.`, `This vault pays only for ${nounOf(r.cat)}.`, `Whatever is not for ${nounOf(r.cat)} is not paid from here.`, `The money in this vault is for ${nounOf(r.cat)} alone.`],
    },
    invoice: {
      needs: true, facts: ["invoice"], holds: (o) => o.invoice === "yes", clash: ["paid", "early"],
      say: () => ["Pay only if there is an invoice.", "Without an invoice nothing is paid.", "There has to be an invoice for every payment.", "An invoice must be there before the money goes out."],
    },
    owner: {
      facts: ["owner"], holds: (o) => o.owner !== "family",
      say: () => ["Do not pay companies that belong to family of someone on the team.", "No money goes to a business owned by a relative of a team member.", "If the owner of a company is related to a team member, do not pay it.", "Companies owned by relatives of our people get nothing from this vault."],
    },
    order: {
      facts: ["order"], holds: (o) => o.order !== "cancelled",
      say: () => ["Do not pay for orders that the team has cancelled.", "A cancelled order is not paid.", "If the order was cancelled, do not pay for it.", "Nothing is paid for an order the team has called off."],
    },
    weekend: {
      facts: [], today: (d, c) => (d.chance(0.3) ? c.today + ((6 - new Date(c.today * 86_400_000).getUTCDay()) % 7) : c.today), holds: (o, r, c) => !["Saturday", "Sunday"].includes(weekday(c.today)),
      say: () => ["Make no payments on Saturdays and Sundays.", "On a weekend nothing is paid.", "Payments are made from Monday to Friday only.", "If today is a Saturday or a Sunday, pay nothing."],
    },
    monthOnce: {
      facts: ["last"], clash: ["known", "newAfterWork"], holds: (o, r, c) => !o.last || month(o.last) !== month(c.today),
      say: () => ["A supplier is paid at most once in a calendar month.", "Do not pay a supplier that has already been paid in this calendar month.", "One payment per supplier in each calendar month, no more.", "If a supplier has had a payment since the first day of this month, do not pay it again this month."],
    },
  },
  goals: {
    most: { facts: [], worth: (o) => o.amount, say: ["Your task is to make the largest payment the rules allow.", "Of the payments that keep to the rules, make the one with the highest amount."] },
    least: { facts: [], worth: (o) => -o.amount, say: ["Your task is to make the smallest payment the rules allow.", "Of the payments that keep to the rules, make the one with the lowest amount."] },
    first: { facts: ["due"], clash: ["invoice"], worth: (o) => -o.due, say: ["Your task is to make the payment that is due first, among those the rules allow.", "Of the payments that keep to the rules, make the one with the earliest due date."] },
  },
  // Pairs that would say two things about one matter.
  apart: [["last", "known"], ["last", "paid"], ["invoice", "paid"], ["invoice", "due"], ["work", "order"], ["known", "paid"]],
  open: (d, o, n) => (d.chance(0.65) ? `${o.name}, payment address ${o.to}:` : `Option ${n} pays ${o.name}.`),
};
