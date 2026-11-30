// StatCounter のシェアと World Bank の国の区分・人口・指標を取り、public/data/ に書き出す。
//
//   npm run data                     取ってから書き出す（取り済みの値は .cache/ から読む）
//   npm run data -- --fresh          .cache/ を使わずに取り直す
//   npm run data -- --only=<題目>    1 つの題目だけ（countries.json も書き直す）
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { feature } from "topojson-client";
import { TOPICS } from "./topics.mjs";
import { buildIndicatorTopic, buildTopic, parseCsv } from "./shares.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cacheDir = join(root, ".cache");
const outDir = join(root, "public", "data");
const fresh = process.argv.includes("--fresh");
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
const FIRST_YEAR = 2010;
const now = new Date();
// 前の月までを、そろった値とする（1 月の初めに、1 日分しか無い年を出さないため）
const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
const lastYear = lastMonth.getFullYear();
// StatCounter の大陸のコード。世界全体は ww
const STATCOUNTER_AGGREGATES = ["ww", "as", "eu", "na", "sa", "af", "oc"];
// World Bank の世界と地域（すべての所得の層）。世界は ww にそろえる
const WORLDBANK_AGGREGATES = { WLD: "ww", EAS: "EAS", ECS: "ECS", LCN: "LCN", MEA: "MEA", NAC: "NAC", SAS: "SAS", SSF: "SSF" };
// StatCounter に同時に頼む数。1 件に数秒かかるので並べるが、相手に負担をかけないよう少なくする
const CONCURRENCY = 4;

// World Bank が載せていない国。人口は、その国の役所の発表
const SUPPLEMENTS = {
  // 内政部の 2025 年末の人口（https://focustaiwan.tw/society/202601090009）
  TW: { region: "EAS", population: 23_299_132, populationYear: 2025 },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cached(path, url) {
  const file = join(cacheDir, path);
  if (!fresh && existsSync(file)) return readFile(file, "utf8");
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; sharemap data build)" } });
    if (res.ok) {
      const text = await res.text();
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, text);
      await sleep(500);
      return text;
    }
    if (attempt >= 3) throw new Error(`${url}: ${res.status}`);
    await sleep(3000 * attempt);
  }
}

/** jobs を、同時に limit 個ずつ流す */
async function pool(jobs, limit) {
  const results = new Array(jobs.length);
  let next = 0;
  let done = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (next < jobs.length) {
        const i = next++;
        results[i] = await jobs[i]();
        if (++done % 50 === 0) console.log(`  ${done}/${jobs.length}`);
      }
    }),
  );
  return results;
}

function statcounterUrl(topic, region) {
  const q = new URLSearchParams({
    device: topic.device,
    device_hidden: topic.deviceHidden,
    statType_hidden: topic.statType,
    region_hidden: region,
    granularity: "yearly",
    statType: topic.statType,
    fromYear: String(FIRST_YEAR),
    toYear: String(lastYear),
    csv: "1",
  });
  return `https://gs.statcounter.com/${topic.path}/chart.php?${q}`;
}

async function countryCodes() {
  const topology = JSON.parse(await readFile(join(root, "public/geojson/world/countries/50m.topojson"), "utf8"));
  const name = Object.keys(topology.objects)[0];
  const codes = new Set(["XK"]);
  for (const f of feature(topology, topology.objects[name]).features) {
    const code = f.properties.iso_a2;
    if (code && code !== "AQ") codes.add(code);
  }
  return [...codes].sort();
}

async function worldBankCountries() {
  const list = JSON.parse(await cached("worldbank/countries.json", "https://api.worldbank.org/v2/country?format=json&per_page=400"))[1];
  /** ISO 3166-1 alpha-3（と World Bank の地域のコード）→ サイトで使うコード */
  const codeOf = new Map();
  for (const c of list) {
    if (c.region.id !== "NA") codeOf.set(c.id, c.iso2Code);
    else if (WORLDBANK_AGGREGATES[c.id]) codeOf.set(c.id, WORLDBANK_AGGREGATES[c.id]);
  }
  return { list: list.filter((c) => c.region.id !== "NA"), codeOf };
}

/** World Bank の指標を、地域のコード → 年 → 値 にする */
async function worldBankIndicator(indicator, codeOf) {
  const url = `https://api.worldbank.org/v2/country/all/indicator/${indicator}?format=json&per_page=20000&date=${FIRST_YEAR}:${now.getFullYear()}`;
  const rows = JSON.parse(await cached(`worldbank/${indicator}.json`, url))[1] ?? [];
  const out = {};
  for (const r of rows) {
    const code = codeOf.get(r.countryiso3code) ?? codeOf.get(r.country.id);
    if (!code || r.value == null) continue;
    (out[code] ??= {})[Number(r.date)] = r.value;
  }
  return out;
}

const codes = await countryCodes();
const wb = await worldBankCountries();
await mkdir(outDir, { recursive: true });

const fetched = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
const through = `${lastYear}-${String(lastMonth.getMonth() + 1).padStart(2, "0")}`;
for (const topic of TOPICS.filter((t) => !only || t.id === only)) {
  let data;
  if (topic.source === "worldbank") {
    const values = await worldBankIndicator(topic.indicator, wb.codeOf);
    data = buildIndicatorTopic(topic, values, { firstYear: FIRST_YEAR, fetched, aggregates: Object.values(WORLDBANK_AGGREGATES) });
  } else {
    const regions = [...STATCOUNTER_AGGREGATES, ...codes];
    console.log(`${topic.id}: ${regions.length} regions`);
    const texts = await pool(
      regions.map((region) => () => cached(`statcounter/${topic.id}/${region}.csv`, statcounterUrl(topic, region))),
      CONCURRENCY,
    );
    const tables = Object.fromEntries(regions.map((region, i) => [region, parseCsv(texts[i])]));
    data = buildTopic(topic, tables, { firstYear: FIRST_YEAR, lastYear, through, fetched, aggregates: STATCOUNTER_AGGREGATES });
  }
  await writeFile(join(outDir, `${topic.id}.json`), `${JSON.stringify(data)}\n`);
  console.log(`${topic.id}: ${Object.keys(data.series).length} regions, ${data.firstYear}–${data.lastYear}, ${data.categories.map((c) => c.id).join(" ")}`);
}

// 国の地域と、値のあるいちばん新しい年の人口
const population = await worldBankIndicator("SP.POP.TOTL", wb.codeOf);
const countries = {};
for (const c of wb.list) {
  const byYear = population[c.iso2Code] ?? {};
  const year = Math.max(...Object.keys(byYear).map(Number), 0);
  countries[c.iso2Code] = { region: c.region.id, ...(year ? { population: byYear[year], populationYear: year } : {}) };
}
Object.assign(countries, SUPPLEMENTS);
const picked = Object.fromEntries(codes.filter((c) => countries[c]).map((c) => [c, countries[c]]));
await writeFile(join(outDir, "countries.json"), `${JSON.stringify(picked)}\n`);
console.log(`countries: ${Object.keys(picked).length} / ${codes.length}`);
