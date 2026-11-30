// 国境のデータ（iHideck/geojson の world/countries）を読み、世界地図の投影を作る
import { geoArea, geoEqualEarth, type GeoProjection } from "d3-geo";
import type { Feature, FeatureCollection, Geometry, MultiPolygon, Polygon, Position } from "geojson";
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";

export interface Place {
  code: string;
  nameJa: string;
  nameEn: string;
  feature: Feature<Geometry>;
}

export interface Atlas {
  /** 国（ISO 3166-1 alpha-2） */
  countries: Map<string, Place>;
  /** コードの無い所も含めた全ての国の形。地図の下地に使う */
  land: Feature<Geometry>[];
}

interface CountryProperties {
  iso_a2: string | null;
  name_ja: string;
  name_en: string;
}

// ISO 3166-1 にコードが無いため、iHideck/geojson が iso_a2 を空にしている国。StatCounter は XK を使う
const CODES_BY_NAME: Record<string, string> = { Kosovo: "XK" };

/**
 * d3-geo は、面の外周を時計回り（RFC 7946 と逆）で読む。向きが逆だと、地球からその面を除いた残りを塗ってしまうので、
 * 半球より広くなる輪を裏返す。
 */
export function rewind<G extends Geometry>(geometry: G): G {
  const fixPolygon = (rings: Position[][]): Position[][] =>
    rings.map((ring, i) => {
      const tooBig = geoArea({ type: "Polygon", coordinates: [ring] }) > 2 * Math.PI;
      return (i === 0) === tooBig ? [...ring].reverse() : ring;
    });
  if (geometry.type === "Polygon") {
    return { ...geometry, coordinates: fixPolygon((geometry as Polygon).coordinates) };
  }
  if (geometry.type === "MultiPolygon") {
    return { ...geometry, coordinates: (geometry as MultiPolygon).coordinates.map(fixPolygon) };
  }
  return geometry;
}

export function atlasFromTopology(topology: Topology): Atlas {
  const name = Object.keys(topology.objects)[0];
  const collection = feature(topology, topology.objects[name]) as unknown as FeatureCollection<Geometry, CountryProperties>;
  const countries = new Map<string, Place>();
  const land: Feature<Geometry>[] = [];
  for (const f of collection.features) {
    if (!f.geometry) continue;
    const fixed = { ...f, geometry: rewind(f.geometry) };
    land.push(fixed);
    const code = f.properties.iso_a2 || CODES_BY_NAME[f.properties.name_en];
    if (code && !countries.has(code)) {
      countries.set(code, { code, nameJa: f.properties.name_ja, nameEn: f.properties.name_en, feature: fixed });
    }
  }
  return { countries, land };
}

export function worldProjection(width: number, height: number): GeoProjection {
  return geoEqualEarth()
    .rotate([-10, 0])
    .fitExtent(
      [
        [1, 1],
        [width - 1, height - 1],
      ],
      { type: "Sphere" },
    );
}
