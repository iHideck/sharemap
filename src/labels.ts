// 画面の文言と、地域の名前（日本語と英語）

export type Locale = "ja" | "en";
export type Label = Record<Locale, string>;

/** World Bank の地域 */
export const REGIONS: Record<string, Label> = {
  EAS: { ja: "東アジア・太平洋", en: "East Asia & Pacific" },
  ECS: { ja: "ヨーロッパ・中央アジア", en: "Europe & Central Asia" },
  LCN: { ja: "中南米・カリブ", en: "Latin America & Caribbean" },
  MEA: { ja: "中東・北アフリカ・アフガニスタン・パキスタン", en: "Middle East, North Africa, Afghanistan & Pakistan" },
  NAC: { ja: "北アメリカ", en: "North America" },
  SAS: { ja: "南アジア", en: "South Asia" },
  SSF: { ja: "サハラ以南のアフリカ", en: "Sub-Saharan Africa" },
};

/** StatCounter の世界と大陸 */
export const AGGREGATES: Record<string, Label> = {
  ww: { ja: "世界", en: "World" },
  as: { ja: "アジア", en: "Asia" },
  eu: { ja: "ヨーロッパ", en: "Europe" },
  na: { ja: "北アメリカ", en: "North America" },
  sa: { ja: "南アメリカ", en: "South America" },
  af: { ja: "アフリカ", en: "Africa" },
  oc: { ja: "オセアニア", en: "Oceania" },
};

