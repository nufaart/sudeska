// Sambungan browser ke akun MEGA kantor, tanpa server perantara. Folder dan format berkasnya sama dengan yang dibaca Sudeska Mobile:
//   DKPOINT_DOKUMENTASI/<ROOM>/_tipe.json, _tr_rencana.json, _tr_keputusan.json, _undangan.json   (ditulis di sini)
//   DKPOINT_DOKUMENTASI/<ROOM>/_tr_progres_<HP>.json, <PETUGAS>/_indeks.json                      (ditulis HP, hanya dibaca)
(() => {
const L = window.TRLogika, MASTER = 'DKPOINT_DOKUMENTASI', KODE = 'SUDESKA_KODE', PANTAU = 'SUDESKA_PANTAU', SESI = 'sudeska_mega', URL_HP = new URL('gabung.html', location.href).href, HURUF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ALASAN = ['Longsor / banjir', 'Akses ditolak', 'Tidak aman', 'Lainnya'];
const normal = n => String(n || '').replace(/[\\/:*?"<>|\u0000-\u001F]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase().slice(0, 40);
// Hanya server MEGA yang boleh dihubungi. Isi berkas sudah dienkripsi megajs, dan alamat server berkasnya selalu dipaksa https.
const ambil = (u, o) => { const a = new URL(typeof u === 'string' ? u : u.url); if (!/(^|\.)mega\.(co\.nz|nz|io)$/.test(a.hostname)) throw new Error('Alamat ditolak: ' + a.hostname); if (a.protocol === 'http:') a.protocol = 'https:'; return fetch(a, o); };
const batas = (p, ms, t) => { let j; return Promise.race([p, new Promise((_, g) => { j = setTimeout(() => g(new Error(t)), ms); })]).finally(() => clearTimeout(j)); };
const jelaskan = e => {
  const m = String(e?.message || e);
  if (/-26\b|EMFAREQUIRED|second factor/i.test(m)) return Object.assign(new Error('Akun ini memakai verifikasi 2 langkah. Isi kode 6 angka.'), { kode: '2fa' });
  if (/-9\b|ENOENT|-8\b|EKEY|Wrong password|incorrect/i.test(m)) return new Error('Email atau kata sandi MEGA salah.');
  if (/-15\b|ESID/.test(m)) return Object.assign(new Error('Sambungan ke MEGA kantor sudah berakhir. Hubungkan lagi.'), { kode: 'putus' });
  if (/-16\b|EBLOCKED/.test(m)) return new Error('Akun MEGA ini diblokir.');
  if (/-17\b|EOVERQUOTA/.test(m)) return new Error('Kuota MEGA akun ini habis.');
  if (/-3\b|EAGAIN|-4\b|ERATELIMIT/.test(m)) return new Error('MEGA sedang sibuk. Coba lagi sebentar lagi.');
  if (/fetch failed|ENOTFOUND|ECONN|network|timeout/i.test(m)) return new Error('MEGA kantor tidak bisa dihubungi. Periksa internet, lalu coba lagi.');
  return e instanceof Error ? e : new Error(m);
};
const b64 = a => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const acak = n => crypto.getRandomValues(new Uint8Array(n)), tk = t => new TextEncoder().encode(t);
// Isi tautan ada di belakang tanda #, jadi tidak pernah dikirim ke server web. Isi undangan sama dengan yang dibaca mesin DK Point: [3][iv 12][kunci 9][AES-GCM], kunci turunan dari kode 5 huruf.
async function segel(nama, email, sandi) {
  const kode = Array.from(acak(5), x => HURUF[x % HURUF.length]).join(''), kunci = acak(9), iv = acak(12);
  const d = await crypto.subtle.importKey('raw', tk(`${kode}|${b64(kunci)}`), 'PBKDF2', false, ['deriveKey']);
  const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: tk('dkpoint-undangan-v2'), iterations: 150000, hash: 'SHA-256' }, d, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const isi = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, tk([nama, email, sandi, 'S'].join('\u001f'))));
  const link = URL_HP + '#u=' + b64(new Uint8Array([3, ...iv, ...kunci, ...isi]));
  return { v: 3, room: nama, kode, link, linkQr: link + '&k=' + kode, sudeska: true, dibuat: Date.now() };
}

async function bukaSegel(u) {
  const b = Uint8Array.from(atob(/#u=([\w-]+)/.exec(u.panjang || u.link)[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); if (b[0] !== 3) throw new Error('bentuk lama');
  const d = await crypto.subtle.importKey('raw', tk(`${u.kode}|${b64(b.slice(13, 22))}`), 'PBKDF2', false, ['deriveKey']), k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: tk('dkpoint-undangan-v2'), iterations: 150000, hash: 'SHA-256' }, d, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(1, 13) }, k, b.slice(22))).split('\u001f');
}

