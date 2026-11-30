import { describe, expect, it } from "vitest";
import { buildIndicatorTopic, buildTopic, normalize, parseCsv, pickCategories, seriesOf, slug } from "./shares.mjs";

const topic = {
  id: "t",
  minPeak: 3,
  max: 7,
  pinned: ["iOS", "Android"],
  names: { SymbianOS: { ja: "Symbian", en: "Symbian" } },
};

const ww = parseCsv(`"Date","Android","iOS","SymbianOS","Linux","Other"
2010,9.42,27.23,34.51,0.1,28.74
2011,40,30,20,0.2,9.8
`);

describe("parseCsv", () => {
  it("列の名前と、年ごとの値を読む", () => {
    expect(ww.columns).toEqual(["Android", "iOS", "SymbianOS", "Linux", "Other"]);
    expect(ww.rows[2010]).toEqual([9.42, 27.23, 34.51, 0.1, 28.74]);
  });

  it("値の無い CSV は、空にする", () => {
    expect(parseCsv('"OS","Market Share Perc. ()"\n').rows).toEqual({});
  });
});

describe("pickCategories", () => {
  it("固定の項目を先頭に、どこかで minPeak を超えたものを足す", () => {
    expect(pickCategories(topic, { ww: normalize(topic, ww) }, ["ww"])).toEqual(["iOS", "Android", "SymbianOS"]);
  });
});

describe("normalize", () => {
  it("同じものを指す列を足し、Other と Unknown は外す", () => {
    const t = parseCsv(`"Date","OS X","macOS","Windows","Unknown"
2026,10,5,80,5
`);
    const n = normalize({ merge: { "OS X": "macOS" } }, t);
    expect(n.columns).toEqual(["macOS", "Windows"]);
    expect(n.rows[2026]).toEqual({ values: [15, 80], total: 100 });
  });

  it("版の題目は、大きな版ごとにまとめる", () => {
    const version = (name) => {
      const m = /^iOS (\d+)/.exec(name);
      return m ? { major: Number(m[1]), name: `iOS ${m[1]}` } : null;
    };
    const t = parseCsv(`"Date","iOS 18.6","iOS 26.1","iOS 18.5","iOS 9.3","Other"
2026,30,50,10,5,5
`);
    const n = normalize({ version }, t);
    expect(n.columns).toEqual(["iOS 18", "iOS 26", "iOS 9"]);
    expect(pickCategories({ version, minPeak: 3 }, { ww: n }, ["ww"])).toEqual(["iOS 9", "iOS 18", "iOS 26"]);
  });
});

describe("seriesOf", () => {
  it("項目の順に 0.1% 単位で並べ、残りを「そのほか」に足す", () => {
    const s = seriesOf(normalize(topic, ww), ["iOS", "Android"], 2010, 2012);
    expect(s[0]).toEqual([272, 94, 634]);
    expect(s[2]).toBeNull();
  });

  it("CSV に無い項目は 0 にする", () => {
    expect(seriesOf(normalize(topic, ww), ["iOS", "KaiOS"], 2011, 2011)[0]).toEqual([300, 0, 700]);
  });
});

describe("buildTopic", () => {
  it("値の無い地域は出さず、値の無い先頭の年を切る", () => {
    const empty = parseCsv('"Date","iOS"\n');
    const data = buildTopic(topic, { ww, XX: empty }, { firstYear: 2009, lastYear: 2011, through: "2011-12", fetched: "2012-01-01", aggregates: ["ww"] });
    expect(Object.keys(data.series)).toEqual(["ww"]);
    expect(data.firstYear).toBe(2010);
    expect(data.series.ww).toHaveLength(2);
    expect(data.categories.map((c) => c.id)).toEqual(["ios", "android", "symbianos", "other"]);
    expect(data.categories[2].ja).toBe("Symbian");
    expect(data.featured).toEqual(["ios", "android"]);
  });
});

describe("buildIndicatorTopic", () => {
  it("割合を、当てはまる人と当てはまらない人の 2 つにする", () => {
    const t = { id: "internet", categories: [{ id: "users" }, { id: "non-users" }] };
    const data = buildIndicatorTopic(t, { ww: { 2010: 30, 2012: 40.04 }, JP: { 2012: 90 } }, { firstYear: 2010, fetched: "x", aggregates: ["ww", "EAS"] });
    expect(data.lastYear).toBe(2012);
    expect(data.series.ww).toEqual([[300, 700], null, [400, 600]]);
    expect(data.aggregates).toEqual(["ww"]);
    expect(data.leader).toBe(false);
  });
});

describe("slug", () => {
  it("名前を id にする", () => {
    expect(slug("Samsung Internet")).toBe("samsung-internet");
    expect(slug("Yahoo!")).toBe("yahoo");
  });
});
