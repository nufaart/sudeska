// Pembaca data spasial di browser: SHP (ZIP atau file lepas), GeoJSON, KML, KMZ, GPX, GeoTIFF, dan PNG/JPG dengan world file.
// Hasilnya dalam meter UTM (EPSG 326zz/327zz). epsg null berarti sistem koordinatnya tidak disebut.
(() => {
const SHP = window.shp; // inti.js punya fungsi bernama shp sendiri
const muatS = {}, muat = u => muatS[u] ||= new Promise((ok, g) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { delete muatS[u]; g(new Error('Bagian aplikasi tidak terunduh. Periksa jaringan, lalu coba lagi.')); }; document.head.append(s); });
for (let z = 1; z <= 60; z++) { proj4.defs('EPSG:' + (32600 + z), `+proj=utm +zone=${z} +datum=WGS84 +units=m +no_defs`); proj4.defs('EPSG:' + (32700 + z), `+proj=utm +zone=${z} +south +datum=WGS84 +units=m +no_defs`); }
for (let i = 0; i < 16; i++) proj4.defs('EPSG:' + (23830 + i), `+proj=tmerc +lat_0=0 +lon_0=${94.5 + 3 * i} +k=0.9999 +x_0=200000 +y_0=1500000 +ellps=WGS84 +units=m +no_defs`); // DGN95 TM-3
for (let i = 0; i < 6; i++) proj4.defs('EPSG:' + (23866 + i), `+proj=utm +zone=${46 + i} +datum=WGS84 +units=m +no_defs`); // DGN95 UTM utara
for (let i = 0; i < 8; i++) proj4.defs('EPSG:' + (23877 + i), `+proj=utm +zone=${47 + i} +south +datum=WGS84 +units=m +no_defs`); // DGN95 UTM selatan
const ek = n => n.split('.').pop().toLowerCase(), polos = n => n.split('/').pop().replace(/\.[^.]+$/, ''), teks = b => new TextDecoder().decode(b);
const zonaLL = (x, y) => (y < 0 ? 32700 : 32600) + Math.max(1, Math.min(60, Math.floor((x + 180) / 6) + 1));
// Zona UTM yang disebut langsung oleh datanya, supaya angkanya tidak perlu diubah.
function zonaSR(def) {
  const m = /^EPSG:(32[67]\d\d)$/.exec(def); if (m) return +m[1];
  let p; try { p = proj4.Proj(def); } catch { return null; }
  if (Math.abs((p.k0 ?? 1) - .9996) > 1e-9 || Math.abs((p.x0 ?? 0) - 5e5) > 1e-6 || p.lat0 || ![0, 1e7].includes(p.y0 || 0) || Math.abs(p.a - 6378137) > .01 || p.long0 == null) return null;
  const z = (p.long0 * 180 / Math.PI + 183) / 6; return Math.abs(z - Math.round(z)) < 1e-6 ? (p.y0 ? 32700 : 32600) + Math.round(z) : null;
}
const pertama = c => { while (Array.isArray(c?.[0])) c = c[0]; return c; };
function jalan(c, f) { return typeof c[0] === 'number' ? f(c) : c.map(x => jalan(x, f)); }
function ubahG(g, f) { return g.type === 'GeometryCollection' ? { type: g.type, geometries: g.geometries.map(x => ubahG(x, f)) } : { type: g.type, coordinates: jalan(g.coordinates, f) }; }
const isiP = v => v == null ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === 'object' ? JSON.stringify(v) : v;
// Bentuk dengan koordinat bukan angka dilewati, tidak ditebak.
const angkaSah = g => { const c = v => Array.isArray(v) && v.length > 0 && (typeof v[0] === 'object' && v[0] ? v.every(c) : v.length > 1 && Number.isFinite(v[0]) && Number.isFinite(v[1])); return g.type === 'GeometryCollection' ? Array.isArray(g.geometries) && g.geometries.length > 0 && g.geometries.every(angkaSah) : c(g.type === 'Point' ? [g.coordinates] : g.coordinates); };
function vektor(nama, F, def, asal, epsg) {
  F = (Array.isArray(F) ? F : []).filter(f => f && typeof f === 'object' && (!f.geometry || angkaSah(f.geometry))); const ada = F.find(f => f.geometry && (f.geometry.geometries?.length || pertama(f.geometry.coordinates)?.length)); if (!ada) return null;
  let z = null, f = c => [c[0], c[1]], gagal = 0;
  if (def) {
    const c = pertama(ada.geometry.coordinates || ada.geometry.geometries[0].coordinates), asli = zonaSR(def);
    if (epsg || asli) z = epsg || asli; else { const [x, y] = proj4(def, 'EPSG:4326', [c[0], c[1]]); z = zonaLL(x, y); }
    if (asli !== z) { const k = proj4(def, 'EPSG:' + z); f = c => { const r = k.forward([c[0], c[1]]); if (!Number.isFinite(r[0] + r[1])) throw 0; return r; }; }
  }
  const O = [];
  for (const t of F) { if (!t.geometry) { gagal++; continue; } try { O.push({ type: 'Feature', geometry: ubahG(t.geometry, f), properties: Object.fromEntries(Object.entries(t.properties || {}).map(([k, v]) => [k, isiP(v)])) }); } catch { gagal++; } }
  return O.length ? { jenis: 'vektor', nama, epsg: z, asal: asal || '', gagal, geojson: { type: 'FeatureCollection', features: O } } : null;
}
// ---------- vektor ----------
const namaPrj = t => (/["']([^"']+)["']/.exec(t || '')?.[1] || '').replace(/_/g, ' ');
function dariShp(nama, a, epsg) {
  const G = SHP.parseShp(a.shp), T = a.dbf ? SHP.parseDbf(a.dbf, a.cpg ? teks(a.cpg).trim() : undefined) : []; let def = a.prj ? teks(a.prj).trim() : null;
  if (def) try { proj4.Proj(def); } catch { throw new Error(`Sistem koordinat ${namaPrj(def) || 'file ini'} belum dikenali.`); }
  return vektor(nama, G.map((g, i) => ({ geometry: g, properties: T[i] || {} })), def, namaPrj(def), epsg);
}
function dariJson(nama, t, epsg) {
  let j; try { j = JSON.parse(t); } catch { throw new Error('Isi GeoJSON ini rusak.'); }
  if (!j || typeof j !== 'object') throw new Error('File JSON ini bukan data spasial.');
  const F = j.type === 'FeatureCollection' ? j.features : j.type === 'Feature' ? [j] : j.type && (j.coordinates || j.geometries) ? [{ geometry: j, properties: {} }] : null; if (!Array.isArray(F)) throw new Error('File JSON ini bukan data spasial.');
  const n = j.crs?.properties?.name || '', m = /EPSG:+(\d+)$/.exec(n); let def = m ? 'EPSG:' + m[1] : 'EPSG:4326';
  if (m && !proj4.defs(def)) throw new Error(`Sistem koordinat EPSG:${m[1]} belum dikenali.`);
  const g = F.find(f => f?.geometry)?.geometry, c = pertama(g?.coordinates || g?.geometries?.[0]?.coordinates); if (!m && c && (Math.abs(c[0]) > 180 || Math.abs(c[1]) > 90)) { if (Math.abs(c[0]) <= 90 && Math.abs(c[1]) <= 180) throw new Error('Urutan koordinat di file ini tertukar: lintang ditulis lebih dulu. GeoJSON harus bujur dulu, baru lintang.'); def = null; }
  return vektor(nama, F, def, def ? m ? def : 'WGS 84' : '', epsg);
}
const xml = t => { const d = new DOMParser().parseFromString(t, 'text/xml'); if (d.querySelector('parsererror')) throw new Error('Isi file ini rusak.'); return d; };
const tag = (e, n) => [...e.getElementsByTagNameNS('*', n)], anak = (e, n) => [...e.children].find(x => x.localName === n), isiT = (e, n) => anak(e, n)?.textContent.trim() || '';
function dariKml(nama, t, epsg) {
  const L = e => (tag(e, 'coordinates')[0]?.textContent || '').trim().split(/\s+/).map(x => x.split(',').map(Number)).filter(x => x.length > 1 && x.every(Number.isFinite));
  const geo = e => { const n = e.localName; if (n === 'Point') { const c = L(e)[0]; return c ? { type: n, coordinates: c } : null; } if (n === 'LineString' || n === 'LinearRing') { const c = L(e); return c.length > 1 ? { type: 'LineString', coordinates: c } : null; }
    if (n === 'Polygon') { const l = tag(e, 'outerBoundaryIs')[0], d = tag(e, 'innerBoundaryIs'), c = l ? L(l) : []; return c.length > 3 ? { type: n, coordinates: [c, ...d.map(L).filter(x => x.length > 3)] } : null; }
    if (n === 'MultiGeometry') { const G = [...e.children].map(geo).filter(Boolean); return G.length ? { type: 'GeometryCollection', geometries: G } : null; } return null; };
  const F = tag(xml(t), 'Placemark').map(p => { const g = [...p.children].map(geo).find(Boolean), a = { name: isiT(p, 'name') }, d = isiT(p, 'description'); if (d) a.description = d.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); for (const x of tag(p, 'Data')) a[x.getAttribute('name')] = isiT(x, 'value'); for (const x of tag(p, 'SimpleData')) a[x.getAttribute('name')] = x.textContent.trim(); return g && { geometry: g, properties: a }; });
  return vektor(nama, F, 'EPSG:4326', 'WGS 84', epsg);
}
function dariGpx(nama, t, epsg) {
  const d = xml(t), c = e => [+e.getAttribute('lon'), +e.getAttribute('lat')], a = e => ({ name: isiT(e, 'name'), desc: isiT(e, 'desc'), time: isiT(e, 'time') }), F = tag(d, 'wpt').map(e => ({ geometry: { type: 'Point', coordinates: c(e) }, properties: a(e) }));
  for (const r of tag(d, 'rte')) F.push({ geometry: { type: 'LineString', coordinates: tag(r, 'rtept').map(c) }, properties: a(r) });
  for (const r of tag(d, 'trk')) for (const s of tag(r, 'trkseg')) F.push({ geometry: { type: 'LineString', coordinates: tag(s, 'trkpt').map(c) }, properties: a(r) });
  return vektor(nama, F.filter(f => f.geometry.type === 'Point' || f.geometry.coordinates.length > 1), 'EPSG:4326', 'WGS 84', epsg);
}
// ---------- raster ----------
const SISI = 3072, kecil = (w, t) => { const s = Math.min(1, SISI / Math.max(w, t)); return [Math.max(1, Math.round(w * s)), Math.max(1, Math.round(t * s))]; };
const kanvas = (w, t) => { const c = document.createElement('canvas'); c.width = w; c.height = t; return c; };
const png = c => c.toDataURL('image/png').split(',')[1];
// m: [a,b,c,d,e,f] untuk piksel asli, x = a*kolom + b*baris + c, y = d*kolom + e*baris + f
function pasangR(nama, cv, uk, m, def, asal, epsg) {
  const [w, t] = uk, dasar = { jenis: 'raster', nama, ukuran: uk, diperkecil: cv.width < w || cv.height < t }; if (!m || !def) return { ...dasar, png: png(cv), epsg: null, m, asal: '' };
  const fx = w / cv.width, fy = t / cv.height, M = [m[0] * fx, m[1] * fy, m[2], m[3] * fx, m[4] * fy, m[5]], pt = (k, b) => [M[0] * k + M[1] * b + M[2], M[3] * k + M[4] * b + M[5]], W = cv.width, H = cv.height;
  const asli = zonaSR(def); let z = epsg || asli; if (!z) { const [x, y] = proj4(def, 'EPSG:4326', pt(W / 2, H / 2)); z = zonaLL(x, y); }
  if (asli === z && !M[1] && !M[3] && M[0] > 0 && M[4] < 0) { const a = pt(0, 0), b = pt(W, H); return { ...dasar, png: png(cv), epsg: z, asal, batas: [a[0], b[1], b[0], a[1]] }; }
  const k = proj4(def, 'EPSG:' + z), B = [1 / 0, 1 / 0, -1 / 0, -1 / 0]; for (let i = 0; i <= 20; i++) for (const p of [[i / 20 * W, 0], [i / 20 * W, H], [0, i / 20 * H], [W, i / 20 * H]]) { const q = k.forward(pt(...p)); if (Number.isFinite(q[0] + q[1])) { B[0] = Math.min(B[0], q[0]); B[1] = Math.min(B[1], q[1]); B[2] = Math.max(B[2], q[0]); B[3] = Math.max(B[3], q[1]); } }
  const r = Math.max((B[2] - B[0]) / W, (B[3] - B[1]) / H), OW = Math.max(1, Math.round((B[2] - B[0]) / r)), OH = Math.max(1, Math.round((B[3] - B[1]) / r)), o = kanvas(OW, OH), oc = o.getContext('2d'), si = new Uint32Array(cv.getContext('2d').getImageData(0, 0, W, H).data.buffer), I = oc.createImageData(OW, OH), oi = new Uint32Array(I.data.buffer), D = M[0] * M[4] - M[1] * M[3], G = 32, nx = Math.ceil(OW / G) + 1, ny = Math.ceil(OH / G) + 1, K = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = k.inverse([B[0] + i * G * r, B[3] - j * G * r]), x = q[0] - M[2], y = q[1] - M[5]; K.push((M[4] * x - M[1] * y) / D, (M[0] * y - M[3] * x) / D); }
  for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) { const X = x + .5, Y = y + .5, i = X / G | 0, j = Y / G | 0, u = X / G - i, v = Y / G - j, a = 2 * (j * nx + i), b = a + 2, c = a + 2 * nx, d = c + 2, f = n => (K[a + n] * (1 - u) + K[b + n] * u) * (1 - v) + (K[c + n] * (1 - u) + K[d + n] * u) * v, sx = Math.floor(f(0)), sy = Math.floor(f(1)); if (sx >= 0 && sy >= 0 && sx < W && sy < H) oi[y * OW + x] = si[sy * W + sx]; }
  oc.putImageData(I, 0, 0); return { ...dasar, png: png(o), epsg: z, asal, batas: [B[0], B[3] - OH * r, B[0] + OW * r, B[3]] };
}
async function dariTif(nama, b, iring, epsg) {
  await muat('pustaka/geotiff.js'); const T = await GeoTIFF.fromArrayBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), g = await T.getImage(), w = g.getWidth(), t = g.getHeight(), [W, H] = kecil(w, t), n = g.getSamplesPerPixel(), bit = g.getBitsPerSample(0), fd = g.fileDirectory, ambil = k => { try { return fd.getValue ? fd.getValue(k) : fd[k]; } catch { return undefined; } }, ph = ambil('PhotometricInterpretation'), nd = g.getGDALNoData();
  const cv = kanvas(W, H), c = cv.getContext('2d'), I = c.createImageData(W, H), P = I.data, N = W * H;
  if (ph === 3 || ph === 5 || ph === 6 || ph === 8) { const r = await g.readRGB({ width: W, height: H, interleave: true }); for (let i = 0; i < N; i++) { P[4 * i] = r[3 * i]; P[4 * i + 1] = r[3 * i + 1]; P[4 * i + 2] = r[3 * i + 2]; P[4 * i + 3] = 255; } }
  else {
    const nb = n >= 3 ? 3 : 1, S = nb === 3 ? n >= 4 && bit === 8 ? [0, 1, 2, 3] : [0, 1, 2] : [0], R = await T.readRasters({ width: W, height: H, samples: S });
    const kosong = i => { for (let k = 0; k < nb; k++) { const v = R[k][i]; if (Number.isFinite(v) && v !== nd) return false; } return true; };
    // Nilai di luar 8 bit direntangkan dari persentil 2 sampai 98 supaya terlihat.
    const rent = [...Array(nb)].map((_, k) => { if (bit === 8) return [0, 255]; const L = [], l = Math.max(1, N / 20000 | 0); for (let i = 0; i < N; i += l) { const v = R[k][i]; if (Number.isFinite(v) && v !== nd) L.push(v); } L.sort((a, b) => a - b); const a = L[L.length * .02 | 0] ?? 0, z = L[L.length * .98 | 0] ?? 1; return [a, z > a ? z : a + 1]; });
    for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) { const q = nb === 3 ? k : 0, [a, z] = rent[q]; let v = (R[q][i] - a) / (z - a) * 255; P[4 * i + k] = ph === 0 ? 255 - v : v; } P[4 * i + 3] = kosong(i) ? 0 : S.length === 4 ? R[3][i] : 255; }
  }
  c.putImageData(I, 0, 0); let m = null, def = null, asal = '';
  try { const MT = ambil('ModelTransformation'); if (MT) m = [MT[0], MT[1], MT[3], MT[4], MT[5], MT[7]]; else { const o = g.getOrigin(), r = g.getResolution(); m = [r[0], 0, o[0], 0, r[1], o[1]]; } } catch { /* tanpa letak */ }
  const k = g.getGeoKeys() || {}, kd = k.ProjectedCSTypeGeoKey || k.GeographicTypeGeoKey; if (kd && kd !== 32767) { if (!proj4.defs('EPSG:' + kd)) throw new Error(`Sistem koordinat EPSG:${kd} belum dikenali.`); def = 'EPSG:' + kd; asal = String(k.GTCitationGeoKey || k.GeogCitationGeoKey || def).split('|')[0]; }
  if (!m && iring.wld) m = dunia(iring.wld); if (!def && iring.prj) { def = teks(iring.prj).trim(); asal = namaPrj(def); } return pasangR(nama, cv, [w, t], m, def, asal, epsg);
}
const dunia = b => { const a = teks(b).trim().split(/\s+/).map(x => +x.replace(',', '.')); if (a.length < 6 || !a.every(Number.isFinite)) return null; const [A, D, B, E, C, F] = a; return [A, B, C - A / 2 - B / 2, D, E, F - D / 2 - E / 2]; };
async function dariGambar(nama, b, iring, epsg) { let i; try { i = await createImageBitmap(new Blob([b])); } catch { throw new Error('Gambar ini tidak bisa dibaca.'); } const [W, H] = kecil(i.width, i.height), cv = kanvas(W, H); cv.getContext('2d').drawImage(i, 0, 0, W, H); const def = iring.prj ? teks(iring.prj).trim() : null; return pasangR(nama, cv, [i.width, i.height], iring.wld ? dunia(iring.wld) : null, def, namaPrj(def), epsg); }
// ---------- pintu masuk ----------
// F: daftar {n, b}; iringan (dbf, prj, world file) dicari dari nama yang sama.
const TAK = { gpkg: 'GeoPackage', gdb: 'File geodatabase', dxf: 'DXF', jp2: 'JPEG 2000', img: 'IMG', vrt: 'VRT', mdb: 'Personal geodatabase' };
async function satu(x, F, epsg) {
  const e = ek(x.n), nama = polos(x.n), ds = x.n.slice(0, -e.length - 1).toLowerCase(), i = (...k) => F.find(y => k.some(q => y.n.toLowerCase() === ds + '.' + q || y.n.toLowerCase() === x.n.toLowerCase() + '.' + q))?.b;
  if (e === 'shp') return dariShp(nama, { shp: x.b, dbf: i('dbf'), prj: i('prj'), cpg: i('cpg') }, epsg);
  if (e === 'geojson' || e === 'json') return dariJson(nama, teks(x.b), epsg); if (e === 'kml') return dariKml(nama, teks(x.b), epsg); if (e === 'gpx') return dariGpx(nama, teks(x.b), epsg);
  if (e === 'tif' || e === 'tiff') return dariTif(nama, x.b, { wld: i('tfw', 'tifw', 'wld'), prj: i('prj') }, epsg);
  if (['png', 'jpg', 'jpeg', 'webp'].includes(e)) return dariGambar(nama, x.b, { wld: i(e[0] + e[e.length - 1] + 'w', e + 'w', 'wld'), prj: i('prj') }, epsg);
  throw new Error(TAK[e] ? `${TAK[e]} belum bisa dibaca di versi web. Simpan dulu sebagai SHP (ZIP), GeoJSON, atau GeoTIFF.` : 'Jenis file ini tidak dikenali.');
}
async function baca(nama, b, iring, epsg) {
  let U = [{ n: nama, b }], F = [...U, ...iring]; const e = ek(nama);
  if (e === 'zip' || e === 'kmz') {
    let Z; try { Z = fflate.unzipSync(b); } catch { throw new Error('File ZIP ini rusak atau memakai sandi.'); }
    F = Object.entries(Z).filter(([n]) => !n.endsWith('/') && !/(^|\/)(__MACOSX\/|\._)/.test(n)).map(([n, b]) => ({ n, b })); U = [];
    for (const p of [/\.shp$/i, /\.(geojson|json|kml|gpx)$/i, /\.tiff?$/i, /\.(png|jpe?g)$/i]) { U = F.filter(x => p.test(x.n)); if (U.length) break; }
    if (!U.length) { const t = F.find(x => /\.gdb\//i.test(x.n)) ? 'gdb' : F.map(x => ek(x.n)).find(x => TAK[x]); throw new Error(t ? `${TAK[t]} belum bisa dibaca di versi web. Simpan dulu sebagai SHP (ZIP) atau GeoJSON.` : 'ZIP ini tidak berisi data spasial yang dikenali.'); }
  }
  const H = []; for (const x of U) { let r; try { r = await satu(x, F, epsg); } catch (e) { if (e instanceof Error && e.constructor === Error && !/offset|bounds|finite|invalid|unexpected|undefined|null/i.test(e.message)) throw e; throw new Error(`File ${x.n.split('/').pop()} rusak atau tidak lengkap.`); } if (r) H.push(r); }
  if (!H.length) throw new Error('Tidak ada titik, garis, atau poligon di file itu.'); return H;
}
window.Spasial = { baca, muat };
})();
