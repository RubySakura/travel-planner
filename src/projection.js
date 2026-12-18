// GCJ-02 longitude/latitude to the atlas tile pixel space at zoom 16.
export default ([x, y]) => [
  Math.round((((x + 180) / 360) * 65536 - 54101) * 256),
  Math.round(
    ((1 - Math.asinh(Math.tan((y * Math.PI) / 180)) / Math.PI) * 32768 -
      25013) *
      256,
  ),
];
