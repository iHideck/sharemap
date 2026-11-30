// サイトで扱うシェアの題目。題目を足すときは、ここに 1 件足し、src/topics.ts に画面の文言を足す
//
// StatCounter の題目の項目:
//   path・device・deviceHidden・statType  CSV の URL（StatCounter のグラフのページの「Download Data」と同じ）
//   merge     同じものを指す列を、1 つの名前にまとめる
//   names     画面に出す名前（書かないものは CSV の名前のまま）
//   pinned    先頭に固定する項目。残りは、世界での最大のシェアの大きい順に max 個まで
//   minPeak   世界か大陸のどこかで、ある年にこの割合（%）を超えたものだけを分けて出し、ほかは「そのほか」にまとめる
//   version   版の題目。列の名前から大きな版の番号を読む関数。古い順に並べ、max で切らない
//   rank      recent にすると、分けて出す項目を、最後の 3 年の世界のシェアの大きい順に選ぶ（今の状況を見たい題目）
//   exclude   その題目に入るはずのない列（パソコンの OS の iOS など）。「そのほか」に入れる
//   featured  地図とランキングの最初のボタンに出す項目（名前）。版の題目では、最後の年に世界で 10% 以上ある新しい版から 2 つを選ぶ

const ALL = { device: "Desktop & Mobile & Tablet & Console", deviceHidden: "desktop+mobile+tablet+console" };
const MOBILE = { device: "Mobile", deviceHidden: "mobile" };
const MOBILE_TABLET = { device: "Mobile & Tablet", deviceHidden: "mobile+tablet" };

export const TOPICS = [
  {
    id: "mobile-os",
    source: "statcounter",
    path: "os-market-share/mobile",
    ...MOBILE,
    statType: "os_combined",
    minPeak: 3,
    max: 7,
    pinned: ["iOS", "Android"],
    names: {
      SymbianOS: { ja: "Symbian", en: "Symbian" },
      "BlackBerry OS": { ja: "BlackBerry", en: "BlackBerry" },
      "Series 40": { ja: "Series 40（Nokia）", en: "Series 40 (Nokia)" },
      Samsung: { ja: "Samsung の独自 OS", en: "Samsung (proprietary)" },
      Windows: { ja: "Windows Phone", en: "Windows Phone" },
      "Nokia Unknown": { ja: "Nokia（そのほか）", en: "Nokia (other)" },
      WAP: { ja: "WAP（フィーチャーフォン）", en: "WAP (feature phones)" },
    },
  },
  {
    id: "mobile-vendor",
    source: "statcounter",
    path: "vendor-market-share/mobile",
    ...MOBILE,
    statType: "vendor",
    minPeak: 5,
    max: 7,
    rank: "recent",
    pinned: ["Apple", "Samsung"],
    names: { RIM: { ja: "BlackBerry（RIM）", en: "BlackBerry (RIM)" } },
  },
  {
    id: "ios-version",
    source: "statcounter",
    path: "os-version-market-share/ios/mobile-tablet",
    ...MOBILE_TABLET,
    statType: "ios_version",
    minPeak: 3,
    version: (name) => {
      const m = /^iOS (\d+)/.exec(name);
      return m ? { major: Number(m[1]), name: `iOS ${m[1]}` } : null;
    },
  },
  {
    id: "android-version",
    source: "statcounter",
    path: "android-version-market-share/mobile-tablet",
    ...MOBILE_TABLET,
    statType: "android_version",
    minPeak: 3,
    // 「8.1 Oreo」「13.0」の形。ありえない番号（27.0 など）は「そのほか」にする
    version: (name) => {
      const m = /^(\d+)\.\d/.exec(name);
      const major = m ? Number(m[1]) : NaN;
      return major >= 1 && major <= 20 ? { major, name: `Android ${major}` } : null;
    },
  },
  {
    id: "platform",
    source: "statcounter",
    path: "platform-market-share/desktop-mobile-tablet",
    device: "Desktop & Mobile & Tablet",
    deviceHidden: "desktop+mobile+tablet",
    statType: "comparison",
    minPeak: 0.5,
    max: 7,
    pinned: ["Mobile", "Desktop", "Tablet"],
    names: {
      Mobile: { ja: "スマホ", en: "Mobile" },
      Desktop: { ja: "パソコン", en: "Desktop" },
      Tablet: { ja: "タブレット", en: "Tablet" },
    },
  },
  {
    id: "mobile-browser",
    source: "statcounter",
    path: "browser-market-share/mobile",
    ...MOBILE,
    statType: "browser",
    minPeak: 5,
    max: 7,
    rank: "recent",
    pinned: ["Chrome", "Safari"],
    merge: { Samsung: "Samsung Internet", "Edge Legacy": "Edge" },
    names: {
      Android: { ja: "Android 標準ブラウザー", en: "Android Browser" },
      Nokia: { ja: "Nokia のブラウザー", en: "Nokia Browser" },
      BlackBerry: { ja: "BlackBerry のブラウザー", en: "BlackBerry Browser" },
    },
  },
  {
    id: "search-engine",
    source: "statcounter",
    path: "search-engine-market-share/all",
    ...ALL,
    statType: "search_engine",
    minPeak: 3,
    max: 7,
    pinned: ["Google", "bing"],
    merge: { "YANDEX RU": "YANDEX", MSN: "bing" },
    names: {
      bing: { ja: "Bing", en: "Bing" },
      YANDEX: { ja: "Yandex", en: "Yandex" },
      Haosou: { ja: "360 搜索（Haosou）", en: "360 Search (Haosou)" },
    },
  },
  {
    id: "social-media",
    source: "statcounter",
    path: "social-media-stats/all",
    ...ALL,
    statType: "social_media",
    minPeak: 5,
    max: 7,
    rank: "recent",
    pinned: ["Facebook", "Instagram"],
    names: {
      Twitter: { ja: "X（Twitter）", en: "X (Twitter)" },
      VKontakte: { ja: "VK", en: "VK" },
    },
  },
  {
    id: "desktop-os",
    source: "statcounter",
    path: "os-market-share/desktop",
    device: "Desktop",
    deviceHidden: "desktop",
    statType: "os_combined",
    minPeak: 1,
    max: 7,
    pinned: ["Windows", "macOS"],
    merge: { "OS X": "macOS" },
    exclude: ["iOS", "Android"],
    names: { "Chrome OS": { ja: "ChromeOS", en: "ChromeOS" } },
  },
  {
    id: "internet",
    source: "worldbank",
    indicator: "IT.NET.USER.ZS",
    categories: [
      { id: "users", ja: "ネットを使う人", en: "Internet users" },
      { id: "non-users", ja: "使わない人", en: "Non-users" },
    ],
  },
];