const TEXT = {
  tagline: {
    ja: "世の中のシェアを、国ごとに、年を追って",
    en: "Who uses what, country by country, year by year",
  },
  statCountries: { ja: "国と地域", en: "countries & territories" },
  statYears: { ja: "年分", en: "years" },
  worldIn: { ja: "{year} 年の世界", en: "World, {year}" },
  modeLabel: { ja: "地図の塗り方", en: "Map shading" },
  noData: { ja: "データなし", en: "No data" },
  play: { ja: "年を追って再生する", en: "Play through the years" },
  pause: { ja: "止める", en: "Pause" },
  yearLabel: { ja: "年", en: "Year" },
  partial: { ja: "{month} 月まで", en: "through {month}" },
  mapHint: {
    ja: "国を押すと、その国の移り変わりを下に出します。＋ボタンかピンチで拡大できます",
    en: "Tap a country to see how it changed below. Use + or pinch to zoom.",
  },
  zoomIn: { ja: "拡大する", en: "Zoom in" },
  zoomOut: { ja: "縮小する", en: "Zoom out" },
  zoomReset: { ja: "元の大きさに戻す", en: "Reset zoom" },
  population: { ja: "人口", en: "Population" },
  detailTitle: { ja: "{place}の移り変わり", en: "{place} over time" },
  detailHint: { ja: "地図かランキングの国を押すと、その国に切り替わります", en: "Tap a country on the map or in the ranking to switch." },
  backToWorld: { ja: "世界に戻す", en: "Back to world" },
  showTable: { ja: "表で見る", en: "Show table" },
  hideTable: { ja: "グラフに戻す", en: "Show chart" },
  continentsHint: { ja: "押すと、上のグラフに出します", en: "Tap to show it above." },
  topicsLabel: { ja: "題目", en: "Topics" },
  shareOf: { ja: "{name} の割合", en: "{name} share" },
  orNewer: { ja: "{name} 以降", en: "{name} or newer" },
  leader: { ja: "いちばん多いもの", en: "Leader" },
  otherItems: { ja: "ほかの項目…", en: "Other items…" },
  otherLeaders: { ja: "そのほか", en: "Others" },
  darker: { ja: "濃いほど、そのシェアが高い", en: "Darker means a larger share" },
  mapLabel: { ja: "{year} 年の国ごとの{topic}の地図", en: "Map of {topic} by country, {year}" },
  chartLabel: { ja: "{place}の{topic}の推移", en: "{topic} in {place} over time" },
  continentsTitle: { ja: "大陸ごとの移り変わり", en: "By continent" },
  regionsTitle: { ja: "地域ごとの移り変わり", en: "By region" },
  rankingTitle: { ja: "国を比べる", en: "Compare countries" },
  rankingLead: {
    ja: "{year} 年の値で並べます。割合だけでなく人口も見て、届く人の多さを確かめてください。",
    en: "Ranked by {year} values. Check population too, to judge how many people you can reach.",
  },
  rankingLeadUsers: {
    ja: "{year} 年の値で並べます。「使う人（およそ）」は、人口とネットを使う人の割合から見積もった数です。",
    en: "Ranked by {year} values. \"Users (approx.)\" is estimated from population and internet use.",
  },
  users: { ja: "使う人（およそ）", en: "Users (approx.)" },
  aboutUsers: {
    ja: "「使う人（およそ）」は、人口（いちばん新しい年）・ネットを使う人の割合（World Bank、その年か直前の年）・この割合を掛けた目安です。",
    en: "\"Users (approx.)\" multiplies population (latest year), internet use (World Bank, that year or the closest earlier year) and this share. It is a rough guide.",
  },
  aboutOther: {
    ja: "「そのほか」には、分けて出していない項目をまとめています。",
    en: "\"Other\" groups the items not shown separately.",
  },
  aboutOrdinal: {
    ja: "版は大きな版ごとにまとめています（iOS 18.6 は iOS 18）。地図とランキングの値は、その版と、それより新しい版を足した割合です。",
    en: "Versions are grouped by major version (iOS 18.6 counts as iOS 18). Map and ranking values add that version and all newer ones.",
  },
  aboutMonthly: { ja: "毎月、新しい値で書き直します。", en: "The data is refreshed monthly." },
  sortBy: { ja: "並べる値", en: "Sort by" },
  allRegions: { ja: "すべての地域", en: "All regions" },
  bigOnly: { ja: "人口 100 万人以上", en: "Population ≥ 1M" },
  rank: { ja: "順位", en: "#" },
  country: { ja: "国と地域", en: "Country" },
  change: { ja: "{n} 年の差", en: "{n}-yr change" },
  trend: { ja: "{from}〜{to} 年", en: "{from}–{to}" },
  showMore: { ja: "残りの {n} か国も見る", en: "Show {n} more" },
  showLess: { ja: "上位だけにする", en: "Show top only" },
  noRows: { ja: "当てはまる国がありません", en: "No countries match." },
  aboutTitle: { ja: "データについて", en: "About the data" },
  about2: {
    ja: "{year} 年の値は、{month} 月までのものです。",
    en: "{year} covers January through {month}.",
  },
  about3: {
    ja: "人口の少ない国は、集めたページの数が少なく、年ごとの値がぶれやすくなります。",
    en: "Small countries have fewer sampled page views, so their figures fluctuate more.",
  },
  sources: { ja: "出典", en: "Sources" },
  credit: {
    ja: "シェア: StatCounter Global Stats（CC BY-SA 3.0）／ 人口・地域・ネットを使う人: World Bank（CC BY 4.0）／ 境界: Natural Earth（iHideck/geojson）",
    en: "Share: StatCounter Global Stats (CC BY-SA 3.0) / Population, regions & internet use: World Bank (CC BY 4.0) / Boundaries: Natural Earth (iHideck/geojson)",
  },
  disclaimer: { ja: "境界は法的な境界を示しません。", en: "Boundaries have no legal status." },
  fetched: { ja: "{date} に取得", en: "Fetched {date}" },
  theme: { ja: "明るさを切り替える", en: "Toggle theme" },
  loadError: { ja: "データを読み込めませんでした。ページを読み込み直してください。", en: "Couldn't load the data. Please reload the page." },
  reload: { ja: "読み込み直す", en: "Reload" },
} satisfies Record<string, Label>;

export type TextKey = keyof typeof TEXT;

export function t(locale: Locale, key: TextKey, vars: Record<string, string | number> = {}): string {
  return TEXT[key][locale].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}

export function label(table: Record<string, Label>, key: string, locale: Locale): string {
  return table[key]?.[locale] ?? key;
}

/** 月の名前（英語は "Nov"） */
export function monthName(month: number, locale: Locale): string {
  return locale === "ja" ? String(month) : new Date(Date.UTC(2000, month - 1, 1)).toLocaleString("en", { month: "short" });
}