// ---------- link pendek ----------
// https://…/sudeska/i/#<nama>-<6 huruf acak>. Link panjangnya disimpan tersegel di folder SUDESKA_TAUTAN yang bisa dibaca umum; alamat folder itu ada di tautan.json.
// Kuncinya gabungan 6 huruf acak di link dan kode 5 huruf dari kantor, dan nama berkas hanya memakai bagian <nama>, jadi keduanya tidak bisa ditebak satu per satu dari isi folder.
const TAUTAN = 'SUDESKA_TAUTAN', URL_PDK = new URL('i/', location.href).href, KECIL = 'abcdefghjkmnpqrstuvwxyz23456789';
const namaPdk = r => normal(r).toLowerCase().replace(/^penandaan batas /, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28).replace(/-+$/, '') || 'insker';
const berkasPdk = async n => [...new Uint8Array(await crypto.subtle.digest('SHA-256', tk('sudeska|' + n)))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('') + '.json';
async function segelPdk(link, rahasia, kode) {
  const iv = acak(12), d = await crypto.subtle.importKey('raw', tk(`${rahasia}|${kode}`), 'PBKDF2', false, ['deriveKey']);
  const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: tk('sudeska-tautan-v1'), iterations: 1000000, hash: 'SHA-256' }, d, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  return { v: 1, iv: b64(iv), isi: b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, tk(link)))) };
}

