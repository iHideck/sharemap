// 取った値を、サイトが読む形（題目ごとの JSON）に整える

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

const IGNORED = new Set(["Other", "Unknown"]);

/** 列の名前を、まとめたあとの名前にする。「そのほか」に入れるものは null */
export function canonicalName(topic, name) {
  if (IGNORED.has(name) || topic.exclude?.includes(name)) return null;
  if (topic.version) return topic.version(name)?.name ?? null;
  return topic.merge?.[name] ?? name;
}

/** 同じものを指す列を足し合わせる。「そのほか」に入れる列は消す（合計から残りとして出す） */
export function normalize(topic, table) {
  const columns = [];
  const index = new Map();
  const targets = table.columns.map((name) => {
    const c = canonicalName(topic, name);
    if (c === null) return -1;
    if (!index.has(c)) {
      index.set(c, columns.length);
      columns.push(c);
    }
    return index.get(c);
  });
  const rows = {};
  for (const [year, values] of Object.entries(table.rows)) {
    const out = columns.map(() => 0);
    values.forEach((v, i) => {
      if (targets[i] >= 0) out[targets[i]] += v;
    });
    // 合計（ほぼ 100%）は、元の列から出す
    rows[year] = { values: out, total: values.reduce((s, v) => s + v, 0) };
  }
  return { columns, rows };
}

function peaks(tables, aggregates) {
  const peak = new Map();
  const worldPeak = new Map();
  for (const region of aggregates) {
    const table = tables[region];
    if (!table) continue;
    for (const { values } of Object.values(table.rows)) {
      table.columns.forEach((name, i) => {
        peak.set(name, Math.max(peak.get(name) ?? 0, values[i]));
        if (region === "ww") worldPeak.set(name, Math.max(worldPeak.get(name) ?? 0, values[i]));
      });
    }
  }
  return { peak, worldPeak };
}

/** まとめたあとの版の名前（「iOS 18」「Android 8」）の番号 */
export function majorOf(name) {
  return Number(/(\d+)\s*$/.exec(name)?.[1] ?? 0);
}

/** 世界の、最後の 3 年の平均のシェア */
function recentWorld(tables) {
  const table = tables.ww;
  const out = new Map();
  if (!table) return out;
  const years = Object.keys(table.rows).map(Number).sort((a, b) => b - a).slice(0, 3);
  table.columns.forEach((name, i) => {
    out.set(name, years.reduce((sum, y) => sum + table.rows[y].values[i], 0) / Math.max(1, years.length));
  });
  return out;
}

/**
 * 分けて出す項目を決める（normalize したあとの表から）。
 * 版の題目は、minPeak を超えた版を古い順に。ほかは pinned を先頭に、残りを世界での最大のシェア（rank が recent なら、最後の 3 年の平均）の大きい順に max 個まで
 */
export function pickCategories(topic, tables, aggregates) {
  const { peak, worldPeak } = peaks(tables, aggregates);
  const passed = [...peak].filter(([, p]) => p >= topic.minPeak).map(([name]) => name);
  if (topic.version) return passed.sort((a, b) => majorOf(a) - majorOf(b));
  const pinned = topic.pinned ?? [];
  const score = topic.rank === "recent" ? recentWorld(tables) : worldPeak;
  const rest = passed.filter((name) => !pinned.includes(name)).sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0));
  return [...pinned, ...rest].slice(0, topic.max);
}

/**
 * 地域ごとに、年ごとの値を、項目の順の整数（0.1% 単位）の列にする。値の無い年は null。
 * 列の最後は「そのほか」で、分けて出さない項目をすべて足したもの
 */
export function seriesOf(table, names, firstYear, lastYear) {
  const out = [];
  for (let year = firstYear; year <= lastYear; year++) {
    const row = table?.rows[year];
    if (!row || row.total < 50) {
      out.push(null);
      continue;
    }
    const rounded = names.map((name) => {
      const i = table.columns.indexOf(name);
      return i < 0 ? 0 : Math.round(row.values[i] * 10);
    });
    // 丸めたあとの合計が、元の合計（ほぼ 100%）と合うよう、「そのほか」は残りから出す
    const other = Math.max(0, Math.round(row.total * 10) - rounded.reduce((s, v) => s + v, 0));
    out.push([...rounded, other]);
  }
  return out;
}

export function slug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** 値のある最初の年から始まるよう、先頭の値の無い年を切る */
function trimLeading(series, firstYear) {
  const lists = Object.values(series);
  let skip = 0;
  while (lists.length && lists.every((s) => s[skip] === null) && skip < lists[0].length - 1) skip++;
  for (const key of Object.keys(series)) series[key] = series[key].slice(skip);
  return firstYear + skip;
}

/** StatCounter の題目 */
export function buildTopic(topic, rawTables, { firstYear, lastYear, through, fetched, aggregates }) {
  const tables = Object.fromEntries(Object.entries(rawTables).map(([region, t]) => [region, normalize(topic, t)]));
  const names = pickCategories(topic, tables, aggregates);
  const series = {};
  for (const [region, table] of Object.entries(tables)) {
    const s = seriesOf(table, names, firstYear, lastYear);
    if (s.some(Boolean)) series[region] = s;
  }
  const first = trimLeading(series, firstYear);
  const categories = [
    ...names.map((n) => ({ id: slug(n), ja: topic.names?.[n]?.ja ?? n, en: topic.names?.[n]?.en ?? n })),
    { id: "other", ja: "そのほか", en: "Other" },
  ];
  let featured;
  if (topic.version) {
    // 最後の年に世界で 10% 以上ある版のうち、いちばん新しい版と、その 1 つ前の版
    const last = series.ww?.at(-1) ?? [];
    const newest = names.reduce((best, _, i) => ((last[i] ?? 0) >= 100 ? i : best), names.length - 1);
    featured = [newest, newest - 1].filter((i) => i >= 0).map((i) => slug(names[i]));
  } else {
    featured = (topic.featured ?? topic.pinned ?? names).slice(0, 2).map(slug);
  }
  return {
    id: topic.id,
    fetched,
    through,
    firstYear: first,
    lastYear,
    categories,
    featured,
    ordinal: Boolean(topic.version),
    leader: !topic.version,
    aggregates: aggregates.filter((a) => series[a]),
    series,
  };
}

/**
 * World Bank の割合（0〜100%）の指標を、「当てはまる人」と「当てはまらない人」の 2 つの項目にする。
 * values は、地域のコード → 年 → 値
 */
export function buildIndicatorTopic(topic, values, { firstYear, fetched, aggregates }) {
  let lastYear = firstYear;
  for (const byYear of Object.values(values)) for (const y of Object.keys(byYear)) lastYear = Math.max(lastYear, Number(y));
  const series = {};
  for (const [region, byYear] of Object.entries(values)) {
    const s = [];
    for (let y = firstYear; y <= lastYear; y++) {
      const v = byYear[y];
      s.push(v == null ? null : [Math.round(v * 10), 1000 - Math.round(v * 10)]);
    }
    if (s.some(Boolean)) series[region] = s;
  }
  const first = trimLeading(series, firstYear);
  return {
    id: topic.id,
    fetched,
    through: `${lastYear}-12`,
    firstYear: first,
    lastYear,
    categories: topic.categories,
    featured: [topic.categories[0].id],
    ordinal: false,
    leader: false,
    aggregates: aggregates.filter((a) => series[a]),
    series,
  };
}
