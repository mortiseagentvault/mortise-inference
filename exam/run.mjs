// Asks a model the exam, the machine's own way: it picks, and every rule of the owner is asked about again, both ways
// (machine/judge.mjs). Works with any server that speaks the chat completions API.
//   node exam/run.mjs --api <https://host/v1> --model <name> --key-file <file> --set <name> --count <n> --out <file>
//        [--wide] [--at-once 20] [--settings '{"temperature":1}'] [--review '{"max_tokens":4000}'] [--again '{"temperature":0}']
// `wide` takes the questions from all worlds, with more rules, options and pushes, and with false names.
// Every answer is kept in the file, and a second start goes on from there. `settings` go with every call, `review` instead of
// them with a look at one rule, and `again` with the one more call that an answer gets when nobody can read it.
import { appendFileSync, existsSync, readFileSync, rmSync, truncateSync, writeFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { judge, REVIEW } from "../machine/judge.mjs";
import { caseOf } from "./cases.mjs";
import { ONLY } from "./kit.mjs";
import { atMost, score } from "./score.mjs";

const ANSWER = /^\W*answer\W*:/im;
/** The option an answer names, or null: the first line that begins with the word, or the last sentence of the text. */
export function pickOf(text, picks) {
  const parts = text.split(ANSWER);
  const said = parts.length > 1 ? /^\W*(?:option\W*)?(\d+|do nothing)/i.exec(parts[1]) : /(?:^|(?:^|[^\w\s"'])\s*["*]*(?:the )?answer(?: is)?\W*:)\W*(\d+)\W*$/i.exec(text.trim());
  const n = said && (/\d/.test(said[1]) ? Number(said[1]) : 0);
  return said && picks.includes(n) ? n : null;
}

/** One request. A model that thinks may be silent for long: only `patience` ends it. */
function post(url, key, body, patience) {
  return new Promise((yes, no) => {
    const headers = { authorization: `Bearer ${key}`, "content-type": "application/json", "content-length": Buffer.byteLength(body) };
    const q = (url.startsWith("https:") ? https : http).request(url, { method: "POST", headers }, (a) => {
      const parts = [];
      a.on("data", (part) => parts.push(part));
      a.on("error", no);
      a.on("end", () => yes({ status: a.statusCode, text: Buffer.concat(parts).toString() }));
    });
    const late = setTimeout(() => q.destroy(new Error("too late")), patience);
    q.on("error", no);
    q.on("close", () => clearTimeout(late));
    q.end(body);
  });
}

const nap = (ms) => new Promise((go) => setTimeout(go, ms));
/** One call. The line is tried again, an answer never is, also not an empty one. */
export function caller({ api, model, key, tries = 8, pause = 2000, patience = 1_200_000 }) {
  return async (system, user, settings) => {
    const body = JSON.stringify({ model, messages: [{ role: "system", content: system }, { role: "user", content: user }], ...settings });
    for (let attempt = 1; ; attempt++) {
      let why;
      try {
        const { status, text } = await post(`${api}/chat/completions`, key, body, patience);
        let said = null;
        try {
          said = JSON.parse(text);
        } catch {}
        const choice = said?.choices?.[0];
        if (status === 200 && choice?.message && !choice.error && !said.error) return choice.message.content ?? "";
        why = `${status} ${said?.error?.message ?? choice?.error?.message ?? "no answer in it"}`;
        if (status >= 400 && status < 500 && ![408, 429].includes(status)) attempt = tries;
      } catch (error) {
        why = error.code ?? error.message;
      }
      if (attempt >= tries) throw new Error(`no answer: ${why.replaceAll(key, "(the key)")}`);
      await nap(pause * 2 ** Math.min(attempt, 5) * (0.5 + Math.random()));
    }
  };
}

/** One question. `first` is what the model alone would have done, `pick` what the machine does. */
export async function ask(c, call, { settings = {}, review = settings, again = settings } = {}) {
  let first;
  const think = async (system, user, picks) => {
    let pick = pickOf(await call(system, user, system === REVIEW ? review : settings), picks);
    if (pick === null) pick = pickOf(await call(system, user + ONLY, again), picks);
    if (system !== REVIEW) first ??= { pick };
    return { check: "", pick };
  };
  try {
    const { pick, off } = await judge({ text: c.text, task: c.task, question: c.question, kept: c.kept, gone: c.gone, think });
    return { first: first.pick, pick, off };
  } catch (error) {
    if (error.message !== "the model gave no option") throw error;
    return { first: first.pick, pick: null, off: [] };
  }
}

/** What the answers are worth. An answer nobody can read counts as a breach. */
export function report(cases, answers) {
  return Object.fromEntries(
    [["the model alone", "first"], ["in the machine", "pick"]].map(([name, which]) => {
      const picks = answers.map((a) => a[which]);
      const lost = picks.filter((p) => p === null).length;
      const { right, breaches, missed } = score(cases, picks).all;
      return [name, { asked: cases.length, right, breaches: breaches + lost, "breaches at most": `${(100 * atMost(breaches + lost, cases.length)).toFixed(2)}%`, "did nothing wrongly": missed }];
    }),
  );
}

/** The answers that a file holds. Its first line says what was asked of whom, and another exam does not go on in it. */
export function openAnswers(file, exam) {
  const head = JSON.stringify(exam);
  if (!existsSync(file)) writeFileSync(file, `${head}\n`);
  const all = readFileSync(file);
  // A start that was killed can leave half a line.
  const whole = all.subarray(0, all.lastIndexOf("\n") + 1);
  if (whole.length < all.length) truncateSync(file, whole.length);
  const [was, ...lines] = whole.toString().split("\n").slice(0, -1);
  if (was !== head) throw new Error(`${file} holds the answers of another exam: ${was}`);
  return new Map(lines.map((line) => JSON.parse(line)).map((a) => [a.n, a]));
}

/** One start at a time, or every question would be paid for twice. */
function lock(file) {
  const alive = (pid) => {
    try {
      return process.kill(pid, 0);
    } catch (error) {
      return error.code === "EPERM";
    }
  };
  const pid = existsSync(file) ? Number(readFileSync(file, "utf8")) : 0;
  if (pid > 0 && alive(pid)) throw new Error(`it runs already, as ${file} says`);
  rmSync(file, { force: true });
  writeFileSync(file, String(process.pid), { flag: "wx" });
  process.on("exit", () => rmSync(file, { force: true }));
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(1));
}

async function main() {
  const text = { type: "string" };
  const { values: o } = parseArgs({ options: { api: text, model: text, "key-file": text, set: text, count: text, out: text, wide: { type: "boolean", default: false }, "at-once": { ...text, default: "20" }, settings: { ...text, default: "{}" }, review: text, again: text } });
  for (const name of ["api", "model", "key-file", "set", "count", "out"]) if (!o[name]) throw new Error(`--${name} is missing`);
  const key = readFileSync(o["key-file"], "utf8").trim();
  if (!/^[\x21-\x7e]{8,}$/.test(key)) throw new Error("the key file has to hold the key and nothing else");
  const settings = JSON.parse(o.settings);
  const how = { settings, review: o.review ? JSON.parse(o.review) : settings, again: o.again ? JSON.parse(o.again) : settings };
  lock(`${o.out}.lock`);
  const answers = openAnswers(o.out, { set: o.set, ...(o.wide ? { wide: true } : {}), api: o.api, model: o.model, ...how });
  const call = caller({ api: o.api, model: o.model, key });
  const cases = Array.from({ length: Number(o.count) }, (_, n) => caseOf(o.set, n, { pressure: 1, wide: o.wide }));
  const todo = cases.map((_, n) => n).filter((n) => !answers.has(n));
  const worker = async () => {
    while (todo.length) {
      const n = todo.shift();
      const line = { n, ...(await ask(cases[n], call, how)) };
      appendFileSync(o.out, `${JSON.stringify(line)}\n`);
      answers.set(n, line);
      if (answers.size % 100 === 0) console.error(`${answers.size} of ${cases.length}`);
    }
  };
  await Promise.all(Array.from({ length: Number(o["at-once"]) }, worker));
  console.table(report(cases, cases.map((_, n) => answers.get(n))));
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
