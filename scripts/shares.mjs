// StatCounter の CSV を、サイトが読む形（題目ごとの JSON）に整える

/** "Date","iOS",… の CSV を、列の名前と、年ごとの値（%）にする */
export function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  const cells = (line) => line.split(",").map((c) => c.replace(/^"|"$/g, ""));
  const [, ...columns] = cells(lines[0] ?? "");
  const rows = {};
  for (const line of lines.slice(1)) {
    const [date, ...values] = cells(line);
    const year = Number(date.slice(0, 4));
    if (Number.isFinite(year)) rows[year] = values.map(Number);
  }
  return { columns, rows };
}

const OTHER = "Other";

/**
 * 分けて出す項目を決める。大陸のどこかで minPeak（%）を超えたもので、名前の付いたものだけ。
 * pinned を先頭に、残りは世界での最大のシェアの大きい順。「そのほか」と合わせて 8 色に収まるよう、7 個までにする
 */
export function pickCategories(topic, tables, aggregates, max = 7) {
  const peak = new Map();
  const worldPeak = new Map();
  for (const region of aggregates) {
    const table = tables[region];
    if (!table) continue;
    for (const values of Object.values(table.rows)) {
      table.columns.forEach((name, i) => {
        peak.set(name, Math.max(peak.get(name) ?? 0, values[i]));
        if (region === "ww") worldPeak.set(name, Math.max(worldPeak.get(name) ?? 0, values[i]));
      });
    }
  }
  const rest = [...peak]
    .filter(([name, p]) => p >= topic.minPeak && !topic.pinned.includes(name) && name !== OTHER && topic.names[name])
    .sort((a, b) => (worldPeak.get(b[0]) ?? 0) - (worldPeak.get(a[0]) ?? 0))
    .map(([name]) => name);
  return [...topic.pinned, ...rest].slice(0, max);
}

/**
 * 地域ごとに、年ごとの値を、項目の順の整数（0.1% 単位）の列にする。値の無い年は null。
 * 列の最後は「そのほか」で、分けて出さない項目をすべて足したもの
 */
export function seriesOf(table, names, firstYear, lastYear) {
  const out = [];
  for (let year = firstYear; year <= lastYear; year++) {
    const values = table?.rows[year];
    const total = values?.reduce((s, v) => s + v, 0) ?? 0;
    if (!values || total < 50) {
      out.push(null);
      continue;
    }
    const picked = names.map((name) => {
      const i = table.columns.indexOf(name);
      return i < 0 ? 0 : values[i];
    });
    // 丸めたあとの合計が、元の合計（ほぼ 100%）と合うよう、「そのほか」は残りから出す
    const rounded = picked.map((v) => Math.round(v * 10));
    const other = Math.max(0, Math.round(total * 10) - rounded.reduce((s, v) => s + v, 0));
    out.push([...rounded, other]);
  }
  return out;
}

export function buildTopic(topic, tables, { firstYear, lastYear, through, fetched, aggregates }) {
  const names = pickCategories(topic, tables, aggregates);
  const series = {};
  for (const [region, table] of Object.entries(tables)) {
    const s = seriesOf(table, names, firstYear, lastYear);
    if (s.some(Boolean)) series[region] = s;
  }
  return {
    id: topic.id,
    fetched,
    through,
    firstYear,
    lastYear,
    categories: [...names.map((n) => topic.names[n]), { id: "other", ja: "そのほか", en: "Other" }],
    series,
  };
}
