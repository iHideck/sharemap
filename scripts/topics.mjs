// サイトで扱うシェアの題目。StatCounter の同じ形の CSV から作るので、題目を足すときはここに 1 件足す
export const TOPICS = [
  {
    id: "mobile-os",
    path: "os-market-share/mobile",
    device: "Mobile",
    deviceHidden: "mobile",
    statType: "os_combined",
    statLabel: "Operating System",
    // 大陸のどこかで、ある年にこの割合（%）を超えたものだけを分けて出し、ほかは「そのほか」にまとめる
    minPeak: 3,
    // 先頭に固定する項目。残りは、世界での最大のシェアの大きい順
    pinned: ["iOS", "Android"],
    names: {
      iOS: { id: "ios", ja: "iOS", en: "iOS" },
      Android: { id: "android", ja: "Android", en: "Android" },
      SymbianOS: { id: "symbian", ja: "Symbian", en: "Symbian" },
      "BlackBerry OS": { id: "blackberry", ja: "BlackBerry", en: "BlackBerry" },
      "Series 40": { id: "series40", ja: "Series 40（Nokia）", en: "Series 40 (Nokia)" },
      Samsung: { id: "samsung", ja: "Samsung の独自 OS", en: "Samsung (proprietary)" },
      Windows: { id: "windows", ja: "Windows Phone", en: "Windows Phone" },
      KaiOS: { id: "kaios", ja: "KaiOS", en: "KaiOS" },
      "Sony Ericsson": { id: "sonyericsson", ja: "Sony Ericsson", en: "Sony Ericsson" },
      "Nokia Unknown": { id: "nokia", ja: "Nokia（そのほか）", en: "Nokia (other)" },
      WAP: { id: "wap", ja: "WAP（フィーチャーフォン）", en: "WAP (feature phones)" },
    },
  },
];
