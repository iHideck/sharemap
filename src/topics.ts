// 題目ごとの、画面の文言と出典。データの取り方は scripts/topics.mjs にある
import type { Label } from "./labels";

export interface Source {
  name: string;
  url: string;
  license: string;
}

export interface TopicInfo {
  id: string;
  /** 上の帯の短い名前 */
  nav: Label;
  title: Label;
  lead: Label;
  /** 値が何の割合か（「データについて」に出す） */
  measure: Label;
  source: Source;
  /**
   * 「使う人（およそ）」の列の出し方。
   * direct: 人口 × 値。internet: 人口 × ネットを使う人の割合 × 値。base を足すと、さらにその題目の項目の割合を掛ける
   */
  users?: "direct" | "internet" | { base: { topic: string; category: string } };
}

const STATCOUNTER = "StatCounter Global Stats";
const SC_LICENSE = "CC BY-SA 3.0";

const pageViews: Label = {
  ja: "StatCounter が集めた、ウェブのページが見られた数の割合です。端末の台数や人数ではありません。",
  en: "StatCounter's share of web page views — not devices or people.",
};

export const TOPICS: TopicInfo[] = [
  {
    id: "mobile-os",
    nav: { ja: "スマホの OS", en: "Mobile OS" },
    title: { ja: "スマホの OS", en: "Mobile operating systems" },
    lead: {
      ja: "iPhone の iOS と Android などのスマホの OS が、国ごとにどれだけ使われているか。アプリを出す国や順番を考えるときの目安になります。",
      en: "How much iOS, Android and other mobile operating systems are used in each country. A guide to where, and in what order, to launch an app.",
    },
    measure: {
      ja: "StatCounter が集めた、スマホから見られたウェブのページの数の割合です。端末の台数ではありません。アプリの中だけで使われる端末は数えられていません。",
      en: "StatCounter's share of web page views from mobile devices — not devices in use. Usage only inside apps is not counted.",
    },
    source: { name: `${STATCOUNTER} — Mobile Operating System Market Share`, url: "https://gs.statcounter.com/os-market-share/mobile/worldwide", license: SC_LICENSE },
    users: "internet",
  },
  {
    id: "mobile-vendor",
    nav: { ja: "スマホのメーカー", en: "Phone vendors" },
    title: { ja: "スマホのメーカー", en: "Mobile vendors" },
    lead: {
      ja: "Apple・Samsung・Xiaomi など、どのメーカーのスマホが使われているか。Android 版をどの端末で確かめるかを決める目安になります。",
      en: "Which brands of phone people use — Apple, Samsung, Xiaomi and more. A guide to which Android devices to test on.",
    },
    measure: pageViews,
    source: { name: `${STATCOUNTER} — Mobile Vendor Market Share`, url: "https://gs.statcounter.com/vendor-market-share/mobile/worldwide", license: SC_LICENSE },
  },
  {
    id: "ios-version",
    nav: { ja: "iOS の版", en: "iOS versions" },
    title: { ja: "iOS の版", en: "iOS versions" },
    lead: {
      ja: "iPhone・iPad で使われている iOS の版。地図とランキングは「その版以降」の割合なので、アプリが対応する最低の iOS を国ごとに決められます。",
      en: "Which iOS versions iPhones and iPads run. The map and ranking show the share on that version or newer — handy for choosing a minimum iOS version.",
    },
    measure: {
      ja: "iOS の端末から見られたウェブのページの数のうちの、版ごとの割合です（スマホとタブレット）。",
      en: "Share of web page views from iOS devices (phones and tablets), by version.",
    },
    source: { name: `${STATCOUNTER} — iOS Version Market Share`, url: "https://gs.statcounter.com/os-version-market-share/ios/mobile-tablet/worldwide", license: SC_LICENSE },
    users: { base: { topic: "mobile-os", category: "ios" } },
  },
  {
    id: "android-version",
    nav: { ja: "Android の版", en: "Android versions" },
    title: { ja: "Android の版", en: "Android versions" },
    lead: {
      ja: "Android の端末で使われている版。地図とランキングは「その版以降」の割合なので、アプリが対応する最低の Android を国ごとに決められます。",
      en: "Which Android versions devices run. The map and ranking show the share on that version or newer — handy for choosing a minimum SDK.",
    },
    measure: {
      ja: "Android の端末から見られたウェブのページの数のうちの、版ごとの割合です（スマホとタブレット）。",
      en: "Share of web page views from Android devices (phones and tablets), by version.",
    },
    source: { name: `${STATCOUNTER} — Android Version Market Share`, url: "https://gs.statcounter.com/android-version-market-share/mobile-tablet/worldwide", license: SC_LICENSE },
    users: { base: { topic: "mobile-os", category: "android" } },
  },
  {
    id: "platform",
    nav: { ja: "スマホとパソコン", en: "Mobile vs desktop" },
    title: { ja: "スマホ・パソコン・タブレット", en: "Mobile, desktop and tablet" },
    lead: {
      ja: "ウェブが、スマホ・パソコン・タブレットのどれから見られているか。アプリとウェブのどちらを先に作るかを考える目安になります。",
      en: "Whether the web is used from phones, computers or tablets. A guide to building the app or the website first.",
    },
    measure: pageViews,
    source: { name: `${STATCOUNTER} — Desktop vs Mobile vs Tablet Market Share`, url: "https://gs.statcounter.com/platform-market-share/desktop-mobile-tablet/worldwide", license: SC_LICENSE },
  },
  {
    id: "mobile-browser",
    nav: { ja: "スマホのブラウザー", en: "Mobile browsers" },
    title: { ja: "スマホのブラウザー", en: "Mobile browsers" },
    lead: {
      ja: "スマホで使われているブラウザー。ウェブの画面をどのブラウザーで確かめるかの目安になります。",
      en: "Which browsers people use on their phones. A guide to which browsers to test a website on.",
    },
    measure: pageViews,
    source: { name: `${STATCOUNTER} — Mobile Browser Market Share`, url: "https://gs.statcounter.com/browser-market-share/mobile/worldwide", license: SC_LICENSE },
  },
  {
    id: "search-engine",
    nav: { ja: "検索エンジン", en: "Search engines" },
    title: { ja: "検索エンジン", en: "Search engines" },
    lead: {
      ja: "Google・Bing・Yandex・Baidu など、国ごとに使われている検索エンジン。ストアの外から人を呼ぶとき、どこに広告を出すかの目安になります。",
      en: "Which search engines each country uses — Google, Bing, Yandex, Baidu and more. A guide to where to advertise.",
    },
    measure: {
      ja: "StatCounter が集めた、検索エンジンから来たページの数の割合です（パソコン・スマホ・タブレットなどすべて）。",
      en: "StatCounter's share of page views referred by each search engine (all platforms).",
    },
    source: { name: `${STATCOUNTER} — Search Engine Market Share`, url: "https://gs.statcounter.com/search-engine-market-share", license: SC_LICENSE },
  },
  {
    id: "social-media",
    nav: { ja: "SNS", en: "Social media" },
    title: { ja: "SNS", en: "Social media" },
    lead: {
      ja: "Facebook・Instagram・X・Pinterest など、国ごとに強い SNS。アプリの宣伝をどこに出すかの目安になります。",
      en: "Which social networks send the most traffic in each country. A guide to where to promote an app.",
    },
    measure: {
      ja: "StatCounter が集めた、SNS から来たページの数の割合です。SNS を使う人の数ではありません。",
      en: "StatCounter's share of page views referred by each social network — not the number of users.",
    },
    source: { name: `${STATCOUNTER} — Social Media Stats`, url: "https://gs.statcounter.com/social-media-stats", license: SC_LICENSE },
  },
  {
    id: "desktop-os",
    nav: { ja: "パソコンの OS", en: "Desktop OS" },
    title: { ja: "パソコンの OS", en: "Desktop operating systems" },
    lead: {
      ja: "Windows・macOS・Linux・ChromeOS が、国ごとにどれだけ使われているか。",
      en: "How much Windows, macOS, Linux and ChromeOS are used in each country.",
    },
    measure: pageViews,
    source: { name: `${STATCOUNTER} — Desktop Operating System Market Share`, url: "https://gs.statcounter.com/os-market-share/desktop/worldwide", license: SC_LICENSE },
  },
  {
    id: "internet",
    nav: { ja: "ネットを使う人", en: "Internet use" },
    title: { ja: "ネットを使う人の割合", en: "Internet users" },
    lead: {
      ja: "人口のうち、インターネットを使う人の割合。どの国にどれだけの人が届くかの目安になります。",
      en: "The share of people who use the internet. A guide to how many people an app can reach in each country.",
    },
    measure: {
      ja: "World Bank（元は ITU）の、過去 3 か月にインターネットを使った人の割合です。国によっては値の無い年があり、最後の年は国によって遅れて出ます。",
      en: "World Bank (from ITU): share of people who used the internet in the last 3 months. Some years are missing, and the latest year arrives late for some countries.",
    },
    source: { name: "World Bank — Individuals using the Internet (% of population)", url: "https://data.worldbank.org/indicator/IT.NET.USER.ZS", license: "CC BY 4.0" },
    users: "direct",
  },
];

export const TOPIC_IDS = TOPICS.map((t) => t.id);

export function topicInfo(id: string): TopicInfo {
  return TOPICS.find((t) => t.id === id) ?? TOPICS[0];
}
