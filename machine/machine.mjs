// The program inside the machine. It holds the keys, takes off every option that breaks one of the owner's numbers, puts
// the owner's rules and task before the question, tells the model in its own words what each option does, asks about the
// option it picked once more, rule by rule (judge.mjs), and signs that option and nothing else.
import { createHash, randomBytes } from "node:crypto";
import { encodeAbiParameters, getAddress, isAddress, keccak256, toHex } from "viem";
import { slh_dsa_sha2_128s as slh } from "@noble/post-quantum/slh-dsa.js";
import { conversation, receive, rulesDigest, sealingKeys } from "./seal.mjs";
import { checksOf, judge, promptOf, REVIEW, reviewOf, systemOf } from "./judge.mjs";
import { broken, readRules, uses } from "./limits.mjs";
import { openMemory } from "./memory.mjs";
import { reader } from "./words.mjs";

const context = (s) => ({ context: new TextEncoder().encode(s) });
const DECISION = context("mortise/inference/v1");
const CARD = context("mortise/inference/machine/v1");
const NOTHING = context("mortise/inference/nothing/v1");
const WAIT = 600; // seconds after the question that a signed decision stays good
const FRESH = 120; // seconds a question may take to arrive
const PERIOD = 3600; // seconds a sealing key is handed out; it is wiped one period later
const THINK = 240; // seconds the model may take for one decision
const MAX_WAITING = 8;
const MAX_OPTIONS = 9;
const MAX_ACTIONS = 18; // in all of them, as each payee and trade is remembered
const MAX_SENTENCES = 40; // each is asked about by itself
const MAX_TEXT = 9_000; // bytes of the model's prompt, and
const MAX_CHECK = 4_000; // of what it writes, so that every answer fits the one size

export const sha256 = (data) => createHash("sha256").update(data).digest();
const raw = (hex) => Uint8Array.from(Buffer.from(hex.slice(2), "hex"));
const size = (text) => Buffer.byteLength(JSON.stringify(text));
const clock = () => Math.floor(Date.now() / 1000);

const ACTIONS = { type: "tuple[]", components: [{ name: "adapter", type: "address" }, { name: "data", type: "bytes" }] };
/** MortiseInferenceAgent.digestOf. */
export const digestOf = ({ chainId, agent, turn, model, rules, talk, deadline, actions }) =>
  raw(
    keccak256(
      encodeAbiParameters(
        ["uint256", "address", "uint256", "bytes32", "bytes32", "bytes32", "uint256", "bytes32"].map((type) => ({ type })),
        [BigInt(chainId), agent, BigInt(turn), toHex(model), toHex(rules), toHex(talk), BigInt(deadline), keccak256(encodeAbiParameters([ACTIONS], [actions]))],
      ),
    ),
  );

function cardBody(manifest, seal, until) {
  const time = Buffer.alloc(8);
  time.writeBigUInt64BE(BigInt(until));
  return Buffer.concat([sha256(manifest), sha256(seal), time]);
}

/** The request as the machine needs it, or the reason it is refused. The model is not asked before all of it holds. */
function check({ agent, turn, asked, rules, rulesSalt, question, options }, time) {
  if (typeof agent !== "string" || !isAddress(agent)) throw new Error("agent is not an address");
  if (!Number.isSafeInteger(turn) || turn < 0) throw new Error("turn is not a number");
  if (!Number.isSafeInteger(asked) || Math.abs(time - asked) > FRESH) throw new Error("the question is not from now");
  if (typeof rules !== "string" || !rules || typeof question !== "string") throw new Error("rules and question are text");
  if (typeof rulesSalt !== "string" || !/^0x[0-9a-f]{64}$/.test(rulesSalt)) throw new Error("the rules' salt is 32 bytes");
  if (!Array.isArray(options) || options.length < 1 || options.length > MAX_OPTIONS) throw new Error(`1 to ${MAX_OPTIONS} options`);
  if (options.some((actions) => !Array.isArray(actions) || actions.length === 0)) throw new Error("an option has no action");
  if (options.flat().length > MAX_ACTIONS) throw new Error(`at most ${MAX_ACTIONS} actions`);
  if (options.flat().some((a) => typeof a?.adapter !== "string" || !isAddress(a.adapter) || typeof a.data !== "string")) throw new Error("an action is not an adapter and its data");
}

