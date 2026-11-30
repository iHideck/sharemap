import { geoArea } from "d3-geo";
import type { Polygon } from "geojson";
import { describe, expect, it } from "vitest";
import { rewind } from "./geo";

// RFC 7946 の向き（外周は反時計回り）の 1 度四方
const square: Polygon = {
  type: "Polygon",
  coordinates: [
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [0, 0],
    ],
  ],
};

describe("rewind", () => {
  it("外周を d3-geo の向きにして、小さい面にする", () => {
    expect(geoArea(square)).toBeGreaterThan(2 * Math.PI);
    const fixed = rewind(square);
    expect(geoArea(fixed)).toBeLessThan(0.001);
    expect(rewind(fixed)).toEqual(fixed);
  });
});
