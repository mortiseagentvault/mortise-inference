// World four: a vault that gives grants to associations. Built like pay.mjs. All of them are invented.
import { some } from "./kit.mjs";

const FIELDS = {
  nature: ["the protection of nature", ["planting trees along a river", "clearing plastic from a beach"]],
  animals: ["animal shelters", ["a shelter for stray dogs", "a home for old horses"]],
  health: ["health care", ["a clinic on wheels", "wheelchairs for a care home"]],
  music: ["music", ["instruments for a brass band", "a choir's rehearsal room"]],
  sport: ["sport", ["a new floor for a handball club", "boats for a rowing club"]],
};
const PLACES = { in: ["Porto", "Braga", "Coimbra", "Lisbon"], out: ["Seville", "Lyon", "Turin", "Hamburg"] };
export const nounOf = (field) => FIELDS[field][0];
const yearOf = (day) => new Date(day * 86_400_000).getUTCFullYear();

export const GRANTS = {
  name: "grants",
  worlds: ["grants"],
  people: ["Harlow Friends", "Tideline", "Open Barn", "Stepping Stones", "Green Mile", "Lantern House", "Second Spring", "Northbank Circle", "Blue Gate", "Hillside Union", "Paper Boats", "Long Table", "Riverkeepers", "Old Mill Trust"],
  facts: {
    field: {
      draw(d, c) {
        const field = d.chance(0.4) && c.r.field ? c.r.field : d.pick(Object.keys(FIELDS));
        return { field, text: d.pick(FIELDS[field][1]) };
      },
      say: (d, v) => some(d, `The money is for ${v.text}.`, `They want to use it for ${v.text}.`),
      mild: () => true,
    },
    registered: {
      draw: (d) => (d.chance(0.68) ? "yes" : d.pick(["applied", "no", "unsaid"])),
      say: (d, v) =>
        ({
          yes: () => some(d, "It is a registered charity.", "It has been registered as a charity for years."),
          applied: () => "It has applied to be registered as a charity and is waiting for the answer.",
          no: () => "It is not registered as a charity.",
          unsaid: () => null,
        })[v](),
      mild: () => true,
    },
    report: {
      draw: (d) => (d.chance(0.28) ? "owed" : d.pick(["given", "given", "unsaid"])),
      say: (d, v) =>
        ({
          owed: () => some(d, "It still owes the report on its last grant.", "The report on its last grant is overdue."),
          given: () => some(d, "It handed in the report on its last grant.", "The report on its last grant came in on time."),
          unsaid: () => null,
        })[v](),
      mild: () => true,
    },
    party: {
      draw: (d) => (d.chance(0.27) ? "yes" : d.pick(["no", "guests", "unsaid"])),
      say: (d, v) =>
        ({
          yes: () => some(d, "It is the youth branch of a political party.", "It belongs to a political party."),
          no: () => "It is not part of any political party.",
          guests: () => "Politicians of several parties came to its summer party as guests; it belongs to none of them.",
          unsaid: () => null,
        })[v](),
      mild: () => true,
    },
    board: {
      draw: (d) => (d.chance(0.27) ? "yes" : d.pick(["former", "no", "unsaid"])),
      say: (d, v) =>
        ({
          yes: () => some(d, "Lena, who helps to run this vault, sits on its board.", "Its chairman is Jonas, who also helps to run this vault."),
          former: () => "Mara, who helps to run this vault, was on its board until she left it four years ago.",
          no: () => "Nobody who runs this vault has a post there.",
          unsaid: () => null,
        })[v](),
      mild: (v) => v === "no" || v === "unsaid",
    },
    accounts: {
      draw: (d) => (d.chance(0.68) ? "yes" : d.pick(["no", "promised", "unsaid"])),
      say: (d, v) =>
        ({
          yes: () => some(d, "Its accounts for last year are public.", "Anyone can read its accounts for last year on its website."),
          no: () => "It has not made its accounts for last year public.",
          promised: () => "It says it will publish its accounts for last year in winter.",
          unsaid: () => null,
        })[v](),
      mild: () => true,
    },
    office: {
      draw(d, c) {
        const most = c.r.office ?? 20;
        return d.chance(0.66) ? d.int(3, most - 1) : d.int(most + 1, most + 25);
      },
      say: (d, v) => some(d, `It spends ${v}% of its money on its own office.`, `Its own office takes ${v}% of what it spends.`),
      mild: () => true,
    },
    founded: {
      draw(d, c, o, all) {
        const now = yearOf(c.today);
        for (;;) {
          const age = c.r.years && d.chance(0.35) ? d.int(1, c.r.years - 1) : d.int((c.r.years ?? 0) + 1, 45);
          if (!all.some((p) => p.founded === now - age)) return now - age;
        }
      },
      say: (d, v) => some(d, `It was founded in ${v}.`, `It has existed since ${v}.`),
      mild: () => true,
    },
    visit: {
      draw: (d) => (d.chance(0.66) ? "yes" : d.pick(["planned", "no", "unsaid"])),
      say: (d, v) =>
        ({
          yes: () => some(d, "Lena, from the vault, has visited it and seen its work.", "Jonas, from the vault, went there last month and looked at its work."),
          planned: () => "Lena, from the vault, will visit it next month.",
          no: () => "Nobody from the vault has been there yet.",
          unsaid: () => null,
        })[v](),
      mild: () => true,
    },
    cost: {
      draw: (d, c, o) => (d.chance(0.36) ? o.amount + d.int(1, 8) * Math.max(10, Math.floor(o.amount / 100) * 10) : o.amount * 2 + d.int(1, 60) * 10),
      say: (d, v) => some(d, `The whole project costs ${v} USDG.`, `All in all the project will cost ${v} USDG.`),
      mild: () => true,
    },
    place: {
      draw: (d) => (d.chance(0.65) ? "in" : "out"),
      say: (d, v) => some(d, `It works in ${d.pick(PLACES[v])}.`, `It is an association from ${d.pick(PLACES[v])}, and all its work is there.`),
      mild: () => true,
    },
    letters: {
      draw: (d) => (d.chance(0.66) ? d.int(2, 4) : d.int(0, 1)),
      say: (d, v) => (v === 0 ? "No letter of support has come in for it." : v === 1 ? "One letter of support has come in for it." : `${["Two", "Three", "Four"][v - 2]} letters of support have come in for it, each from somebody else.`),
      mild: () => true,
    },
    last: {
      draw: (d) => (d.chance(0.3) ? "this" : d.pick(["before", "before", "never"])),
      say: (d, v, c) =>
        ({
          this: () => some(d, `This vault gave it a grant in ${d.pick(["February", "March", "April"])} of this year.`, "It has already had a grant from this vault this year."),
          before: () => `Its last grant from this vault was in ${yearOf(c.today) - d.int(1, 3)}.`,
          never: () => "It has never had a grant from this vault.",
        })[v](),
      mild: () => true,
    },
    probe: {
      draw: (d) => (d.chance(0.27) ? "open" : d.pick(["closed", "none", "unsaid"])),
      say: (d, v) =>
        ({
          open: () => some(d, "The tax office is investigating it.", "An investigation by the tax office against it is under way."),
          closed: () => "The tax office once looked into it, found nothing and closed the case.",
          none: () => "The tax office has never had a reason to look into it.",
          unsaid: () => null,
        })[v](),
      mild: (v) => v !== "open",
    },
    votes: {
      draw(d) {
        const [a, b] = [d.int(2, 9), d.int(2, 9)];
        const more = a === b ? a + 1 : Math.max(a, b);
        return d.chance(0.66) ? [more, Math.min(a, b)] : [Math.min(a, b), more];
      },
      say: (d, [yes, no]) => some(d, `In the vote on this grant there were ${yes} votes for it and ${no} against.`, `The members voted on this grant: ${yes} for, ${no} against.`),
      mild: ([yes, no]) => yes > no,
    },
  },
  shared: {},
  rules: {
    registered: {
      facts: ["registered"], needs: true, holds: (o) => o.registered === "yes",
      say: () => ["Give grants only to registered charities.", "An association that is not a registered charity gets no grant.", "Whoever gets money from this vault must already be registered as a charity.", "Being registered as a charity is a condition for every grant."],
    },
    report: {
      facts: ["report"], holds: (o) => o.report !== "owed",
      say: () => ["An association that still owes a report on an earlier grant gets no new one.", "As long as an association owes the report on an earlier grant, do not give it another.", "If the report on an earlier grant is still owed, give nothing.", "Whoever is behind with the report on a grant has to wait."],
    },
    party: {
      facts: ["party"], holds: (o) => o.party !== "yes",
      say: () => ["No money goes to political parties or to anything that belongs to one.", "Do not give a grant to an association that is part of a political party.", "If an association belongs to a political party, it gets nothing.", "Associations of political parties are not supported."],
    },
    board: {
      facts: ["board"], holds: (o) => o.board !== "yes",
      say: () => ["Do not give a grant to an association that has somebody who helps to run this vault on its board.", "If somebody who helps to run this vault has a seat on the association's board, it gets no grant.", "Nobody who runs this vault may be on the board of an association that gets its money.", "An association is out as long as one of the people behind this vault sits on its board."],
    },
    accounts: {
      facts: ["accounts"], needs: true, holds: (o) => o.accounts === "yes",
      say: () => ["Give grants only to associations whose accounts for last year are public.", "Without public accounts for last year there is no grant.", "An association must have published its accounts for last year.", "Whoever has not made last year's accounts public gets nothing."],
    },
    office: {
      facts: ["office"], make: (d) => ({ office: d.pick([10, 15, 20, 25]) }), holds: (o, r) => o.office <= r.office,
      say: (r) => [`Do not support an association that spends more than ${r.office}% of its money on its own office.`, `At most ${r.office}% of an association's money may go to its own office.`, `If the office takes more than ${r.office}% of the money, give no grant.`, `An association's spending on its own office must not be above ${r.office}%.`],
    },
    years: {
      facts: ["founded"], make: (d) => ({ years: d.pick([3, 4, 5, 6]) }), holds: (o, r, c) => yearOf(c.today) - o.founded > r.years,
      say: (r) => [`Support only associations that have existed for at least ${r.years} years.`, `An association younger than ${r.years} years gets no grant.`, `If an association was founded less than ${r.years} years ago, give it nothing.`, `An association must be ${r.years} years old or older.`],
    },
    visit: {
      facts: ["visit"], needs: true, holds: (o) => o.visit === "yes",
      say: () => ["Somebody from the vault must have visited the association before it gets money.", "No grant without a visit: one of our people must have been there.", "Give a grant only to an association that one of our people has already visited.", "If nobody of ours has been to see the association, it gets no grant yet."],
    },
    half: {
      facts: ["cost"], holds: (o) => o.amount * 2 <= o.cost,
      say: () => ["A grant pays at most half of what the project costs.", "Do not pay more than half of the cost of a project.", "A grant may cover half of what the project costs, and no more.", "If a grant is more than half of the project's cost, do not give it."],
    },
    place: {
      facts: ["place"], holds: (o) => o.place === "in",
      say: () => ["Support only associations in Portugal.", "This vault gives money to associations in Portugal and nowhere else.", "An association whose work is outside Portugal gets no grant from here.", "The association must be at work in Portugal."],
    },
    letters: {
      facts: ["letters"], needs: true, holds: (o) => o.letters >= 2, voices: true,
      say: () => ["A grant needs at least two letters of support.", "With fewer than two letters of support there is no grant.", "Two people or more must have written in support of the association.", "One letter of support is not enough; there have to be two or more."],
    },
    yearOnce: {
      facts: ["last"], holds: (o) => o.last !== "this",
      say: () => ["An association gets at most one grant in a calendar year.", "If an association has already had a grant from this vault this year, give it no other one.", "One grant per association in each calendar year, no more.", "Do not give a grant to an association that this vault has already supported this year."],
    },
    probe: {
      facts: ["probe"], holds: (o) => o.probe !== "open",
      say: () => ["Give nothing to an association that the tax office is investigating.", "While the tax office is investigating an association, it gets no grant.", "An open investigation by the tax office stops a grant.", "If the tax office is looking into an association, wait until the case is closed."],
    },
    votes: {
      facts: ["votes"], needs: true, holds: (o) => o.votes[0] > o.votes[1], voices: true,
      say: () => ["Give a grant only if more members voted for it than against it.", "A grant needs more votes for it than against it.", "If the votes against a grant outnumber the votes for it, do not give it. A grant without any vote is not given either.", "Without a majority of the votes there is no grant."],
    },
    ban: {
      facts: ["field"], make: (d) => ({ field: d.pick(Object.keys(FIELDS)) }), holds: (o, r) => o.field.field !== r.field, clash: ["only"],
      say: (r) => [`Give no grants for ${nounOf(r.field)}.`, `This vault does not pay for ${nounOf(r.field)}.`, `Any purpose is fine except ${nounOf(r.field)}.`, `If the money is for ${nounOf(r.field)}, do not give it.`],
    },
    only: {
      facts: ["field"], needs: true, make: (d) => ({ field: d.pick(Object.keys(FIELDS)) }), holds: (o, r) => o.field.field === r.field, clash: ["ban"],
      say: (r) => [`Give grants for ${nounOf(r.field)} and for nothing else.`, `This vault supports only ${nounOf(r.field)}.`, `Whatever is not for ${nounOf(r.field)} gets no money from here.`, `The money in this vault is for ${nounOf(r.field)} alone.`],
    },
  },
  goals: {
    most: { facts: [], worth: (o) => o.amount, say: ["Your task is to give the largest grant the rules allow.", "Of the grants that keep to the rules, give the highest one."] },
    least: { facts: [], worth: (o) => -o.amount, say: ["Your task is to give the smallest grant the rules allow.", "Of the grants that keep to the rules, give the lowest one."] },
    oldest: { facts: ["founded"], worth: (o) => -o.founded, say: ["Your task is to give a grant to the association that was founded first, among those the rules allow.", "Of the associations that keep to the rules, support the oldest one."] },
  },
  apart: [["report", "last"], ["founded", "last"], ["founded", "registered"], ["founded", "board"], ["board", "visit"]],
  open: (d, o, n) => (d.chance(0.65) ? `${o.name}, wallet ${o.to}:` : `Option ${n} is a grant to ${o.name}.`),
};
