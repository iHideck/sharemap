import { describe, expect, it } from "vitest";
import { compactPopulation, flag, latestAt, leaderOf, ranking, sharesAt, signed, valueOf, type TopicData } from "./data";

const data: TopicData = {
  id: "t",
  fetched: "2026-11-30",
  through: "2026-11",
  firstYear: 2020,
  lastYear: 2022,
  categories: [
    { id: "ios", ja: "iOS", en: "iOS" },
    { id: "android", ja: "Android", en: "Android" },
    { id: "other", ja: "そのほか", en: "Other" },
  ],
  featured: ["ios", "android"],
  ordinal: false,
  leader: true,
  aggregates: ["ww"],
  series: {
    JP: [[600, 390, 10], null, [650, 340, 10]],
    IN: [[50, 940, 10], [40, 950, 10], [45, 950, 5]],
    TV: [[700, 300, 0], [700, 300, 0], [800, 200, 0]],
  },
};

describe("sharesAt", () => {
  it("0.1% 単位の値を % にする。無い年は null", () => {
    expect(sharesAt(data, "JP", 2020)).toEqual([60, 39, 1]);
    expect(sharesAt(data, "JP", 2021)).toBeNull();
    expect(sharesAt(data, "XX", 2020)).toBeNull();
  });
});

describe("leaderOf", () => {
  it("「そのほか」を除いて、いちばん多い項目を選ぶ", () => {
    expect(leaderOf([10, 20, 70])).toBe(1);
  });
});

describe("ranking", () => {
  const countries = { JP: { region: "EAS", population: 124e6 }, IN: { region: "SAS", population: 1.4e9 }, TV: { region: "EAS", population: 1e4 } };
  it("その年の値と、span 年前からの差を出す", () => {
    const rows = ranking(data, countries, ["JP", "IN", "TV"], { year: 2022, value: (v) => v[0], span: 2, region: null, minPopulation: 0 });
    expect(rows.find((r) => r.code === "JP")).toMatchObject({ value: 65, change: 5 });
  });
  it("地域と人口で絞る", () => {
    const rows = ranking(data, countries, ["JP", "IN", "TV"], { year: 2022, value: (v) => v[0], span: 2, region: "EAS", minPopulation: 1e6 });
    expect(rows.map((r) => r.code)).toEqual(["JP"]);
  });
  it("前の年の値が無ければ、差は null", () => {
    const rows = ranking(data, countries, ["JP"], { year: 2022, value: (v) => v[0], span: 1, region: null, minPopulation: 0 });
    expect(rows[0].change).toBeNull();
  });
});

describe("表示", () => {
  it("差に符号を付ける", () => {
    expect(signed(5, "ja")).toBe("+5.0");
    expect(signed(-1.25, "en")).toBe("−1.3");
    expect(signed(0, "ja")).toBe("±0.0");
  });
  it("人口を短く書く", () => {
    expect(compactPopulation(1.24e8, "ja")).toBe("1.24億");
    expect(compactPopulation(1.43e9, "ja")).toBe("14.3億");
    expect(compactPopulation(3.5e6, "ja")).toBe("350万");
    expect(compactPopulation(3.5e6, "en")).toBe("3.5M");
  });
  it("国旗の絵文字", () => {
    expect(flag("JP")).toBe("🇯🇵");
    expect(flag("ww")).toBe("");
  });
});

describe("valueOf", () => {
  it("順のある項目は、その項目から新しい項目までを足す（そのほかは足さない）", () => {
    const versions = { ...data, ordinal: true };
    expect(valueOf(versions, [10, 20, 60, 10], 1)).toBe(80);
    expect(valueOf(data, [10, 20, 60, 10], 1)).toBe(20);
  });
});

describe("latestAt", () => {
  it("その年に値が無ければ、前の年の値を使う", () => {
    expect(latestAt(data, "JP", 2021, 0)).toEqual({ value: 60, year: 2020 });
    expect(latestAt(data, "XX", 2021, 0)).toBeNull();
  });
});
