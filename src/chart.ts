// 年ごとのシェアのグラフ。積み上げた面（合計 100%）と、1 本の折れ線の小さな図
const SVG_NS = "http://www.w3.org/2000/svg";

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

export interface Series {
  name: string;
  /** CSS の色 */
  color: string;
}

export interface StackOptions {
  label: string;
  years: number[];
  /** 年ごとの、項目ごとの値（%）。値の無い年は null */
  rows: (number[] | null)[];
  series: Series[];
  /** 目印の線を引く年 */
  marked: number;
  /** 小さく描く（軸の字を減らす） */
  compact?: boolean;
  /** 年の見出し（"2026（11 月まで）" など） */
  yearTitle: (year: number) => string;
  format: (value: number) => string;
  noData: string;
  /** グラフの上で年を押したとき */
  onYear?: (year: number) => void;
}

/** 積み上げた面のグラフ。幅に合わせて描き直す */
export function stackChart(options: StackOptions): HTMLDivElement {
  const wrap = document.createElement("div");
  wrap.className = `stack-chart${options.compact ? " compact" : ""}`;
  const tip = document.createElement("div");
  tip.className = "chart-tip";
  tip.hidden = true;
  let width = 0;
  const draw = () => {
    const style = getComputedStyle(wrap);
    const w = Math.floor(wrap.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight));
    if (!w || w === width) return;
    width = w;
    wrap.querySelector("svg")?.remove();
    wrap.prepend(render(options, w, tip));
  };
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(draw).observe(wrap);
  wrap.append(tip);
  requestAnimationFrame(draw);
  return wrap;
}

