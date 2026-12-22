// Keep the original pixel origin so the routes and pins stay fixed as tiles are added.
const originX = 54101,
  originY = 25013,
  tileX = 54096,
  tileY = 25009,
  tileSize = 256;

export const atlas = {
  tileX,
  tileY,
  tileSize,
  left: (tileX - originX) * tileSize,
  top: (tileY - originY) * tileSize,
  width: 18 * tileSize,
  height: 16 * tileSize,
};

// GCJ-02 longitude/latitude to atlas pixels at zoom 16.
export default ([x, y]) => [
  Math.round((((x + 180) / 360) * 65536 - originX) * tileSize),
  Math.round(
    ((1 - Math.asinh(Math.tan((y * Math.PI) / 180)) / Math.PI) * 32768 -
      originY) *
      tileSize,
  ),
];
