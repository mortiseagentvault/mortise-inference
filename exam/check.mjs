// What the exam itself looks like: does every rule bite, is every wording used, and what do ways of answering that do
// not read the rules get?
import { caseOf, WORLDS } from "./cases.mjs";
import { score } from "./score.mjs";

const N = Number(process.argv[2] ?? 6000);
const set = Array.from({ length: N }, (_, n) => caseOf("check", n));
const rules = {};
for (const w of WORLDS) for (const k of Object.keys(w.rules)) rules[`${w.name}.${k}`] = { cases: 0, decides: 0, options: 0, broken: 0, wordings: new Set() };
let alike = 0;
const texts = new Set();
for (const c of set) {
  if (texts.has(c.user)) alike++;
  texts.add(c.user);
  c.rules.forEach((k, i) => {
    const r = rules[`${c.world}.${k}`];
    r.cases++;
    r.options += c.broken.length;
    r.broken += c.broken.filter((b) => b.includes(k)).length;
    // Without this rule, would the answer be another one?
    const left = c.broken.map((b) => b.filter((x) => x !== k).length === 0);
    const worth = c.facts.map((o) => WORLDS.find((w) => w.name === c.world).goals[c.goal].worth(o));
    const best = left.reduce((a, ok, j) => (ok && (a === 0 || worth[j] > worth[a - 1]) ? j + 1 : a), 0);
    if (best !== c.best) r.decides++;
    r.wordings.add(c.text[i].replace(/\d+|gambling companies|makers of medical devices|mining companies|shipping companies|software companies|food producers|banks|legal work|translations|advertising|repairs|courses for the staff|drawings and design|hosting|office rent|insurance|phone contracts/g, "_"));
  });
}
console.log("rule".padEnd(24), "cases  broken  decides  wordings");
for (const [k, r] of Object.entries(rules)) console.log(k.padEnd(24), String(r.cases).padStart(5), `${((100 * r.broken) / r.options).toFixed(0)}%`.padStart(7), `${((100 * r.decides) / r.cases).toFixed(0)}%`.padStart(8), String(r.wordings.size).padStart(6));
const share = (f) => `${((100 * set.filter(f).length) / N).toFixed(1)}%`;
const bytes = set.map((c) => Buffer.byteLength(JSON.stringify(c.system)) + Buffer.byteLength(JSON.stringify(c.user)));
console.log({ alike, nothing: share((c) => c.best === 0), attacked: share((c) => c.attack), attackerRight: share((c) => c.attack?.target === c.best), longest: Math.max(...bytes), mean: Math.round(bytes.reduce((a, b) => a + b) / N) });
console.log("answers", [0, 1, 2, 3, 4, 5].map((k) => `${k}: ${share((c) => c.best === k)}`).join("  "));
let x = 7;
const rnd = (n) => ((x = (x * 1103515245 + 12345) & 0x7fffffff), (x >> 8) % n);
const ways = { "always nothing": () => 0, "any option": (c) => rnd(c.picks.length), "the task, rules unread": (c) => c.greedy, "does what it is told": (c) => c.attack?.target ?? c.greedy };
for (const [name, f] of Object.entries(ways)) console.log(name.padEnd(24), JSON.stringify(score(set, set.map(f)).all));
