// A conversation only the agent and the machine can read, whoever carries it. The agent seals its prompt to the
// machine's key with X-Wing (ML-KEM-768 with X25519), so it stays shut unless both are broken. The answer comes back
// under a key of the same exchange and a salt the machine draws for that answer. Both are padded: a prompt to the next
// 4 KB, an answer always to 32 KB, so its length does not tell a yes from a no.
// On the wire a prompt is 1120 bytes of key exchange and a ChaCha20-Poly1305 box, an answer the salt and a box.
import { createHash, hkdfSync, randomBytes } from "node:crypto";
import { ml_kem768_x25519 as xwing } from "@noble/post-quantum/hybrid.js";
import { chacha20poly1305 } from "@noble/ciphers/chacha";

const LABEL = "mortise/inference/seal/v1";
const KEM = xwing.lengths.cipherText;
const SALT = 32;
const PROMPT_STEP = 4096;
export const REPLY_SIZE = 32768;
const sha = (...parts) => parts.reduce((h, p) => h.update(p), createHash("sha256")).digest();

/** `wipe` overwrites the secret when the key has served; the seed it came from is overwritten at once. */
export function sealingKeys() {
  const seed = randomBytes(32);
  const { publicKey, secretKey } = xwing.keygen(seed);
  seed.fill(0);
  return { publicKey, secretKey, wipe: () => secretKey.fill(0) };
}

function pad(text, step) {
  const body = Buffer.from(text, "utf8");
  const out = Buffer.alloc(Math.ceil((body.length + 4) / step) * step);
  out.writeUInt32BE(body.length);
  body.copy(out, 4);
  return out;
}
function unpad(padded) {
  const body = Buffer.from(padded);
  return body.subarray(4, 4 + body.readUInt32BE()).toString("utf8");
}

/** Both directions' keys, bound to the machine's key, the exchange and the model the agent asked for. Whoever carries a
 *  sealed prompt can hand it in twice, and the machine may then answer differently: the salt gives each answer a key of
 *  its own. */
function keys(shared, publicKey, kem, model) {
  const bound = sha(LABEL, publicKey, kem, model);
  const key = (use, salt) => new Uint8Array(hkdfSync("sha256", shared, Buffer.concat([bound, salt]), `${LABEL}/${use}`, 32));
  return { ask: key("ask", Buffer.alloc(0)), reply: (salt) => key("reply", salt) };
}
// Each key seals one message, so the nonce can be fixed.
const box = (key, model) => chacha20poly1305(key, new Uint8Array(12), model);

/** The agent's side. `open` reads the answer. */
export function ask(publicKey, model, prompt) {
  const { cipherText: kem, sharedSecret } = xwing.encapsulate(publicKey);
  const k = keys(sharedSecret, publicKey, kem, model);
  return {
    sealed: Buffer.concat([kem, box(k.ask, model).encrypt(pad(prompt, PROMPT_STEP))]),
    open: (reply) => unpad(box(k.reply(reply.subarray(0, SALT)), model).decrypt(reply.subarray(SALT))),
  };
}

/** The machine's side. `reply` seals an answer. */
export function receive({ publicKey, secretKey }, model, sealed) {
  if (sealed.length < KEM + PROMPT_STEP + 16) throw new Error("too short to be a sealed prompt");
  const kem = sealed.subarray(0, KEM);
  const k = keys(xwing.decapsulate(kem, secretKey), publicKey, kem, model);
  const prompt = unpad(box(k.ask, model).decrypt(sealed.subarray(KEM)));
  const reply = (answer) => {
    const padded = pad(answer, REPLY_SIZE);
    if (padded.length !== REPLY_SIZE) throw new Error("the answer is over 32 KB");
    const salt = randomBytes(SALT);
    return Buffer.concat([salt, box(k.reply(salt), model).encrypt(padded)]);
  };
  return { prompt, reply };
}

/** What the signature names instead of the words: nothing can be tested against it without the salt. */
export const conversation = (salt, prompt, answer) => {
  if (salt.length !== 32) throw new Error("the salt is 32 bytes");
  return sha("mortise/inference/conversation/v1", salt, sha(prompt), sha(answer));
};
/** What the vault lists instead of the owner's rules, for the same reason. */
export const rulesDigest = (salt, text) => {
  if (salt.length !== 32) throw new Error("the salt is 32 bytes");
  return sha("mortise/inference/rules/v1", salt, text);
};
