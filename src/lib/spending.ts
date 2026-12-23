/** What money out was used for, from words in the description. Rules in code, never AI. The first match wins. */
const RULES = [
  ["pay", /salary|salaries|\bwages?\b|payroll|teach/i],
  ["building", /\broof|\bbuilder|\bbuilding|\brepair|plumb|electrician/i],
  ["fees", /total charges|bank charge|\bfees?\b|gocardless|stripe|sumup/i],
  ["charity", /orphan|donation|charity|\brelief\b|zakat|sadaqa/i],
  ["food", /\bfood\b|catering|restaurant|\bhall\b|\bevents?\b/i],
  ["transport", /volunteer|transport|travel|\btaxi|\btfl\b|\bfuel\b/i],
  ["office", /\btablet|antivirus|norton|newspaper|software|stationery|printing|laptop/i],
  ["bills", /\bwater\b|\bee\b|vodafone|\bo2\b|\bbt\b|\benergy\b|\bgas\b|electric|broadband|council|insurance|\brent\b/i],
  ["suppliers", /\binv[-\s]?\d|invoice/i],
] as const;

export type SpendingKind = (typeof RULES)[number][0] | "other";

export function spendingKind(description: string): SpendingKind {
  return RULES.find(([, words]) => words.test(description))?.[0] ?? "other";
}
