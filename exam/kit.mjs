// What both worlds of the exam share: dates, names, and a die that can be thrown again.
/** A small generator with a seed, so that every case can be made again. */
export function dice(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
    shuffle: (list) => list.map((x) => [next(), x]).sort((x, y) => x[0] - y[0]).map(([, x]) => x),
  };
}

const DAY = 86_400_000;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** A day as a number; `today` lies between June and October, so that spring is always past and all of it is one year. */
export const drawToday = (d) => Math.floor(Date.UTC(2027, 5, 1) / DAY) + d.int(0, 145);
const at = (day) => new Date(day * DAY);
export const date = (day) => `${at(day).getUTCDate()} ${MONTHS[at(day).getUTCMonth()]}`;
export const year = (day) => `${date(day)} ${at(day).getUTCFullYear()}`;
export const weekday = (day) => DAYS[at(day).getUTCDay()];
export const month = (day) => at(day).getUTCMonth();

export const NAMES = [
  "Halvek", "Orvane", "Tamsell", "Quorrin", "Dovrel", "Pellando", "Ystrad", "Brenlow", "Corvand", "Mistrel", "Fennick", "Galdour", "Harrowen", "Istrel", "Jorvane", "Kestall",
  "Lunder", "Marvault", "Nerrick", "Oskarel", "Pradwen", "Rostrel", "Sandwick", "Torvald", "Umberlee", "Vastrel", "Wendrow", "Yarrowby", "Zellmark", "Ardenholt", "Belvoss", "Cindrel",
];
export const some = (d, ...list) => d.pick(list);

/** The machine holds the model to one of the numbers when its room to think is over. A server is asked for one. */
export const ONLY = '\n\nThere is no room left to think. Write only "Answer: " and the number.';
