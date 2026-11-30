// StatCounter のシェアと World Bank の国の区分・人口を取り、public/data/ に書き出す。
//
//   npm run data              取ってから書き出す（取り済みの CSV は .cache/ から読む）
//   npm run data -- --fresh   .cache/ を使わずに取り直す
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { feature } from "topojson-client";
import { TOPICS } from "./topics.mjs";
import { buildTopic, parseCsv } from "./shares.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cacheDir = join(root, ".cache");
const outDir = join(root, "public", "data");
const fresh = process.argv.includes("--fresh");
const FIRST_YEAR = 2010;
const now = new Date();
const lastYear = now.getUTCFullYear();
// StatCounter の大陸のコード。世界全体は ww
const AGGREGATES = ["ww", "af", "as", "eu", "na", "sa", "oc"];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cached(path, url, { delay = 0 } = {}) {
  const file = join(cacheDir, path);
  if (!fresh && existsSync(file)) return readFile(file, "utf8");
  if (delay) await sleep(delay);
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; sharemap data build)" } });
    if (res.ok) {
      const text = await res.text();
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, text);
      return text;
    }
    if (attempt >= 3) throw new Error(`${url}: ${res.status}`);
    await sleep(2000 * attempt);
  }
}

function statcounterUrl(topic, region) {
  const q = new URLSearchParams({
    device: topic.device,
    device_hidden: topic.deviceHidden,
    statType_hidden: topic.statType,
    region_hidden: region,
    granularity: "yearly",
    statType: topic.statLabel,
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

/** World Bank の国の区分（地域）と、値のあるいちばん新しい年の人口 */
async function worldBank() {
  const countries = JSON.parse(await cached("worldbank/countries.json", "https://api.worldbank.org/v2/country?format=json&per_page=400"))[1];
  const pop = JSON.parse(
    await cached("worldbank/population.json", "https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?format=json&per_page=20000&date=2015:2030"),
  )[1];
  const byIso3 = new Map(countries.filter((c) => c.region.id !== "NA").map((c) => [c.id, c]));
  const out = {};
  for (const c of byIso3.values()) {
    const code = c.iso2Code === "XK" ? "XK" : c.iso2Code;
    out[code] = { region: c.region.id };
  }
  for (const p of pop) {
    const c = byIso3.get(p.countryiso3code);
    // 全部の年が新しい順に来るので、いちばん新しい年だけを残す
    if (!c || p.value == null || out[c.iso2Code].populationYear >= Number(p.date)) continue;
    out[c.iso2Code].population = p.value;
    out[c.iso2Code].populationYear = Number(p.date);
  }
  return out;
}

// World Bank が載せていない国。人口は、その国の役所の発表
const SUPPLEMENTS = {
  // 内政部の 2025 年末の人口（https://focustaiwan.tw/society/202601090009）
  TW: { region: "EAS", population: 23_299_132, populationYear: 2025 },
};

const codes = await countryCodes();
const wb = { ...(await worldBank()), ...SUPPLEMENTS };
await mkdir(outDir, { recursive: true });
for (const topic of TOPICS) {
  const tables = {};
  for (const region of [...AGGREGATES, ...codes]) {
    const text = await cached(`statcounter/${topic.id}/${region}.csv`, statcounterUrl(topic, region), { delay: 700 });
    tables[region] = parseCsv(text);
    process.stdout.write(".");
  }
  process.stdout.write("\n");
  const data = buildTopic(topic, tables, {
    firstYear: FIRST_YEAR,
    lastYear,
    // 今の年は、取った日の前の月までの値
    through: `${lastYear}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`,
    fetched: now.toISOString().slice(0, 10),
    aggregates: AGGREGATES,
  });
  await writeFile(join(outDir, `${topic.id}.json`), `${JSON.stringify(data)}\n`);
  console.log(`${topic.id}: ${Object.keys(data.series).length} regions, categories ${data.categories.map((c) => c.id).join(" ")}`);
}
const countries = Object.fromEntries(codes.filter((c) => wb[c]).map((c) => [c, wb[c]]));
await writeFile(join(outDir, "countries.json"), `${JSON.stringify(countries)}\n`);
console.log(`countries: ${Object.keys(countries).length} / ${codes.length}`);