class Space {
  constructor({ buat, dariSesi } = {}) { Object.assign(this, { st: null, email: '', buat: buat || (o => new mega.Storage(o)), dariSesi: dariSesi || (j => mega.Storage.fromJSON(j)) }); }
  // Sesi disimpan di tab ini, atau di browser ini kalau pengguna memilih tetap masuk. Kata sandi hanya diingat di memori halaman, untuk menyegel undangan.
  #sandi = '';
  get sesi() { try { return JSON.parse(sessionStorage.getItem(SESI) || localStorage.getItem(SESI)); } catch { return null; } }
  info() { return { terhubung: !!this.st, tersimpan: !this.st && !!this.sesi, email: this.email || this.sesi?.email || '' }; }
  lupa() { try { this.st?.close?.(); } catch {} this.st = null; this.email = ''; this.#sandi = ''; }
  keluar() { this.lupa(); sessionStorage.removeItem(SESI); localStorage.removeItem(SESI); }
  async buka(o) { const st = this.buat({ ...o, keepalive: false, fetch: ambil }); try { await batas(st.ready, 45000, 'timeout'); return st; } catch (e) { try { st.close?.(); } catch {} throw jelaskan(e); } }
  async masuk({ email, sandi, kode, ingat, tetap }) {
    email = String(email || '').trim(); if (!email || !sandi) throw new Error('Isi email dan kata sandi MEGA.');
    const st = await this.buka({ email, password: String(sandi), ...(kode ? { secondFactorCode: String(kode).trim() } : {}) });
    this.keluar(); this.st = st; this.email = email; if (!kode) this.#sandi = String(sandi);
    if (ingat) { const j = st.toJSON(); j.options = {}; (tetap ? localStorage : sessionStorage).setItem(SESI, JSON.stringify({ email, j })); }
    return this.info();
  }
  async sambung() {
    if (this.st) return this.st; const s = this.sesi;
    if (!s) throw Object.assign(new Error('Hubungkan Sudeska ke MEGA kantor dulu.'), { kode: 'putus' });
    this.st = this.dariSesi({ ...s.j, options: { ...s.j.options, fetch: ambil, keepalive: false } }); this.email = s.email; return this.st;
  }
  // Selalu membaca daftar berkas terbaru, karena room yang sama bisa sedang diubah dari spacedkpoint.
  async master(buat) {
    const st = await this.sambung();
    try { await batas(Promise.resolve(st.reload(true)), 60000, 'timeout'); } catch (e) { const x = jelaskan(e); if (x.kode === 'putus') this.keluar(); throw x; }
    return (st.root?.children || []).find(n => n.directory && n.name === MASTER) || (buat ? st.mkdir(MASTER) : null);
  }
  anak(f, nama, folder = false) { return (f?.children || []).find(n => !!n.directory === folder && n.name === nama); }
  async baca(f, nama) { const n = this.anak(f, nama); if (!n) return null; let b; try { b = await batas(n.downloadBuffer(), 45000, 'timeout'); } catch (e) { throw jelaskan(e); } try { return JSON.parse(new TextDecoder().decode(b)); } catch { throw new Error(`Berkas ${nama} di room ini rusak.`); } }
  async tulis(f, nama, isi) {
    const lama = (f.children || []).filter(n => !n.directory && n.name === nama), b = tk(JSON.stringify(isi)), u = f.upload({ name: nama, size: b.length }, b);
    try { await batas(new Promise((ok, g) => { u.on('error', g); u.complete.then(ok, g); }), 90000, 'timeout'); } catch (e) { throw jelaskan(e); }
    for (const n of lama) try { await n.delete(true); } catch {}
  }
  async room(nama) { const f = this.anak(await this.master(), normal(nama), true); if (!f) throw new Error(`Room ${normal(nama)} tidak ada di MEGA kantor.`); return f; }
  async daftar() {
    const m = await this.master(); return (m?.children || []).filter(n => n.directory && n.name && !n.name.startsWith('_')).map(n => ({ nama: n.name, rencana: !!this.anak(n, '_tr_rencana.json'), hp: (n.children || []).filter(x => /^_tr_progres_.+\.json$/.test(x.name)).length, undangan: !!this.anak(n, '_undangan.json') })).filter(r => r.rencana).sort((a, b) => a.nama.localeCompare(b.nama));
  }
  async rencana(nama) { const r = await this.baca(await this.room(nama), '_tr_rencana.json'); if (!r || !Array.isArray(r.titik)) throw new Error('Room ini belum punya rencana supervisi.'); return r; }
  async terbit({ room, baru, kenal, isi }) {
    const nama = normal(room); if (!nama) throw new Error('Nama room belum diisi.');
    if (!isi?.titik?.length || !isi.project?.nama) throw new Error('Nama dokumen dan titik rencana harus ada.');
    const nm = new Set; for (const t of isi.titik) { if (!t.pal || nm.has(t.pal)) throw new Error(`Nomor titik kosong atau ganda: ${t.pal || '-'}.`); nm.add(t.pal); if (!(Math.abs(t.lat) <= 90 && Math.abs(t.lon) <= 180)) throw new Error(`Koordinat ${t.pal} tidak sah.`); }
    const m = await this.master(true); let f = this.anak(m, nama, true), lama = null;
    // Room kosong sisa penerbitan yang terputus boleh dilanjutkan.
    if (baru && f && (f.children || []).some(n => !['_tipe.json', '_undangan.json'].includes(n.name))) throw Object.assign(new Error(`Room ${nama} sudah ada di MEGA kantor. Pakai nama lain.`), { kode: 'ada' });
    if (!baru) {
      if (!f) throw new Error(`Room ${nama} tidak ada lagi di MEGA kantor.`);
      lama = await this.baca(f, '_tr_rencana.json');
      if (lama && lama.versi !== kenal) throw Object.assign(new Error('Rencana di room ini sudah diubah dari MEGA kantor. Buka lagi dokumen itu dari Supervisi, Pemantauan, sebelum menerbitkan.'), { kode: 'beda' });
      if (lama?.terkunci) throw new Error('Rencana di room ini dikunci untuk BA. Buka kuncinya dulu di MEGA kantor.');
    }
    const versi = Math.max(Date.now(), (lama?.versi || 0) + 1);
    const r = { kelonggaranArah: 15, ...lama, alasan: ALASAN, ...isi, project: { ...lama?.project, ...isi.project }, v: 1, versi, terbit: versi, oleh: this.email, terkunci: null, kelompok: [],
      riwayat: [...(lama?.riwayat || []), { versi, ts: versi, oleh: this.email, titik: isi.titik.length, buffer: isi.buffer_m }] };
    try { f ||= await this.st.mkdir({ name: nama, target: m }); } catch (e) { throw jelaskan(e); }
    if (!this.anak(f, '_tipe.json')) await this.tulis(f, '_tipe.json', { tipe: 'sudeska', dibuat: versi, oleh: this.email });
    await this.tulis(f, '_tr_rencana.json', r);
    return { room: nama, versi };
  }
  // ---------- ringkasan untuk akun pelaksana ----------
  // Folder room tidak pernah dibagikan, karena _undangan.json di dalamnya membuka akses penuh ke akun MEGA. Pelaksana hanya mendapat tautan baca ke folder terpisah berisi ringkasan.json.
  async folderPantau(nama, buat) { const r = this.st.root, m = this.anak(r, PANTAU, true) || (buat ? await this.st.mkdir(PANTAU) : null); return m && (this.anak(m, normal(nama), true) || (buat ? await m.mkdir(normal(nama)) : null)); }
  async tulisRingkas(f, nama, r, pantau) { const { oleh, riwayat, ...x } = r; await this.tulis(f, 'ringkasan.json', { v: 1, room: normal(nama), waktu: Date.now(), rencana: { ...x, riwayat: (riwayat || []).map(q => ({ versi: q.versi, ts: q.ts })) }, pantau }); try { await this.sebarReferensi(f); } catch { /* dicoba lagi saat sinkron berikutnya */ } }
  // Referensi naskah untuk pelaksana: hanya naskah RPB dan dasar peraturan, ditulis ulang kalau isinya berubah.
  async sebarReferensi(f) {
    const r = this.anak(this.st.root, KODE, true), j = r && await this.baca(r, '_referensi.json'); if (!j) return;
    const L = (j.L || []).filter(x => ['surat', 'dasar'].includes(x.k) && !x.hapus), w = Math.max(0, ...(j.L || []).map(x => +x.ubah || 0)), n = `referensi-${w}.json`; if (this.anak(f, n)) return;
    await this.tulis(f, n, { v: 1, L }); for (const x of (f.children || []).filter(x => !x.directory && /^referensi-\d+\.json$/.test(x.name) && x.name !== n)) try { await x.delete(true); } catch {}
  }
  async pantau(nama) { const h = await this.hitung(nama), { rencana, ...p } = h; try { const f = await this.folderPantau(nama); if (f) await this.tulisRingkas(f, nama, rencana, p); } catch { p.ringkasGagal = true; } return p; }
  async bagikan(nama) { const { rencana, ...p } = await this.hitung(nama), f = await this.folderPantau(nama, true); try { await this.tulisRingkas(f, nama, rencana, p); return await batas(f.link(), 45000, 'timeout'); } catch (e) { throw jelaskan(e); } }
  async cabut(nama) { await this.master(); const f = await this.folderPantau(nama); if (f) try { await batas(f.unshare(), 45000, 'timeout'); } catch (e) { throw jelaskan(e); } return !!f; }
  async hitung(nama) {
    const f = await this.room(nama), r = await this.baca(f, '_tr_rencana.json'); if (!r) throw new Error('Room ini belum punya rencana supervisi.');
    const kep = await this.baca(f, '_tr_keputusan.json') || { titik: {} }, hp = []; let gagal = 0;
    for (const n of f.children.filter(x => !x.directory && /^_tr_progres_.+\.json$/.test(x.name))) try { const j = await this.baca(f, n.name); if (j?.id) hp.push(j); } catch { gagal++; }
    const g = L.potongSetelahKunci(L.gabungProgres(hp), r.terkunci), gbr = [];
    for (const d of f.children.filter(x => x.directory)) try { for (const x of (await this.baca(d, '_indeks.json'))?.foto || []) if (x.th && x.ts) gbr.push(x); } catch {}
    const samaNama = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
    const titik = {};
    for (const t of r.titik) {
      const s = L.statusTitik(g, t.pal), k = g.kunjungan[t.pal] || {}, u = (k.foto || []).find(x => x.id === s.fotoUtama), d = L.keputusanAktif(kep, g, t.pal);
      const c = u ? gbr.filter(x => Math.abs(x.ts - u.waktu) < 3000) : [], th = (c.find(x => samaNama(x.nm, u.oleh)) || (c.length === 1 ? c[0] : null))?.th;
      const lihatF = f => { const c = gbr.filter(x => Math.abs(x.ts - f.waktu) < 3000), h = (c.find(x => samaNama(x.nm, f.oleh)) || (c.length === 1 ? c[0] : null))?.th; return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(h || '') ? h : ''; };
      const dk = (k.foto || []).filter(f => f.id !== s.fotoUtama).sort((a, b) => b.waktu - a.waktu).slice(0, 4).map(f => ({ th: lihatF(f), waktu: f.waktu, oleh: String(f.oleh || ''), jarak: f.jarak ?? null }));
      const tgk = f => f && { waktu: f.waktu, oleh: String(f.oleh || ''), jarak: f.jarak ?? null, akurasi: f.akurasi ?? null, ket: String(f.ket || ''), th: lihatF(f) };
      const umpan = L.riwayatUmpan(kep, g, t.pal).map(x => ({ ts: x.ts, sebab: x.sebab, catatan: x.catatan, lama: tgk(x.lama), hasil: x.hasil, tindak: x.tindak && (x.tindak.jenis === 'foto' ? { jenis: 'foto', ...tgk(x.tindak.foto) } : x.tindak) }));
      // Tindak lanjut berupa alasan menggantikan foto lama sebagai data titik.
      const akhir = umpan[umpan.length - 1]?.tindak, lewatAlasan = akhir?.jenis === 'alasan' && !(u && u.waktu > akhir.waktu);
      titik[t.pal] = { ...(umpan.length ? { umpan } : {}), ...(u ? { idFoto: u.id } : {}), foto: s.status === 'terfoto' && !lewatAlasan ? s.jmlFoto : 0, ...(dk.length ? { dukung: dk } : {}), kode: s.kode, alasan: s.alasan, alasanKet: k.alasanKet || '', keputusan: d?.status || '', catatan: d?.catatan || '',
        ...(g.gnss?.[t.pal] ? { gnss: { lat: +g.gnss[t.pal].lat, lon: +g.gnss[t.pal].lon, a: Number.isFinite(g.gnss[t.pal].akurasi) ? g.gnss[t.pal].akurasi : null, w: g.gnss[t.pal].waktu, oleh: String(g.gnss[t.pal].oleh || '') } } : {}),
        ...(u ? { jarak: u.jarak, akurasi: u.akurasi, lat: u.lat, lon: u.lon, waktu: u.waktu, oleh: u.oleh, ket: u.ket || '', th: /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(th || '') ? th : '' } : {}) };
    }
    const teksP = (p, dari) => ({ id: String(p.id || ''), pal: String(p.pal || ''), teks: String(p.teks || '').slice(0, 500), ts: +p.ts || 0, dari }), pesan = [...(Array.isArray(kep.pesan) ? kep.pesan : []).map(p => teksP(p, '')), ...hp.flatMap(h => (Array.isArray(h.balas) ? h.balas : []).map(p => teksP(p, String(h.nama || h.id))))].filter(p => p.teks).sort((a, b) => a.ts - b.ts).slice(-300);
    const desk = Object.fromEntries(Object.entries((await this.baca(f, '_tr_desk.json'))?.titik || {}).map(([k, { oleh, ...x }]) => [k, x]));
    return { rencana: r, versi: r.versi, pesan, desk, terkunci: !!r.terkunci, titik, gagal, hp: hp.map(h => ({ nama: String(h.nama || h.id), ts: +h.tsSync || 0, apk: String(h.versiApk || '').slice(0, 20), baca: +h.bacaPesan || 0 })) };
  }
  // pal boleh satu nomor atau daftar nomor; untuk daftar, foto berisi {nomor: foto}
  async putuskan(nama, pal, status, catatan = '', { sebab = '', foto = '' } = {}) {
    if (!['diterima', 'wajar', 'minta_ulang'].includes(status)) throw new Error('Keputusan tidak dikenal.');
    if (status === 'minta_ulang' && !sebab) throw new Error('Pilih dulu alasan perbaikannya.');
    const f = await this.room(nama), r = await this.baca(f, '_tr_rencana.json'); if (r?.terkunci) throw new Error('Rencana di room ini dikunci untuk BA.');
    const k = await this.baca(f, '_tr_keputusan.json') || { v: 1, titik: {} }, T = k.titik ||= {}, ts = Date.now();
    for (const p of [].concat(pal)) { const a = T[p]; T[p] = { status, catatan, sebab, foto: typeof foto === 'object' ? foto[p] || '' : foto, tenggat: '', oleh: this.email, ts, riwayat: [...(a?.riwayat || []), ...(a ? [{ status: a.status, catatan: a.catatan, sebab: a.sebab || '', foto: a.foto || '', ts: a.ts, oleh: a.oleh, tenggat: a.tenggat }] : [])] }; }
    k.diubah = Date.now(); await this.tulis(f, '_tr_keputusan.json', k); return true;
  }
  // Penilaian desk per titik. Berkasnya terpisah supaya tidak bertabrakan dengan keputusan; per titik yang terakhir diisi yang berlaku.
  async nilai(nama, L) {
    const f = await this.room(nama); if ((await this.baca(f, '_tr_rencana.json'))?.terkunci) throw new Error('Rencana di room ini dikunci untuk BA.');
    const k = await this.baca(f, '_tr_desk.json') || { v: 1, titik: {} }; for (const [pal, n] of Object.entries(L)) if (!(k.titik[pal]?.ts > n.ts)) k.titik[pal] = { v: n.v, c: n.c || '', f: n.f || '', ts: n.ts, oleh: this.email };
    k.diubah = Date.now(); await this.tulis(f, '_tr_desk.json', k); return true;
  }
  // Foto ukuran penuh dicari dari waktu potret dan nama pelaksananya di indeks tiap folder.
  async fotoAsli(nama, waktu, oleh) {
    const f = await this.room(nama), C = [], s = x => String(x || '').trim().toLowerCase();
    for (const d of f.children.filter(x => x.directory)) try { for (const x of (await this.baca(d, '_indeks.json'))?.foto || []) if (x.f && Math.abs(x.ts - waktu) < 3000) C.push([d, x]); } catch {}
    const c = C.find(([, x]) => s(x.nm) === s(oleh)) || (C.length === 1 ? C[0] : null), n = c && (c[0].children || []).find(x => !x.directory && x.name === c[1].f); if (!n) throw new Error('Foto asli titik ini belum ada di MEGA kantor.');
    return URL.createObjectURL(new Blob([await batas(n.downloadBuffer(), 90000, 'timeout')], { type: /\.png$/i.test(n.name) ? 'image/png' : 'image/jpeg' }));
  }
  // Pesan kantor ikut di berkas keputusan supaya HP mengambilnya sekaligus. Balasan pelaksana ada di laporan HP masing-masing.
  async pesan(nama, { pal = '', teks }) {
    teks = String(teks || '').trim().slice(0, 500); if (!teks) throw new Error('Pesannya masih kosong.');
    const f = await this.room(nama), k = await this.baca(f, '_tr_keputusan.json') || { v: 1, titik: {} }, p = { id: 'k' + Date.now().toString(36) + acak(2).join(''), pal: String(pal), teks, ts: Date.now(), oleh: this.email };
    k.pesan = [...(k.pesan || []), p].slice(-300); k.diubah = p.ts; await this.tulis(f, '_tr_keputusan.json', k); return { id: p.id, pal: p.pal, teks, ts: p.ts, dari: '' };
  }
  qr(u) { try { const q = qrcode(0, 'M'); q.addData(u.linkQr); q.make(); return q.createDataURL(4, 8); } catch { return ''; } }
  async undangan(nama) { const u = await this.baca(await this.room(nama), '_undangan.json'); return u?.link && u.kode ? { ...u, qr: this.qr(u) } : null; }
  // Undangan memuat akses akun MEGA yang disegel, jadi kata sandi diperiksa dulu lalu langsung dilupakan.
  async undang(nama, sandi, kode2) {
    const f = await this.room(nama); if (!sandi) throw new Error('Isi kata sandi MEGA.');
    if (kode2) throw new Error('Akun dengan verifikasi 2 langkah tidak bisa dipakai pelaksana.');
    const st = await this.buka({ email: this.email, password: String(sandi) }); try { st.close?.(); } catch {}
    const lama = await this.baca(f, '_undangan.json').catch(() => null), u = await this.pendekkan(await segel(f.name, this.email, String(sandi)), lama?.pendek); await this.tulis(await this.room(nama), '_undangan.json', u); return { ...u, qr: this.qr(u) };
  }
  // Link pendek baru dipakai kalau folder milik akun ini sudah dicatat di tautan.json; selain itu undangan memakai link panjang.
  async statusPendek() {
    if (this.pdk?.aktif) return this.pdk; const r = await fetch('tautan.json', { cache: 'no-cache' }), j = r.ok ? await r.json() : {};
    await this.master(); const f = this.anak(this.st.root, TAUTAN, true); return this.pdk = { aktif: !!(j.folder && f && await batas(f.link(), 45000, 'timeout') === j.folder) };
  }
  async folderPendek() { await this.master(true); try { const f = this.anak(this.st.root, TAUTAN, true) || await this.st.mkdir(TAUTAN); return await batas(f.link(), 45000, 'timeout'); } catch (e) { throw jelaskan(e); } }
  async pendekkan(u, pendek) {
    try {
      if (!(await this.statusPendek()).aktif) return u; const f = this.anak(this.st.root, TAUTAN, true), panjang = u.panjang || u.link;
      if (!pendek) { const n = namaPdk(u.room); let x = n; for (let i = 2; this.anak(f, await berkasPdk(x)); i++) x = `${n}-${i}`; pendek = `${x}-${Array.from(acak(6), v => KECIL[v % KECIL.length]).join('')}`; }
      await this.tulis(f, await berkasPdk(pendek.slice(0, -7)), await segelPdk(panjang, pendek.slice(-6), u.kode));
      const link = URL_PDK + '#' + pendek; return { ...u, pendek, panjang, link, linkQr: link + '&k=' + u.kode };
    } catch { return u; }
  }
  // Room dan undangan untuk satu Insker. Nama yang sudah dipakai Insker lain diberi angka di belakangnya.
  async siapkan({ room, id, ada }) {
    const m = await this.master(true), dasar = normal(room); if (!dasar) throw new Error('Nama room belum diisi.'); let f, nama = dasar;
    for (let i = 1; ; i++) { if (i > 1) nama = `${dasar.slice(0, 36).trim()} ${i}`; f = this.anak(m, nama, true); if (ada || !f || !f.children?.length || (await this.baca(f, '_tipe.json'))?.insker === id) break; }
    if (!f && ada) throw new Error(`Room ${nama} tidak ada lagi di MEGA kantor.`);
    if (!f?.children?.length) { try { f ||= await this.st.mkdir({ name: nama, target: m }); } catch (e) { throw jelaskan(e); } await this.tulis(f, '_tipe.json', { tipe: 'sudeska', dibuat: Date.now(), oleh: this.email, insker: id }); }
    let u = await this.baca(f, '_undangan.json'); if (!(u?.kode && String(u.panjang || u.link).startsWith(URL_HP + '#'))) u = await this.undang(nama, await this.sandiKu(m)); else if (!u.pendek) { const p = await this.pendekkan(u); if (p.pendek) { await this.tulis(this.anak(await this.master(), nama, true), '_undangan.json', p); u = p; } }
    return { room: nama, link: u.link, kode: u.kode };
  }
  // Setelah halaman dimuat ulang, kata sandi diambil dari undangan lain di akun MEGA yang sama, supaya tidak perlu diketik lagi.
  async sandiKu(m) {
    if (this.#sandi) return this.#sandi; const F = (m.children || []).map(d => this.anak(d, '_undangan.json') && d).filter(Boolean).sort((a, b) => (this.anak(b, '_undangan.json').timestamp || 0) - (this.anak(a, '_undangan.json').timestamp || 0));
    for (const d of F.slice(0, 5)) try { const [, e, s] = await bukaSegel(await this.baca(d, '_undangan.json')); if (s && e.toLowerCase() === this.email.toLowerCase()) return s; } catch { /* undangan bentuk lama */ }
    throw new Error('Undangan pertama perlu login baru. Keluar, lalu masuk lagi dengan kata sandi MEGA kantor.');
  }
  // ---------- kode RPB dan Insker ----------
  // Satu file per kode di folder SUDESKA_KODE akun MEGA kantor, terpisah dari folder foto pelaksana.
  async folderKode(buat) { await this.master(); const r = this.st.root; return this.anak(r, KODE, true) || (buat ? this.st.mkdir(KODE) : null); }
  async ambilKode(k) { const f = await this.folderKode(); return f ? this.baca(f, k + '.json') : null; }
  async kirimKode(k, isi) { await this.tulis(await this.folderKode(true), k + '.json', isi); }
}
// Akun pelaksana: membaca ringkasan lewat tautan baca, tanpa sambungan ke akun MEGA kantor.
class Baca {
  constructor(rooms) { this.rooms = rooms; }
  info() { return { terhubung: this.rooms.length > 0, tersimpan: false, email: '' }; }
  daftar() { return this.rooms.map(r => ({ nama: r.nama })); }
  async ringkas(nama) {
    const r = this.rooms.find(x => x.nama === nama); if (!r) throw new Error('Dokumen ini tidak dibagikan ke akun Anda.');
    try {
      const f = mega.File.fromURL(r.link, { api: new mega.API(false, { fetch: ambil }) }); await batas(f.loadAttributes(), 45000, 'timeout');
      const n = (f.children || []).filter(x => x.name === 'ringkasan.json').sort((a, b) => b.timestamp - a.timestamp)[0]; if (!n) throw new Error('kosong');
      const j = JSON.parse(new TextDecoder().decode(await batas(n.downloadBuffer(), 60000, 'timeout'))); if (!Array.isArray(j.rencana?.titik) || !j.pantau?.titik) throw new Error('kosong'); return j;
    } catch (e) { if (/kosong|JSON/.test(e.message)) throw new Error('Ringkasan dokumen ini belum ada. Minta kantor menekan Sinkron.'); if (/-9\b|-11\b|-16\b|ENOENT|EACCESS|EBLOCKED/.test(e.message)) throw new Error('Akses ke dokumen ini sudah dicabut. Hubungi kantor.'); throw jelaskan(e); }
  }
  async rencana(nama) { return (await this.ringkas(nama)).rencana; }
  async referensi() {
    let baru = null; for (const r of this.rooms) try { const f = mega.File.fromURL(r.link, { api: new mega.API(false, { fetch: ambil }) }); await batas(f.loadAttributes(), 45000, 'timeout'); for (const n of f.children || []) { const m = /^referensi-(\d+)\.json$/.exec(n.name || ''); if (m && (!baru || +m[1] > baru.w)) baru = { w: +m[1], n }; } } catch { /* room lain masih bisa dipakai */ }
    return baru ? JSON.parse(new TextDecoder().decode(await batas(baru.n.downloadBuffer(), 60000, 'timeout'))).L : null;
  }
  // Hitungan untuk daftar dokumen: selesai, perlu koreksi, diperiksa kantor, belum dikerjakan.
  async kemajuan(nama) {
    const { rencana: r, pantau: p, waktu } = await this.ringkas(nama), A = r.kodeAktif || ['P01', 'P02', 'P03', 'P04', 'P08'], h = { selesai: 0, ulang: 0, periksa: 0, belum: 0, semua: r.titik.length, waktu, kunci: !!p.terkunci };
    for (const { pal } of r.titik) { const t = p.titik[pal] || {}, k = t.keputusan; h[k === 'minta_ulang' ? 'ulang' : k === 'tunggu' ? 'periksa' : t.foto ? (t.kode || []).some(c => A.includes(c)) && k !== 'wajar' && !(k === 'diterima' && t.umpan) ? 'periksa' : 'selesai' : t.alasan ? k === 'diterima' ? 'selesai' : 'periksa' : 'belum']++; }
    return h;
  }
  async pantau(nama) { const j = await this.ringkas(nama); return { ...j.pantau, waktu: j.waktu }; }
}
window.SudeskaMega = { Space, Baca, segel };
})();