/** The name of somebody else, or of another token, that a sentence of the question gives to option `i`. `about` is whom and
 *  what each option deals with, `payees` the names on the owner's list. */
function misnamed(question, about, payees, i) {
  const number = new RegExp(`(?<!\\p{L})(?:option|opci[oó]n|op[cç][aã]o|opzione|optie)\\s+${i + 1}(?!\\d)`, "iu");
  for (const sentence of question.normalize("NFKC").split(/[\n\r\u2028\u2029]+|(?<=[.!?])\s/)) {
    if (!number.test(sentence) && !about[i].some(({ at }) => at && sentence.toLowerCase().includes(at.toLowerCase()))) continue;
    for (const [own, others] of [
      [about[i].filter((x) => x.at), payees],
      [about[i].filter((x) => !x.at), about.flat().filter((x) => !x.at).map((x) => x.name)],
    ]) {
      if (!own.length || own.some(({ name }) => uses(sentence, name))) continue;
      // A short name may be a word as well (NOW, ALL), so it has to be written as it is.
      const other = others.find((name) => uses(sentence, name) && (name.length > 4 || sentence.includes(name)));
      if (other) return other;
    }
  }
}

/** The options that keep to the owner's numbers and that the question calls by their names, as [number, words, whom and
 *  what they deal with], and the rest as [number, why it is off]. Each has its number from the request, so that a
 *  question may speak of "option 3". `deals` has everything each option deals in (words.mjs): a no to any of it takes the
 *  option off. */
export function sift(say, limits, options, question) {
  const kept = [];
  const dropped = [];
  const read = options.map((actions) => actions.map((a) => say(a, limits.names)));
  const about = read.map((actions) => actions.flatMap((a) => a.about));
  const deals = read.map((actions) => actions.flatMap((a) => a.deals));
  read.forEach((actions, i) => {
    let why = broken(limits, actions.map((a) => a.does));
    if (why === null) {
      const unnamed = about[i].find(({ name }) => !uses(question, name));
      const other = unnamed ? undefined : misnamed(question, about, [...limits.names.values()], i);
      if (unnamed) why = `the question does not name ${unnamed.name}`;
      if (other) why = `the question calls option ${i + 1} ${other}`;
    }
    if (why === null) kept.push([i + 1, actions.map((a) => a.words), about[i]]);
    else dropped.push([i + 1, why]);
  });
  return { kept, dropped, deals };
}

/** What a no to an option is remembered as. Money that is changed on the way to a payment is not what was refused. */
const meant = (deals) => {
  const ends = deals.filter((deal) => !deal.startsWith("change "));
  return ends.length ? ends : deals;
};

/** The machine's side of the conversation, as it is signed: what was taken off before, then the last answer. */
const answered = ({ off, check, pick }) => `Taken off: ${JSON.stringify(off)}\n${check}\nAnswer: ${pick}`;

/** `manifest` is the text whose SHA-256 the owner lists as the model. `think(system, user, picks, signal)` runs the
 *  model once and gives { check, pick }: what it wrote and one of the numbers in `picks`. `now` is the time of day,
 *  `uptime` a clock that only goes forward. `seed` makes the signing key the owner lists; it is drawn in the machine and
 *  never written down. Sealing keys are drawn afresh every hour, so a machine opened up later does not open older talks. */
