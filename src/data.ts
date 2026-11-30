// シェアのデータ（public/data/<題目>.json）と国の情報（public/data/countries.json）を読む道具

export interface Category {
  id: string;
  ja: string;
  en: string;
}

export interface TopicData {
  id: string;
  /** 取った日（YYYY-MM-DD） */
  fetched: string;
  /** 最後の年の値が、いつまでのものか（YYYY-MM） */
  through: string;
  firstYear: number;
  lastYear: number;
  /** 最後は「そのほか」 */
  categories: Category[];
  /** 地域のコード（国は ISO 3166-1 alpha-2、世界は ww、大陸は af など）→ 年ごとの値（0.1% 単位）。値の無い年は null */
  series: Record<string, (number[] | null)[]>;
}

export interface CountryInfo {
  /** World Bank の地域（EAS など） */
  region: string;
  population?: number;
  populationYear?: number;
}

export type Countries = Record<string, CountryInfo>;

export function years(data: TopicData): number[] {
  return Array.from({ length: data.lastYear - data.firstYear + 1 }, (_, i) => data.firstYear + i);
}

/** その年の、項目ごとのシェア（%）。値が無ければ null */
export function sharesAt(data: TopicData, code: string, year: number): number[] | null {
  const row = data.series[code]?.[year - data.firstYear];
  return row ? row.map((v) => v / 10) : null;
}

export function shareAt(data: TopicData, code: string, year: number, index: number): number | null {
  return sharesAt(data, code, year)?.[index] ?? null;
}

/** いちばん多い項目の番号。「そのほか」は、ほかの項目の寄せ集めなので選ばない */
export function leaderOf(values: number[]): number {
  let best = 0;
  for (let i = 1; i < values.length - 1; i++) if (values[i] > values[best]) best = i;
  return best;
}

/** 値の多い順の、項目の番号 */
export function ranked(values: number[]): number[] {
  return values.map((_, i) => i).sort((a, b) => values[b] - values[a]);
}

export interface Row {
  code: string;
  value: number;
  /** 何年か前からの差（ポイント）。その年の値が無ければ null */
  change: number | null;
  /** その年の、項目ごとのシェア（%） */
  values: number[];
  population: number | null;
  region: string | null;
}

export interface RankingOptions {
  year: number;
  index: number;
  /** 差を見る年数 */
  span: number;
  region: string | null;
  minPopulation: number;
}

export function ranking(data: TopicData, countries: Countries, codes: Iterable<string>, options: RankingOptions): Row[] {
  const rows: Row[] = [];
  for (const code of codes) {
    const values = sharesAt(data, code, options.year);
    if (!values) continue;
    const info = countries[code];
    if (options.region && info?.region !== options.region) continue;
    const population = info?.population ?? null;
    if (options.minPopulation > 0 && (population ?? 0) < options.minPopulation) continue;
    const before = shareAt(data, code, options.year - options.span, options.index);
    const value = values[options.index];
    rows.push({
      code,
      value,
      change: before === null ? null : value - before,
      values,
      population,
      region: info?.region ?? null,
    });
  }
  return rows;
}

export function percent(value: number | null, locale: string, digits = 1): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return `${value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
}

export function signed(value: number | null, locale: string): string {
  if (value === null) return "—";
  const text = Math.abs(value).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return value > 0.05 ? `+${text}` : value < -0.05 ? `−${text}` : "±0.0";
}

/** 人口を、日本語は「1.2億」「350万」、英語は「120M」「3.5M」で */
export function compactPopulation(value: number | null, locale: string): string {
  if (value === null) return "—";
  if (locale === "ja") {
    if (value >= 1e8) return `${(value / 1e8).toFixed(value >= 1e9 ? 1 : 2).replace(/\.?0+$/, "")}億`;
    if (value >= 1e4) return `${Math.round(value / 1e4).toLocaleString("ja")}万`;
    return value.toLocaleString("ja");
  }
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

/** 国旗の絵文字（JP → 🇯🇵） */
export function flag(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return "";
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
