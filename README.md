# Mortise inference

A machine that decides for a vault with a language model. An agent hands it a question and up to nine options, each one a real on-chain action. The machine gives back one of them, signed, or none. The vault's owner writes the rules, and whoever asks cannot change them.

## How a decision is made

1. **The question arrives sealed.** The agent encrypts it to the machine's key with X-Wing (ML-KEM-768 and X25519) and ChaCha20-Poly1305. Questions and answers are padded, so their length tells nothing.
2. **Code holds the numbers.** The machine reads every action from its bytes and takes off each option that breaks one of the owner's limits: the most a decision may move, the lowest price of a swap, who may be paid and how much. A token, a pair or an address the owner did not name is closed.
3. **The model picks from what is left** by the rules the owner wrote as sentences. It reads what an action does in the machine's own words, and the name of whoever is paid comes from the owner, not from the question.
4. **Every sentence is asked about again**, by itself and both ways: does this option break the rule, and does it keep to it? Without a clear no and a clear yes the option comes off, and the model picks again.
5. **The machine signs the option** with SLH-DSA-SHA2-128s (FIPS 205). The signature covers the model, the rules, the conversation, the vault's turn, the exact actions and a deadline ten minutes after the question.

## The owner's rules

One line of JSON. The sentences are for the model, the limits for the code.

```json
{"task":"Pay the bill that is due first.","text":["Pay only suppliers that the team has paid before.","Make no payments on Saturdays and Sundays."],"limits":{"move":{"USDG":"1000"},"pay":[{"to":"0x00000000000000000000000000000000000A11cE","name":"Corvand","token":"USDG","most":"400"}]}}
```

A field nobody reads, a number without quotes or a limit written twice is an error, never a rule that quietly does not count.

## Layout

| File | What it does |
|---|---|
| `machine/machine.mjs` | Opens a question, runs the steps above, signs. Also the agent's side: `readCard` and `readDecision` |
| `machine/judge.mjs` | The model's part: the first pick and the second look at every rule |
| `machine/limits.mjs` | The owner's numbers and addresses |
| `machine/words.mjs` | What an action does, read from its bytes |
| `machine/seal.mjs` | The sealed conversation |
| `machine/serve.mjs` | The network door: one path for the machine's card, one for sealed questions |

## Tests

```sh
npm ci
npm test
```

## License

MIT
