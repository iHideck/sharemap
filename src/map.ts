// 世界地図。国ごとに塗り、年や塗り方を変えるときは、描き直さずに塗りだけを変える
import { geoGraticule10, geoPath, type GeoProjection } from "d3-geo";
import { anchorOf, placeLabels, type LabelAnchor, type Rect } from "./countryLabels";
import { worldProjection, type Atlas } from "./geo";

const SVG_NS = "http://www.w3.org/2000/svg";
const WIDTH = 960;
const HEIGHT = 470;
/** 国名の字の大きさ（画面の px） */
const LABEL_PX = 11;
const MAX_ZOOM = 10;
/** 塗っても見えないほど小さい国（画面の面積が、この px² より小さい）には、丸い印を付ける */
const SMALL_AREA = 3;

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

/** 国の塗り。fill は CSS の色、null はデータの無い国 */
export type Fill = string | null;

export interface WorldMapOptions {
  label: string;
  countryName: (code: string) => string;
  onHover: (code: string | null, event: PointerEvent | FocusEvent) => void;
  onSelect: (code: string) => void;
  zoomIn: string;
  zoomOut: string;
  zoomReset: string;
}

export interface WorldMap {
  element: HTMLDivElement;
  /** 国ごとの塗りを変える */
  paint: (fill: (code: string) => Fill) => void;
  select: (code: string | null) => void;
  /** 国名の言語を変える */
  relabel: (countryName: (code: string) => string) => void;
}

export function worldMap(atlas: Atlas, options: WorldMapOptions): WorldMap {
  const frame = document.createElement("div");
  frame.className = "map-frame";
  const svg = el("svg", { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, role: "img", "aria-label": options.label, class: "world-map" });
  frame.append(svg);
  const projection = worldProjection(WIDTH, HEIGHT);
  const path = geoPath(projection);

  // データの無い国の斜線
  const pattern = el("pattern", { id: "no-data", width: 4, height: 4, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" });
  pattern.append(el("rect", { width: 4, height: 4, class: "no-data-bg" }), el("line", { x1: 0, y1: 0, x2: 0, y2: 4, class: "no-data-line" }));
  const defs = el("defs");
  defs.append(pattern);
  svg.append(defs);
  svg.append(el("path", { d: path({ type: "Sphere" }) ?? "", class: "sphere" }));
  svg.append(el("path", { d: path(geoGraticule10()) ?? "", class: "graticule" }));

  const land = el("g", { class: "land" });
  for (const f of atlas.land) {
    const props = f.properties as { iso_a2?: string | null } | null;
    if (props?.iso_a2 && props.iso_a2 !== "AQ" && atlas.countries.has(props.iso_a2)) continue;
    const d = path(f);
    if (d) land.append(el("path", { d, class: "country base" }));
  }
  const shapes = new Map<string, SVGPathElement>();
  const marks = new Map<string, SVGCircleElement>();
  const markLayer = el("g", { class: "marks" });
  for (const [code, place] of atlas.countries) {
    if (code === "AQ") continue;
    const d = path(place.feature);
    if (!d) continue;
    const p = el("path", { d, class: "country", tabindex: "0", "data-code": code });
    shapes.set(code, p);
    land.append(p);
    if (path.area(place.feature) < SMALL_AREA) {
      const [x, y] = path.centroid(place.feature);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        const c = el("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: 2, class: "mark", "data-code": code });
        marks.set(code, c);
        markLayer.append(c);
      }
    }
  }
  svg.append(land, markLayer);

  let countryName = options.countryName;
  const labels = labelLayer(svg, () => anchorsFor(projection, atlas, countryName));
  svg.append(labels.group);

  const codeOf = (target: EventTarget | null) => (target instanceof SVGElement ? (target.dataset.code ?? null) : null);
  let hovered: string | null = null;
  const hover = (code: string | null, e: PointerEvent | FocusEvent) => {
    if (code === hovered && e.type !== "pointermove") return;
    if (hovered) shapes.get(hovered)?.classList.remove("hover");
    hovered = code;
    if (code) shapes.get(code)?.classList.add("hover");
    options.onHover(code, e);
  };
  svg.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    hover(codeOf(e.target), e);
  });
  svg.addEventListener("pointerleave", (e) => hover(null, e));
  svg.addEventListener("focusin", (e) => hover(codeOf(e.target), e));
  svg.addEventListener("focusout", (e) => hover(null, e));
  svg.addEventListener("keydown", (e) => {
    const code = codeOf(e.target);
    if (code && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      options.onSelect(code);
    }
  });

  const zoom = zoomControls(svg, frame, labels, options, (code) => options.onSelect(code), () => [...marks.values()]);
  frame.append(zoom);

  return {
    element: frame,
    paint(fill) {
      for (const [code, p] of shapes) {
        const color = fill(code);
        p.classList.toggle("empty", color === null);
        if (color) p.style.setProperty("--fill", color);
        else p.style.removeProperty("--fill");
        const m = marks.get(code);
        if (m) {
          m.classList.toggle("empty", color === null);
          if (color) m.style.setProperty("--fill", color);
        }
        const name = countryName(code);
        p.setAttribute("aria-label", name);
      }
    },
    select(code) {
      for (const [c, p] of shapes) p.classList.toggle("selected", c === code);
      for (const [c, m] of marks) m.classList.toggle("selected", c === code);
      // 選んだ国の輪郭を、ほかの国の上に出す
      const p = code ? shapes.get(code) : null;
      if (p) land.append(p);
    },
    relabel(next) {
      countryName = next;
      labels.rebuild();
    },
  };
}

