// Pintu masuk. Bagian lain aplikasi baru dimuat setelah akun cocok.
// Ini situs statis tanpa server, jadi login ini mengatur menu, bukan mengunci kode programnya. Data kantor tetap dikunci oleh MEGA:
// admin perlu kata sandi MEGA, sedangkan akun pelaksana hanya membawa tautan baca ke folder ringkasan (SUDESKA_PANTAU).
(() => {
const BAGIAN = ['pustaka/proj4.js', 'pustaka/ol.js', 'pustaka/ukur.js', 'pustaka/fflate.js', 'pustaka/shp.min.js', 'logika.js', 'mega.js', 'tempel.js', 'spasial.js', 'jembatan.js', 'inti.js'];
const V = document.querySelector('meta[name=versi]').content, SESI = 'sudeska_masuk', KARTU = 'sudeska_akun', HURUF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', PUTAR = 600000;
const tk = t => new TextEncoder().encode(t), rapi = e => String(e || '').trim().toLowerCase(), hex = a => [...new Uint8Array(a)].map(x => x.toString(16).padStart(2, '0')).join(''), dariHex = s => Uint8Array.from(s.match(/../g), x => parseInt(x, 16));
const b64 = a => { let s = ''; for (const x of a) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, db64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), acak = n => crypto.getRandomValues(new Uint8Array(n));
const sari = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', t)), sambung = (...L) => Uint8Array.from(L.flatMap(x => [...x]));
const pbkdf = async (p, garam, n, bit) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: garam, iterations: n }, await crypto.subtle.importKey('raw', p, 'PBKDF2', false, ['deriveBits']), bit));
// scrypt (RFC 7914), sama dengan yang dipakai Sudeska versi desktop
async function scrypt(p, garam, N = 32768, r = 8) {
  const n = 32 * r, B = new Uint32Array((await pbkdf(p, garam, 1, n * 32)).buffer), V = new Uint32Array(N * n), Y = new Uint32Array(n), x = new Uint32Array(16), z = new Uint32Array(16);
  const R = (a, b, c, d, k) => { x[a] ^= (d = x[b] + x[c] | 0) << k | d >>> 32 - k; };
  const campur = X => {
    z.set(X.subarray(n - 16));
    for (let i = 0; i < 2 * r; i++) {
      for (let j = 0; j < 16; j++) x[j] = z[j] ^= X[i * 16 + j];
      for (let k = 0; k < 4; k++) { R(4,0,12,0,7); R(8,4,0,0,9); R(12,8,4,0,13); R(0,12,8,0,18); R(9,5,1,0,7); R(13,9,5,0,9); R(1,13,9,0,13); R(5,1,13,0,18); R(14,10,6,0,7); R(2,14,10,0,9); R(6,2,14,0,13); R(10,6,2,0,18); R(3,15,11,0,7); R(7,3,15,0,9); R(11,7,3,0,13); R(15,11,7,0,18);
        R(1,0,3,0,7); R(2,1,0,0,9); R(3,2,1,0,13); R(0,3,2,0,18); R(6,5,4,0,7); R(7,6,5,0,9); R(4,7,6,0,13); R(5,4,7,0,18); R(11,10,9,0,7); R(8,11,10,0,9); R(9,8,11,0,13); R(10,9,8,0,18); R(12,15,14,0,7); R(13,12,15,0,9); R(14,13,12,0,13); R(15,14,13,0,18); }
      for (let j = 0; j < 16; j++) z[j] = z[j] + x[j] | 0;
      Y.set(z, (i >> 1) * 16 + (i & 1 ? n / 2 : 0));
    }
    X.set(Y);
  };
  for (let i = 0; i < N; i++) { V.set(B, i * n); campur(B); }
  for (let i = 0; i < N; i++) { const j = B[n - 16] & N - 1; for (let k = 0; k < n; k++) B[k] ^= V[j * n + k]; campur(B); }
  return pbkdf(p, new Uint8Array(B.buffer), 1, 256);
}
// ---------- akun ----------
async function admin(email, sandi) { const A = window.ADMIN, h = await scrypt(tk(sandi.normalize('NFC')), dariHex(A.garam)); return hex(await pbkdf(sambung(h, await sari(tk(email))), dariHex(A.garam2), A.putar, 256)) === A.hasil; }
const kunci = async (email, sandi, garam, untuk) => crypto.subtle.importKey('raw', await pbkdf(tk(sandi.toUpperCase().replace(/[^A-Z0-9]/g, '') + '|' + email), garam, PUTAR, 256), 'AES-GCM', false, [untuk]);
// Kartu akun pelaksana: [1][garam 16][iv 12][AES-GCM]. Kata sandinya dibuat acak 60 bit dan dikirim terpisah dari tautannya.
async function buatKartu({ email, nama, rooms }) {
  email = rapi(email); const s = Array.from(acak(12), x => HURUF[x % 32]).join(''), garam = acak(16), iv = acak(12);
  const isi = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await kunci(email, s, garam, 'encrypt'), tk(JSON.stringify({ email, nama, rooms, dibuat: Date.now() }))));
  return { link: new URL('./', location.href).href.split('#')[0] + '#akun=' + b64(sambung([1], garam, iv, isi)), sandi: s.match(/.{4}/g).join('-') };
}
const kartu = () => { try { return JSON.parse(localStorage.getItem(KARTU)) || []; } catch { return []; } };
async function petugas(email, sandi) {
  const K = kartu();
  for (const k of K) try {
    const b = db64(k), a = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(17, 29) }, await kunci(email, sandi, b.slice(1, 17), 'decrypt'), b.slice(29))));
    if (a.email === email && Array.isArray(a.rooms)) return { peran: 'petugas', email, nama: String(a.nama || email), rooms: a.rooms };
  } catch { /* bukan kartu ini */ }
  return null;
}
// Akun admin adalah akun MEGA kantor, jadi login ini sekaligus menyambungkan MEGA. Kalau MEGA tidak bisa dipakai, kata sandi cadangan tetap membuka aplikasi.
let ruangMega = null, ketMega = ''; const sudah = {};
const muatB = src => sudah[src] ||= new Promise((ok, g) => { const s = document.createElement('script'); s.src = src + (src.startsWith('pustaka/megajs') ? '' : '?v=' + V); s.onload = ok; s.onerror = () => { delete sudah[src]; g(new Error('Bagian aplikasi tidak terunduh. Periksa jaringan, lalu coba lagi.')); }; document.body.append(s); });
async function lewatMega(email, sandi, tetap) {
  ruangMega = null; ketMega = ''; const A = window.ADMIN; if (hex(await pbkdf(tk(email), dariHex(A.garam2), A.putar, 256)) !== A.surel) return false;
  try { for (const u of ['pustaka/megajs.umd.js', 'logika.js', 'mega.js']) await muatB(u); const S = new SudeskaMega.Space(); await S.masuk({ email, sandi, ingat: true, tetap }); ruangMega = S; return true; }
  catch (e) { ketMega = e.kode === '2fa' ? 'Akun MEGA ini memakai verifikasi 2 langkah, jadi tidak bisa tersambung otomatis.' : e.message; return false; }
}
let salah = 0, tahan = 0;
async function cocokkan(email, sandi, tetap) {
  const sisa = Math.ceil((tahan - Date.now()) / 1000); if (sisa > 0) throw new Error(`Terlalu banyak percobaan. Coba lagi ${sisa} detik lagi.`);
  email = rapi(email); const a = await petugas(email, sandi) || (await lewatMega(email, sandi, tetap) || await admin(email, sandi) ? { peran: 'admin', email, nama: 'Admin', rooms: [], mega: !!ruangMega, ketMega } : null);
  if (!a && ketMega && !/kata sandi/.test(ketMega)) throw new Error(ketMega); if (!a) { if (++salah >= 5) { salah = 0; tahan = Date.now() + 30000; } throw new Error('Email atau kata sandi salah. Pelaksana: buka dulu tautan akun dari kantor di perangkat ini.'); }
  salah = 0; return a;
}
// ---------- membuka aplikasi ----------
async function buka(a) {
  window.SESI = { ...a, space: ruangMega, id: hex(await sari(tk(a.email))).slice(0, 12), buatKartu, keluar() { localStorage.removeItem(SESI); localStorage.removeItem('sudeska_mega'); sessionStorage.clear(); location.reload(); } };
  document.body.classList.remove('terkunci'); document.getElementById('pintu').remove();
  for (const src of BAGIAN) await muatB(src);
}
// ---------- pembaruan otomatis ----------
// Versi baru dipasang sendiri saat layar tidak dipakai 45 detik, tab ditinggal, atau halaman baru dibuka. Pekerjaan disimpan dulu.
const awal = Date.now(); let terakhir = 0, baruV = '', bar = null, proses = false;
for (const n of ['pointerdown', 'keydown', 'wheel', 'input']) addEventListener(n, () => { terakhir = Date.now(); }, { capture: true, passive: true });
async function muatUlang(paksa) {
  if (proses || !baruV) return; const c = JSON.parse(sessionStorage.getItem('sudeska_coba') || '{}'); if (!paksa && c.v === baruV && Date.now() - c.t < 120000) return;
  const luang = document.hidden || !terakhir && Date.now() - awal < 8000 || Date.now() - Math.max(terakhir, awal) > 45000; if (!paksa && (!luang || document.querySelector('dialog[open],.nsk'))) return;
  proses = true; try { if (window.sebelumMuatUlang && !await window.sebelumMuatUlang()) { if (paksa) alert('Simpan dokumen dan selesaikan pekerjaan yang sedang berjalan dulu, lalu coba lagi.'); return; } await fetch(location.href.split('#')[0], { cache: 'reload' }); sessionStorage.setItem('sudeska_coba', JSON.stringify({ v: baruV, t: Date.now() })); location.reload(); } catch { /* sinyal putus: dicoba lagi */ } finally { proses = false; }
}
async function periksaVersi() {
  try { const j = await (await fetch('versi.json?t=' + Date.now(), { cache: 'no-store' })).json(); if (!/^[0-9a-f]{12}$/.test(j.v) || j.v === V) return; baruV = j.v; } catch { return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'pbaru'; bar.setAttribute('role', 'status'); const b = document.createElement('button'); b.textContent = 'Perbarui sekarang'; b.onclick = () => muatUlang(true); bar.append('Versi baru siap dan akan dipasang otomatis.', b); document.documentElement.append(bar); }
  muatUlang();
}
periksaVersi(); setInterval(periksaVersi, 300000); setInterval(muatUlang, 5000); addEventListener('online', periksaVersi); document.addEventListener('visibilitychange', () => document.hidden ? muatUlang() : periksaVersi());
const gagalMuat = () => { document.body.textContent = 'Aplikasi gagal dimuat. Periksa internet, lalu muat ulang halaman.'; };
let kini = null; try { kini = JSON.parse(sessionStorage.getItem(SESI) || localStorage.getItem(SESI)); } catch { /* masuk lagi */ }
const t = /^#akun=([\w-]{60,})$/.exec(location.hash);
if (t) { localStorage.setItem(KARTU, JSON.stringify([t[1], ...kartu().filter(x => x !== t[1])].slice(0, 8))); history.replaceState(null, '', location.pathname); kini = null; sessionStorage.removeItem(SESI); localStorage.removeItem(SESI); document.getElementById('p-baru').hidden = false; }
// Sesi admin dari versi lama belum tersambung ke MEGA, jadi masuk sekali lagi.
const ulang = kini?.peran === 'admin' && kini.mega === undefined;
if (!ulang && kini?.email && ['admin', 'petugas'].includes(kini.peran)) return void buka(kini).catch(gagalMuat);
const $ = i => document.getElementById(i); $('pintu').hidden = false; fetch('mobile/versi.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { const a = document.createElement('a'); a.href = 'mobile/Sudeska-Mobile.apk'; a.download = ''; a.textContent = 'Unduh APK'; $('p-apk')?.replaceChildren(`Sudeska Mobile untuk Android, versi ${j.nama}. `, a); $('p-apk').hidden = false; }).catch(() => {}); if (ulang) { $('p-email').value = kini.email; $('p-ket').textContent = 'Masuk sekali lagi supaya MEGA kantor tersambung otomatis.'; $('p-sandi').focus(); } else $('p-email').focus();
$('p-lihat').onchange = e => { $('p-sandi').type = e.target.checked ? 'text' : 'password'; };
$('p-form').onsubmit = async e => {
  e.preventDefault(); const b = $('p-form').querySelector('button'), k = $('p-ket'); b.disabled = true; b.textContent = 'Memeriksa…'; k.textContent = ''; await new Promise(ok => setTimeout(ok, 30));
  let a; try { a = await cocokkan($('p-email').value, $('p-sandi').value, $('p-tetap').checked); } catch (x) { k.textContent = x.message; b.disabled = false; b.textContent = 'Masuk'; $('p-sandi').value = ''; $('p-sandi').focus(); return; }
  localStorage.removeItem(SESI); sessionStorage.removeItem(SESI); ($('p-tetap').checked ? localStorage : sessionStorage).setItem(SESI, JSON.stringify(a)); buka(a).catch(gagalMuat);
};
})();
