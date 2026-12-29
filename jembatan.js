// Pengganti bagian desktop untuk browser: memilih dan menyimpan file, dokumen, PDF, akun, kode, dan sambungan MEGA kantor.
// inti.js hanya mengenal window.aplikasi. Kalau nanti ada server kantor, cukup isi file ini yang diganti.
(() => {
const $ = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e; };
let perintah = () => {};
const AK = window.SESI, PET = AK.peran === 'petugas', LACI = PET ? 'sudeska_' + AK.id : 'sudeska'; // tiap akun punya penyimpanan sendiri di browser
// ---------- penyimpanan browser ----------
const db = new Promise((ok, g) => { const r = indexedDB.open(LACI, 1); r.onupgradeneeded = () => { for (const n of ['umum', 'pdf', 'kode']) r.result.createObjectStore(n); }; r.onsuccess = () => ok(r.result); r.onerror = () => g(new Error('Penyimpanan browser tidak bisa dipakai. Matikan mode penyamaran, lalu coba lagi.')); }); db.catch(() => {});
const kv = async (n, mode, f) => { const t = (await db).transaction(n, mode), r = f(t.objectStore(n)); return new Promise((ok, g) => { t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => g(new Error(t.error?.name === 'QuotaExceededError' ? 'Penyimpanan browser penuh.' : 'Penyimpanan browser gagal ditulis.')); }); };
const ambil = (n, k) => kv(n, 'readonly', s => s.get(k)), taruh = (n, k, v) => kv(n, 'readwrite', s => s.put(v, k)), hapus = (n, k) => kv(n, 'readwrite', s => s.delete(k));
// Satu tab saja yang memegang salinan otomatis, supaya dua tab tidak saling menimpa.
let utama = true; const kunciTab = new Promise(ok => { if (!navigator.locks) return ok(); navigator.locks.request(LACI + '-proyek', { ifAvailable: true }, k => { utama = !!k; ok(); return k && new Promise(() => {}); }).catch(() => ok()); });
// ---------- jendela kecil ----------
function jendela(isi, lebar) { const d = $('dialog', { className: 'jdl' }, isi); if (lebar) d.style.width = lebar; document.body.append(d); d.addEventListener('close', () => d.remove()); d.addEventListener('keydown', e => e.stopPropagation()); d.showModal(); return d; }
function tanya(judul, ket, tombol) { return new Promise(ok => { const b = tombol.map(([k, n, u]) => $('button', { textContent: n, className: u ? 'main' : '', value: k })), d = jendela($('form', { method: 'dialog' }, $('h2', { textContent: judul }), $('p', { textContent: ket }), $('div', { className: 'jtb' }, ...b))); d.addEventListener('close', () => ok(d.returnValue || null)); }); }
const isian = (nama, a = {}) => { const i = $('input', { type: 'text', autocomplete: 'off', ...a }); return [$('label', { className: 'fl' }, nama, i), i]; };
// ---------- file ----------
const DATA = '.shp,.dbf,.prj,.shx,.cpg,.zip,.geojson,.json,.kml,.kmz,.gpx', PILIH = { basis: [DATA + ',.csv,.txt,.xlsx', 1], data: [DATA + ',.csv,.txt,.tif,.tiff,.tfw,.png,.jpg,.jpeg,.webp,.pgw,.jgw,.wld', 1], kawasan: [DATA, 1], areal: [DATA, 1], rpb: [DATA + ',.pdf', 1], naskah: ['.pdf'], referensi: ['.docx'], pdfsah: ['.pdf'], gnss: [DATA + ',.csv,.txt', 1], titik: ['.csv,.txt'], foto: ['.jpg,.jpeg', 1] };
const file = new Map; let nFile = 0; const IRING = /\.(dbf|prj|shx|cpg|sbn|sbx|qmd|qpj|tfw|pgw|jgw|wld|xml)$/i;
function daftar(L) { L = [...L]; const u = L.filter(f => !IRING.test(f.name)); return (u.length ? u : L).map(f => { const path = `web:${++nFile}/${f.name}`; file.set(path, { f, iring: L.filter(x => x !== f && IRING.test(x.name)) }); return { path, name: f.name }; }); }
const cari = p => { const x = file.get(p); if (!x) throw new Error('File itu perlu dipilih lagi.'); return x; }, bytes = async f => { try { return new Uint8Array(await f.arrayBuffer()); } catch { throw new Error(`${f.name} tidak bisa dibaca. Pilih lagi filenya.`); } };
const pilihFile = (accept, multiple) => new Promise(ok => { const i = $('input', { type: 'file', accept, multiple: !!multiple }); i.onchange = () => ok([...i.files]); i.oncancel = () => ok([]); i.click(); });
const namaAman = n => String(n).replace(/[\/\\:*?"<>|\u0000-\u001f]/g, '-').slice(0, 180);
function unduh(nama, data) { nama = namaAman(nama); const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])), a = $('a', { href: u, download: nama }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); return nama; }
// ---------- PDF ----------
async function simpanPdf(b) { if (b.length > 50e6) throw new Error('Naskah PDF lebih dari 50 MB. Perkecil dulu, lalu coba lagi.'); if (!new TextDecoder('latin1').decode(b.subarray(0, 1024)).includes('%PDF-')) throw new Error('File itu bukan PDF.'); const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join(''); await taruh('pdf', id, b); return id; }
const isiPdf = async id => { const b = await ambil('pdf', id); if (!b) throw new Error('PDF itu tidak ada di browser ini. Pilih lagi filenya.'); return b; };
let gbr = { id: null };
async function gambarPdf(id, i) {
  await Spasial.muat('pustaka/pdf.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = 'pustaka/pdf.worker.js';
  if (gbr.id !== id) { gbr.d?.then(d => d.destroy()).catch(() => {}); gbr = { id, d: isiPdf(id).then(b => pdfjsLib.getDocument({ data: b.slice(), isEvalSupported: false }).promise) }; gbr.d.catch(() => { gbr = { id: null }; }); }
  const h = await (await gbr.d).getPage(i + 1), v = h.getViewport({ scale: 1 }), w = h.getViewport({ scale: Math.min(3, 1400 / v.width) }), c = $('canvas', { width: Math.round(w.width), height: Math.round(w.height) }); await h.render({ canvasContext: c.getContext('2d'), viewport: w }).promise;
  return new Uint8Array(await (await new Promise(ok => c.toBlob(ok, 'image/png'))).arrayBuffer());
}
const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); }, db64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
// ---------- dokumen ----------
// Format filenya sama dengan versi desktop (.sumbu), jadi dokumen lama tetap bisa dibuka.
const proyek = { nama: null, gagang: null };
async function kemas(teks) { const L = {}; for (const id of new Set([...teks.matchAll(/"pdf":\{"id":"([0-9a-f]{64})"/g)].map(m => m[1]))) { const b = await ambil('pdf', id); if (b) L[id] = b64(b); } return fflate.gzipSync(new TextEncoder().encode(JSON.stringify({ format: 'sumbu-prasasti', versi: 1, penyimpan: nama(), isi: teks, ...(Object.keys(L).length ? { lampiran: L } : {}) })), { level: 4 }); }
async function buka(f, gagang) {
  let j; try { j = JSON.parse(new TextDecoder().decode(fflate.gunzipSync(await bytes(f)))); } catch { throw new Error('File dokumen ini rusak atau bukan dokumen Sudeska.'); }
  if (j.format !== 'sumbu-prasasti' || typeof j.isi !== 'string') throw new Error('File ini bukan dokumen Sudeska.'); if (j.versi > 1) throw new Error('Dokumen ini dibuat dengan versi aplikasi yang lebih baru.');
  for (const b of Object.values(j.lampiran || {})) try { await simpanPdf(db64(b)); } catch { /* lampiran rusak: dokumen tetap dibuka */ }
  proyek.nama = f.name.replace(/\.(sudeska|sumbu)$/i, ''); proyek.gagang = gagang || null; return { isi: j.isi, nama: proyek.nama };
}
const JENIS = [{ description: 'Dokumen Sudeska', accept: { 'application/octet-stream': ['.sudeska', '.sumbu'] } }], batal = e => { if (e.name === 'AbortError') return null; throw e; };
// Sepuluh dokumen terakhir yang disimpan atau dibuka di browser ini. Salinannya dipakai kalau file aslinya tidak bisa dibaca.
async function catatPr(isi) {
  try {
    const L = await ambil('umum', 'riwayat') || [], lama = L.find(x => x.nama === proyek.nama), id = lama?.id || 'pr-' + Date.now().toString(36); await taruh('umum', id, isi);
    const B = [{ id, nama: proyek.nama, waktu: Date.now(), gagang: proyek.gagang }, ...L.filter(x => x !== lama)]; for (const x of B.splice(10)) await hapus('umum', x.id); await taruh('umum', 'riwayat', B);
  } catch { /* penyimpanan penuh: file dokumennya sendiri tetap aman */ }
}
async function bukaRiwayat(x) {
  if (x.gagang) try { if (await x.gagang.requestPermission({ mode: 'read' }) === 'granted') return await buka(await x.gagang.getFile(), x.gagang); } catch { /* file dipindah atau dihapus */ }
  const isi = await ambil('umum', x.id); if (!isi) throw new Error('Salinan dokumen ini sudah tidak ada. Pilih filenya di komputer.'); proyek.nama = x.nama; proyek.gagang = null; return { isi, nama: x.nama };
}
const pilihPr = async () => { if (window.showOpenFilePicker) { const L = await showOpenFilePicker({ types: JENIS }).catch(batal); return L ? buka(await L[0].getFile(), L[0]) : null; } const [f] = await pilihFile('.sudeska,.sumbu'); return f ? buka(f) : null; };
async function dialogPr() {
  const L = await ambil('umum', 'riwayat').catch(() => null) || []; return new Promise((ok, g) => {
    const ket = $('p', { className: 'ket' }), jalan = f => async () => { try { const r = await f(); if (r) { hasil = r; d.close(); } } catch (e) { ket.textContent = e.message; ket.className = 'ket salah'; } }; let hasil = null; ket.setAttribute('role', 'alert');
    const d = jendela($('div', {}, $('h2', { textContent: 'Buka dokumen' }), $('p', { textContent: L.length ? 'Dokumen terakhir di browser ini:' : 'Belum ada dokumen yang disimpan dari browser ini. Pilih file dokumen (.sudeska) di komputer Anda, biasanya di folder Downloads.' }),
      ...(L.length ? [$('div', { className: 'dpr' }, ...L.map(x => $('button', { type: 'button', onclick: jalan(() => bukaRiwayat(x)) }, $('b', { textContent: x.nama }), $('span', { textContent: new Date(x.waktu).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) }))))] : []),
      ket, $('div', { className: 'jtb' }, $('button', { type: 'button', textContent: 'Batal', onclick: () => d.close() }), $('button', { type: 'button', className: 'main', textContent: 'Pilih file di komputer…', onclick: jalan(pilihPr) }))));
    d.addEventListener('close', () => ok(hasil));
  });
}
// ---------- akun ----------
const KN = PET ? 'sudeska_nama_' + AK.id : 'sudeska_nama', nama = () => localStorage.getItem(KN) || AK.nama;
function bukaAkun() {
  const [l, i] = isian('Nama', { value: nama(), maxLength: 80 }), d = jendela($('form', { method: 'dialog' }, $('h2', { textContent: PET ? 'Akun pelaksana' : 'Akun admin' }), $('p', { textContent: AK.email }), l, $('p', { className: 'mut', textContent: 'Nama dipakai sebagai penyimpan di kode RPB dan Insker.' }),
    $('div', { className: 'jtb' }, $('button', { type: 'button', textContent: 'Keluar', onclick: () => AK.keluar() }), ...(PET ? [] : [$('button', { type: 'button', textContent: 'Akun pelaksana…', onclick: () => { d.close(); bukaPetugas(); } })]), $('button', { textContent: 'Tutup', type: 'button', onclick: () => d.close() }), $('button', { textContent: 'Simpan', className: 'main', value: 'ok' }))));
  d.addEventListener('close', () => { if (d.returnValue === 'ok') { localStorage.setItem(KN, i.value.trim()); perintah('akun'); } });
}
const tombolSalin = (n, t) => $('button', { type: 'button', textContent: n, onclick: async e => { await navigator.clipboard.writeText(t); e.target.textContent = 'Tersalin'; setTimeout(() => { e.target.textContent = n; }, 1500); } });
function bukaPetugas() {
  if (!sambung()) return void tanya('Hubungkan MEGA kantor dulu', 'Akun pelaksana memuat tautan baca ke ringkasan dokumen di MEGA kantor.', [['', 'Batal'], ['ya', 'Hubungkan', 1]]).then(v => v === 'ya' && bukaMega());
  const ket = $('p', { className: 'ket' }), [ln, n] = isian('Nama pelaksana', { required: true, maxLength: 80 }), [le, e] = isian('Email pelaksana', { type: 'email', required: true }), dr = $('div', { className: 'dfr' }), tb = $('button', { className: 'main', textContent: 'Buat akun' }); ket.setAttribute('role', 'alert');
  const pilih = () => [...dr.querySelectorAll('input:checked')].map(x => x.value), tc = $('button', { type: 'button', textContent: 'Cabut akses…', title: 'Semua akun pelaksana tidak bisa lagi membuka dokumen yang dicentang', onclick: async () => { const L = pilih(); if (!L.length) { ket.className = 'ket salah'; ket.textContent = 'Centang dokumen yang aksesnya dicabut.'; return; } if (await tanya('Cabut akses pelaksana?', `Semua akun pelaksana tidak bisa lagi membuka ${L.join(', ')} di web. Yang masih perlu harus dibuatkan akun baru. Sudeska Mobile tidak terpengaruh.`, [['', 'Batal'], ['ya', 'Cabut akses', 1]]) !== 'ya') return; const g = await kirimF(f, ket, 'Mencabut akses…', M(async () => { for (const r of L) await S.cabut(r); })); if (!g) ket.textContent = 'Akses dicabut.'; } });
  const f = $('form', {}, $('h2', { textContent: 'Akun pelaksana' }), $('p', { textContent: 'Pelaksana bisa membuka Peta, Edit, RPB, dan memantau dokumen yang dicentang. Tidak bisa mengubah data di MEGA kantor.' }), ln, le, $('b', { textContent: 'Dokumen yang bisa dipantau' }), dr, ket, $('div', { className: 'jtb' }, tc, $('button', { type: 'button', textContent: 'Tutup', onclick: () => d.close() }), tb));
  f.onsubmit = async ev => {
    ev.preventDefault(); const L = pilih(), a = { nama: n.value.trim(), email: e.value.trim() }; let k; if (!L.length) { ket.className = 'ket salah'; ket.textContent = 'Centang paling sedikit satu dokumen.'; return; }
    if (await kirimF(f, ket, 'Menyiapkan akses baca…', M(async () => { const rooms = []; for (const r of L) rooms.push({ nama: r, link: await S.bagikan(r) }); k = await AK.buatKartu({ ...a, rooms }); }))) return;
    f.replaceChildren($('h2', { textContent: 'Akun ' + a.nama + ' siap' }), $('p', { textContent: 'Kirim tautan dan kata sandi secara terpisah. Pelaksana membuka tautannya sekali di tiap perangkat, lalu masuk dengan emailnya.' }), $('b', { textContent: 'Tautan akun' }), $('textarea', { readOnly: true, value: k.link, ariaLabel: 'Tautan akun' }), $('p', {}, 'Kata sandi: ', $('span', { className: 'sandi', textContent: k.sandi })), $('p', { className: 'mut', textContent: 'Kata sandi ini hanya ditampilkan sekali. Kalau hilang, buat akun lagi.' }), $('div', { className: 'jtb' }, tombolSalin('Salin tautan', k.link), tombolSalin('Salin kata sandi', k.sandi), $('button', { type: 'button', className: 'main', textContent: 'Selesai', onclick: () => d.close() })));
  };
  const d = jendela(f); kirimF(f, ket, 'Membaca daftar dokumen…', M(async () => { const L = await S.daftar(); dr.replaceChildren(...(L.length ? L.map(r => $('label', { className: 'ck' }, $('input', { type: 'checkbox', value: r.nama }), ' ' + r.nama)) : [$('p', { className: 'mut', textContent: 'Belum ada dokumen Supervisi yang terbit.' })])); }));
}
// ---------- MEGA kantor ----------
const S = PET ? new SudeskaMega.Baca(AK.rooms) : AK.space || new SudeskaMega.Space(), M = f => async (...a) => { if (!window.mega) await Spasial.muat('pustaka/megajs.umd.js'); await Spasial.muat('pustaka/qrcode.js'); return f(...a); };
// QR sebagai PNG supaya bisa dipasang di naskah Word dan PDF
const siapQr = Spasial.muat('pustaka/qrcode.js'); siapQr.catch(() => {}); const qrS = {};
function qr(teks) { if (!window.qrcode) return ''; if (qrS[teks]) return qrS[teks]; const q = qrcode(0, 'M'); q.addData(teks); q.make(); const n = q.getModuleCount(), z = 6, c = $('canvas', { width: (n + 8) * z, height: (n + 8) * z }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect((j + 4) * z, (i + 4) * z, z, z); return qrS[teks] = c.toDataURL('image/png'); }
async function kirimF(f, ket, t, kerja) { const B = f.querySelectorAll('button,input'); ket.className = 'ket'; ket.textContent = t; for (const b of B) b.disabled = true; try { await kerja(); ket.textContent = ''; } catch (e) { ket.textContent = e.message; ket.className = 'ket salah'; return e; } finally { for (const b of B) b.disabled = false; } }
function bukaMega() {
  const i = S.info(), ket = $('p', { className: 'ket' }); ket.setAttribute('role', 'alert'); const tutup = $('button', { type: 'button', textContent: 'Tutup', onclick: () => d.close() }); let d;
  if (i.terhubung || i.tersimpan) { d = jendela($('form', { method: 'dialog' }, $('h2', { textContent: 'Terhubung ke MEGA kantor' }), $('p', { textContent: i.email }), $('p', { className: 'mut', textContent: 'Memutuskan sambungan tidak menghapus data apa pun.' }), $('div', { className: 'jtb' }, $('button', { type: 'button', textContent: 'Putuskan sambungan', onclick: () => { S.keluar(); perintah('space'); d.close(); } }), tutup))); return; }
  const [le, e] = isian('Email akun MEGA', { type: 'email', required: true }), [ls, s] = isian('Kata sandi MEGA', { type: 'password', required: true }), [lk, k] = isian('Kode verifikasi 2 langkah', { inputMode: 'numeric', maxLength: 6 }), ing = $('input', { type: 'checkbox', checked: true }); lk.hidden = true;
  const f = $('form', {}, $('h2', { textContent: 'Hubungkan ke MEGA kantor' }), $('p', { textContent: 'Pakai akun MEGA yang sama dengan yang dipakai pelaksana di lapangan.' }), le, ls, lk, $('label', { className: 'ck' }, ing, ' Tetap terhubung sampai tab ini ditutup'), ket, $('p', { className: 'mut', textContent: 'Kata sandi hanya dikirim ke MEGA dan tidak disimpan.' }), $('div', { className: 'jtb' }, tutup, $('button', { className: 'main', textContent: 'Hubungkan' })));
  f.onsubmit = async ev => { ev.preventDefault(); const g = await kirimF(f, ket, 'Menghubungkan…', M(() => S.masuk({ email: e.value, sandi: s.value, kode: k.value, ingat: ing.checked }))); if (g) { if (g.kode === '2fa') { lk.hidden = false; k.focus(); } return; } s.value = ''; perintah('space'); d.close(); }; d = jendela(f);
}
function bukaUndangan(room) {
  const ket = $('p', { className: 'ket' }), h = $('div'), [ls, s] = isian('Kata sandi MEGA', { type: 'password', required: true }), tb = $('button', { className: 'main', textContent: 'Buat undangan' }); ket.setAttribute('role', 'alert');
  const salin = (n, t) => $('button', { type: 'button', textContent: n, onclick: async e => { await navigator.clipboard.writeText(t); e.target.textContent = 'Tersalin'; setTimeout(() => { e.target.textContent = n; }, 1500); } });
  const tampil = u => { if (!u) return; const g = $('img', { alt: 'QR undangan', src: u.qr }); h.replaceChildren(g, $('p', {}, 'Kode 5 huruf: ', $('b', { textContent: u.kode })), $('div', { className: 'jtb' }, salin('Salin tautan', u.link), salin('Salin kode', u.kode)), $('p', { className: 'mut', textContent: 'Kirim kode terpisah dari tautan. QR sudah memuat kode, jadi tunjukkan hanya ke pelaksana.' })); tb.textContent = 'Buat undangan baru'; };
  const f = $('form', {}, $('h2', { textContent: 'Undangan Sudeska Mobile' }), $('p', { textContent: 'Room ' + room }), h, ls, ket, $('p', { className: 'mut', textContent: 'Undangan memberi pelaksana akses ke akun MEGA ini. QR di sini memuat kode, sedangkan QR di surat Instruksi kerja tidak.' }), $('div', { className: 'jtb' }, $('button', { type: 'button', textContent: 'Tutup', onclick: () => d.close() }), tb));
  f.onsubmit = ev => { ev.preventDefault(); kirimF(f, ket, 'Membuat undangan…', M(async () => { tampil(await S.undang(room, s.value)); s.value = ''; })); }; const d = jendela(f); d.classList.add('und'); kirimF(f, ket, 'Membaca undangan…', M(async () => tampil(await S.undangan(room))));
}
// ---------- kode RPB dan Insker ----------
const sahK = k => { k = String(k || '').trim().toUpperCase(); if (!/^(RPB|INS)-[2-9A-HJ-NP-Z]{6}$/.test(k)) throw new Error('Kode tidak dikenali. Contoh kode: RPB-7K3F9Q.'); return k; }, sambung = () => { if (PET) return false; const i = S.info(); return i.terhubung || i.tersimpan; };
async function simpanKode(k, teks, dasar) {
  k = sahK(k); await taruh('kode', k, teks); if (!sambung()) return { tempat: null }; const isi = JSON.parse(teks);
  try { const l = await M(() => S.ambilKode(k))(); if (l) { if ((l.revisi ?? -1) !== (dasar || 0) && await tanya(`Ganti ${k} di MEGA kantor?`, `Isinya sudah diubah${l.oleh ? ' oleh ' + l.oleh : ''} sejak terakhir Anda simpan. Kalau diganti, perubahan itu hilang.`, [['', 'Batal'], ['ya', 'Ganti', 1]]) !== 'ya') return null; if (l.revisi >= isi.revisi) isi.revisi = l.revisi + 1; } await taruh('kode', k, JSON.stringify(isi)); await S.kirimKode(k, isi); return { tempat: 'MEGA kantor', revisi: isi.revisi }; }
  catch (e) { return { tempat: 'MEGA kantor', revisi: isi.revisi, gagal: e.message }; }
}
async function bukaKode(k) {
  k = sahK(k); let g = null; if (sambung()) try { const j = await M(() => S.ambilKode(k))(); if (j) { const teks = JSON.stringify(j); await taruh('kode', k, teks); return { teks, luring: null }; } } catch (e) { g = e; }
  const l = await ambil('kode', k); if (l) return { teks: l, luring: g ? g.message : null }; if (g) throw g; throw new Error(sambung() ? `${k} tidak ada di MEGA kantor. Periksa kodenya, atau tanyakan apakah datanya sudah disimpan.` : PET ? `${k} tidak ada di browser ini. Akun pelaksana hanya bisa membuka kode yang disimpan di browser ini.` : `${k} tidak ada di browser ini. Hubungkan MEGA kantor dulu supaya data dari komputer lain bisa dibuka.`);
}
window.aplikasi = {
  pilih: async j => { const [a, m] = PILIH[j]; return daftar(await pilihFile(a, m)); }, jatuh: async F => daftar(F), isi: async p => bytes(cari(p).f),
  lapis: async (p, epsg) => { const { f, iring } = cari(p); return Spasial.baca(f.name, await bytes(f), await Promise.all(iring.map(async x => ({ n: x.name, b: await bytes(x) }))), epsg || null); },
  simpan: async (n, d) => unduh(n, d), versi: async () => ({ web: true }),
  rpbPdf: async (p, isi) => ({ id: await simpanPdf(isi ? new Uint8Array(isi) : await bytes(cari(p).f)) }),
  gabungPdf: L => Tempel.gabung(L),
  pdf: { info: async id => Tempel.info(await isiPdf(id)), gambar: gambarPdf, tempel: async ({ id, teks, nama }) => unduh(nama, new Blob([Tempel.tempel(await isiPdf(id), teks)], { type: 'application/pdf' })) },
  bukaPdf: async (id, nama) => { const u = URL.createObjectURL(new Blob([await isiPdf(id)], { type: 'application/pdf' })), d = jendela($('div', { className: 'pdfj' }, $('div', { className: 'jtb' }, $('b', { textContent: nama }), $('button', { textContent: 'Unduh', onclick: async () => unduh(nama, new Blob([await isiPdf(id)])) }), $('button', { textContent: 'Tutup', onclick: () => d.close() })), $('iframe', { src: u, title: nama })), 'min(960px,96vw)'); d.addEventListener('close', () => URL.revokeObjectURL(u)); return true; },
  salinTeks: (j, ket, t) => { const d = jendela($('div', {}, $('h2', { textContent: j }), $('p', { textContent: ket }), $('textarea', { readOnly: true, value: t, ariaLabel: j }), $('div', { className: 'jtb' }, $('button', { textContent: 'Tutup', onclick: () => d.close() }), $('button', { className: 'main', textContent: 'Salin', onclick: async e => { await navigator.clipboard.writeText(t); e.target.textContent = 'Tersalin'; } })))); },
  space: { info: async () => S.info(), buka: async room => { if (PET) throw new Error('Akun pelaksana hanya bisa memantau.'); return room ? bukaUndangan(room) : bukaMega(); }, ...Object.fromEntries(['daftar', 'rencana', 'terbit', 'siapkan', 'statusPendek', 'folderPendek', 'kemajuan', 'undangan', 'pantau', 'putuskan', 'pesan', 'nilai', 'fotoAsli'].map(n => [n, M((...a) => S[n](...a))])) },
  portal: { daftar: async () => [], tanda: async () => [], kabar: () => {}, tempatKode: async () => sambung() ? { nama: 'MEGA kantor' } : null, simpanKode, bukaKode },
  // Database perhutanan sosial: salinan di browser, digabung per baris dengan _database.json di MEGA kantor supaya dua admin tidak saling menimpa.
  basis: {
    ambil: async () => { const lokal = await ambil('umum', 'basis') || []; if (!sambung()) return { lokal, awan: null }; try { return { lokal, awan: (await M(() => S.ambilKode('_database'))())?.L || [] }; } catch (e) { return { lokal, awan: null, galat: e.message }; } },
    simpan: async (L, gabung) => { L = JSON.parse(JSON.stringify(L)); await taruh('umum', 'basis', L); if (!sambung()) return { L, awan: false }; try { await M(async () => { L = gabung(L, (await S.ambilKode('_database'))?.L || []); await S.kirimKode('_database', { v: 1, waktu: Date.now(), L }); })(); await taruh('umum', 'basis', L); return { L, awan: true }; } catch (e) { return { L, awan: false, galat: e.message }; } },
    tanya: async n => tanya(`Hapus ${n} dari Database?`, 'Data dan batas arealnya dihapus dari Database. Dokumen Sudeska tidak ikut terhapus.', [['', 'Batal'], ['ya', 'Hapus', 1]])
  },
  // Referensi naskah: sumbernya satu, di MEGA kantor. Pelaksana membaca salinan yang ikut di folder ringkasan dokumennya.
  referensi: {
    ambil: async () => { const lokal = await ambil('umum', 'referensi') || []; if (PET) try { const L = await M(() => S.referensi())(); if (L) await taruh('umum', 'referensi', L); return { lokal: L || lokal, awan: null }; } catch (e) { return { lokal, awan: null, galat: e.message }; }
      if (!sambung()) return { lokal, awan: null }; try { const L = (await M(() => S.ambilKode('_referensi'))())?.L || []; await taruh('umum', 'referensi', L); return { lokal: L, awan: L }; } catch (e) { return { lokal, awan: null, galat: e.message }; } },
    simpan: async (L, gabung) => { if (PET || !sambung()) return { L, awan: false }; try { await M(async () => { L = gabung(L, (await S.ambilKode('_referensi'))?.L || []); await S.kirimKode('_referensi', { v: 1, waktu: Date.now(), L }); })(); await taruh('umum', 'referensi', L); return { L, awan: true }; } catch (e) { return { L, awan: false, galat: e.message }; } },
    tanya: async n => tanya(`Hapus referensi ${n}?`, 'Semua pengguna kembali memakai referensi sebelumnya atau susunan bawaan. Dokumen yang sudah dinaikkan dengan referensi ini tidak bisa menyusun ulang naskahnya, jadi unduh dulu kalau masih diperlukan.', [['', 'Batal'], ['ya', 'Hapus', 1]])
  },
  qr, siapQr, keluar: () => AK.keluar(), ketMega: AK.ketMega || '', peran: AK.peran, akun: { kini: async () => ({ nama: nama(), email: AK.email }), buka: async () => bukaAkun() }, pembaruan: { info: async () => ({ versi: 'web' }), buka: async () => {} },
  proyek: {
    utama: async () => { await kunciTab; return utama; },
    awal: async () => { await kunciTab; if (!utama) { tanya('Sudeska sudah terbuka di tab lain', 'Tab ini mulai dari dokumen kosong dan tidak disimpan otomatis. Simpan dokumennya sebelum menutup tab.', [['ok', 'Mengerti', 1]]); return null; } const j = await ambil('umum', 'otomatis'); if (!j) return null; proyek.nama = j.nama; proyek.gagang = j.gagang || null; return j; },
    otomatis: async (isi, berubah) => { await kunciTab; if (!utama) return false; await taruh('umum', 'otomatis', { isi, berubah: !!berubah, nama: proyek.nama, gagang: proyek.gagang }); return true; },
    simpan: async (teks, saran, sebagai) => {
      let g = sebagai ? null : proyek.gagang; const n = (proyek.nama || saran) + '.sudeska';
      if (g) try { if (await g.requestPermission({ mode: 'readwrite' }) !== 'granted') g = null; } catch { g = null; }
      if (!g && window.showSaveFilePicker) { g = await showSaveFilePicker({ suggestedName: namaAman(n), types: JENIS }).catch(batal); if (!g) return null; }
      const b = await kemas(teks); let jadi = n; if (g) { const w = await g.createWritable(); await w.write(b); await w.close(); jadi = g.name; } else jadi = unduh(n, b);
      proyek.gagang = g; proyek.nama = jadi.replace(/\.(sudeska|sumbu)$/i, ''); await catatPr(teks); return { nama: proyek.nama };
    },
    buka: async () => { const r = await dialogPr(); if (r) await catatPr(r.isi); return r; },
    lepas: async () => { proyek.nama = proyek.gagang = null; return true; },
    tanya: async () => await tanya(`Simpan perubahan pada ${proyek.nama || 'dokumen ini'}?`, 'Perubahan yang tidak disimpan akan hilang.', [['buang', 'Jangan simpan'], ['batal', 'Batal'], ['simpan', 'Simpan', 1]]) || 'batal'
  },
  perintah: f => { perintah = f; }, siapTutup: () => {}
};
addEventListener('keydown', e => { if (!(e.metaKey || e.ctrlKey) || e.altKey || document.querySelector('dialog[open]')) return; const k = e.key.toLowerCase(); if (k === 's') { e.preventDefault(); perintah(e.shiftKey ? 'sebagai' : 'simpan'); } else if (k === 'o' && !e.shiftKey) { e.preventDefault(); perintah('buka'); } });
})();