function anchorsFor(projection: GeoProjection, atlas: Atlas, name: (code: string) => string): LabelAnchor[] {
  const out: LabelAnchor[] = [];
  for (const [code, place] of atlas.countries) {
    if (code === "AQ") continue;
    const a = anchorOf(projection, code, name(code), place.feature);
    if (a) out.push(a);
  }
  return out;
}

interface LabelLayer {
  group: SVGGElement;
  /** 見えている範囲（地図の座標）に合わせて、出す国名を選び直す */
  relayout: (view: Rect) => void;
  /** 国名を作り直す（言語を変えたとき） */
  rebuild: () => void;
}

/** 国名の層。字の大きさが画面の上で変わらないよう、地図の大きさと拡大の度合いから字の大きさを決める */
function labelLayer(svg: SVGSVGElement, anchorsOf: () => LabelAnchor[]): LabelLayer {
  const group = el("g", { class: "country-labels", "aria-hidden": "true" });
  let anchors = anchorsOf();
  let view: Rect = { x: 0, y: 0, w: WIDTH, h: HEIGHT };
  const relayout = (next: Rect) => {
    view = next;
    const width = svg.clientWidth;
    if (!width) return;
    const size = (LABEL_PX * view.w) / width;
    group.setAttribute("font-size", size.toFixed(3));
    group.setAttribute("stroke-width", (size * 0.32).toFixed(3));
    group.replaceChildren(
      ...placeLabels(anchors, size, view).map((a) => {
        const text = el("text", { x: a.x.toFixed(1), y: a.y.toFixed(1) });
        text.textContent = a.text;
        return text;
      }),
    );
  };
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => relayout(view)).observe(svg);
  return {
    group,
    relayout,
    rebuild() {
      anchors = anchorsOf();
      relayout(view);
    },
  };
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** ホイール・ピンチで拡大縮小し、ドラッグで動かす。viewBox を変えるので、描き直さない。ドラッグしなかった押し方は、国を選ぶ */
function zoomControls(
  svg: SVGSVGElement,
  frame: HTMLDivElement,
  labels: LabelLayer,
  options: WorldMapOptions,
  onTap: (code: string) => void,
  marks: () => SVGCircleElement[],
): HTMLDivElement {
  const initial: Box = { x: 0, y: 0, w: WIDTH, h: HEIGHT };
  let box = { ...initial };
  let raf = 0;

  const apply = () => {
    raf = 0;
    svg.setAttribute("viewBox", `${box.x} ${box.y} ${box.w} ${box.h}`);
    const k = box.w / WIDTH;
    for (const m of marks()) m.setAttribute("r", (2 * Math.max(k, 0.35)).toFixed(3));
    svg.style.setProperty("--k", k.toFixed(4));
    frame.classList.toggle("zoomed", box.w < WIDTH - 0.5);
    labels.relayout(box);
  };
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(apply);
  };
  const toMap = (clientX: number, clientY: number): [number, number] => {
    const rect = svg.getBoundingClientRect();
    return [box.x + ((clientX - rect.left) / rect.width) * box.w, box.y + ((clientY - rect.top) / rect.height) * box.h];
  };
  const clamp = () => {
    box.w = Math.min(box.w, WIDTH);
    box.h = Math.min(box.h, HEIGHT);
    box.x = Math.min(Math.max(box.x, 0), WIDTH - box.w);
    box.y = Math.min(Math.max(box.y, 0), HEIGHT - box.h);
  };
  const zoomAt = (factor: number, px: number, py: number) => {
    const zoom = WIDTH / box.w;
    const next = Math.min(MAX_ZOOM, Math.max(1, zoom * factor));
    const k = zoom / next;
    box = { x: px - (px - box.x) * k, y: py - (py - box.y) * k, w: box.w * k, h: box.h * k };
    clamp();
    schedule();
  };
  const zoomCenter = (factor: number) => zoomAt(factor, box.x + box.w / 2, box.y + box.h / 2);

  svg.addEventListener(
    "wheel",
    (e) => {
      // 拡大していないときは、ページのスクロールを邪魔しないよう、Ctrl（トラックパッドのピンチ）だけで拡大する
      if (box.w >= WIDTH && !e.ctrlKey) return;
      e.preventDefault();
      const [px, py] = toMap(e.clientX, e.clientY);
      zoomAt(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : e.ctrlKey ? 0.01 : 0.002)), px, py);
    },
    { passive: false },
  );
  svg.addEventListener("dblclick", (e) => {
    const [px, py] = toMap(e.clientX, e.clientY);
    zoomAt(e.shiftKey ? 0.5 : 2, px, py);
  });

  const pointers = new Map<number, { x: number; y: number }>();
  let pinch: { dist: number; mid: { x: number; y: number } } | null = null;
  let start: { x: number; y: number; code: string | null } | null = null;
  let moved = false;
  const pinchOf = () => {
    const [a, b] = [...pointers.values()];
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  };
  svg.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pinch = pointers.size === 2 ? pinchOf() : null;
    if (pointers.size === 1) {
      start = { x: e.clientX, y: e.clientY, code: (e.target as SVGElement).dataset?.code ?? null };
      moved = false;
    } else {
      moved = true;
    }
  });
  svg.addEventListener("pointermove", (e) => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) {
      if (!moved) svg.setPointerCapture(e.pointerId);
      moved = true;
    }
    if (!moved) return;
    const rect = svg.getBoundingClientRect();
    if (pointers.size === 1) {
      // 拡大していないときは、指 1 本の動きをページのスクロールに任せる
      if (box.w >= WIDTH) return;
      box.x -= ((e.clientX - last.x) / rect.width) * box.w;
      box.y -= ((e.clientY - last.y) / rect.height) * box.h;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      svg.classList.add("dragging");
      clamp();
      schedule();
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && pinch) {
      const now = pinchOf();
      box.x -= ((now.mid.x - pinch.mid.x) / rect.width) * box.w;
      box.y -= ((now.mid.y - pinch.mid.y) / rect.height) * box.h;
      const [px, py] = toMap(now.mid.x, now.mid.y);
      if (pinch.dist > 0) zoomAt(now.dist / pinch.dist, px, py);
      pinch = now;
    }
  });
  const release = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    pinch = pointers.size === 2 ? pinchOf() : null;
    if (pointers.size === 0) {
      svg.classList.remove("dragging");
      if (e.type === "pointerup" && !moved && start?.code) onTap(start.code);
      start = null;
    }
  };
  svg.addEventListener("pointerup", release);
  svg.addEventListener("pointercancel", release);

  const button = (text: string, label: string, onClick: () => void) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.setAttribute("aria-label", label);
    b.title = label;
    b.addEventListener("click", onClick);
    return b;
  };
  const controls = document.createElement("div");
  controls.className = "zoom-controls";
  controls.append(
    button("+", options.zoomIn, () => zoomCenter(1.6)),
    button("−", options.zoomOut, () => zoomCenter(1 / 1.6)),
    button("⟲", options.zoomReset, () => {
      box = { ...initial };
      schedule();
    }),
  );
  return controls;
}
