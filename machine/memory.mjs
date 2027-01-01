// What the machine refused. An agent can put one question again and again in new words, and for a bad payment one lucky
// answer would be enough. So a no stands for as long as the owner says, and what is only passed over, because another
// option was better, is asked about nine times in that time and not more.
const TIMES = 9; // the last option of a full list is passed over eight times before its turn comes
const MOST = 1_000_000; // entries; then the oldest go

/** `uptime` is a clock in seconds that only goes forward. This is kept as the keys are, in the machine's memory only. */
export function openMemory(uptime, most = MOST) {
  const noes = new Map();
  return {
    /** How many seconds none of `deals` is asked about any more. */
    holds(whose, deals) {
      const held = deals.map((deal) => noes.get(`${whose} ${deal}`)).filter((no) => no?.times >= TIMES);
      return Math.max(0, ...held.map((no) => no.until - uptime()));
    },
    /** One question is over. It refused all of `deals`, or else it passed them over. */
    keep(whose, deals, seconds, refused) {
      for (const [key, { until }] of noes) if (until <= uptime()) noes.delete(key);
      for (const deal of deals) {
        const key = `${whose} ${deal}`;
        const { times, until } = (!refused && noes.get(key)) || { times: refused ? TIMES - 1 : 0, until: uptime() + seconds };
        if (refused) noes.delete(key); // so that it is the newest
        noes.set(key, { times: times + 1, until });
        if (noes.size > most) noes.delete(noes.keys().next().value);
      }
    },
  };
}
