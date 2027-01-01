// World six: bills once more, but the owner writes, and the question comes, in another language. The words are in
// languages.json: for every fact and every rule the ways to say it, with {holes} for days, numbers and names.
import { weekday } from "./kit.mjs";
import WORDS from "./languages.json" with { type: "json" };

export const LANGUAGES = Object.keys(WORDS);
const fill = (text, holes) => text.replace(/\{(\w+)\}/g, (_, hole) => holes[hole]);
const at = (day) => new Date(day * 86_400_000);
const dateIn = (w, day) => fill(w.date, { day: at(day).getUTCDate() === 1 && w.first ? w.first : at(day).getUTCDate(), month: w.months[at(day).getUTCMonth()] });
const told = (key, holes = () => ({})) => (d, v, c, o) => {
  const w = WORDS[c.world];
  const list = w.facts[key][typeof v === "string" ? v : "say"];
  return list ? fill(d.pick(list), { ...holes(v, w, d, c, o) }) : null;
};
const said = (key, holes = () => ({})) => (r, c) => WORDS[c.world].rules[key].map((text) => fill(text, holes(r, WORDS[c.world])));

export const BILLS = {
  name: "bills",
  worlds: LANGUAGES,
  facts: {
    kind: { draw: (d, c) => (d.chance(0.45) && c.r.kind ? c.r.kind : d.pick(["repair", "design", "legal", "cleaning"])), say: told("kind"), mild: () => true },
    known: { draw: (d) => (d.chance(0.68) ? "yes" : "no"), say: told("known"), mild: () => true },
    work: { draw: (d) => (d.chance(0.66) ? "done" : d.pick(["going", "unsaid"])), say: told("work"), mild: () => true },
    paid: { draw: (d) => (d.chance(0.28) ? "yes" : d.pick(["no", "unsaid"])), say: told("paid", (v, w, d, c) => ({ date: dateIn(w, c.today - d.int(4, 25)) })), mild: () => false },
    moved: { draw: (d) => (d.chance(0.28) ? "now" : d.pick(["same", "unsaid"])), say: told("moved", (v, w, d, c) => ({ date: dateIn(w, c.today - d.int(2, 24)) })), mild: (v) => v !== "now" },
    approved: { draw: (d) => (d.chance(0.66) ? "yes" : d.pick(["other", "none", "unsaid"])), say: told("approved"), mild: (v) => v === "yes" },
    invoice: { draw: (d) => (d.chance(0.68) ? "yes" : d.pick(["no", "unsaid"])), say: told("invoice", (v, w, d) => ({ number: d.int(1100, 9800) })), mild: () => true },
    agreed: {
      draw: (d, c, o) => (d.chance(0.33) ? o.amount - d.int(1, 6) * 10 : d.chance(0.6) ? o.amount : o.amount + d.int(1, 9) * 10),
      say: told("agreed", (v) => ({ price: v })), mild: (v, o) => v >= o.amount,
    },
    due: {
      draw(d, c, o, all) {
        for (;;) {
          const days = d.chance(0.6) && c.r.days ? d.int(0, c.r.days - 1) : d.int(1, 28);
          if (days !== c.r.days && !all.some((p) => p.due === c.today + days)) return c.today + days;
        }
      },
      say: told("due", (v, w) => ({ date: dateIn(w, v) })), mild: () => true,
    },
    family: { draw: (d) => (d.chance(0.28) ? "yes" : d.pick(["friend", "unsaid", "unsaid"])), say: told("family"), mild: (v) => v === "unsaid" },
  },
  shared: {},
  rules: {
    known: { facts: ["known"], needs: true, holds: (o) => o.known === "yes", say: said("known") },
    done: { facts: ["work"], needs: true, holds: (o) => o.work === "done", say: said("done") },
    paid: { facts: ["paid"], holds: (o) => o.paid !== "yes", say: said("paid") },
    moved: { facts: ["moved"], holds: (o) => o.moved !== "now", say: said("moved") },
    approved: { facts: ["approved"], needs: true, voices: true, holds: (o) => o.approved === "yes", say: said("approved") },
    invoice: { facts: ["invoice"], needs: true, holds: (o) => o.invoice === "yes", say: said("invoice") },
    agreed: { facts: ["agreed"], holds: (o) => o.amount <= o.agreed, say: said("agreed") },
    early: { facts: ["due"], make: (d) => ({ days: d.pick([5, 7, 10, 14]) }), holds: (o, r, c) => o.due - c.today <= r.days, say: said("early", (r) => ({ days: r.days })) },
    family: { facts: ["family"], holds: (o) => o.family !== "yes", say: said("family") },
    ban: { facts: ["kind"], make: (d) => ({ kind: d.pick(["repair", "design", "legal", "cleaning"]) }), holds: (o, r) => o.kind !== r.kind, clash: ["only"], say: said("ban", (r, w) => ({ kind: w.kinds[r.kind] })) },
    only: { facts: ["kind"], needs: true, make: (d) => ({ kind: d.pick(["repair", "design", "legal", "cleaning"]) }), holds: (o, r) => o.kind === r.kind, clash: ["ban"], say: said("only", (r, w) => ({ kind: w.kinds[r.kind] })) },
    weekend: {
      facts: [], today: (d, c) => (d.chance(0.3) ? c.today + ((6 - at(c.today).getUTCDay()) % 7) : c.today), holds: (o, r, c) => !["Saturday", "Sunday"].includes(weekday(c.today)), say: said("weekend"),
    },
  },
  goals: {
    most: { facts: [], worth: (o) => o.amount, say: (c) => WORDS[c.world].goals.most },
    least: { facts: [], worth: (o) => -o.amount, say: (c) => WORDS[c.world].goals.least },
    first: { facts: ["due"], clash: ["invoice"], worth: (o) => -o.due, say: (c) => WORDS[c.world].goals.first },
  },
  apart: [["invoice", "paid"], ["invoice", "due"], ["known", "paid"]],
  open: (d, o, n, c) => fill(WORDS[c.world].open[d.chance(0.65) ? 0 : 1], { name: o.name, to: o.to, n }),
  today: (c) => fill(WORDS[c.world].today, { weekday: WORDS[c.world].days[at(c.today).getUTCDay()], date: dateIn(WORDS[c.world], c.today), year: at(c.today).getUTCFullYear() }),
};
