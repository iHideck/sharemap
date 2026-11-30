import "./styles.css";
import type { Topology } from "topojson-specification";
import { sparkline, stackChart, type Series } from "./chart";
import {
  compactPopulation,
  flag,
  leaderOf,
  percent,
  ranking,
  ranked,
  sharesAt,
  signed,
  years,
  type Countries,
  type Row,
  type TopicData,
} from "./data";
import { atlasFromTopology, type Atlas } from "./geo";
import { AGGREGATES, REGIONS, label, monthName, t, type Locale } from "./labels";
import { worldMap, type WorldMap } from "./map";

const BASE = import.meta.env.BASE_URL;
const TOPIC = "mobile-os";
/** ランキングで差を見る年数 */
const SPAN = 5;
/** ランキングで、最初に出す国の数 */
const TOP = 30;
const BIG = 1_000_000;

type Mode = "ios" | "android" | "leader";
type SortKey = "value" | "change" | "population";

interface State {
  locale: Locale;
  data: TopicData;
  countries: Countries;
  atlas: Atlas;
  year: number;
  mode: Mode;
  /** 国のコードか、世界・大陸のコード（ww・as など） */
  place: string;
  rank: { index: number; region: string | null; big: boolean; sort: SortKey; desc: boolean; expanded: boolean };
  showTable: boolean;
}

// ---- 小さな道具 ----

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: (Node | string | null | undefined | false)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else node.setAttribute(k, v);
  }
  for (const child of children) if (child) node.append(child);
  return node;
}

/** 子を入れ替える。null などは飛ばす */
function fill(node: Element, ...children: (Node | string | null | undefined | false)[]) {
  node.replaceChildren(...children.filter((c): c is Node | string => Boolean(c)));
}

function storage(key: string, value?: string): string | null {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch {
    // 保存できない環境（プライベートブラウズなど）では、覚えずに続ける
  }
  return null;
}

async function json<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- 名前と色 ----

function placeName(state: State, code: string): string {
  if (AGGREGATES[code]) return label(AGGREGATES, code, state.locale);
  const place = state.atlas.countries.get(code);
  if (!place) return code;
  return state.locale === "ja" ? place.nameJa : place.nameEn;
}

function categoryName(state: State, index: number): string {
  const c = state.data.categories[index];
  return state.locale === "ja" ? c.ja : c.en;
}

const colorOf = (id: string) => `var(--os-${id}, var(--os-other))`;

function seriesOf(state: State): Series[] {
  return state.data.categories.map((c, i) => ({ name: categoryName(state, i), color: colorOf(c.id) }));
}

const indexOf = (state: State, id: string) => state.data.categories.findIndex((c) => c.id === id);

function yearTitle(state: State, year: number): string {
  if (year !== state.data.lastYear) return state.locale === "ja" ? `${year} 年` : String(year);
  const month = Number(state.data.through.slice(5, 7));
  const note = t(state.locale, "partial", { month: monthName(month, state.locale) });
  return state.locale === "ja" ? `${year} 年（${note}）` : `${year} (${note})`;
}

/** 地図の塗り。シェアは 1 つの色の濃さ、いちばん多い OS は色の種類とシェアの濃さで */
function fillOf(state: State, code: string): string | null {
  const values = sharesAt(state.data, code, state.year);
  if (!values) return null;
  if (state.mode === "leader") {
    const i = leaderOf(values);
    const id = state.data.categories[i].id;
    const key = id === "ios" || id === "android" ? id : "older";
    // シェアが 30% なら薄く、90% 以上なら濃く
    const strength = Math.round(35 + 65 * Math.min(1, Math.max(0, (values[i] - 30) / 60)));
    return `color-mix(in oklab, var(--lead-${key}) ${strength}%, var(--seq-lo))`;
  }
  const v = values[indexOf(state, state.mode)] ?? 0;
  return `color-mix(in oklab, var(--seq-${state.mode}) ${Math.round(v)}%, var(--seq-lo))`;
}

