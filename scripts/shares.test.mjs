import { describe, expect, it } from "vitest";
import { buildTopic, parseCsv, pickCategories, seriesOf } from "./shares.mjs";

const topic = {
  id: "t",
  minPeak: 3,
  pinned: ["iOS", "Android"],
  names: {
    iOS: { id: "ios", ja: "iOS", en: "iOS" },
    Android: { id: "android", ja: "Android", en: "Android" },
    SymbianOS: { id: "symbian", ja: "Symbian", en: "Symbian" },
    Linux: { id: "linux", ja: "Linux", en: "Linux" },
  },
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
  it("固定の項目を先頭に、どこかで minPeak を超えた名前の付いたものだけを足す", () => {
    expect(pickCategories(topic, { ww }, ["ww"])).toEqual(["iOS", "Android", "SymbianOS"]);
  });
});

describe("seriesOf", () => {
  it("項目の順に 0.1% 単位で並べ、残りを「そのほか」に足す", () => {
    const s = seriesOf(ww, ["iOS", "Android"], 2010, 2012);
    expect(s[0]).toEqual([272, 94, 634]);
    expect(s[2]).toBeNull();
  });

  it("CSV に無い項目は 0 にする", () => {
    expect(seriesOf(ww, ["iOS", "KaiOS"], 2011, 2011)[0]).toEqual([300, 0, 700]);
  });
});

describe("buildTopic", () => {
  it("値の無い地域は出さない", () => {
    const empty = parseCsv('"Date","iOS"\n');
    const data = buildTopic(topic, { ww, XX: empty }, { firstYear: 2010, lastYear: 2011, through: "2011-12", fetched: "2012-01-01", aggregates: ["ww"] });
    expect(Object.keys(data.series)).toEqual(["ww"]);
    expect(data.categories.map((c) => c.id)).toEqual(["ios", "android", "symbian", "other"]);
  });
});
