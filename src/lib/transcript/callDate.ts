// Finds a calendar date in free text such as a call-notes title
// ("Záznam hovoru — 28. decembra 2026", "Call notes — December 28, 2026",
// "Hovor 28. prosince 2026", "2026-12-28", "28.12.2026") and returns it as
// ISO `yyyy-mm-dd`, or null when there is none.

// Month-name stems, accents stripped, lowercase. A word is that month when
// it starts with one of the stems: English, Slovak, Czech and German, in
// any grammatical case (decembra, prosince, März). July comes before June
// so Czech "červenec" isn't read as "červen".
const MONTH_STEMS: Array<[number, string[]]> = [
  [1, ["jan", "led"]],
  [2, ["feb", "unor"]],
  [3, ["mar", "brez"]],
  [4, ["apr", "dub"]],
  [5, ["may", "maj", "mai", "kvet"]],
  [7, ["jul", "cervenc"]],
  [6, ["jun", "cerven", "cervn"]],
  [8, ["aug", "srp"]],
  [9, ["sep", "zari"]],
  [10, ["oct", "okt", "rij"]],
  [11, ["nov", "listopad"]],
  [12, ["dec", "dez", "prosin"]],
];

function stripAccents(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function monthNumber(word: string): number | null {
  const plain = stripAccents(word);
  for (const [month, stems] of MONTH_STEMS) {
    if (stems.some((stem) => plain.startsWith(stem))) return month;
  }
  return null;
}

function isoDate(year: number, month: number | null, day: number): string | null {
  if (month === null || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

type DateShape = { pattern: RegExp; read: (match: RegExpMatchArray) => string | null };

const DATE_SHAPES: DateShape[] = [
  { pattern: /(\d{4})-(\d{1,2})-(\d{1,2})/, read: (m) => isoDate(+m[1], +m[2], +m[3]) },
  { pattern: /(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/, read: (m) => isoDate(+m[3], +m[2], +m[1]) },
  { pattern: /(\d{1,2})\.?\s+(\p{L}+)\.?,?\s+(\d{4})/u, read: (m) => isoDate(+m[3], monthNumber(m[2]), +m[1]) },
  { pattern: /(\p{L}+)\.?\s+(\d{1,2}),?\s+(\d{4})/u, read: (m) => isoDate(+m[3], monthNumber(m[1]), +m[2]) },
];

export function parseCallDate(text: string): string | null {
  for (const { pattern, read } of DATE_SHAPES) {
    const match = text.match(pattern);
    const date = match ? read(match) : null;
    if (date) return date;
  }
  return null;
}
