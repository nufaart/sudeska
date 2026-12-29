// Menaruh teks di atas halaman PDF. Isi PDF asli tidak diubah: halaman yang diberi teks ditulis sebagai tambahan di akhir file.
(() => {
// Pengganti kecil untuk Buffer dan zlib, supaya kode ini berjalan di browser.
class Buffer extends Uint8Array {
  static alloc(n) { return new Buffer(n); } static isBuffer(x) { return x instanceof Buffer; }
  static from(s) { if (typeof s !== 'string') { const b = new Buffer(s.length); b.set(s); return b; } const b = new Buffer(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
  static concat(L) { const b = new Buffer(L.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of L) { b.set(x, i); i += x.length; } return b; }
  toString() { let s = ''; for (let i = 0; i < this.length; i += 8192) s += String.fromCharCode.apply(null, Uint8Array.prototype.slice.call(this, i, i + 8192)); return s; }
  writeUInt32BE(v, i) { new DataView(this.buffer, this.byteOffset).setUint32(i, v); } writeUInt16BE(v, i) { new DataView(this.buffer, this.byteOffset).setUint16(i, v); }
}
const zlib = { constants: {}, inflateSync: d => Buffer.from(fflate.unzlibSync(d)), deflateSync: d => Buffer.from(fflate.zlibSync(d)) };
const Nama = class { constructor(n) { this.n = n; } }, Acu = class { constructor(o, g) { this.o = o; this.g = g; } }, Mentah = class { constructor(t) { this.t = t; } };
const PUTIH = /[\0\t\n\f\r ]/, BATAS = /[\0\t\n\f\r ()<>[\]{}/%]/;
const RUSAK = () => new Error('Susunan PDF ini tidak bisa dibaca. Simpan ulang PDF-nya dari aplikasi lain, lalu coba lagi.');

class Baca {
  constructor(s, i = 0) { this.s = s; this.i = i; }
  lewati() { const s = this.s; for (;;) { while (this.i < s.length && PUTIH.test(s[this.i])) this.i++; if (s[this.i] !== '%') return; while (this.i < s.length && s[this.i] !== '\n' && s[this.i] !== '\r') this.i++; } }
  kata() { this.lewati(); const a = this.i; while (this.i < this.s.length && !BATAS.test(this.s[this.i])) this.i++; return this.s.slice(a, this.i); }
  nilai(dalam = 0) {
    if (dalam > 200) throw RUSAK(); this.lewati(); const s = this.s, c = s[this.i], a = this.i;
    if (c === undefined) throw RUSAK();
    if (c === '/') { this.i++; while (this.i < s.length && !BATAS.test(s[this.i])) this.i++; return new Nama(s.slice(a + 1, this.i)); }
    if (c === '<' && s[a + 1] === '<') { this.i += 2; const M = new Map(); for (;;) { this.lewati(); if (s.startsWith('>>', this.i)) { this.i += 2; return M; } const k = this.nilai(dalam + 1); if (!(k instanceof Nama)) throw RUSAK(); M.set(k.n, this.nilai(dalam + 1)); } }
    if (c === '<') { const z = s.indexOf('>', a); if (z < 0) throw RUSAK(); this.i = z + 1; return new Mentah(s.slice(a, z + 1)); }
    if (c === '(') { let n = 0; for (let i = a; i < s.length; i++) { if (s[i] === '\\') i++; else if (s[i] === '(') n++; else if (s[i] === ')' && !--n) { this.i = i + 1; return new Mentah(s.slice(a, i + 1)); } } throw RUSAK(); }
    if (c === '[') { this.i++; const L = []; for (;;) { this.lewati(); if (s[this.i] === ']') { this.i++; return L; } L.push(this.nilai(dalam + 1)); } }
    const k = this.kata(); if (!k) throw RUSAK();
    if (/^\d+$/.test(k)) { const j = this.i, m = /^[\0\t\n\f\r ]+(\d+)[\0\t\n\f\r ]+R(?![^\0\t\n\f\r ()<>[\]{}/%])/.exec(s.slice(j, j + 40)); if (m) { this.i = j + m[0].length; return new Acu(+k, +m[1]); } }
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(k)) return new Mentah(k);
    if (k === 'true' || k === 'false' || k === 'null') return new Mentah(k);
    throw RUSAK();
  }
}
const angka = v => v instanceof Mentah ? Number(v.t) : NaN;
const tulis = v => v instanceof Nama ? '/' + v.n : v instanceof Acu ? `${v.o} ${v.g} R` : v instanceof Mentah ? v.t : Array.isArray(v) ? '[' + v.map(tulis).join(' ') + ']' : v instanceof Map ? '<<' + [...v].map(([k, x]) => `/${k} ${tulis(x)}`).join('\n') + '>>' : String(v);
const N = n => new Nama(n), M = v => new Mentah(String(v));

class Pdf {
  constructor(b) {
    this.b = b; this.s = b.toString('latin1'); this.X = new Map(); this.wadah = new Map(); this.trailer = null; this.aliran = false;
    const p = this.s.lastIndexOf('startxref'), m = p >= 0 && /^startxref\s+(\d+)/.exec(this.s.slice(p, p + 60)); this.awal = m ? +m[1] : -1;
    try { if (this.awal < 0) throw RUSAK(); this.#xref(this.awal, new Set()); if (!(this.ambil(this.trailer.get('Root')) instanceof Map)) throw RUSAK(); this.hal = this.#halaman(); }
    catch { this.X.clear(); this.wadah.clear(); this.trailer = null; this.#pindai(); this.hal = this.#halaman(); }
    if (this.trailer.has('Encrypt')) throw new Error('PDF ini dikunci, jadi teks tidak bisa ditambahkan. Simpan dulu salinannya tanpa kunci.');
    if (!this.hal.length) throw RUSAK();
  }
  #catat(o, e) { if (!this.X.has(o)) this.X.set(o, e); }
  #xref(p, sudah) {
    if (sudah.has(p) || p >= this.s.length) return; sudah.add(p); const r = new Baca(this.s, p); r.lewati(); let t;
    if (this.s.startsWith('xref', r.i)) {
      r.i += 4;
      for (;;) { r.lewati(); if (this.s.startsWith('trailer', r.i)) { r.i += 7; break; } const a = +r.kata(), n = +r.kata(); if (!Number.isInteger(a) || !Number.isInteger(n)) throw RUSAK(); for (let i = 0; i < n; i++) { const o = +r.kata(), g = +r.kata(), k = r.kata(); if (k === 'n') this.#catat(a + i, { o, g }); else if (k === 'f') this.#catat(a + i, null); else throw RUSAK(); } }
      t = r.nilai(); if (!(t instanceof Map)) throw RUSAK(); this.trailer ??= t; const x = angka(t.get('XRefStm')); if (x >= 0) this.#xref(x, sudah);
    } else {
      const x = this.#objek(p); if (!x.isi) throw RUSAK(); t = x.v; if (!this.trailer) { this.trailer = t; this.aliran = true; }
      const d = this.#lepas(x), w = t.get('W').map(angka), I = t.has('Index') ? t.get('Index').map(angka) : [0, angka(t.get('Size'))]; let i = 0; const ambil = n => { let v = 0; while (n--) v = v * 256 + d[i++]; return v; };
      for (let k = 0; k < I.length; k += 2) for (let j = 0; j < I[k + 1] && i < d.length; j++) { const j_ = w[0] ? ambil(w[0]) : 1, a = ambil(w[1]), g = ambil(w[2]); this.#catat(I[k] + j, j_ === 1 ? { o: a, g } : j_ === 2 ? { di: a, ke: g, g: 0 } : null); }
    }
    const lama = angka(t.get('Prev')); if (lama >= 0) this.#xref(lama, sudah);
  }
  // Daftar isi file rusak: cari semua objek satu per satu.
  #pindai() {
    const re = /(?:^|[\r\n\0\t\f ])(\d{1,10})[ \t]+(\d{1,5})[ \t]+obj\b/g; let m; while ((m = re.exec(this.s))) this.X.set(+m[1], { o: m.index + m[0].search(/\d/), g: +m[2] });
    for (const o of [...this.X.keys()]) { let x; try { x = this.objek(o); } catch { continue; } const j = x?.v instanceof Map && x.v.get('Type'); if (j instanceof Nama && j.n === 'ObjStm') try { const W = this.#wadah(o); W.urut.forEach((n, i) => { if (!this.X.has(n)) this.X.set(n, { di: o, ke: i, g: 0 }); }); } catch { /* lewati */ } }
    let p = -1; while ((p = this.s.indexOf('trailer', p + 1)) >= 0) try { const t = new Baca(this.s, p + 7).nilai(); if (t instanceof Map && t.has('Root')) this.trailer = t; } catch { /* lewati */ }
    if (!this.trailer) for (const o of this.X.keys()) try { const v = this.objek(o).v; if (v instanceof Map && v.get('Type') instanceof Nama) { if (v.get('Type').n === 'XRef' && v.has('Root')) this.trailer = v; else if (v.get('Type').n === 'Catalog') this.trailer ??= new Map([['Root', new Acu(o, 0)]]); } } catch { /* lewati */ }
    if (!this.trailer) throw RUSAK(); this.ulang = true; this.aliran = false;
  }
  #objek(p) {
    const r = new Baca(this.s, p), o = r.kata(), g = r.kata(); if (!/^\d+$/.test(o) || !/^\d+$/.test(g) || r.kata() !== 'obj') throw RUSAK(); const v = r.nilai(); r.lewati(); let isi = null;
    if (v instanceof Map && this.s.startsWith('stream', r.i)) { let a = r.i + 6; if (this.s[a] === '\r') a++; if (this.s[a] === '\n') a++; let n = v.get('Length'); n = n instanceof Acu ? this.X.has(n.o) ? angka(this.ambil(n)) : NaN : angka(n); if (!(n >= 0) || !/^\s*endstream/.test(this.s.slice(a + n, a + n + 20))) { const z = this.s.indexOf('endstream', a); if (z < 0) throw RUSAK(); n = z - a; } isi = [a, n]; }
    return { o: +o, v, isi };
  }
  #lepas(x) {
    let d = this.b.subarray(x.isi[0], x.isi[0] + x.isi[1]); let F = this.ambil(x.v.get('Filter')), P = this.ambil(x.v.get('DecodeParms')); F = F === undefined ? [] : Array.isArray(F) ? F : [F]; P = Array.isArray(P) ? P : [P];
    F.forEach((f, i) => { if (f.n !== 'FlateDecode' && f.n !== 'Fl') throw RUSAK(); d = zlib.inflateSync(d, { finishFlush: zlib.constants.Z_SYNC_FLUSH, maxOutputLength: 3e8 }); const p = this.ambil(P[i]), pr = p instanceof Map ? angka(p.get('Predictor')) || 1 : 1; if (pr >= 10) { const c = (angka(p.get('Columns')) || 1) * (angka(p.get('Colors')) || 1) * (angka(p.get('BitsPerComponent')) || 8) / 8, O = Buffer.alloc(Math.floor(d.length / (c + 1)) * c); for (let r = 0; r * c < O.length; r++) { const t = d[r * (c + 1)]; for (let k = 0; k < c; k++) { const kiri = k ? O[r * c + k - 1] : 0, atas = r ? O[(r - 1) * c + k] : 0, ka = k && r ? O[(r - 1) * c + k - 1] : 0, q = kiri + atas - ka, a = Math.abs(q - kiri), b = Math.abs(q - atas), e = Math.abs(q - ka); O[r * c + k] = d[r * (c + 1) + 1 + k] + [0, kiri, atas, (kiri + atas) >> 1, a <= b && a <= e ? kiri : b <= e ? atas : ka][t]; } } d = O; } else if (pr > 1) throw RUSAK(); });
    return d;
  }
  #wadah(o) { let w = this.wadah.get(o); if (w) return w; const x = this.objek(o); if (!x?.isi) throw RUSAK(); const s = this.#lepas(x).toString('latin1'), n = angka(this.ambil(x.v.get('N'))), f = angka(this.ambil(x.v.get('First'))), r = new Baca(s), H = []; for (let i = 0; i < n; i++) H.push([+r.kata(), +r.kata()]); w = { s, f, H, urut: H.map(h => h[0]) }; this.wadah.set(o, w); return w; }
  objek(o) { const e = this.X.get(o); if (!e) return null; if (e.di === undefined) { const x = this.#objek(e.o); if (x.o !== o) throw RUSAK(); return x; } const w = this.#wadah(e.di), h = w.H[e.ke]?.[0] === o ? w.H[e.ke] : w.H.find(h => h[0] === o); if (!h) return null; return { o, v: new Baca(w.s, w.f + h[1]).nilai(), isi: null }; }
  ambil(v) { let n = 0; while (v instanceof Acu) { if (n++ > 20) throw RUSAK(); v = this.objek(v.o)?.v; } return v; }
  #halaman() {
    const L = [], lihat = new Set(), turun = (a, w) => { if (a instanceof Acu) { if (lihat.has(a.o)) return; lihat.add(a.o); } const d = this.ambil(a); if (!(d instanceof Map)) return; const x = { ...w }; for (const k of ['Resources', 'MediaBox', 'CropBox', 'Rotate']) if (d.has(k)) x[k] = d.get(k); if (d.has('Kids')) for (const k of this.ambil(d.get('Kids'))) turun(k, x); else if (a instanceof Acu) L.push({ acu: a, d, w: x }); };
    turun(this.ambil(this.trailer.get('Root')).get('Pages'), {});
    return L.map(h => { const kt = v => { const k = this.ambil(v)?.map?.(q => angka(this.ambil(q))); return k?.length === 4 && k.every(Number.isFinite) ? [Math.min(k[0], k[2]), Math.min(k[1], k[3]), Math.max(k[0], k[2]), Math.max(k[1], k[3])] : null; }; const m = kt(h.w.MediaBox) || [0, 0, 612, 792]; let k = kt(h.w.CropBox); k = k ? [Math.max(k[0], m[0]), Math.max(k[1], m[1]), Math.min(k[2], m[2]), Math.min(k[3], m[3])] : m; if (!(k[2] > k[0] && k[3] > k[1])) k = m; const r = ((Math.round((angka(this.ambil(h.w.Rotate)) || 0) / 90) * 90) % 360 + 360) % 360, l = k[2] - k[0], t = k[3] - k[1]; return { ...h, k, r, l: r % 180 ? t : l, t: r % 180 ? l : t }; });
  }
}
// Huruf baku PDF memakai susunan Windows-1252.
const W1252 = { '€': 128, '‚': 130, 'ƒ': 131, '„': 132, '…': 133, '†': 134, '‡': 135, 'ˆ': 136, '‰': 137, 'Š': 138, '‹': 139, 'Œ': 140, 'Ž': 142, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '˜': 152, '™': 153, 'š': 154, '›': 155, 'œ': 156, 'ž': 158, 'Ÿ': 159 };
const keHex = t => { let h = ''; for (const c of t.normalize('NFC')) { const n = W1252[c] ?? c.codePointAt(0); if (n < 32 || n > 255 || (n > 126 && n < 160 && !W1252[c])) throw new Error(`Huruf “${c}” tidak bisa ditulis di PDF. Ganti atau hapus huruf itu.`); h += n.toString(16).padStart(2, '0'); } return '<' + h + '>'; };
const HURUF = { sans: ['Helvetica', .9465], serif: ['Times-Roman', .9375] }, TEBAL = { Helvetica: 'Helvetica-Bold', 'Times-Roman': 'Times-Bold' };

const info = b => { const p = new Pdf(b); return { hal: p.hal.map(h => ({ l: h.l, t: h.t })), ttd: /\/ByteRange\s*\[/.test(p.s) }; };
// teks: [{ h: nomor halaman dari 0, x, y: letak pojok kiri atas dari kiri atas halaman (pt), u: ukuran (pt), f: sans|serif, b: tebal, w: '#rrggbb', t: isi }]
function tempel(b, teks) {
  const p = new Pdf(b), g = new Map(); for (const t of teks) if (String(t.t).trim() && p.hal[t.h]) { if (!g.has(t.h)) g.set(t.h, []); g.get(t.h).push(t); } if (!g.size) return b;
  let no = Math.max(angka(p.trailer.get('Size')) || 0, ...[...p.X.keys()].map(k => k + 1)); const B = [], baru = v => { B.push([no, 0, v]); return new Acu(no++, 0); }, alir = s => ({ s }), huruf = new Map(), q = baru(alir('q\n'));
  const pakai = n => { if (!huruf.has(n)) huruf.set(n, baru(new Map([['Type', N('Font')], ['Subtype', N('Type1')], ['BaseFont', N(n)], ['Encoding', N('WinAnsiEncoding')]]))); return huruf.get(n); }, f3 = v => String(+v.toFixed(3));
  for (const [i, T] of g) {
    const h = p.hal[i], [x0, y0, x1, y1] = h.k, R = p.ambil(h.w.Resources), res = new Map(R instanceof Map ? R : []), F0 = p.ambil(res.get('Font')), F = new Map(F0 instanceof Map ? F0 : []); let s = '\nQ\n';
    for (const t of T) {
      const [n0, dasar] = HURUF[t.f] || HURUF.sans, n = t.b ? TEBAL[n0] : n0, k = 'SP' + n.replace('-', ''), c = /^#[0-9a-f]{6}$/i.test(t.w) ? [1, 3, 5].map(j => f3(parseInt(t.w.slice(j, j + 2), 16) / 255)) : ['0', '0', '0'], u = Math.max(4, Math.min(144, +t.u || 12)); F.set(k, pakai(n)); s += `q\nBT\n/${k} ${f3(u)} Tf\n${c.join(' ')} rg\n`;
      String(t.t).split(/\r?\n/).forEach((b_, j) => { const a = +t.x, v = +t.y + u * (dasar + 1.2 * j), [m, x, y] = { 0: ['1 0 0 1', x0 + a, y1 - v], 90: ['0 1 -1 0', x0 + v, y0 + a], 180: ['-1 0 0 -1', x1 - a, y0 + v], 270: ['0 -1 1 0', x1 - v, y1 - a] }[h.r]; s += `${m} ${f3(x)} ${f3(y)} Tm\n${keHex(b_.replace(/\t/g, '    '))} Tj\n`; }); s += 'ET\nQ\n';
    }
    res.set('Font', F); const d = new Map(h.d), C = p.ambil(d.get('Contents')), lama = Array.isArray(C) ? C : d.get('Contents') instanceof Acu && C ? [d.get('Contents')] : []; d.set('Resources', res); d.set('Contents', [q, ...lama, baru(alir(s))]); B.push([h.acu.o, h.acu.g, d]);
  }
  const O = [b]; let n = b.length; const tambah = s => { const x = Buffer.isBuffer(s) ? s : Buffer.from(s, 'latin1'); O.push(x); n += x.length; }, L = []; tambah('\n');
  for (const [o, gen, v] of B) { L.push([o, gen, n]); if (v.s !== undefined) tambah(`${o} ${gen} obj\n<</Length ${v.s.length}>>\nstream\n${v.s}\nendstream\nendobj\n`); else tambah(`${o} ${gen} obj\n${tulis(v)}\nendobj\n`); }
  const t = new Map(); for (const k of ['Root', 'Info', 'ID']) if (p.trailer.has(k)) t.set(k, p.trailer.get(k)); const letak = n;
  // File yang daftar isinya rusak ditulis dengan daftar isi baru yang lengkap; selain itu cukup tambahannya, menunjuk ke daftar yang lama.
  if (p.ulang) { for (const [o, e] of p.X) if (e && e.di === undefined && !L.some(l => l[0] === o)) L.push([o, e.g, e.o]); if ([...p.X.values()].some(e => e?.di !== undefined)) p.aliran = true; } else t.set('Prev', M(p.awal));
  if (p.aliran) {
    if (p.ulang) for (const [o, e] of p.X) if (e?.di !== undefined && !L.some(l => l[0] === o)) L.push([o, e.ke, e.di, 2]);
    L.push([no, 0, letak]); L.sort((a, b_) => a[0] - b_[0]); const d = Buffer.alloc(L.length * 7), I = []; L.forEach(([o, gen, a, j], i) => { d[i * 7] = j || 1; d.writeUInt32BE(a, i * 7 + 1); d.writeUInt16BE(gen, i * 7 + 5); if (I.length && I.at(-2) + I.at(-1) === o) I[I.length - 1]++; else I.push(o, 1); });
    t.set('Type', N('XRef')); t.set('Size', M(no + 1)); t.set('W', [M(1), M(4), M(2)]); t.set('Index', I.map(M)); t.set('Length', M(d.length)); tambah(`${no} 0 obj\n${tulis(t)}\nstream\n`); tambah(d); tambah('\nendstream\nendobj\n');
  } else {
    L.sort((a, b_) => a[0] - b_[0]); let s = 'xref\n', i = 0; if (p.ulang && L[0][0] !== 0) s += '0 1\n0000000000 65535 f \n'; while (i < L.length) { let j = i; while (j + 1 < L.length && L[j + 1][0] === L[j][0] + 1) j++; s += `${L[i][0]} ${j - i + 1}\n`; for (; i <= j; i++) s += `${String(L[i][2]).padStart(10, '0')} ${String(L[i][1]).padStart(5, '0')} n \n`; }
    t.set('Size', M(no)); tambah(`${s}trailer\n${tulis(t)}\n`);
  }
  tambah(`startxref\n${letak}\n%%EOF\n`); return Buffer.concat(O);
}
// Menggabungkan beberapa PDF. Hanya objek yang dipakai halamannya yang disalin; isi yang belum dikempiskan dikempiskan.
function gabung(L) {
  const O = [], letak = []; let n = 0; const tambah = s => { const x = typeof s === 'string' ? Buffer.from(s) : s; O.push(x); n += x.length; };
  tambah('%PDF-1.5\n%\xe2\xe3\xcf\xd3\n'); let no = 3; const kids = [], polos = [];
  const objek = (o, v, isi) => { if (!isi) { polos.push([o, tulis(v)]); return; } letak[o] = n; tambah(`${o} 0 obj\n${tulis(v)}\nstream\n`); tambah(isi); tambah('\nendstream\nendobj\n'); };
  for (const b of L) {
    const p = new Pdf(Buffer.from(b)), peta = new Map(), antre = [], hal = new Set(p.hal.map(h => h.acu.o)); for (const h of p.hal) peta.set(h.acu.o, no++);
    const salin = v => { if (v instanceof Acu) { if (!peta.has(v.o)) { const x = p.objek(v.o); if (!x || x.v instanceof Map && x.v.get('Type')?.n === 'Page') return M('null'); peta.set(v.o, no++); antre.push([v.o, x]); } return new Acu(peta.get(v.o), 0); } return Array.isArray(v) ? v.map(salin) : v instanceof Map ? new Map([...v].map(([k, x]) => [k, salin(x)])) : v; };
    for (const h of p.hal) { const d = new Map(); for (const [k, v] of h.d) if (!['Parent', 'StructParents', 'Metadata', 'PieceInfo', 'Thumb', 'B'].includes(k)) d.set(k, salin(v)); for (const k of ['Resources', 'MediaBox', 'CropBox', 'Rotate']) if (!d.has(k) && h.w[k] !== undefined) d.set(k, salin(h.w[k])); d.set('Parent', new Acu(2, 0)); kids.push(new Acu(peta.get(h.acu.o), 0)); objek(peta.get(h.acu.o), d); }
    while (antre.length) { const [o, x] = antre.shift(); if (!x.isi) { objek(peta.get(o), salin(x.v)); continue; } let d = p.b.subarray(x.isi[0], x.isi[0] + x.isi[1]); const v = new Map(x.v); v.delete('Length'); if (!v.has('Filter') && d.length > 120) { d = zlib.deflateSync(d); v.set('Filter', N('FlateDecode')); v.delete('DecodeParms'); } const w = salin(v); w.set('Length', M(d.length)); objek(peta.get(o), w, d); }
  }
  objek(1, new Map([['Type', N('Catalog')], ['Pages', new Acu(2, 0)]])); objek(2, new Map([['Type', N('Pages')], ['Kids', kids], ['Count', M(kids.length)]]));
  // objek tanpa isi dikumpulkan dalam wadah terkempis supaya ringan
  const di = []; for (let i = 0; i < polos.length; i += 200) { const G = polos.slice(i, i + 200); let a = '', s = ''; for (const [o, t] of G) { a += `${o} ${s.length} `; s += t + '\n'; } const d = zlib.deflateSync(Buffer.from(a + '\n' + s)), w = no++; G.forEach(([o], j) => { di[o] = [w, j]; }); objek(w, new Map([['Type', N('ObjStm')], ['N', M(G.length)], ['First', M(a.length + 1)], ['Filter', N('FlateDecode')], ['Length', M(d.length)]]), d); }
  const x = no++, awal = n; letak[x] = n; const T = Buffer.alloc((x + 1) * 7); for (let o = 0; o <= x; o++) { const q = o * 7; if (di[o]) { T[q] = 2; T.writeUInt32BE(di[o][0], q + 1); T.writeUInt16BE(di[o][1], q + 5); } else if (letak[o] !== undefined) { T[q] = 1; T.writeUInt32BE(letak[o], q + 1); } }
  const d = zlib.deflateSync(T); tambah(`${x} 0 obj\n${tulis(new Map([['Type', N('XRef')], ['Size', M(x + 1)], ['W', [M(1), M(4), M(2)]], ['Root', new Acu(1, 0)], ['Filter', N('FlateDecode')], ['Length', M(d.length)]]))}\nstream\n`); tambah(d); tambah(`\nendstream\nendobj\nstartxref\n${awal}\n%%EOF\n`); return Buffer.concat(O);
}
window.Tempel = { gabung, info: b => info(Buffer.from(b)), tempel: (b, t) => tempel(Buffer.from(b), t) };
})();