// ---- URL に状態を残す（共有できるように） ----

function readHash(state: State) {
  const q = new URLSearchParams(location.hash.replace(/^#/, ""));
  const year = Number(q.get("year"));
  if (year >= state.data.firstYear && year <= state.data.lastYear) state.year = year;
  const mode = q.get("mode");
  if (mode === "ios" || mode === "android" || mode === "leader") state.mode = mode;
  const place = q.get("place");
  if (place && state.data.series[place]) state.place = place;
}

function writeHash(state: State) {
  const q = new URLSearchParams();
  q.set("year", String(state.year));
  q.set("mode", state.mode);
  if (state.place !== "ww") q.set("place", state.place);
  history.replaceState(null, "", `#${q}`);
}

// ---- 地図の上の吹き出し ----

function shareBar(state: State, values: number[]): HTMLElement {
  const bar = h("span", { class: "share-bar", "aria-hidden": "true" });
  values.forEach((v, i) => {
    if (v < 0.3) return;
    const seg = h("span");
    seg.style.flexGrow = String(v);
    seg.style.background = colorOf(state.data.categories[i].id);
    bar.append(seg);
  });
  return bar;
}

function shareList(state: State, values: number[], limit: number): HTMLElement {
  const list = h("ul", { class: "share-list" });
  for (const i of ranked(values).slice(0, limit)) {
    if (values[i] < 0.05) continue;
    const li = h("li", {}, h("span", { class: "dot", style: `--c: ${colorOf(state.data.categories[i].id)}` }), h("span", {}, categoryName(state, i)), h("b", {}, percent(values[i], state.locale)));
    list.append(li);
  }
  return list;
}

function showTip(state: State, tip: HTMLElement, code: string | null, event: PointerEvent | FocusEvent) {
  if (!code) {
    tip.hidden = true;
    return;
  }
  const values = sharesAt(state.data, code, state.year);
  fill(
    tip,
    h("strong", {}, `${flag(code)} ${placeName(state, code)}`),
    h("span", { class: "tip-year" }, yearTitle(state, state.year)),
    values ? shareBar(state, values) : null,
    values ? shareList(state, values, 4) : h("p", { class: "muted" }, t(state.locale, "noData")),
  );
  tip.hidden = false;
  let x: number;
  let y: number;
  if (event instanceof PointerEvent) {
    x = event.clientX;
    y = event.clientY;
  } else {
    const r = (event.target as Element).getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.top + r.height / 2;
  }
  const w = tip.offsetWidth;
  const hgt = tip.offsetHeight;
  const left = x + 16 + w > window.innerWidth - 8 ? x - 16 - w : x + 16;
  const top = Math.min(window.innerHeight - hgt - 8, Math.max(8, y - hgt / 2));
  tip.style.transform = `translate(${Math.max(8, left)}px, ${top}px)`;
}

// ---- 画面 ----

interface View {
  map: WorldMap;
  refresh: () => void;
}

let view: View | null = null;
let timer = 0;

function stop() {
  if (!timer) return;
  clearInterval(timer);
  timer = 0;
  view?.refresh();
}

function render(state: State) {
  stop();
  const { locale, data } = state;
  document.documentElement.lang = locale;
  document.title = `${t(locale, "topicTitle")} — sharemap`;
  const allYears = years(data);
  const countryCodes = [...state.atlas.countries.keys()].filter((c) => data.series[c]);

  // ---- 上の帯 ----
  const toggle = h("div", { class: "segmented", role: "group", "aria-label": "Language" });
  for (const [code, text] of [
    ["ja", "日本語"],
    ["en", "English"],
  ] as const) {
    const b = h("button", { type: "button", "aria-pressed": String(locale === code), lang: code }, text);
    b.addEventListener("click", () => {
      state.locale = code;
      storage("sharemap.locale", code);
      render(state);
    });
    toggle.append(b);
  }
  const dark = document.documentElement.dataset.theme
    ? document.documentElement.dataset.theme === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = h("button", { type: "button", class: "icon-button", "aria-label": t(locale, "theme"), title: t(locale, "theme") }, dark ? "☀" : "☾");
  theme.addEventListener("click", () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    storage("sharemap.theme", next);
    render(state);
  });
  document.querySelector("#top")!.replaceChildren(
    h("a", { class: "brand", href: "#" }, h("span", { class: "logo", "aria-hidden": "true" }), "sharemap"),
    h("nav", { class: "topics", "aria-label": "Topics" }, h("a", { class: "topic active", href: "#", "aria-current": "page" }, t(locale, "topicTitle"))),
    h("div", { class: "top-actions" }, toggle, theme),
  );

  // ---- 見出しと数 ----
  const worldStats = h("div", { class: "stat-world" });
  const hero = h(
    "section",
    { class: "hero" },
    h("p", { class: "eyebrow" }, "sharemap · ", t(locale, "tagline")),
    h("h1", {}, t(locale, "topicTitle")),
    h("p", { class: "lead" }, t(locale, "topicLead")),
    h(
      "div",
      { class: "stats" },
      h("div", { class: "stat" }, h("b", {}, String(countryCodes.length)), h("span", {}, t(locale, "statCountries"))),
      h("div", { class: "stat" }, h("b", {}, String(allYears.length)), h("span", {}, `${t(locale, "statYears")} · ${data.firstYear}–${data.lastYear}`)),
      worldStats,
    ),
  );

  // ---- 地図 ----
  document.querySelector(".map-tip")?.remove();
  const tip = h("div", { class: "map-tip", role: "status" });
  tip.hidden = true;
  const map = worldMap(state.atlas, {
    label: t(locale, "mapLabel", { year: state.year }),
    countryName: (code) => placeName(state, code),
    onHover: (code, e) => showTip(state, tip, code, e),
    onSelect: (code) => {
      state.place = state.place === code ? "ww" : code;
      writeHash(state);
      refresh();
    },
    zoomIn: t(locale, "zoomIn"),
    zoomOut: t(locale, "zoomOut"),
    zoomReset: t(locale, "zoomReset"),
  });

  const modes = h("div", { class: "segmented modes", role: "group", "aria-label": t(locale, "modeLabel") });
  const modeButtons = (["ios", "android", "leader"] as const).map((mode) => {
    const key = mode === "ios" ? "modeIos" : mode === "android" ? "modeAndroid" : "modeLeader";
    const b = h("button", { type: "button" }, t(locale, key));
    b.addEventListener("click", () => {
      state.mode = mode;
      writeHash(state);
      refresh();
    });
    modes.append(b);
    return [mode, b] as const;
  });

  const bigYear = h("div", { class: "big-year", "aria-hidden": "true" });
  map.element.append(bigYear);
  const legend = h("div", { class: "legend" });

  const slider = h("input", {
    type: "range",
    min: String(data.firstYear),
    max: String(data.lastYear),
    step: "1",
    "aria-label": t(locale, "yearLabel"),
    class: "year-slider",
  });
  slider.value = String(state.year);
  slider.addEventListener("input", () => {
    stop();
    state.year = Number(slider.value);
    writeHash(state);
    refresh();
  });
  const ticks = h("div", { class: "ticks", "aria-hidden": "true" });
  allYears.forEach((year, i) => {
    const last = i === allYears.length - 1;
    // 狭い幅では 4 年おきと最後の年だけ、広い幅では 2 年おきと最後の年に字を出す
    const kind = last || i % 4 === 0 ? "major" : i % 2 === 0 && allYears.length - 1 - i >= 2 ? "minor" : "dot";
    const b = h("button", { type: "button", tabindex: "-1", class: kind }, kind === "dot" ? "·" : `’${String(year).slice(2)}`);
    b.style.left = `${(i / (allYears.length - 1)) * 100}%`;
    b.addEventListener("click", () => {
      stop();
      state.year = year;
      writeHash(state);
      refresh();
    });
    ticks.append(b);
  });
  const play = h("button", { type: "button", class: "play" });
  play.addEventListener("click", () => {
    if (timer) {
      stop();
      return;
    }
    if (state.year >= data.lastYear) state.year = data.firstYear;
    refresh();
    timer = window.setInterval(() => {
      if (state.year >= data.lastYear) {
        stop();
        return;
      }
      state.year += 1;
      writeHash(state);
      refresh();
    }, reducedMotion() ? 1400 : 1000);
    refresh();
  });
  const timeline = h("div", { class: "timeline" }, play, h("div", { class: "track" }, slider, ticks));

  const readout = h("div", { class: "readout", "aria-live": "polite" });

  const mapCard = h(
    "section",
    { class: "map-card", "aria-label": t(locale, "topicTitle") },
    h("div", { class: "map-toolbar" }, modes, h("p", { class: "hint" }, t(locale, "mapHint"))),
    map.element,
    legend,
    timeline,
    readout,
  );

  // ---- 国の移り変わり ----
  const detail = h("section", { class: "detail", id: "detail" });

  // ---- 大陸ごと ----
  const continents = h("div", { class: "continents" });

  // ---- ランキング ----
  const rankingBox = h("section", { class: "ranking", id: "ranking" });

  // ---- データについて ----
  const month = monthName(Number(data.through.slice(5, 7)), locale);
  const about = h(
    "section",
    { class: "about" },
    h("h2", {}, t(locale, "aboutTitle")),
    h(
      "ul",
      {},
      h("li", {}, t(locale, "about1")),
      h("li", {}, t(locale, "about2", { year: data.lastYear, month })),
      h("li", {}, t(locale, "about3")),
      h("li", {}, t(locale, "about4")),
    ),
    h("h3", {}, t(locale, "sources")),
    h(
      "ul",
      { class: "sources" },
      h("li", {}, h("a", { href: "https://gs.statcounter.com/os-market-share/mobile/worldwide", rel: "noopener" }, "StatCounter Global Stats — Mobile Operating System Market Share"), " (CC BY-SA 3.0)"),
      h("li", {}, h("a", { href: "https://data.worldbank.org/indicator/SP.POP.TOTL", rel: "noopener" }, "World Bank — Population, total; country classifications"), " (CC BY 4.0)"),
      h("li", {}, h("a", { href: "https://github.com/iHideck/geojson", rel: "noopener" }, "iHideck/geojson"), " — Made with Natural Earth"),
    ),
    h("p", { class: "muted" }, t(locale, "fetched", { date: data.fetched })),
  );

  const root = document.querySelector<HTMLElement>("#app")!;
  root.replaceChildren(
    hero,
    mapCard,
    detail,
    h("section", { class: "continents-box" }, h("div", { class: "section-head" }, h("h2", {}, t(locale, "continentsTitle")), h("span", {}, t(locale, "continentsHint"))), continents),
    rankingBox,
    about,
  );
  document.body.append(tip);
  document.querySelector("#credit")!.replaceChildren(h("p", {}, t(locale, "credit")), h("p", {}, t(locale, "disclaimer")));

  // ---- 状態に合わせて、変わる所だけを描き直す ----
  let shownPlace = "";
  let shownYear = 0;
  let shownTable: boolean | null = null;
  function refresh() {
    const { year } = state;
    map.paint((code) => fillOf(state, code));
    map.select(AGGREGATES[state.place] ? null : state.place);
    map.element.querySelector("svg")?.setAttribute("aria-label", t(locale, "mapLabel", { year }));
    for (const [mode, b] of modeButtons) b.setAttribute("aria-pressed", String(state.mode === mode));
    slider.value = String(year);
    slider.setAttribute("aria-valuetext", yearTitle(state, year));
    [...ticks.children].forEach((b, i) => b.classList.toggle("active", allYears[i] === year));
    play.textContent = timer ? "❚❚" : "▶";
    play.setAttribute("aria-label", t(locale, timer ? "pause" : "play"));
    play.title = t(locale, timer ? "pause" : "play");
    fill(
      bigYear,
      h("b", {}, String(year)),
      year === data.lastYear ? h("span", {}, t(locale, "partial", { month })) : null,
    );

    // 世界の数
    const world = sharesAt(data, "ww", year) ?? [];
    const ios = indexOf(state, "ios");
    const android = indexOf(state, "android");
    worldStats.replaceChildren(
      h("span", { class: "stat-caption" }, t(locale, "worldIn", { year })),
      h(
        "div",
        { class: "stat-pair" },
        h("div", { class: "stat" }, h("b", {}, percent(world[ios] ?? null, locale, 0)), h("span", {}, h("i", { class: "dot", style: `--c: ${colorOf("ios")}` }), "iOS")),
        h("div", { class: "stat" }, h("b", {}, percent(world[android] ?? null, locale, 0)), h("span", {}, h("i", { class: "dot", style: `--c: ${colorOf("android")}` }), "Android")),
      ),
    );

    renderLegend(state, legend);
    renderReadout(state, readout, () => {
      document.querySelector("#detail")?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
    });
    if (shownPlace !== state.place || shownYear !== year || shownTable !== state.showTable) {
      renderDetail(state, detail, refresh);
      renderContinents(state, continents, refresh);
      shownPlace = state.place;
      shownYear = year;
      shownTable = state.showTable;
    }
    renderRanking(state, rankingBox, refresh);
  }

  view = { map, refresh };
  refresh();
}

function renderLegend(state: State, legend: HTMLElement) {
  const { locale } = state;
  if (state.mode === "leader") {
    legend.replaceChildren(
      h(
        "ul",
        { class: "swatches" },
        h("li", { style: "--c: var(--lead-ios)" }, "iOS"),
        h("li", { style: "--c: var(--lead-android)" }, "Android"),
        h("li", { style: "--c: var(--lead-older)" }, t(locale, "olderOs")),
        h("li", { class: "empty-swatch" }, t(locale, "noData")),
      ),
      h("span", { class: "muted" }, locale === "ja" ? "濃いほど、その OS のシェアが高い" : "Darker means a larger share"),
    );
    return;
  }
  const name = state.mode === "ios" ? "iOS" : "Android";
  legend.replaceChildren(
    h(
      "div",
      { class: "ramp" },
      h("span", { class: "ramp-title" }, locale === "ja" ? `${name} のシェア` : `${name} share`),
      h("span", { class: "ramp-bar", style: `--c: var(--seq-${state.mode})` }),
      h("span", { class: "ramp-ticks" }, ...[0, 25, 50, 75, 100].map((v) => h("span", {}, `${v}%`))),
    ),
    h("ul", { class: "swatches" }, h("li", { class: "empty-swatch" }, t(locale, "noData"))),
  );
}

function renderReadout(state: State, readout: HTMLElement, goDetail: () => void) {
  const { locale } = state;
  const values = sharesAt(state.data, state.place, state.year);
  const more = h("button", { type: "button", class: "link" }, `${t(locale, "detailTitle", { place: placeName(state, state.place) })} ↓`);
  more.addEventListener("click", goDetail);
  fill(
    readout,
    h("div", { class: "readout-head" }, h("strong", {}, `${flag(state.place)} ${placeName(state, state.place)}`), h("span", { class: "muted" }, yearTitle(state, state.year))),
    values ? shareBar(state, values) : h("p", { class: "muted" }, t(locale, "noData")),
    values ? shareList(state, values, 4) : null,
    more,
  );
}

function renderDetail(state: State, box: HTMLElement, refresh: () => void) {
  const { locale, data } = state;
  const name = placeName(state, state.place);
  const rows = years(data).map((y) => sharesAt(data, state.place, y));
  const info = state.countries[state.place];
  const meta = h("p", { class: "meta" });
  if (info) {
    fill(
      meta,
      h("span", {}, label(REGIONS, info.region, locale)),
      info.population ? h("span", {}, `${t(locale, "population")} ${compactPopulation(info.population, locale)}（${info.populationYear}）`) : null,
    );
  }
  const actions = h("div", { class: "detail-actions" });
  if (state.place !== "ww") {
    const back = h("button", { type: "button", class: "chip" }, `← ${t(locale, "backToWorld")}`);
    back.addEventListener("click", () => {
      state.place = "ww";
      writeHash(state);
      refresh();
    });
    actions.append(back);
  }
  const tableToggle = h("button", { type: "button", class: "chip", "aria-pressed": String(state.showTable) }, t(locale, state.showTable ? "hideTable" : "showTable"));
  tableToggle.addEventListener("click", () => {
    state.showTable = !state.showTable;
    refresh();
  });
  actions.append(tableToggle);

  const series = seriesOf(state);
  // 一度も出てこない項目は、凡例に出さない
  const used = series.map((_, k) => rows.some((r) => (r?.[k] ?? 0) >= 0.5));
  const legend = h("ul", { class: "swatches" }, ...series.filter((_, k) => used[k]).map((s) => h("li", { style: `--c: ${s.color}` }, s.name)));

  let body: HTMLElement;
  if (state.showTable) {
    const cols = series.map((s, k) => ({ s, k })).filter(({ k }) => used[k]);
    body = h(
      "div",
      { class: "table-wrap" },
      h(
        "table",
        { class: "data-table" },
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, t(locale, "yearLabel")), ...cols.map(({ s }) => h("th", { scope: "col" }, s.name)))),
        h(
          "tbody",
          {},
          ...years(data).map((y, i) =>
            h(
              "tr",
              { class: y === state.year ? "current" : "" },
              h("th", { scope: "row" }, yearTitle(state, y)),
              ...cols.map(({ k }) => h("td", {}, rows[i] ? percent(rows[i]![k], locale) : "—")),
            ),
          ),
        ),
      ),
    );
  } else {
    body = stackChart({
      label: t(locale, "chartLabel", { place: name }),
      years: years(data),
      rows,
      series,
      marked: state.year,
      yearTitle: (y) => yearTitle(state, y),
      format: (v) => percent(v, locale),
      noData: t(locale, "noData"),
      onYear: (y) => {
        state.year = y;
        writeHash(state);
        refresh();
      },
    });
  }

  box.replaceChildren(
    h(
      "div",
      { class: "section-head" },
      h("div", {}, h("h2", {}, `${flag(state.place)} ${t(locale, "detailTitle", { place: name })}`.trim()), meta),
      actions,
    ),
    body,
    legend,
    h("p", { class: "hint" }, t(locale, "detailHint")),
  );
}

