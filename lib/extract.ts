import { terms } from "./clauses";
import { shift } from "./dates.mjs";

const examples = {
  vendor: [
    "vendor",
    "service provider",
    "supplier",
    "licensor",
    "provider",
    "anbieter",
    "auftragnehmer",
    "dienstleister",
    "lizenzgeber",
  ],
  end: [
    "term end date",
    "contract end",
    "agreement expires",
    "expiration date",
    "expiry date",
    "ends on",
    "valid until",
    "term expires",
    "laufzeit bis",
    "vertragsende",
    "endet am",
    "gültig bis",
  ],
  annual: [
    "annual fee",
    "annual cost",
    "annual price",
    "annual subscription",
    "yearly fee",
    "per year",
    "per annum",
    "annually",
    "jahresgebühr",
    "jahresbeitrag",
    "jährlich",
    "jährliche kosten",
    "pro jahr",
    "jahrespreis",
  ],
  notice: [
    "notice period",
    "termination notice",
    "prior notice",
    "written notice",
    "cancellation notice",
    "notice",
    "terminate",
    "kündigungsfrist",
    "kündigung",
    "kündigen",
    "frist zum vertragsende",
  ],
  other: [
    "payment due",
    "invoices payable",
    "invoice",
    "customer",
    "offer expires",
    "offer valid until",
    "effective date",
    "start date",
    "monthly fee",
    "billing cycle",
    "support response",
    "warranty",
    "renewal date",
    "zahlungsziel",
    "vertragsbeginn",
    "angebot gültig bis",
    "monatlich",
    "rechnung",
    "kunde",
  ],
};
type Field = Exclude<keyof typeof examples, "other">;
export type Finding = { page: number; quote: string; value: string; unit?: string };
export type Draft = Partial<Record<Field | "renewal" | "renewalMonths", Finding[]>>;

// Nearest-neighbor text classification using binary TF-IDF and cosine similarity.
const words = (s: string) => new Set(s.toLowerCase().match(/\p{L}+/gu));
const corpus = Object.entries(examples).flatMap(([label, phrases]) =>
  phrases.map((p) => ({ label, terms: words(p) })),
);
const freq = new Map<string, number>();
for (const { terms } of corpus) for (const t of terms) freq.set(t, (freq.get(t) ?? 0) + 1);
function vector(terms: Set<string>) {
  const v = new Map<string, number>();
  for (const t of terms) if (freq.has(t)) v.set(t, 1 + Math.log(corpus.length / freq.get(t)!));
  const norm = Math.hypot(...v.values());
  for (const [t, n] of v) v.set(t, n / norm);
  return v;
}
const model = corpus.map(({ label, terms }) => ({ label, v: vector(terms) }));
function classify(text: string) {
  const query = vector(words(text));
  let best = "other",
    score = 0.46;
  for (const { label, v } of model) {
    let dot = 0;
    for (const [t, x] of v) dot += x * (query.get(t) ?? 0);
    if (dot > score) {
      best = label;
      score = dot;
    }
  }
  return best as Field | "other";
}

const months = [
  "january januar",
  "february februar",
  "march märz",
  "april",
  "may mai",
  "june juni",
  "july juli",
  "august",
  "september",
  "october oktober",
  "november",
  "december dezember",
];
function date(text: string) {
  const all = text.match(
    /\b(?:\d{4}-\d\d-\d\d|\d{1,2}\.\d{1,2}\.\d{4}|\d{1,2}\.?\s+\p{L}+\s+\d{4}|\p{L}+\s+\d{1,2},\s+\d{4})\b/gu,
  );
  if (all?.length !== 1) return;
  const parts = all[0].toLowerCase().split(/[.,\s-]+/);
  if (parts[0].length !== 4 || isNaN(+parts[0])) {
    if (isNaN(+parts[0])) [parts[0], parts[1]] = [parts[1], parts[0]];
    if (isNaN(+parts[1]))
      parts[1] = String(1 + months.findIndex((m) => m.split(" ").includes(parts[1])));
    parts.reverse();
  }
  const iso = parts.map((p) => p.padStart(2, "0")).join("-");
  try {
    if (iso >= "1900-01-01") return shift(iso, 0);
  } catch {
    return;
  }
}
function amount(text: string) {
  if (
    !/annual|yearly|per year|per annum|jähr|jahr/i.test(text) ||
    /month|monat|per (user|seat)|pro (nutzer|lizenz)|discount|rabatt|[-−]\s*(?:€|EUR|\d)/i.test(
      text,
    )
  )
    return;
  const amounts = [
    ...text.matchAll(/(?:EUR|€)\s*(\d+(?:[.,]\d+)*)|(\d+(?:[.,]\d+)*)\s*(?:EUR|€)/gi),
  ];
  if (amounts.length !== 1) return;
  const raw = amounts[0][1] ?? amounts[0][2];
  if (
    !/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?$|^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(
      raw,
    )
  )
    return;
  const n = Number(raw.replace(/[.,](?=\d{3}(?:\D|$))/g, "").replace(",", "."));
  if (n <= 999999999) return String(n);
}
function parse(field: Field, line: string) {
  if (field === "vendor")
    return line
      .match(
        /^(?:service provider|vendor|supplier|provider|licensor|anbieter|auftragnehmer|dienstleister|lizenzgeber)\s*(?:[:–-]|is\b|ist\b)\s*(.{2,70})$/i,
      )?.[1]
      ?.trim();
  if (field === "end" && !/offer|angebot|warranty|garantie|payment/i.test(line)) return date(line);
  if (field === "annual") return amount(line);
}

export function extract(pages: string[]) {
  const draft: Draft = {};
  pages.forEach((text, i) => {
    const lines = text
      .split(/\n+|;\s+|(?<=[a-z])\.\s+(?=[A-Z])/)
      .map((s) => s.trim().replace(/\s+/g, " "))
      .filter(Boolean);
    for (let j = 0; j < lines.length; j++) {
      let quote = lines[j];
      if (quote.endsWith(":") && lines[j + 1]) quote += " " + lines[j + 1];
      if (quote.length > 450) continue;
      const add = (field: keyof Draft, value?: string, unit?: string) => {
        if (!value) return;
        const found = (draft[field] ??= []);
        if (found.length < 3 && !found.some((f) => f.value === value && f.unit === unit))
          found.push({ page: i + 1, value, quote, unit });
      };
      const clause = terms(quote);
      add("renewal", clause.renewal);
      add("renewalMonths", clause.renewalMonths);
      add("notice", clause.notice, clause.unit);
      const field = classify(quote);
      if (field !== "other" && field !== "notice") add(field, parse(field, quote));
    }
  });
  return draft;
}
