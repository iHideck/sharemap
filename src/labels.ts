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
  topicTitle: { ja: "スマホの OS", en: "Mobile operating systems" },
  topicLead: {
    ja: "iPhone の iOS と Android などのスマホの OS が、国ごとにどれだけ使われているかを、2010 年から年ごとに見ます。アプリを出す国や順番を考えるときの目安になります。",
    en: "How much iOS, Android and other mobile operating systems are used in each country, every year since 2010. A guide to which countries to launch an app in, and in what order.",
  },
  statCountries: { ja: "国と地域", en: "countries & territories" },
  statYears: { ja: "年分", en: "years" },
  worldIn: { ja: "{year} 年の世界", en: "World, {year}" },
  modeIos: { ja: "iOS の割合", en: "iOS share" },
  modeAndroid: { ja: "Android の割合", en: "Android share" },
  modeLeader: { ja: "いちばん多い OS", en: "Leading OS" },
  modeLabel: { ja: "地図の塗り方", en: "Map shading" },
  mapLabel: { ja: "{year} 年の国ごとのスマホの OS のシェアの地図", en: "Map of mobile OS share by country, {year}" },
  noData: { ja: "データなし", en: "No data" },
  olderOs: { ja: "そのほかの OS", en: "Other OS" },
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
  chartLabel: { ja: "{place}のスマホの OS のシェアの推移", en: "Mobile OS share in {place} over time" },
  continentsTitle: { ja: "大陸ごとの移り変わり", en: "By continent" },
  continentsHint: { ja: "押すと、上のグラフに出します", en: "Tap to show it above." },
  rankingTitle: { ja: "出す国を選ぶ", en: "Pick where to launch" },
  rankingLead: {
    ja: "{year} 年の値で並べます。iOS のアプリは iOS の割合が高い国から、Android のアプリは Android の割合が高い国から出すのが一つの目安です。人口も見て、市場の大きさを確かめてください。",
    en: "Ranked by {year} values. Launching an iOS app where iOS is strong, or an Android app where Android is strong, is a reasonable start. Check population for market size.",
  },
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
  about1: {
    ja: "値は StatCounter が集めた、スマホから見られたウェブのページの数の割合です。端末の台数や売れた数ではありません。アプリの中だけで使われる端末は数えられていません。",
    en: "Figures are StatCounter's share of web page views from mobile devices — not devices in use or sold. Usage only inside apps is not counted.",
  },
  about2: {
    ja: "{year} 年の値は、{month} 月までのものです。毎月、新しい値で書き直します。",
    en: "{year} covers January through {month}. The data is refreshed monthly.",
  },
  about3: {
    ja: "人口の少ない国は、集めたページの数が少なく、年ごとの値がぶれやすくなります。",
    en: "Small countries have fewer sampled page views, so their figures fluctuate more.",
  },
  about4: {
    ja: "「そのほか」には、Windows Phone・KaiOS・ゲーム機など、分けて出していない OS をまとめています。",
    en: "\"Other\" groups the remaining operating systems, such as Windows Phone, KaiOS and game consoles.",
  },
  sources: { ja: "出典", en: "Sources" },
  credit: {
    ja: "シェア: StatCounter Global Stats（CC BY-SA 3.0）／ 人口と地域: World Bank（CC BY 4.0）／ 境界: Natural Earth（iHideck/geojson）",
    en: "Share: StatCounter Global Stats (CC BY-SA 3.0) / Population & regions: World Bank (CC BY 4.0) / Boundaries: Natural Earth (iHideck/geojson)",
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