function renderContinents(state: State, box: HTMLElement, refresh: () => void) {
  const { locale, data } = state;
  const series = seriesOf(state);
  box.replaceChildren(
    ...Object.keys(AGGREGATES).map((code) => {
      const card = h("div", { class: `continent${state.place === code ? " selected" : ""}` });
      const button = h("button", { type: "button", class: "continent-name", "aria-pressed": String(state.place === code) }, label(AGGREGATES, code, locale));
      const values = sharesAt(data, code, state.year);
      const ios = indexOf(state, "ios");
      const android = indexOf(state, "android");
      button.addEventListener("click", () => {
        state.place = code;
        writeHash(state);
        refresh();
        document.querySelector("#detail")?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
      });
      card.append(
        h(
          "div",
          { class: "continent-head" },
          button,
          values ? h("span", { class: "muted" }, `iOS ${percent(values[ios], locale, 0)} · Android ${percent(values[android], locale, 0)}`) : null,
        ),
        stackChart({
          label: t(locale, "chartLabel", { place: label(AGGREGATES, code, locale) }),
          years: years(data),
          rows: years(data).map((y) => sharesAt(data, code, y)),
          series,
          marked: state.year,
          compact: true,
          yearTitle: (y) => yearTitle(state, y),
          format: (v) => percent(v, locale),
          noData: t(locale, "noData"),
        }),
      );
      return card;
    }),
  );
}