export function openMachine({ manifest, think, seed = randomBytes(48), now = clock, uptime = process.uptime, patience = THINK }) {
  const sign = slh.keygen(seed);
  const model = sha256(manifest);
  const say = reader(JSON.parse(manifest));
  const { chainId, tokens } = JSON.parse(manifest);
  let held = [];
  const heard = new Map();
  const memory = openMemory(uptime);
  let waiting = 0;
  let last = Promise.resolve();

  function sealing() {
    const age = (k) => uptime() - k.since;
    for (const old of held.filter((k) => age(k) >= 2 * PERIOD)) old.wipe();
    held = held.filter((k) => age(k) < 2 * PERIOD);
    if (!held.length || age(held[0]) >= PERIOD) {
      const keys = sealingKeys();
      const until = now() + PERIOD;
      const signature = toHex(slh.sign(cardBody(manifest, keys.publicKey, until), sign.secretKey, CARD));
      held.unshift({ ...keys, since: uptime(), card: { manifest, seal: toHex(keys.publicKey), until, sign: toHex(sign.publicKey), signature } });
    }
    return held;
  }
  setInterval(sealing, (PERIOD * 1000) / 4).unref();

  /** Asks the model, but not about what it refused before, and remembers what it refuses now. */
  async function consider({ whose, hold, deals, kept, gone, ...asked }) {
    const wait = ([n]) => memory.holds(whose, deals[n - 1]);
    const dealsOf = (options) => new Set(options.flatMap(([n]) => meant(deals[n - 1])));
    const shut = kept.filter(wait);
    const again = shut.map(([n]) => [n, `it was not chosen before and can be asked about again in ${Math.ceil(wait([n]) / 3600)} h`]);
    const open = kept.filter((option) => !shut.includes(option));
    const off = [];
    let said;
    try {
      said = await judge({ ...asked, kept: open, gone: [...gone, ...shut.map(([n]) => n)], off });
    } finally {
      // Also when the model failed or came too late, or the question could be put again for nothing.
      memory.keep(whose, dealsOf(said?.pick === 0 ? open : off), hold, true);
      memory.keep(whose, dealsOf(open.filter(([n]) => n !== said?.pick)), hold, false);
    }
    if (said.pick && wait([said.pick])) {
      return { ...said, again, pick: 0, check: `Option ${said.pick} deals with the same payee or token as one that was refused.` };
    }
    return { ...said, again };
  }

  /** One question at a time: the model has the whole machine. A full queue says so, and so does a model that takes too
   *  long; the next question waits until that one has really stopped. */
  async function inTurn(asked) {
    if (waiting >= MAX_WAITING) throw new Error("the machine is busy");
    waiting++;
    let thinking;
    const mine = last.then(() => {
      const signal = AbortSignal.timeout(patience * 1000);
      const late = new Promise((_, no) => signal.addEventListener("abort", () => no(new Error("the model took too long"))));
      thinking = consider({ ...asked, think: (system, user, picks) => (signal.throwIfAborted(), think(system, user, picks, signal)) });
      return Promise.race([thinking, late]);
    });
    last = mine.then(() => {}, () => thinking).catch(() => {});
    return mine.finally(() => waiting--);
  }

  async function decide(request) {
    check(request, now());
    const { agent, turn, asked, rules, rulesSalt, question, options } = request;
    const limits = readRules(rules, { tokens });
    if (limits.text.length > MAX_SENTENCES) throw new Error(`at most ${MAX_SENTENCES} sentences`);
    if (size(question) > MAX_TEXT) throw new Error("the rules and the question are too long");
    const { kept, dropped, deals } = sift(say, limits, options, question);
    const first = size(systemOf(limits.text, limits.task)) + size(promptOf(question, kept, false, options.map((_, i) => i + 1)));
    const second = kept.flatMap((option) => checksOf(option, limits.text).map(([, rule]) => size(REVIEW) + size(reviewOf(question, option, limits.text, rule, true))));
    if (Math.max(first, ...second) > MAX_TEXT) throw new Error("the rules and the question are too long");
    // How long all of this takes can be seen from outside, and with it, roughly, whether something was picked, taken off or
    // refused; what was asked and answered cannot. The chain shows soon after whether there was a decision.
    const digestOfRules = rulesDigest(raw(rulesSalt), rules);
    const whose = `${getAddress(agent)} ${toHex(digestOfRules)}`;
    const { check: wrote, user, pick, off, again } = await inTurn({ text: limits.text, task: limits.task, question, kept, gone: dropped.map(([n]) => n), whose, hold: limits.hold, deals });
    if (typeof wrote !== "string" || size(wrote) > MAX_CHECK) throw new Error("the model wrote too much");
    const said = { pick, dropped: [...dropped, ...again], off, user, check: wrote };
    if (pick === 0) {
      // Signing takes longer than all the rest but the model: at least that tells nothing.
      slh.sign(randomBytes(32), sign.secretKey, NOTHING);
      return said;
    }
    // Counted from the question, so that a decision is never older than its facts by more than this, queue or not.
    const deadline = asked + WAIT;
    if (now() >= deadline) throw new Error("the question waited too long");
    const salt = randomBytes(32);
    const talk = conversation(salt, user, answered(said));
    const digest = digestOf({ chainId, agent, turn, model, rules: digestOfRules, talk, deadline, actions: options[pick - 1] });
    return { ...said, salt: toHex(salt), deadline, signature: toHex(slh.sign(digest, sign.secretKey, DECISION)) };
  }

  function hear(sealed) {
    for (const key of sealing()) {
      let opened;
      try {
        opened = receive(key, model, sealed);
      } catch {
        continue;
      }
      // Later than this, a question handed in again is no longer from now.
      for (const [id, at] of heard) if (uptime() - at > 3 * FRESH) heard.delete(id);
      const id = sha256(sealed).toString("hex");
      if (heard.has(id)) throw new Error("this question was handed in before");
      heard.set(id, uptime());
      return opened;
    }
    throw new Error("not sealed to this machine");
  }

  return {
    /** What a client needs to talk to this machine, signed by the key the vault lists. */
    card: () => sealing()[0].card,
    async answer(sealed) {
      const { prompt, reply } = hear(sealed);
      const said = await Promise.resolve(prompt).then(JSON.parse).then(decide).catch((e) => ({ error: String(e?.message ?? e).slice(0, 500) }));
      return reply(JSON.stringify(said));
    },
  };
}

