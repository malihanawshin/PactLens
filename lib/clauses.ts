const numbers: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  twelve: 12,
  thirty: 30,
  sixty: 60,
  ninety: 90,
  ein: 1,
  eine: 1,
  einem: 1,
  einen: 1,
  zwei: 2,
  drei: 3,
  vier: 4,
  fünf: 5,
  sechs: 6,
  zwölf: 12,
};
const duration =
  /\b(\d{1,4}|one|two|three|four|five|six|twelve|thirty|sixty|ninety|ein(?:e|em|en)?|zwei|drei|vier|fünf|sechs|zwölf)(?:\s*\(\d+\))?[\s-]+(?:calendar\s+)?(days?|(?:kalender)?tag(?:e|en)?|months?|(?:kalender)?monat(?:e|en)?|years?|jahr(?:e|en)?)\b/gi;
export function terms(line: string) {
  const negative =
    /\b(?:no automatic renewal|does not (?:automatically renew|renew automatically)|will not (?:automatically renew|renew automatically)|non[- ]renewing|manual renewal|renewal requires (?:written|mutual)|keine automatische verlängerung|verlängert sich nicht automatisch|wird nicht automatisch verlängert|automatische verlängerung\s*:\s*nein|auto(?:matic)?[- ]renewal\s*:\s*no)\b/i.test(
      line,
    );
  const automatic =
    /\b(?:automatically (?:renew(?:s|ed)?|extend(?:s|ed)?)|(?:renew|extend)s? automatically|auto[- ]?renews?|auto(?:matic)?[- ]renewal|automatische verlängerung|verlängert sich (?:jeweils )?automatisch|wird automatisch verlängert)\b/i.test(
      line,
    );
  const uncertain =
    /\b(?:may|might|can|optional|not|never|no|kein|nicht|kann|auf wunsch|subject to|if agreed)\b/i.test(
      line,
    );
  const renewal = negative
    ? "manual"
    : automatic
      ? uncertain
        ? "unknown"
        : "automatic"
      : undefined;
  const hits = Array.from(line.matchAll(duration), (m) => {
    const n = numbers[m[1].toLowerCase()] ?? Number(m[1]);
    const unit = /^(year|jahr)/i.test(m[2]) ? "year" : /month|monat/i.test(m[2]) ? "month" : "day";
    const after = line.slice(m.index! + m[0].length);
    const before = line.slice(0, m.index);
    const notice =
      /^['’]?\s*(?:of\s+)?(?:(?:prior|written|advance|termination|cancellation)\s+)*(?:notice|kündigungsfrist|before|prior to|vor (?:ablauf|ende)|im voraus)\b/i.test(
        after,
      ) ||
      /(?:notice(?: period)?|kündigungsfrist|frist)(?:\s+(?:of|von|is|beträgt|at least|mindestens))*\s*[:–-]?\s*$/i.test(
        before,
      );
    return { n, unit, notice };
  });
  const noticeClause = /notice|terminat|cancel|kündig|non-renew/i.test(line);
  const exclude =
    /business|working|wer(k|ks)ta|arbeitsta|payment|invoice|breach|default|month.end|end of (?:the )?month|monatsende|quartalsende|quarter|week|woche|without notice|no notice|no prior notice|fristlos/i.test(
      line,
    );
  const notices = hits.filter((h) => h.notice || (!automatic && !negative && hits.length === 1));
  const notice =
    noticeClause && !exclude && notices.length === 1 && notices[0].unit !== "year"
      ? notices[0]
      : undefined;
  const periods = hits.filter((h) => !h.notice && h.unit !== "day");
  let interval =
    periods.length === 1 ? periods[0].n * (periods[0].unit === "year" ? 12 : 1) : undefined;
  if (!periods.length) {
    if (/\b(?:annually|yearly|jährlich)\b/i.test(line)) interval = 12;
    else if (/\b(?:monthly|monatlich)\b/i.test(line)) interval = 1;
  }
  return {
    renewal,
    renewalMonths:
      renewal === "automatic" && interval && interval <= 120 ? String(interval) : undefined,
    notice:
      notice &&
      notice.n <= (notice.unit === "month" ? 120 : 3650) &&
      !(notice.unit === "month" && !notice.n)
        ? String(notice.n)
        : undefined,
    unit: notice?.unit === "month" ? "months" : "days",
  };
}