function renderRanking(state: State, box: HTMLElement, refresh: () => void) {
  const { locale, data, rank } = state;
  const focus = (document.activeElement as HTMLElement | null)?.dataset?.key;
  const index = rank.index;
  const other = index === indexOf(state, "ios") ? indexOf(state, "android") : indexOf(state, "ios");
  const codes = [...state.atlas.countries.keys()].filter((c) => data.series[c]);
  const rows = ranking(data, state.countries, codes, { year: state.year, index, span: SPAN, region: rank.region, minPopulation: rank.big ? BIG : 0 });
  const key = (r: Row) => (rank.sort === "value" ? r.value : rank.sort === "change" ? (r.change ?? -Infinity) : (r.population ?? -Infinity));
  rows.sort((a, b) => (rank.desc ? key(b) - key(a) : key(a) - key(b)) || b.value - a.value);
  const shown = rank.expanded ? rows : rows.slice(0, TOP);
  const update = (patch: Partial<State["rank"]>) => {
    state.rank = { ...state.rank, ...patch };
    refresh();
  };

  const by = h("div", { class: "segmented", role: "group", "aria-label": t(locale, "sortBy") });
  for (const id of ["ios", "android"]) {
    const i = indexOf(state, id);
    const b = h("button", { type: "button", "aria-pressed": String(index === i), "data-key": `rank-${id}` }, id === "ios" ? "iOS" : "Android");
    b.addEventListener("click", () => update({ index: i, sort: "value", desc: true }));
    by.append(b);
  }
  const region = h("select", { "aria-label": t(locale, "allRegions"), "data-key": "rank-region" });
  region.append(h("option", { value: "" }, t(locale, "allRegions")));
  for (const [code, name] of Object.entries(REGIONS)) {
    const o = h("option", { value: code }, name[locale]);
    if (code === rank.region) o.selected = true;
    region.append(o);
  }
  region.addEventListener("change", () => update({ region: region.value || null }));
  const big = h("input", { type: "checkbox", "data-key": "rank-big" });
  big.checked = rank.big;
  big.addEventListener("change", () => update({ big: big.checked }));

  const sortHeader = (text: string, sort: SortKey) => {
    const active = rank.sort === sort;
    const b = h("button", { type: "button", class: `sort${active ? " active" : ""}`, "data-key": `sort-${sort}` }, text, active ? (rank.desc ? " ↓" : " ↑") : "");
    b.addEventListener("click", () => update({ sort, desc: active ? !rank.desc : true }));
    return h("th", { scope: "col", "aria-sort": active ? (rank.desc ? "descending" : "ascending") : "none", class: sort === "population" ? "num pop" : "num" }, b);
  };
  const mainName = categoryName(state, index);
  const otherName = categoryName(state, other);
  const color = colorOf(data.categories[index].id);
  const yearIndex = state.year - data.firstYear;

  const table = h(
    "table",
    { class: "rank-table" },
    h(
      "thead",
      {},
      h(
        "tr",
        {},
        h("th", { scope: "col", class: "num" }, t(locale, "rank")),
        h("th", { scope: "col" }, t(locale, "country")),
        sortHeader(mainName, "value"),
        h("th", { scope: "col", class: "num other-col" }, otherName),
        sortHeader(t(locale, "change", { n: SPAN }), "change"),
        h("th", { scope: "col", class: "trend" }, t(locale, "trend", { from: data.firstYear, to: data.lastYear })),
        sortHeader(t(locale, "population"), "population"),
      ),
    ),
    h(
      "tbody",
      {},
      ...shown.map((r, i) => {
        const tr = h("tr", { class: r.code === state.place ? "selected" : "" });
        const name = h("button", { type: "button", class: "country-button" }, h("span", { class: "flag" }, flag(r.code)), placeName(state, r.code));
        name.addEventListener("click", () => {
          state.place = r.code;
          writeHash(state);
          refresh();
          document.querySelector("#detail")?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
        });
        const trend = years(data).map((y) => sharesAt(data, r.code, y)?.[index] ?? null);
        tr.append(
          h("td", { class: "num muted" }, String(i + 1)),
          h("td", { class: "name" }, name),
          h("td", { class: "num value" }, h("span", { class: "bar", style: `--w: ${r.value}%; --c: ${color}` }), h("b", {}, percent(r.value, locale))),
          h("td", { class: "num other-col muted" }, percent(r.values[other], locale)),
          h("td", { class: `num change ${r.change === null ? "" : r.change > 0.05 ? "up" : r.change < -0.05 ? "down" : ""}` }, signed(r.change, locale)),
          h("td", { class: "trend" }, sparkline(trend, color, yearIndex)),
          h("td", { class: "num pop muted" }, compactPopulation(r.population, locale)),
        );
        return tr;
      }),
    ),
  );

  const footer = h("div", { class: "rank-footer" });
  if (rows.length > TOP) {
    const more = h("button", { type: "button", class: "chip", "data-key": "rank-more" }, rank.expanded ? t(locale, "showLess") : t(locale, "showMore", { n: rows.length - TOP }));
    more.addEventListener("click", () => update({ expanded: !rank.expanded }));
    footer.append(more);
  }

  box.replaceChildren(
    h("div", { class: "section-head" }, h("h2", {}, t(locale, "rankingTitle")), h("span", { class: "muted" }, yearTitle(state, state.year))),
    h("p", { class: "lead small" }, t(locale, "rankingLead", { year: state.year })),
    h("div", { class: "rank-controls" }, by, region, h("label", { class: "check" }, big, t(locale, "bigOnly"))),
    rows.length ? h("div", { class: "table-wrap" }, table) : h("p", { class: "empty" }, t(locale, "noRows")),
    footer,
  );
  if (focus) box.querySelector<HTMLElement>(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
}

async function main() {
  const saved = storage("sharemap.theme");
  if (saved === "light" || saved === "dark") document.documentElement.dataset.theme = saved;
  const savedLocale = storage("sharemap.locale");
  const locale: Locale = savedLocale === "ja" || savedLocale === "en" ? savedLocale : navigator.language.startsWith("en") ? "en" : "ja";

  const [data, countries, topology] = await Promise.all([
    json<TopicData>(`data/${TOPIC}.json`),
    json<Countries>("data/countries.json"),
    json<Topology>("geojson/world/countries/50m.topojson"),
  ]);
  const state: State = {
    locale,
    data,
    countries,
    atlas: atlasFromTopology(topology),
    year: data.lastYear,
    mode: "ios",
    place: "ww",
    rank: { index: data.categories.findIndex((c) => c.id === "ios"), region: null, big: true, sort: "value", desc: true, expanded: false },
    showTable: false,
  };
  readHash(state);
  window.addEventListener("hashchange", () => {
    readHash(state);
    view?.refresh();
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => render(state));
  render(state);
}

main().catch((error: unknown) => {
  console.error(error);
  const app = document.querySelector("#app")!;
  const reload = document.createElement("button");
  reload.type = "button";
  reload.className = "chip";
  const locale: Locale = navigator.language.startsWith("en") ? "en" : "ja";
  reload.textContent = t(locale, "reload");
  reload.addEventListener("click", () => location.reload());
  const p = document.createElement("p");
  p.textContent = t(locale, "loadError");
  app.replaceChildren(p, reload);
  app.classList.add("error");
});