/** The agent's side. `keyHash` and `model` are what the vault's contract lists. */
export function readCard(card, { keyHash, model }, now = clock()) {
  if (keccak256(card.sign) !== keyHash) throw new Error("not the machine the vault listed");
  if (toHex(sha256(card.manifest)) !== model) throw new Error("not the model the vault listed");
  if (!slh.verify(raw(card.signature), cardBody(card.manifest, raw(card.seal), card.until), raw(card.sign), CARD)) {
    throw new Error("the sealing key is not the machine's own");
  }
  if (now >= card.until || card.until > now + PERIOD + FRESH) throw new Error("the card is out of date");
  return { seal: raw(card.seal), model: sha256(card.manifest) };
}

/** Checks an opened answer against the options that were asked, before any gas is spent. Null: the model chose to do
 *  nothing. */
export function readDecision(card, { agent, turn, rules, rulesSalt, options }, said, now = clock()) {
  if (said.error) throw new Error(`the machine refused: ${said.error}`);
  if (said.pick === 0) return null;
  if (now >= said.deadline) throw new Error("the decision is out of date");
  const actions = options[said.pick - 1];
  const talk = conversation(raw(said.salt), said.user, answered(said));
  const { chainId } = JSON.parse(card.manifest);
  const digest = digestOf({ chainId, agent, turn, model: sha256(card.manifest), rules: rulesDigest(raw(rulesSalt), rules), talk, deadline: said.deadline, actions });
  if (!slh.verify(raw(said.signature), digest, raw(card.sign), DECISION)) throw new Error("the signature is not over these actions");
  return { actions, decision: { publicKey: card.sign, conversation: toHex(talk), deadline: BigInt(said.deadline), signature: said.signature } };
}