function render(options: StackOptions, width: number, tip: HTMLDivElement): SVGSVGElement {
  const { years, rows, series, compact } = options;
  const height = compact ? 132 : Math.max(220, Math.min(340, width * 0.42));
  const pad = compact ? { l: 4, r: 4, t: 6, b: 20 } : { l: 40, r: 12, t: 12, b: 28 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const x = (i: number) => pad.l + (years.length === 1 ? iw / 2 : (iw * i) / (years.length - 1));
  const y = (v: number) => pad.t + ih * (1 - v / 100);

  const svg = el("svg", { width, height, viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": options.label, class: "stack-svg" });

  // 目盛り（0・50・100%）
  const grid = el("g", { class: "grid" });
  for (const v of compact ? [50] : [0, 25, 50, 75, 100]) {
    grid.append(el("line", { x1: pad.l, x2: width - pad.r, y1: y(v), y2: y(v) }));
    if (!compact) {
      const t = el("text", { x: pad.l - 8, y: y(v) + 4, "text-anchor": "end" });
      t.textContent = `${v}%`;
      grid.append(t);
    }
  }
  svg.append(grid);

  // 値のある年が続く所ごとに、面を描く
  const runs: number[][] = [];
  rows.forEach((row, i) => {
    if (!row) return;
    const last = runs.at(-1);
    if (last && last.at(-1) === i - 1) last.push(i);
    else runs.push([i]);
  });
  const areas = el("g", { class: "areas" });
  for (const run of runs) {
    const base = run.map(() => 0);
    series.forEach((s, k) => {
      const top = run.map((i, j) => base[j] + (rows[i]?.[k] ?? 0));
      if (top.every((v, j) => v - base[j] < 0.05)) {
        run.forEach((_, j) => (base[j] = top[j]));
        return;
      }
      const upper = run.map((i, j) => `${x(i).toFixed(1)},${y(Math.min(100, top[j])).toFixed(1)}`);
      const lower = run.map((i, j) => `${x(i).toFixed(1)},${y(Math.min(100, base[j])).toFixed(1)}`).reverse();
      const d = run.length === 1 ? null : `M${upper.join("L")}L${lower.join("L")}Z`;
      if (d) areas.append(el("path", { d, fill: s.color, class: "area" }));
      run.forEach((_, j) => (base[j] = top[j]));
    });
  }
  svg.append(areas);

  // 年の目盛り
  const axis = el("g", { class: "axis" });
  const step = width < 480 ? 4 : 2;
  const lastIndex = years.length - 1;
  years.forEach((year, i) => {
    const last = i === lastIndex;
    // 最後の年は必ず出し、それに近すぎる目盛りは出さない
    const visible = compact ? i === 0 || last : last || (i % step === 0 && lastIndex - i >= step / 2);
    if (!visible) return;
    const anchor = compact ? (last ? "end" : "start") : "middle";
    const t = el("text", { x: x(i), y: height - 6, "text-anchor": anchor });
    t.textContent = String(year);
    axis.append(t);
  });
  svg.append(axis);

  // 選んでいる年の線
  const markedIndex = years.indexOf(options.marked);
  if (markedIndex >= 0) {
    svg.append(el("line", { x1: x(markedIndex), x2: x(markedIndex), y1: pad.t - 4, y2: pad.t + ih, class: "marked" }));
  }

  // 重ねて、なぞると年ごとの値を出す
  const cross = el("line", { y1: pad.t, y2: pad.t + ih, class: "cross" });
  cross.style.display = "none";
  svg.append(cross);
  const hit = el("rect", { x: pad.l - 6, y: 0, width: iw + 12, height, class: "hit" });
  svg.append(hit);

  const indexAt = (clientX: number) => {
    const rect = svg.getBoundingClientRect();
    const px = clientX - rect.left;
    return Math.max(0, Math.min(years.length - 1, Math.round(((px - pad.l) / iw) * (years.length - 1))));
  };
  const show = (i: number) => {
    cross.style.display = "";
    cross.setAttribute("x1", String(x(i)));
    cross.setAttribute("x2", String(x(i)));
    const row = rows[i];
    tip.replaceChildren();
    const head = document.createElement("strong");
    head.textContent = options.yearTitle(years[i]);
    tip.append(head);
    if (!row) {
      const p = document.createElement("p");
      p.textContent = options.noData;
      tip.append(p);
    } else {
      const list = document.createElement("ul");
      series
        .map((s, k) => ({ s, v: row[k] }))
        .filter((e) => e.v >= 0.05)
        .sort((a, b) => b.v - a.v)
        .forEach(({ s, v }) => {
          const li = document.createElement("li");
          li.style.setProperty("--c", s.color);
          const name = document.createElement("span");
          name.textContent = s.name;
          const value = document.createElement("b");
          value.textContent = options.format(v);
          li.append(name, value);
          list.append(li);
        });
      tip.append(list);
    }
    tip.hidden = false;
    const left = x(i);
    tip.style.left = `${left + svg.getBoundingClientRect().left - tip.offsetParent!.getBoundingClientRect().left}px`;
    tip.classList.toggle("flip", left > width * 0.6);
  };
  const hide = () => {
    cross.style.display = "none";
    tip.hidden = true;
  };
  hit.addEventListener("pointermove", (e) => show(indexAt(e.clientX)));
  hit.addEventListener("pointerdown", (e) => show(indexAt(e.clientX)));
  hit.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "touch") hide();
  });
  if (options.onYear) {
    hit.addEventListener("click", (e) => options.onYear?.(years[indexAt(e.clientX)]));
    hit.style.cursor = "pointer";
  }
  return svg;
}

/** 1 本の折れ線の小さな図（ランキングの列）。0〜100% の目盛りで、最後の年に点を打つ */
export function sparkline(values: (number | null)[], color: string, marked: number): SVGSVGElement {
  const w = 96;
  const h = 26;
  const svg = el("svg", { width: w, height: h, viewBox: `0 0 ${w} ${h}`, class: "spark", "aria-hidden": "true" });
  const x = (i: number) => 2 + ((w - 4) * i) / Math.max(1, values.length - 1);
  const y = (v: number) => 2 + (h - 4) * (1 - v / 100);
  svg.append(el("line", { x1: 2, x2: w - 2, y1: y(50), y2: y(50), class: "spark-mid" }));
  let d = "";
  values.forEach((v, i) => {
    if (v === null) return;
    d += `${d && values[i - 1] !== null ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
  });
  if (d) svg.append(el("path", { d, stroke: color, class: "spark-line" }));
  const v = values[marked];
  if (v !== null && v !== undefined) svg.append(el("circle", { cx: x(marked), cy: y(v), r: 2.5, fill: color }));
  return svg;
}
