// Ukuran grid UTM dan ukuran di elipsoid WGS 84. Dipakai proses GDAL dan jendela peta.
(function (akar) {
  const a = 6378137, f = 1 / 298.257223563, e2 = f * (2 - f), k0 = 0.9996;
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  // Faktor skala UTM pada titik (E, N): panjang grid dibagi panjang elipsoid.
  function skala(E, N, selatan) {
    const M = (selatan ? N - 1e7 : N) / k0;
    const mu = M / (a * (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 ** 3 / 256));
    const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu);
    const w = 1 - e2 * Math.sin(p) ** 2, R2 = a * a * (1 - e2) / (w * w);
    const q = ((E - 500000) / k0) ** 2 / R2;
    return k0 * (1 + q / 2 + q * q / 24);
  }
  function garis(k, selatan) {
    let grid = 0, elip = 0;
    for (let i = 1; i < k.length; i++) {
      const [x1, y1] = k[i - 1], [x2, y2] = k[i], d = Math.hypot(x2 - x1, y2 - y1);
      if (!d) continue;
      const n = Math.max(1, Math.ceil(d / 20000));
      let s = 0;
      for (let j = 0; j < n; j++) {
        const t = u => 1 / skala(x1 + (x2 - x1) * (j + u) / n, y1 + (y2 - y1) * (j + u) / n, selatan);
        s += (t(0) + 4 * t(0.5) + t(1)) / 6 / n;
      }
      grid += d; elip += d * s;
    }
    return { grid, elip };
  }
  function cincin(k, selatan) {
    const [ox, oy] = k[0]; let grid = 0, elip = 0;
    const g = (x, y) => 1 / skala(x, y, selatan) ** 2;
    for (let i = 1; i < k.length - 1; i++) {
      const [x1, y1] = k[i], [x2, y2] = k[i + 1];
      const L = ((x1 - ox) * (y2 - oy) - (x2 - ox) * (y1 - oy)) / 2;
      grid += L;
      elip += L * (g((ox + x1) / 2, (oy + y1) / 2) + g((x1 + x2) / 2, (y1 + y2) / 2) + g((x2 + ox) / 2, (y2 + oy) / 2)) / 3;
    }
    return { grid: Math.abs(grid), elip: Math.abs(elip) };
  }
  function geometri(g, selatan) {
    const h = { luas: null, panjang: null };
    const plus = (o, b, t) => ({ grid: (o ? o.grid : 0) + t * b.grid, elip: (o ? o.elip : 0) + t * b.elip });
    (function jalan(g) {
      if (!g) return;
      if (g.type === 'GeometryCollection') return g.geometries.forEach(jalan);
      if (g.type === 'LineString') h.panjang = plus(h.panjang, garis(g.coordinates, selatan), 1);
      if (g.type === 'MultiLineString') g.coordinates.forEach(c => { h.panjang = plus(h.panjang, garis(c, selatan), 1); });
      const pol = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      pol.forEach(p => p.forEach((c, i) => {
        h.luas = plus(h.luas, cincin(c, selatan), i ? -1 : 1);
        h.panjang = plus(h.panjang, garis(c, selatan), 1);
      }));
    })(g);
    return h;
  }
  const isi = { skala, garis, cincin, geometri };
  if (typeof module !== 'undefined' && module.exports) module.exports = isi; else akar.Ukur = isi;
})(this);
