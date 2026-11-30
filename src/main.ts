import "./styles.css";
import type { Topology } from "topojson-specification";
import { sparkline, stackChart, type Series } from "./chart";
import {
  compactPopulation,
  flag,
  latestAt,
  leaderOf,
  percent,
  ranked,
  ranking,
  shareAt,
  sharesAt,
  signed,
  valueOf,
  years,
  type Countries,
  type Row,
  type TopicData,
} from "./data";
import { atlasFromTopology, type Atlas } from "./geo";
import { AGGREGATES, REGIONS, label, monthName, t, type Locale } from "./labels";
import { worldMap, type WorldMap } from "./map";
import { TOPICS, TOPIC_IDS, topicInfo, type TopicInfo } from "./topics";

const BASE = import.meta.env.BASE_URL;
/** ランキングで差を見る年数 */
const SPAN = 5;
/** ランキングで、最初に出す国の数 */
const TOP = 30;
const BIG = 1_000_000;
const INTERNET = "internet";

/** 地図の塗り方。項目の割合（版の題目では、その版以降の割合）か、いちばん多い項目 */
type Mode = { kind: "share"; id: string } | { kind: "leader" };
type SortKey = "value" | "change" | "population" | "users";

interface State {
  locale: Locale;
  topic: TopicInfo;
  data: TopicData;
  /** 読み込んだ題目 */
  loaded: Map<string, TopicData>;
  countries: Countries;
  atlas: Atlas;
  year: number;
  mode: Mode;
  /** 国のコードか、世界・大陸・地域のコード（ww・as・EAS など） */
  place: string;
  rank: { id: string; region: string | null; big: boolean; sort: SortKey; desc: boolean; expanded: boolean };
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

async function loadTopic(state: Pick<State, "loaded">, id: string): Promise<TopicData> {
  const hit = state.loaded.get(id);
  if (hit) return hit;
  const data = await json<TopicData>(`data/${id}.json`);
  state.loaded.set(id, data);
  return data;
}

/** 題目と、その題目の「使う人（およそ）」に要る題目を読む */
async function loadWithDeps(state: Pick<State, "loaded">, info: TopicInfo): Promise<TopicData> {
  const users = info.users;
  const deps = [INTERNET, ...(typeof users === "object" ? [users.base.topic] : [])];
  const [data] = await Promise.all([loadTopic(state, info.id), ...deps.map((d) => loadTopic(state, d))]);
  return data;
}

// ---- 名前と色 ----

function placeName(state: State, code: string): string {
  if (AGGREGATES[code]) return label(AGGREGATES, code, state.locale);
  if (REGIONS[code]) return label(REGIONS, code, state.locale);
  const place = state.atlas.countries.get(code);
  if (!place) return code;
  return state.locale === "ja" ? place.nameJa : place.nameEn;
}

const indexOf = (data: TopicData, id: string) => data.categories.findIndex((c) => c.id === id);
const lastIndex = (data: TopicData) => data.categories.length - 1;

function categoryName(state: State, index: number): string {
  const c = state.data.categories[index];
  return state.locale === "ja" ? c.ja : c.en;
}

/** 「iOS の割合」「ネットを使う人の割合」。日本語は、名前が英字で終わるときだけ空ける */
function shareLabel(state: State, index: number): string {
  const name = categoryName(state, index);
  if (state.locale === "en") return t("en", "shareOf", { name });
  return /[\x21-\x7e]$/.test(name) ? `${name} の割合` : `${name}の割合`;
}

/** 地図やランキングの値の名前。版の題目では「iOS 18 以降」 */
function measureName(state: State, index: number): string {
  const name = categoryName(state, index);
  return state.data.ordinal ? t(state.locale, "orNewer", { name }) : name;
}

/** 項目の色。版は古いほど薄い 1 つの色の濃淡、ほかは決まった順の色。最後（そのほか）は灰色 */
function colorOf(data: TopicData, index: number): string {
  const last = lastIndex(data);
  if (index === last) return "var(--slot-other)";
  if (data.ordinal) {
    const p = last <= 1 ? 100 : Math.round((100 * index) / (last - 1));
    return `color-mix(in oklab, var(--ord-new) ${p}%, var(--ord-old))`;
  }
  return `var(--slot-${index + 1})`;
}

function seriesOf(state: State): Series[] {
  return state.data.categories.map((_, i) => ({ name: categoryName(state, i), color: colorOf(state.data, i) }));
}

function partialMonth(data: TopicData): number | null {
  const month = Number(data.through.slice(5, 7));
  return month < 12 ? month : null;
}

function yearTitle(state: State, year: number): string {
  const month = partialMonth(state.data);
  if (year !== state.data.lastYear || month === null) return state.locale === "ja" ? `${year} 年` : String(year);
  const note = t(state.locale, "partial", { month: monthName(month, state.locale) });
  return state.locale === "ja" ? `${year} 年（${note}）` : `${year} (${note})`;
}

function featuredIndexes(state: State): number[] {
  return state.data.featured.map((id) => indexOf(state.data, id)).filter((i) => i >= 0);
}

/** 地図の塗り。割合は 1 つの色の濃さ、いちばん多い項目は色の種類とシェアの濃さで */
function fillOf(state: State, code: string): string | null {
  const values = sharesAt(state.data, code, state.year);
  if (!values) return null;
  const [f0, f1] = featuredIndexes(state);
  if (state.mode.kind === "leader") {
    const i = leaderOf(values);
    const key = i === f0 ? "1" : i === f1 ? "2" : "older";
    // シェアが 30% なら薄く、90% 以上なら濃く
    const strength = Math.round(35 + 65 * Math.min(1, Math.max(0, (values[i] - 30) / 60)));
    return `color-mix(in oklab, var(--lead-${key}) ${strength}%, var(--seq-lo))`;
  }
  const index = indexOf(state.data, state.mode.id);
  const v = valueOf(state.data, values, index);
  return `color-mix(in oklab, var(--seq-${index === f1 ? 2 : 1}) ${Math.round(v)}%, var(--seq-lo))`;
}

// ---- 使う人（およそ） ----

function usersOf(state: State, code: string, year: number, value: number): number | null {
  const users = state.topic.users;
  const population = state.countries[code]?.population;
  if (!users || !population) return null;
  if (users === "direct") return (population * value) / 100;
  const internet = state.loaded.get(INTERNET);
  const online = internet ? latestAt(internet, code, year, 0) : null;
  if (!online) return null;
  let share = value / 100;
  if (typeof users === "object") {
    const base = state.loaded.get(users.base.topic);
    const baseShare = base ? shareAt(base, code, year, indexOf(base, users.base.category)) : null;
    if (baseShare === null) return null;
    share *= baseShare / 100;
  }
  return (population * online.value * share) / 100;
}

// ---- URL に状態を残す（共有できるように） ----

interface HashState {
  topic: string;
  year: number | null;
  mode: string | null;
  place: string | null;
}

function parseHash(): HashState {
  const q = new URLSearchParams(location.hash.replace(/^#/, ""));
  const topic = q.get("topic");
  return {
    topic: topic && TOPIC_IDS.includes(topic) ? topic : TOPIC_IDS[0],
    year: Number(q.get("year")) || null,
    mode: q.get("mode"),
    place: q.get("place"),
  };
}

/** 題目のデータに合わせて、年・塗り方・場所を、ありうる値に直す */
function applyHash(state: State, hash: HashState) {
  const { data } = state;
  const year = hash.year ?? state.year;
  state.year = year >= data.firstYear && year <= data.lastYear ? year : data.lastYear;
  if (hash.mode === "leader" && data.leader) state.mode = { kind: "leader" };
  else if (hash.mode && indexOf(data, hash.mode) >= 0 && indexOf(data, hash.mode) < lastIndex(data)) state.mode = { kind: "share", id: hash.mode };
  else if (state.mode.kind === "leader" ? !data.leader : indexOf(data, state.mode.id) < 0) state.mode = { kind: "share", id: data.featured[0] };
  const place = hash.place ?? state.place;
  state.place = data.series[place] ? place : "ww";
  if (indexOf(data, state.rank.id) < 0) state.rank = { ...state.rank, id: data.featured[0], sort: "value", desc: true };
}

function writeHash(state: State) {
  const q = new URLSearchParams();
  q.set("topic", state.topic.id);
  q.set("year", String(state.year));
  q.set("mode", state.mode.kind === "leader" ? "leader" : state.mode.id);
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
    seg.style.background = colorOf(state.data, i);
    bar.append(seg);
  });
  return bar;
}

function shareList(state: State, values: number[], limit: number): HTMLElement {
  const list = h("ul", { class: "share-list" });
  for (const i of ranked(values).slice(0, limit)) {
    if (values[i] < 0.05) continue;
    list.append(h("li", {}, h("span", { class: "dot", style: `--c: ${colorOf(state.data, i)}` }), h("span", {}, categoryName(state, i)), h("b", {}, percent(values[i], state.locale))));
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
    values && state.mode.kind === "share" && state.data.ordinal
      ? h("span", { class: "tip-measure" }, `${measureName(state, indexOf(state.data, state.mode.id))}: `, h("b", {}, percent(valueOf(state.data, values, indexOf(state.data, state.mode.id)), state.locale)))
      : null,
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

/**
 * 項目を選ぶ部品。よく見る項目（featured）はボタン、残りは選択の欄。
 * extra はボタンの後ろに足すもの（地図の「いちばん多いもの」）
 */
function categoryPicker(
  state: State,
  options: { label: string; current: string | null; key: string; onPick: (id: string) => void; extra?: HTMLButtonElement[] },
): HTMLElement {
  const { data, locale } = state;
  const wrap = h("div", { class: "picker" });
  const group = h("div", { class: "segmented", role: "group", "aria-label": options.label });
  for (const i of featuredIndexes(state)) {
    const id = data.categories[i].id;
    const b = h("button", { type: "button", "aria-pressed": String(options.current === id), "data-key": `${options.key}-${id}` }, data.ordinal ? measureName(state, i) : shareLabel(state, i));
    b.addEventListener("click", () => options.onPick(id));
    group.append(b);
  }
  for (const b of options.extra ?? []) group.append(b);
  wrap.append(group);
  const rest = data.categories.map((c, i) => ({ c, i })).filter(({ c, i }) => i < lastIndex(data) && !data.featured.includes(c.id));
  if (rest.length) {
    const select = h("select", { "aria-label": t(locale, "otherItems"), "data-key": `${options.key}-select`, class: rest.some(({ c }) => c.id === options.current) ? "active" : "" });
    select.append(h("option", { value: "" }, t(locale, "otherItems")));
    for (const { c, i } of [...rest].reverse()) {
      const o = h("option", { value: c.id }, measureName(state, i));
      if (c.id === options.current) o.selected = true;
      select.append(o);
    }
    select.addEventListener("change", () => {
      if (select.value) options.onPick(select.value);
    });
    wrap.append(select);
  }
  return wrap;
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

function renderChrome(state: State) {
  const { locale } = state;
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
  const nav = h("nav", { class: "topics", "aria-label": t(locale, "topicsLabel") });
  for (const info of TOPICS) {
    const active = info.id === state.topic.id;
    const a = h("a", { class: `topic${active ? " active" : ""}`, href: `#topic=${info.id}` }, info.nav[locale]);
    if (active) a.setAttribute("aria-current", "page");
    nav.append(a);
  }
  fill(
    document.querySelector("#top")!,
    h("a", { class: "brand", href: "#" }, h("span", { class: "logo", "aria-hidden": "true" }), "sharemap"),
    nav,
    h("div", { class: "top-actions" }, toggle, theme),
  );
  // 選んでいる題目が、横に流れる帯の外に隠れないようにする
  nav.querySelector(".active")?.scrollIntoView({ block: "nearest", inline: "center" });
  document.querySelector("#credit")!.replaceChildren(h("p", {}, t(locale, "credit")), h("p", {}, t(locale, "disclaimer")));
}

function render(state: State) {
  stop();
  const { locale, data, topic } = state;
  document.documentElement.lang = locale;
  document.title = `${topic.title[locale]} — sharemap`;
  renderChrome(state);
  const allYears = years(data);
  const countryCodes = [...state.atlas.countries.keys()].filter((c) => data.series[c]);
  const topicName = topic.title[locale];

  // ---- 見出しと数 ----
  const worldStats = h("div", { class: "stat-world" });
  const hero = h(
    "section",
    { class: "hero" },
    h("p", { class: "eyebrow" }, "sharemap · ", t(locale, "tagline")),
    h("h1", {}, topicName),
    h("p", { class: "lead" }, topic.lead[locale]),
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
    label: t(locale, "mapLabel", { year: state.year, topic: topicName }),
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

  const modesBox = h("div", { class: "modes" });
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
    b.style.left = `${allYears.length === 1 ? 50 : (i / (allYears.length - 1)) * 100}%`;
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
    timer = window.setInterval(
      () => {
        if (state.year >= data.lastYear) {
          stop();
          return;
        }
        state.year += 1;
        writeHash(state);
        refresh();
      },
      reducedMotion() ? 1400 : 1000,
    );
    refresh();
  });
  const timeline = h("div", { class: "timeline" }, play, h("div", { class: "track" }, slider, ticks));
  const readout = h("div", { class: "readout", "aria-live": "polite" });

  const mapCard = h(
    "section",
    { class: "map-card", "aria-label": topicName },
    h("div", { class: "map-toolbar" }, modesBox, h("p", { class: "hint" }, t(locale, "mapHint"))),
    map.element,
    legend,
    timeline,
    readout,
  );

  const detail = h("section", { class: "detail", id: "detail" });
  const continents = h("div", { class: "continents" });
  const rankingBox = h("section", { class: "ranking", id: "ranking" });

  // ---- データについて ----
  const month = partialMonth(data);
  const isStatCounter = topic.id !== INTERNET;
  const about = h(
    "section",
    { class: "about" },
    h("h2", {}, t(locale, "aboutTitle")),
    h(
      "ul",
      {},
      h("li", {}, topic.measure[locale]),
      month !== null ? h("li", {}, t(locale, "about2", { year: data.lastYear, month: monthName(month, locale) })) : null,
      h("li", {}, t(locale, "aboutMonthly")),
      isStatCounter ? h("li", {}, t(locale, "about3")) : null,
      data.ordinal ? h("li", {}, t(locale, "aboutOrdinal")) : isStatCounter ? h("li", {}, t(locale, "aboutOther")) : null,
      topic.users ? h("li", {}, t(locale, "aboutUsers")) : null,
    ),
    h("h3", {}, t(locale, "sources")),
    h(
      "ul",
      { class: "sources" },
      h("li", {}, h("a", { href: topic.source.url, rel: "noopener" }, topic.source.name), ` (${topic.source.license})`),
      h("li", {}, h("a", { href: "https://data.worldbank.org/indicator/SP.POP.TOTL", rel: "noopener" }, "World Bank — Population, total; Individuals using the Internet; country classifications"), " (CC BY 4.0)"),
      h("li", {}, h("a", { href: "https://github.com/iHideck/geojson", rel: "noopener" }, "iHideck/geojson"), " — Made with Natural Earth"),
    ),
    h("p", { class: "muted" }, t(locale, "fetched", { date: data.fetched })),
  );

  const aggregatesTitle = data.aggregates.some((a) => AGGREGATES[a] && a !== "ww") ? t(locale, "continentsTitle") : t(locale, "regionsTitle");
  fill(
    document.querySelector<HTMLElement>("#app")!,
    hero,
    mapCard,
    detail,
    data.aggregates.length > 1
      ? h("section", { class: "continents-box" }, h("div", { class: "section-head" }, h("h2", {}, aggregatesTitle), h("span", {}, t(locale, "continentsHint"))), continents)
      : null,
    rankingBox,
    about,
  );
  document.body.append(tip);

  const pickMode = (mode: Mode) => {
    state.mode = mode;
    writeHash(state);
    refresh();
  };

  // ---- 状態に合わせて、変わる所だけを描き直す ----
  let shownPlace = "";
  let shownYear = 0;
  let shownTable: boolean | null = null;
  function refresh() {
    const { year } = state;
    map.paint((code) => fillOf(state, code));
    map.select(data.series[state.place] && !state.atlas.countries.has(state.place) ? null : state.place);
    map.element.querySelector("svg")?.setAttribute("aria-label", t(locale, "mapLabel", { year, topic: topicName }));

    const leader = h("button", { type: "button", "aria-pressed": String(state.mode.kind === "leader"), "data-key": "mode-leader" }, t(locale, "leader"));
    leader.addEventListener("click", () => pickMode({ kind: "leader" }));
    const focusKey = (document.activeElement as HTMLElement | null)?.dataset?.key;
    fill(
      modesBox,
      categoryPicker(state, {
        label: t(locale, "modeLabel"),
        current: state.mode.kind === "share" ? state.mode.id : null,
        key: "mode",
        onPick: (id) => pickMode({ kind: "share", id }),
        extra: data.leader ? [leader] : [],
      }),
    );
    if (focusKey?.startsWith("mode")) modesBox.querySelector<HTMLElement>(`[data-key="${focusKey}"]`)?.focus({ preventScroll: true });

    slider.value = String(year);
    slider.setAttribute("aria-valuetext", yearTitle(state, year));
    [...ticks.children].forEach((b, i) => b.classList.toggle("active", allYears[i] === year));
    play.textContent = timer ? "❚❚" : "▶";
    play.setAttribute("aria-label", t(locale, timer ? "pause" : "play"));
    play.title = t(locale, timer ? "pause" : "play");
    fill(
      bigYear,
      h("b", {}, String(year)),
      year === data.lastYear && month !== null ? h("span", {}, t(locale, "partial", { month: monthName(month, locale) })) : null,
    );

    // 世界の数
    const world = sharesAt(data, "ww", year);
    fill(
      worldStats,
      h("span", { class: "stat-caption" }, t(locale, "worldIn", { year })),
      h(
        "div",
        { class: "stat-pair" },
        ...featuredIndexes(state).map((i) =>
          h(
            "div",
            { class: "stat" },
            h("b", {}, percent(world ? valueOf(data, world, i) : null, locale, 0)),
            h("span", {}, h("i", { class: "dot", style: `--c: ${colorOf(data, i)}` }), measureName(state, i)),
          ),
        ),
      ),
    );

    renderLegend(state, legend);
    renderReadout(state, readout);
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

const scrollToDetail = () => document.querySelector("#detail")?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });

function renderLegend(state: State, legend: HTMLElement) {
  const { locale, data } = state;
  if (state.mode.kind === "leader") {
    const [f0, f1] = featuredIndexes(state);
    fill(
      legend,
      h(
        "ul",
        { class: "swatches" },
        f0 !== undefined ? h("li", { style: "--c: var(--lead-1)" }, categoryName(state, f0)) : null,
        f1 !== undefined ? h("li", { style: "--c: var(--lead-2)" }, categoryName(state, f1)) : null,
        h("li", { style: "--c: var(--lead-older)" }, t(locale, "otherLeaders")),
        h("li", { class: "empty-swatch" }, t(locale, "noData")),
      ),
      h("span", { class: "muted" }, t(locale, "darker")),
    );
    return;
  }
  const index = indexOf(data, state.mode.id);
  const seq = index === featuredIndexes(state)[1] ? 2 : 1;
  fill(
    legend,
    h(
      "div",
      { class: "ramp" },
      h("span", { class: "ramp-title" }, data.ordinal ? measureName(state, index) : shareLabel(state, index)),
      h("span", { class: "ramp-bar", style: `--c: var(--seq-${seq})` }),
      h("span", { class: "ramp-ticks" }, ...[0, 25, 50, 75, 100].map((v) => h("span", {}, `${v}%`))),
    ),
    h("ul", { class: "swatches" }, h("li", { class: "empty-swatch" }, t(locale, "noData"))),
  );
}

function renderReadout(state: State, readout: HTMLElement) {
  const { locale } = state;
  const values = sharesAt(state.data, state.place, state.year);
  const more = h("button", { type: "button", class: "link" }, `${t(locale, "detailTitle", { place: placeName(state, state.place) })} ↓`);
  more.addEventListener("click", scrollToDetail);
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
  // 一度も出てこない項目は、凡例と表に出さない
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
      label: t(locale, "chartLabel", { place: name, topic: state.topic.title[locale] }),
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

  fill(
    box,
    h("div", { class: "section-head" }, h("div", {}, h("h2", {}, `${flag(state.place)} ${t(locale, "detailTitle", { place: name })}`.trim()), meta), actions),
    body,
    legend,
    h("p", { class: "hint" }, t(locale, "detailHint")),
  );
}

function renderContinents(state: State, box: HTMLElement, refresh: () => void) {
  const { locale, data } = state;
  const series = seriesOf(state);
  const featured = featuredIndexes(state);
  box.replaceChildren(
    ...data.aggregates.map((code) => {
      const card = h("div", { class: `continent${state.place === code ? " selected" : ""}` });
      const button = h("button", { type: "button", class: "continent-name", "aria-pressed": String(state.place === code) }, placeName(state, code));
      const values = sharesAt(data, code, state.year);
      button.addEventListener("click", () => {
        state.place = code;
        writeHash(state);
        refresh();
        scrollToDetail();
      });
      const summary = values ? featured.map((i) => `${measureName(state, i)} ${percent(valueOf(data, values, i), locale, 0)}`).join(" · ") : "";
      card.append(
        h("div", { class: "continent-head" }, button, summary ? h("span", { class: "muted" }, summary) : null),
        stackChart({
          label: t(locale, "chartLabel", { place: placeName(state, code), topic: state.topic.title[locale] }),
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
  const index = indexOf(data, rank.id);
  const value = (values: number[]) => valueOf(data, values, index);
  const featured = featuredIndexes(state);
  // 比べる列: 並べている項目と別の、よく見る項目
  const other = featured.find((i) => i !== index);
  const hasUsers = Boolean(state.topic.users);
  const codes = [...state.atlas.countries.keys()].filter((c) => data.series[c]);
  const rows = ranking(data, state.countries, codes, { year: state.year, value, span: SPAN, region: rank.region, minPopulation: rank.big ? BIG : 0 }).map((r) => ({
    ...r,
    users: hasUsers ? usersOf(state, r.code, state.year, r.value) : null,
  }));
  const keyOf = (r: Row & { users: number | null }) =>
    rank.sort === "value" ? r.value : rank.sort === "change" ? (r.change ?? -Infinity) : rank.sort === "users" ? (r.users ?? -Infinity) : (r.population ?? -Infinity);
  rows.sort((a, b) => (rank.desc ? keyOf(b) - keyOf(a) : keyOf(a) - keyOf(b)) || b.value - a.value);
  const shown = rank.expanded ? rows : rows.slice(0, TOP);
  const update = (patch: Partial<State["rank"]>) => {
    state.rank = { ...state.rank, ...patch };
    refresh();
  };

  const by = categoryPicker(state, { label: t(locale, "sortBy"), current: rank.id, key: "rank", onPick: (id) => update({ id, sort: "value", desc: true }) });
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

  const sortHeader = (text: string, sort: SortKey, cls = "num") => {
    const active = rank.sort === sort;
    const b = h("button", { type: "button", class: `sort${active ? " active" : ""}`, "data-key": `sort-${sort}` }, text, active ? (rank.desc ? " ↓" : " ↑") : "");
    b.addEventListener("click", () => update({ sort, desc: active ? !rank.desc : true }));
    return h("th", { scope: "col", "aria-sort": active ? (rank.desc ? "descending" : "ascending") : "none", class: cls }, b);
  };
  const color = data.ordinal ? "var(--ord-new)" : colorOf(data, index);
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
        sortHeader(measureName(state, index), "value"),
        other !== undefined ? h("th", { scope: "col", class: "num other-col" }, measureName(state, other)) : null,
        sortHeader(t(locale, "change", { n: SPAN }), "change"),
        h("th", { scope: "col", class: "trend" }, t(locale, "trend", { from: data.firstYear, to: data.lastYear })),
        hasUsers ? sortHeader(t(locale, "users"), "users", "num users-col") : null,
        sortHeader(t(locale, "population"), "population", "num pop"),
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
          scrollToDetail();
        });
        const trend = years(data).map((y) => {
          const v = sharesAt(data, r.code, y);
          return v ? value(v) : null;
        });
        fill(
          tr,
          h("td", { class: "num muted" }, String(i + 1)),
          h("td", { class: "name" }, name),
          h("td", { class: "num value" }, h("span", { class: "bar", style: `--w: ${r.value}%; --c: ${color}` }), h("b", {}, percent(r.value, locale))),
          other !== undefined ? h("td", { class: "num other-col muted" }, percent(valueOf(data, r.values, other), locale)) : null,
          h("td", { class: `num change ${r.change === null ? "" : r.change > 0.05 ? "up" : r.change < -0.05 ? "down" : ""}` }, signed(r.change, locale)),
          h("td", { class: "trend" }, sparkline(trend, color, yearIndex)),
          hasUsers ? h("td", { class: "num users-col" }, compactPopulation(r.users === null ? null : Math.round(r.users), locale)) : null,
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

  fill(
    box,
    h("div", { class: "section-head" }, h("h2", {}, t(locale, "rankingTitle")), h("span", { class: "muted" }, yearTitle(state, state.year))),
    h("p", { class: "lead small" }, t(locale, hasUsers ? "rankingLeadUsers" : "rankingLead", { year: state.year })),
    h("div", { class: "rank-controls" }, by, region, h("label", { class: "check" }, big, t(locale, "bigOnly"))),
    rows.length ? h("div", { class: "table-wrap" }, table) : h("p", { class: "empty" }, t(locale, "noRows")),
    footer,
  );
  if (focus) box.querySelector<HTMLElement>(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
}

/** URL の題目に合わせて読み込み、描き直す。題目が同じなら、変わる所だけを描き直す */
async function follow(state: State) {
  const hash = parseHash();
  if (hash.topic !== state.topic.id) {
    stop();
    const info = topicInfo(hash.topic);
    state.data = await loadWithDeps(state, info);
    state.topic = info;
    applyHash(state, hash);
    writeHash(state);
    render(state);
    window.scrollTo({ top: 0 });
    return;
  }
  applyHash(state, hash);
  view?.refresh();
}

async function main() {
  const saved = storage("sharemap.theme");
  if (saved === "light" || saved === "dark") document.documentElement.dataset.theme = saved;
  const savedLocale = storage("sharemap.locale");
  const locale: Locale = savedLocale === "ja" || savedLocale === "en" ? savedLocale : navigator.language.startsWith("en") ? "en" : "ja";

  const hash = parseHash();
  const topic = topicInfo(hash.topic);
  const loaded = new Map<string, TopicData>();
  const [data, countries, topology] = await Promise.all([
    loadWithDeps({ loaded }, topic),
    json<Countries>("data/countries.json"),
    json<Topology>("geojson/world/countries/50m.topojson"),
  ]);
  const state: State = {
    locale,
    topic,
    data,
    loaded,
    countries,
    atlas: atlasFromTopology(topology),
    year: data.lastYear,
    mode: { kind: "share", id: data.featured[0] },
    place: "ww",
    rank: { id: data.featured[0], region: null, big: true, sort: "value", desc: true, expanded: false },
    showTable: false,
  };
  applyHash(state, hash);
  window.addEventListener("hashchange", () => {
    follow(state).catch(showError);
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => render(state));
  render(state);
}

function showError(error: unknown) {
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
}

main().catch(showError);
