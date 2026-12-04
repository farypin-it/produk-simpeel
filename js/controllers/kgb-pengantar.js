/**
 * ============================================================================
 * CONTROLLER PENGAJUAN BERKALA (KGB) & SURAT PENGANTAR RESMI
 * ============================================================================
 * - Menghitung badge notifikasi merah untuk pegawai status "Segera Proses" / "Terlewat"
 * - Modal persyaratan 5 poin usulan berkala -> ubah status jadi "Sedang Diusulkan" (ungu muda)
 * - Daftar pegawai dalam Surat Pengantar (dengan tombol X hapus per baris)
 * - Pratinjau Iframe & Cetak / Unduh Word Surat Pengantar resmi ber-KOP Pengaturan SiMPeEL
 *   mengacu format Tata Naskah Dinas Resmi (Permendagri Nomor 1 Tahun 2023, Arial 12pt)
 * ============================================================================
 */

(function () {
    const STORAGE_KEY = 'SIMPEEL_KGB_PENGANTAR_DATA';
    let metaSaveTimer = null;
    let lastPreviewHtml = '';

    function esc(val) {
        return String(val ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function normalizeNip(raw) {
        return String(raw ?? '').replace(/\D/g, '').trim();
    }

    function getPengaturanSync() {
        if (window.cachedPengaturan && typeof window.cachedPengaturan === 'object') {
            return window.cachedPengaturan;
        }
        try {
            const raw = localStorage.getItem('SIMPEEL_SETTINGS_CACHE');
            return raw ? JSON.parse(raw) : {};
        } catch (_) {
            return {};
        }
    }

    function parseStoreRaw(raw) {
        if (!raw) return null;
        try {
            const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
            if (parsed && typeof parsed === 'object') {
                return {
                    items: Array.isArray(parsed.items) ? parsed.items : [],
                    meta: (parsed.meta && typeof parsed.meta === 'object') ? parsed.meta : {},
                    updatedAt: parsed.updatedAt || ''
                };
            }
        } catch (_) {}
        return null;
    }

    function getKgbPengantarStore() {
        const localStore = parseStoreRaw(localStorage.getItem(STORAGE_KEY));
        const peng = getPengaturanSync();
        const pengStore = parseStoreRaw(peng.kgbPengantarData);

        if (localStore && pengStore) {
            const tLocal = Date.parse(localStore.updatedAt || '') || 0;
            const tPeng = Date.parse(pengStore.updatedAt || '') || 0;
            return tPeng > tLocal ? pengStore : localStore;
        }
        return localStore || pengStore || { items: [], meta: {}, updatedAt: '' };
    }

    async function saveKgbPengantarStore(store, persistToDb = true) {
        const normalized = {
            items: Array.isArray(store.items) ? store.items : [],
            meta: (store.meta && typeof store.meta === 'object') ? store.meta : {},
            updatedAt: new Date().toISOString()
        };
        const serialized = JSON.stringify(normalized);
        try {
            localStorage.setItem(STORAGE_KEY, serialized);
        } catch (_) {}

        // Sinkronkan juga ke Pengaturan SiMPeEL (SQLite / Google Sheets) agar awet lintas sesi & sinkronisasi
        if (persistToDb && typeof dbManager !== 'undefined' && typeof dbManager.savePengaturan === 'function') {
            try {
                const existing = { ...(getPengaturanSync() || {}) };
                existing.kgbPengantarData = serialized;
                existing.updatedAt = normalized.updatedAt;
                window.cachedPengaturan = existing;
                try { localStorage.setItem('SIMPEEL_SETTINGS_CACHE', JSON.stringify(existing)); } catch (_) {}
                await dbManager.savePengaturan(existing);
            } catch (err) {
                console.warn('[KGB Pengantar] Gagal menyinkronkan ke Pengaturan DB:', err);
            }
        }
        return normalized;
    }

    function isActivePegawai(p) {
        if (!p) return false;
        const st = String(p.statusKepegawaian || p.status || '').trim().toLowerCase();
        return !st || st === 'aktif' || st === 'undefined';
    }

    function isKgbStatusMerah(p, refDate = new Date()) {
        if (!p || !p.tmtKgbBaru) return false;
        const kgbDate = new Date(p.tmtKgbBaru);
        if (isNaN(kgbDate.getTime())) return false;
        const diffDays = Math.ceil((kgbDate - refDate) / (1000 * 60 * 60 * 24));
        return diffDays <= 90; // Segera Proses (0..90 hari) maupun Terlewat (< 0 hari)
    }

    function isKgbSedangDiajukan(p) {
        if (!p) return false;
        const nipKey = normalizeNip(p.nip);
        if (!nipKey) return false;
        const store = getKgbPengantarStore();
        const currTmt = String(p.tmtKgbBaru || '').trim();
        return store.items.some(it => {
            if (normalizeNip(it.nip) !== nipKey) return false;
            // Jika TMT KGB Baru di Data Pegawai berubah (SK KGB baru sudah terbit), status diajukan lama otomatis berakhir
            if (it.tmtKgbBaru && currTmt && String(it.tmtKgbBaru).trim() !== currTmt) return false;
            return true;
        });
    }

    function setBadgeCount(elId, count) {
        const el = document.getElementById(elId);
        if (!el) return;
        const n = Math.max(0, Number(count || 0));
        el.textContent = String(n);
        el.classList.toggle('d-none', n === 0);
    }

    async function updateKgbUrgentBadges(pegawaiListInput = null) {
        let list = Array.isArray(pegawaiListInput) ? pegawaiListInput : null;
        if (!list && typeof dbManager !== 'undefined' && typeof dbManager.getAllPegawai === 'function') {
            try {
                list = await dbManager.getAllPegawai();
            } catch (_) {
                list = [];
            }
        }
        if (!Array.isArray(list)) list = [];

        const now = new Date();
        let urgentCount = 0;
        let diajukanCount = 0;

        list.forEach(p => {
            if (!isActivePegawai(p)) return;
            const diajukan = isKgbSedangDiajukan(p);
            if (diajukan) {
                diajukanCount++;
            } else if (isKgbStatusMerah(p, now)) {
                urgentCount++;
            }
        });

        setBadgeCount('badge-sidebar-kgb-urgent', urgentCount);
        setBadgeCount('badge-mobile-kgb-urgent', urgentCount);
        setBadgeCount('badge-tab-kgb-urgent', urgentCount);
        setBadgeCount('badge-btn-pengantar-kgb', diajukanCount);

        return { urgentCount, diajukanCount };
    }

    function getNamaDenganGelar(p) {
        const baseNama = String(p.nama || '-').trim();
        if (typeof formatNamaLengkapDenganGelar === 'function' && Array.isArray(p.riwayatPendidikan) && p.riwayatPendidikan.length > 0) {
            try {
                return formatNamaLengkapDenganGelar(baseNama, p.riwayatPendidikan);
            } catch (_) {}
        }
        return baseNama;
    }

    function getLatestGolonganText(p) {
        if (typeof getDukLatestGolonganAndTmt === 'function') {
            return getDukLatestGolonganAndTmt(p).golText || '-';
        }
        return String(p.golongan || '-').trim() || '-';
    }

    function getLatestJabatanText(p) {
        if (Array.isArray(p.riwayatJabatan) && p.riwayatJabatan.length > 0 && typeof getLatestRiwayat === 'function') {
            const lastJab = getLatestRiwayat(p.riwayatJabatan, 4);
            if (lastJab && lastJab[2]) return String(lastJab[2]).trim();
        }
        if (Array.isArray(p.riwayatKontrak) && p.riwayatKontrak.length > 0 && typeof getLatestRiwayat === 'function') {
            const lastK = getLatestRiwayat(p.riwayatKontrak, 2);
            if (lastK && lastK[0]) return String(lastK[0]).trim();
        }
        return String(p.jabatan || '-').trim() || '-';
    }

    function formatTanggalIndo(dateStr) {
        if (!dateStr || dateStr === '-') return '-';
        const bulan = [
            'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
            'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
        ];
        const m = String(dateStr).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
        if (m) {
            const y = Number(m[1]);
            const mo = Number(m[2]) - 1;
            const d = Number(m[3]);
            if (mo >= 0 && mo <= 11) return `${d} ${bulan[mo]} ${y}`;
        }
        const dt = new Date(dateStr);
        if (!isNaN(dt.getTime())) {
            return `${dt.getDate()} ${bulan[dt.getMonth()]} ${dt.getFullYear()}`;
        }
        return String(dateStr);
    }

    function extractKotaFromAlamat(alamat) {
        const s = String(alamat || '').trim();
        if (!s) return '';
        const m = s.match(/\b(?:Kab(?:upaten|\.)?|Kota)\s+([A-Za-z][A-Za-z\s]{1,30}?)(?:,|$|\d|\()/i);
        if (m && m[1]) return m[1].trim();
        const parts = s.split(',').map(x => x.trim()).filter(Boolean);
        return parts.length >= 2 ? parts[parts.length - 1].replace(/\d+/g, '').trim() : '';
    }

    function getTodayIso() {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    // =========================================================================
    // 1. MODAL SYARAT & PENGAJUAN BERKALA
    // =========================================================================
    async function bukaModalAjukanKGB(nip) {
        const allPegawai = (typeof dbManager !== 'undefined' && typeof dbManager.getAllPegawai === 'function')
            ? await dbManager.getAllPegawai()
            : [];
        const targetNorm = normalizeNip(nip);
        const p = (allPegawai || []).find(x => normalizeNip(x.nip) === targetNorm || String(x.nip) === String(nip));
        if (!p) {
            if (typeof Swal !== 'undefined') Swal.fire('Data Tidak Ditemukan', 'Pegawai tidak ditemukan di database.', 'warning');
            return;
        }

        const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
        const setInput = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };

        setInput('ajukanKgbNip', p.nip || '');
        setInput('ajukanKgbTmtBaru', p.tmtKgbBaru || '');
        setEl('ajukanKgbNama', getNamaDenganGelar(p));
        setEl('ajukanKgbNipLabel', `NIP: ${p.nip || '-'}`);
        setEl('ajukanKgbGol', getLatestGolonganText(p));
        setEl('ajukanKgbJabatan', getLatestJabatanText(p));
        setEl('ajukanKgbGapok', p.gajiPokok || '-');
        setEl('ajukanKgbTmtLalu', p.tmtKgbLalu ? formatTanggalIndo(p.tmtKgbLalu) : '-');
        setEl('ajukanKgbTmtBaruLabel', p.tmtKgbBaru ? formatTanggalIndo(p.tmtKgbBaru) : '-');

        const modalEl = document.getElementById('modalAjukanKGB');
        if (modalEl && window.bootstrap) {
            window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
        }
    }

    async function konfirmasiAjukanKGB() {
        const nip = String(document.getElementById('ajukanKgbNip')?.value || '').trim();
        const tmtKgbBaru = String(document.getElementById('ajukanKgbTmtBaru')?.value || '').trim();
        const nipNorm = normalizeNip(nip);
        if (!nipNorm) return;

        const store = getKgbPengantarStore();
        const idx = store.items.findIndex(it => normalizeNip(it.nip) === nipNorm);
        const entry = {
            nip,
            tmtKgbBaru,
            diajukanAt: new Date().toISOString()
        };
        if (idx >= 0) store.items[idx] = entry;
        else store.items.push(entry);

        await saveKgbPengantarStore(store, true);

        const modalEl = document.getElementById('modalAjukanKGB');
        if (modalEl && window.bootstrap) {
            const inst = window.bootstrap.Modal.getInstance(modalEl);
            if (inst) inst.hide();
        }

        if (typeof renderTabelKGB === 'function') await renderTabelKGB();
        else await updateKgbUrgentBadges();

        if (typeof recordSimpeelActivity === 'function') {
            recordSimpeelActivity('Usulkan KGB', 'success', `Pegawai NIP ${nip} dimasukkan ke daftar Surat Pengantar KGB (Sedang Diusulkan).`);
        }

        if (typeof Swal !== 'undefined') {
            Swal.mixin({
                toast: true,
                position: 'top-end',
                showConfirmButton: false,
                timer: 2600,
                timerProgressBar: true
            }).fire({
                icon: 'success',
                title: 'Status diubah menjadi "Sedang Diusulkan" & masuk ke Surat Pengantar!'
            });
        }
    }

    // =========================================================================
    // 2. MODAL DAFTAR PENGANTAR KGB (DENGAN TOMBOL X HAPUS)
    // =========================================================================
    function toBulanRomawi(dateStr) {
        const romawi = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
        let mIdx = new Date().getMonth();
        const m = String(dateStr || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
        if (m) {
            const parsed = Number(m[2]) - 1;
            if (parsed >= 0 && parsed <= 11) mIdx = parsed;
        }
        return romawi[mIdx] || 'I';
    }

    function getYearFromDateStr(dateStr) {
        const m = String(dateStr || '').trim().match(/^(\d{4})-/);
        return m ? m[1] : String(new Date().getFullYear());
    }

    function buildSingkatanSekolahUntukNomor(namaSekolah) {
        let raw = String(namaSekolah || '').trim();
        if (!raw) return '';
        // Hilangkan awalan UPT / UPTD / Satuan Pendidikan bila ada
        raw = raw.replace(/^(?:UPTD?|UNIT\s+PELAKSANA\s+TEKNIS(?:\s+DAERAH)?|SATUAN\s+PENDIDIKAN)\s+/i, '').trim();

        // Pola sekolah negeri bernomor: "SMK NEGERI 2 JAKARTA" -> "SMKN 2", "SMA NEGERI 15 TEBO" / "SMAN 15 TEBO" -> "SMAN 15"
        const negeriMatch = raw.match(/\b(SMA|SMK|SMP|SD|SLB|TK)(?:N|\s+NEGERI)\s*(\d+[A-Z]?)\b/i);
        if (negeriMatch) {
            return `${negeriMatch[1].toUpperCase()}N ${negeriMatch[2].toUpperCase()}`;
        }

        // Pola madrasah negeri bernomor: "MAN 2 ...", "MTsN 1 ...", "MIN 3 ..."
        const madrasahMatch = raw.match(/\b(MAN|MTSN|MIN)\s*(\d+[A-Z]?)\b/i);
        if (madrasahMatch) {
            const prefix = madrasahMatch[1].toUpperCase() === 'MTSN' ? 'MTsN' : madrasahMatch[1].toUpperCase();
            return `${prefix} ${madrasahMatch[2].toUpperCase()}`;
        }

        // Pola sekolah negeri tanpa nomor: "SMA NEGERI TEBO" -> "SMAN TEBO"
        const negeriNoNum = raw.match(/\b(SMA|SMK|SMP|SD|SLB|TK)\s+NEGERI\s+([A-Za-z0-9]+)/i);
        if (negeriNoNum) {
            return `${negeriNoNum[1].toUpperCase()}N ${negeriNoNum[2].toUpperCase()}`;
        }

        // Fallback umum: ambil maksimal 2 kata pertama yang ringkas
        const words = raw.split(/\s+/).filter(Boolean);
        return words.slice(0, 2).join(' ').toUpperCase();
    }

    function buildNomorSuratOtomatis(peng, tanggalSurat) {
        const sekolah = String(peng.sekolah || peng.namaSekolah || '').trim();
        const singkatan = buildSingkatanSekolahUntukNomor(sekolah);
        const romawi = toBulanRomawi(tanggalSurat);
        const tahun = getYearFromDateStr(tanggalSurat);
        return singkatan
            ? `800.1.11.13/    /${singkatan}/${romawi}/${tahun}`
            : `800.1.11.13/    /${romawi}/${tahun}`;
    }

    function toTitleCaseWilayah(raw) {
        const keepUpper = new Set(['DKI', 'DIY', 'NAD', 'NTB', 'NTT', 'RI', 'OPD', 'UPT', 'UPTD', 'SMA', 'SMK', 'SMP', 'SD', 'SLB']);
        const keepLower = new Set(['dan', 'di', 'ke', 'dari', 'yang', 'untuk', 'pada']);
        return String(raw || '')
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .map((w, idx) => {
                const up = w.toUpperCase();
                if (keepUpper.has(up)) return up;
                const low = w.toLowerCase();
                if (idx > 0 && keepLower.has(low)) return low;
                return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
            })
            .join(' ');
    }

    function buildWilayahDariInstansi(instansiRaw) {
        const s = String(instansiRaw || '').trim();
        if (!s) return '';
        const cleaned = s
            .replace(/^\s*(?:PEMERINTAH(?:AN)?\s+DAERAH|PEMERINTAH|PEMDA|PEMPROV|PEMKAB|PEMKOT)\s+/i, '')
            .trim();
        if (!cleaned) return '';
        return toTitleCaseWilayah(cleaned);
    }

    function terbilangIndonesia(n) {
        const num = Math.max(0, Math.floor(Number(n) || 0));
        const satuan = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
        if (num < 12) return satuan[num];
        if (num < 20) return `${satuan[num - 10]} belas`;
        if (num < 100) {
            const puluh = Math.floor(num / 10);
            const sisa = num % 10;
            return sisa === 0 ? `${satuan[puluh]} puluh` : `${satuan[puluh]} puluh ${satuan[sisa]}`;
        }
        if (num < 200) return num === 100 ? 'seratus' : `seratus ${terbilangIndonesia(num - 100)}`;
        if (num < 1000) {
            const ratus = Math.floor(num / 100);
            const sisa = num % 100;
            return sisa === 0 ? `${satuan[ratus]} ratus` : `${satuan[ratus]} ratus ${terbilangIndonesia(sisa)}`;
        }
        return String(num);
    }

    function findKepsekGolonganFromPegawai(peng, allPegawai) {
        if (!Array.isArray(allPegawai) || allPegawai.length === 0) return '';
        const kepsekNipNorm = normalizeNip(peng.kepsekNip || peng.nipKepsek || peng.nipKepalaSekolah || '');
        let rec = null;
        if (kepsekNipNorm) {
            rec = allPegawai.find(x => normalizeNip(x.nip) === kepsekNipNorm);
        }
        if (!rec) {
            const kepsekNamaClean = String(peng.kepsekNama || peng.kepalaSekolah || peng.namaKepsek || '')
                .toLowerCase()
                .replace(/,.*$/, '')
                .replace(/\b(drs?|dr|h|hj|ir|prof)\.?\s*/gi, '')
                .trim();
            if (kepsekNamaClean.length >= 4) {
                rec = allPegawai.find(x => String(x.nama || '').toLowerCase().includes(kepsekNamaClean));
            }
        }
        if (!rec) return '';
        const g = getLatestGolonganText(rec);
        return g && g !== '-' ? g : '';
    }

    function getDefaultMeta(allPegawai = null) {
        const peng = getPengaturanSync();
        const opdRaw = String(peng.opd || peng.namaOpd || peng.dinas || '').trim();
        const instansiRaw = String(peng.instansi || peng.namaInstansi || '').trim();
        const alamat = String(peng.alamat || peng.alamatSekolah || '').trim();
        const tgl = getTodayIso();
        const wilayah = buildWilayahDariInstansi(instansiRaw);

        // Bentuk baris 1 tujuan tanpa menggandakan nama provinsi/kabupaten yang sudah tampil di baris 2
        let opdClean = opdRaw;
        if (opdClean && wilayah) {
            const escapedWil = wilayah.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            opdClean = opdClean.replace(new RegExp(`\\s+${escapedWil}$`, 'i'), '').trim();
        }
        const tujuanBase = opdClean ? toTitleCaseWilayah(opdClean) : 'Dinas Pendidikan';
        const tujuanYth = /^kepala\b/i.test(tujuanBase) ? tujuanBase : `Kepala ${tujuanBase}`;

        return {
            nomorSurat: buildNomorSuratOtomatis(peng, tgl),
            tujuanYth,
            wilayahTujuan: wilayah,
            diKota: 'Tempat',
            tempatSurat: extractKotaFromAlamat(alamat),
            tanggalSurat: tgl,
            kepsekGol: findKepsekGolonganFromPegawai(peng, allPegawai),
            ketDefault: 'Disampaikan dengan hormat untuk diproses lebih lanjut'
        };
    }

    function populateMetaInputs(allPegawai = null) {
        const store = getKgbPengantarStore();
        const def = getDefaultMeta(allPegawai);
        const m = store.meta || {};
        const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };

        // Upgrade otomatis bila nomor tersimpan masih format lama kosong "800.1.11.13/    /YYYY"
        const savedNomor = String(m.nomorSurat || '').trim();
        const isLegacyEmptyNomor = /^800\.1\.11\.13\/\s*\/\d{4}$/.test(savedNomor);
        const finalNomor = (!savedNomor || isLegacyEmptyNomor) ? def.nomorSurat : savedNomor;

        setVal('kgbPengantarNomor', finalNomor);
        setVal('kgbPengantarTujuan', m.tujuanYth !== undefined && m.tujuanYth !== '' ? m.tujuanYth : def.tujuanYth);
        setVal('kgbPengantarWilayah', m.wilayahTujuan !== undefined ? m.wilayahTujuan : def.wilayahTujuan);
        setVal('kgbPengantarDi', m.diKota !== undefined && m.diKota !== '' ? m.diKota : def.diKota);
        setVal('kgbPengantarTempat', m.tempatSurat !== undefined && m.tempatSurat !== '' ? m.tempatSurat : def.tempatSurat);
        setVal('kgbPengantarTanggal', m.tanggalSurat || def.tanggalSurat);
        setVal('kgbPengantarKepsekGol', m.kepsekGol !== undefined && m.kepsekGol !== '' ? m.kepsekGol : def.kepsekGol);
        setVal('kgbPengantarKetDefault', m.ketDefault !== undefined && m.ketDefault !== '' ? m.ketDefault : def.ketDefault);
    }

    function readMetaFromInputs(allPegawai = null) {
        const def = getDefaultMeta(allPegawai);
        const getVal = (id) => {
            const el = document.getElementById(id);
            return el ? String(el.value || '').trim() : null;
        };
        const wilayahInput = getVal('kgbPengantarWilayah');
        const kepsekGolInput = getVal('kgbPengantarKepsekGol');
        return {
            nomorSurat: getVal('kgbPengantarNomor') || def.nomorSurat,
            tujuanYth: getVal('kgbPengantarTujuan') || def.tujuanYth,
            wilayahTujuan: wilayahInput !== null ? wilayahInput : def.wilayahTujuan,
            diKota: getVal('kgbPengantarDi') || def.diKota,
            tempatSurat: getVal('kgbPengantarTempat') ?? def.tempatSurat,
            tanggalSurat: getVal('kgbPengantarTanggal') || def.tanggalSurat,
            kepsekGol: (kepsekGolInput !== null && kepsekGolInput !== '') ? kepsekGolInput : def.kepsekGol,
            ketDefault: getVal('kgbPengantarKetDefault') || def.ketDefault
        };
    }

    function onTanggalPengantarKGBChanged() {
        const tgl = String(document.getElementById('kgbPengantarTanggal')?.value || '').trim();
        const nomorEl = document.getElementById('kgbPengantarNomor');
        if (nomorEl && tgl) {
            const cur = String(nomorEl.value || '').trim();
            const newRomawi = toBulanRomawi(tgl);
            const newTahun = getYearFromDateStr(tgl);
            // Perbarui bulan romawi & tahun di akhir nomor surat secara otomatis bila pola sesuai .../ROMAWI/TAHUN
            if (/\/(?:I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)\/\d{4}$/.test(cur)) {
                nomorEl.value = cur.replace(/\/(?:I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)\/\d{4}$/, `/${newRomawi}/${newTahun}`);
            }
        }
        simpanMetaPengantarKGBDebounce();
    }

    function simpanMetaPengantarKGBDebounce() {
        if (metaSaveTimer) clearTimeout(metaSaveTimer);
        metaSaveTimer = setTimeout(() => {
            const store = getKgbPengantarStore();
            store.meta = readMetaFromInputs();
            saveKgbPengantarStore(store, true);
        }, 450);
    }

    async function getActiveSubmittedEmployees() {
        const allPegawai = (typeof dbManager !== 'undefined' && typeof dbManager.getAllPegawai === 'function')
            ? await dbManager.getAllPegawai()
            : [];
        const store = getKgbPengantarStore();
        const pegMap = new Map();
        (allPegawai || []).forEach(p => {
            if (!isActivePegawai(p)) return;
            const k = normalizeNip(p.nip);
            if (k) pegMap.set(k, p);
        });

        const matched = [];
        store.items.forEach(it => {
            const k = normalizeNip(it.nip);
            const p = pegMap.get(k);
            if (!p) return;
            const currTmt = String(p.tmtKgbBaru || '').trim();
            if (it.tmtKgbBaru && currTmt && String(it.tmtKgbBaru).trim() !== currTmt) return;
            matched.push({ item: it, pegawai: p });
        });
        return { matched, allPegawai: allPegawai || [] };
    }

    async function renderDaftarPengantarKGBTable() {
        const { matched } = await getActiveSubmittedEmployees();
        const tbody = document.getElementById('tbodyDaftarPengantarKGB');
        const countEl = document.getElementById('kgbPengantarCountLabel');
        const btnCetak = document.getElementById('btnCetakPengantarKGB');
        const btnWord = document.getElementById('btnUnduhWordPengantarKGB');

        if (countEl) countEl.textContent = String(matched.length);
        if (btnCetak) btnCetak.disabled = matched.length === 0;
        if (btnWord) btnWord.disabled = matched.length === 0;

        if (!tbody) return;
        if (matched.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center text-muted py-4">
                        <i class="fas fa-inbox fa-2x mb-2 d-block opacity-50"></i>
                        Belum ada pegawai berstatus <strong>Sedang Diusulkan</strong>.<br/>
                        Klik tombol <strong>Usulkan KGB</strong> pada tabel Gaji Berkala untuk menambahkan pegawai ke Surat Pengantar.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = matched.map(({ pegawai: p }, idx) => {
            const nipSafe = esc(p.nip || '-');
            const nipJs = esc(String(p.nip || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
            return `
                <tr>
                    <td class="text-center fw-bold text-muted">${idx + 1}</td>
                    <td>
                        <div class="fw-bold text-dark">${esc(getNamaDenganGelar(p))}</div>
                        <div class="text-muted" style="font-size:0.75rem;">NIP. ${nipSafe}</div>
                    </td>
                    <td class="text-center"><span class="badge bg-primary">${esc(p.statusPegawai || '-')}</span></td>
                    <td>${esc(getLatestGolonganText(p))}</td>
                    <td>${esc(getLatestJabatanText(p))}</td>
                    <td class="text-center fw-bold text-primary">${esc(p.tmtKgbBaru ? formatTanggalIndo(p.tmtKgbBaru) : '-')}</td>
                    <td class="text-center">
                        <button type="button" class="btn btn-sm btn-outline-danger py-0 px-2 fw-bold"
                            onclick="hapusDariPengantarKGB('${nipJs}')" title="Hapus dari daftar pengantar">
                            &times;
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    async function bukaModalLihatPengantarKGB() {
        const { allPegawai } = await getActiveSubmittedEmployees();
        populateMetaInputs(allPegawai);
        await renderDaftarPengantarKGBTable();
        const modalEl = document.getElementById('modalLihatPengantarKGB');
        if (modalEl && window.bootstrap) {
            window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
        }
    }

    async function hapusDariPengantarKGB(nip) {
        const targetNorm = normalizeNip(nip);
        if (!targetNorm) return;

        const store = getKgbPengantarStore();
        store.items = store.items.filter(it => normalizeNip(it.nip) !== targetNorm);
        await saveKgbPengantarStore(store, true);

        await renderDaftarPengantarKGBTable();
        if (typeof renderTabelKGB === 'function') await renderTabelKGB();
        else await updateKgbUrgentBadges();
    }

    // =========================================================================
    // 3. GENERATE SURAT PENGANTAR RESMI (PERMENDAGRI NO. 1 TAHUN 2023)
    //    - Font Arial 12pt, KOP 100% Pengaturan (tanpa jeda bila OPD kosong)
    //    - Tanpa "Kepada", format Yth. & di resmi terbaru
    //    - Tabel 4 kolom: No. | Naskah Dinas/Barang yang Dikirimkan | Banyaknya | Keterangan
    //    - Blok Tanda Tangan Penerima (kiri) & Pengirim Kepala Sekolah (kanan)
    // =========================================================================
    function buildKopResmiHtml(peng) {
        const instansi = String(peng.instansi || peng.namaInstansi || '').trim();
        const opd = String(peng.opd || peng.namaOpd || peng.dinas || '').trim();
        const sekolah = String(peng.sekolah || peng.namaSekolah || '').trim();
        const alamat = String(peng.alamat || peng.alamatSekolah || '').trim();
        const hp = String(peng.hp || peng.telepon || peng.noHp || '').trim();
        const email = String(peng.email || '').trim();
        const web = String(peng.web || peng.website || '').trim();

        const resolveLogo = (rawLogo) => {
            const s = String(rawLogo || '').trim();
            if (!s || s.includes('logo-simpeel.png')) return '';
            if (typeof resolveImageAssetSrc === 'function') {
                const resolved = resolveImageAssetSrc(s, '');
                return (resolved && !String(resolved).includes('logo-simpeel.png')) ? resolved : '';
            }
            return s;
        };
        const logoInstansi = resolveLogo(peng.logoInstansi);
        const logoSekolah = resolveLogo(peng.logoSekolah);

        const contacts = [];
        if (hp) contacts.push(`Telepon ${esc(hp)}`);
        if (email) contacts.push(`Pos-el ${esc(email)}`);
        if (web) contacts.push(`Laman ${esc(web)}`);

        // Baris yang kosong dilewati sepenuhnya (tanpa jeda/baris kosong antara instansi dan sekolah)
        const lines = [];
        if (instansi) lines.push(`<div style="font-size:13pt;font-weight:700;text-transform:uppercase;line-height:125%;margin:0;">${esc(instansi)}</div>`);
        if (opd) lines.push(`<div style="font-size:13pt;font-weight:700;text-transform:uppercase;line-height:125%;margin:0;">${esc(opd)}</div>`);
        if (sekolah) lines.push(`<div style="font-size:15pt;font-weight:800;text-transform:uppercase;line-height:125%;margin:0;">${esc(sekolah)}</div>`);
        if (alamat) lines.push(`<div style="font-size:9.5pt;line-height:125%;margin:0;">${esc(alamat)}</div>`);
        if (contacts.length > 0) lines.push(`<div style="font-size:9.5pt;line-height:125%;margin:0;">${contacts.join(', ')}</div>`);

        return `
            <table style="width:100%;border-collapse:collapse;table-layout:fixed;border-bottom:3pt double #000000;margin-bottom:14pt;">
                <colgroup>
                    <col style="width:13%;" />
                    <col style="width:74%;" />
                    <col style="width:13%;" />
                </colgroup>
                <tr>
                    <td style="vertical-align:middle;text-align:center;padding:0 6px 8px 0;">
                        ${logoInstansi ? `<img src="${esc(logoInstansi)}" alt="Logo Instansi" width="60" height="60" style="width:60px;height:60px;object-fit:contain;" />` : '&nbsp;'}
                    </td>
                    <td style="vertical-align:middle;text-align:center;padding:0 4px 8px 4px;">
                        ${lines.join('')}
                    </td>
                    <td style="vertical-align:middle;text-align:center;padding:0 0 8px 6px;">
                        ${logoSekolah ? `<img src="${esc(logoSekolah)}" alt="Logo Sekolah" width="60" height="60" style="width:60px;height:60px;object-fit:contain;" />` : '&nbsp;'}
                    </td>
                </tr>
            </table>
        `;
    }

    function buildSuratPengantarKgbHtml(matched, allPegawai, metaInput = null, forWord = false, pengOverride = null) {
        const peng = pengOverride || getPengaturanSync();
        const meta = metaInput || readMetaFromInputs(allPegawai);
        const hpSekolah = String(peng.hp || peng.telepon || peng.noHp || '').trim();
        const kepsekNama = String(peng.kepsekNama || peng.kepalaSekolah || peng.namaKepsek || '....................................').trim() || '....................................';
        const kepsekNip = String(peng.kepsekNip || peng.nipKepsek || peng.nipKepalaSekolah || '....................................').trim() || '....................................';

        // Pangkat/Golongan Kepala Sekolah: dari input modal atau otomatis dari Data Pegawai
        const kepsekGol = String(meta.kepsekGol || findKepsekGolonganFromPegawai(peng, allPegawai) || '').trim();

        const tempatTgl = [meta.tempatSurat, formatTanggalIndo(meta.tanggalSurat)].filter(Boolean).join(', ');
        const ketDefault = meta.ketDefault || 'Disampaikan dengan hormat untuk diproses lebih lanjut';
        const wilayahTujuan = String(meta.wilayahTujuan || '').trim();

        // Daftar bernomor ringkas di dalam 1 entri tabel Surat Pengantar:
        // Berkas Usulan Kenaikan Gaji Berkala (KGB) atas nama ASN di bawah ini :
        // 1. NAMA
        //    NIP ...
        const daftarAsnRows = matched.map(({ pegawai: p }, idx) => {
            const nama = getNamaDenganGelar(p);
            const nip = String(p.nip || '-').trim();
            return `
                <tr>
                    <td style="border:none;padding:2pt 4pt 2pt 0;vertical-align:top;width:22px;">${idx + 1}.</td>
                    <td style="border:none;padding:2pt 0;vertical-align:top;">
                        <div style="font-weight:700;">${esc(nama)}</div>
                        <div>NIP ${esc(nip)}</div>
                    </td>
                </tr>
            `;
        }).join('');

        const totalBerkas = matched.length;
        const banyaknyaText = `${totalBerkas} (${terbilangIndonesia(totalBerkas)}) berkas`;

        const rowsHtml = `
            <tr>
                <td style="text-align:center;vertical-align:top;">1.</td>
                <td style="text-align:left;vertical-align:top;">
                    <div style="margin-bottom:4pt;">Berkas Usulan Kenaikan Gaji Berkala (KGB) atas nama ASN di bawah ini :</div>
                    <table style="width:100%;border-collapse:collapse;border:none;font-size:11pt;">
                        <tbody>${daftarAsnRows}</tbody>
                    </table>
                </td>
                <td style="text-align:center;vertical-align:top;white-space:nowrap;">${esc(banyaknyaText)}</td>
                <td style="text-align:left;vertical-align:top;">${esc(ketDefault)}</td>
            </tr>
        `;

        const wordXml = forWord ? `<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->` : '';
        const screenPaperCss = forWord ? '' : `
            @media screen {
                html, body { background: #525659; margin: 0; padding: 18px 12px; }
                .surat-sheet {
                    width: 210mm;
                    min-height: 297mm;
                    margin: 0 auto;
                    background: #ffffff;
                    padding: 15mm 20mm 18mm 22mm;
                    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.35);
                    box-sizing: border-box;
                }
            }
            @media print {
                html, body { background: #ffffff !important; margin: 0 !important; padding: 0 !important; }
                .surat-sheet { width: 100% !important; min-height: auto !important; padding: 0 !important; box-shadow: none !important; margin: 0 !important; }
            }
        `;

        return `<!DOCTYPE html>
<html lang="id" ${forWord ? "xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'" : ''}>
<head>
    <meta charset="utf-8" />
    <title>Surat Pengantar Usulan KGB</title>
    ${wordXml}
    <style>
        @page {
            size: 21.0cm 29.7cm;
            mso-page-orientation: portrait;
            margin: 1.0cm 1.8cm 1.0cm 2.0cm;
            mso-header-margin: 0.5cm;
            mso-footer-margin: 0.5cm;
            mso-paper-source: 0;
        }
        @page WordSection1 {
            size: 21.0cm 29.7cm;
            mso-page-orientation: portrait;
            margin: 1.0cm 1.8cm 1.0cm 2.0cm;
            mso-header-margin: 0.5cm;
            mso-footer-margin: 0.5cm;
            mso-paper-source: 0;
        }
        div.WordSection1 { page: WordSection1; }
        * { box-sizing: border-box; }
        body {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 11.5pt;
            color: #000000;
            line-height: 125%;
            margin: 0;
        }
        p, div, li, td, th, p.MsoNormal, div.MsoNormal, li.MsoNormal {
            margin-top: 0;
            margin-bottom: 0;
            mso-para-margin-top: 0cm;
            mso-para-margin-bottom: 0cm;
            mso-margin-top-alt: 0pt;
            mso-margin-bottom-alt: 0pt;
            line-height: 125%;
        }
        table.pengantar-tbl {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
            margin: 10pt 0 14pt 0;
            font-size: 11pt;
        }
        table.pengantar-tbl > thead > tr > th,
        table.pengantar-tbl > tbody > tr > td {
            border: 1pt solid #000000;
            mso-border-alt: solid windowtext .5pt;
            padding: 5pt 6pt;
            line-height: 125%;
            word-wrap: break-word;
        }
        table.pengantar-tbl > thead > tr > th {
            text-align: center;
            font-weight: 700;
            background-color: #f3f4f6;
        }
        ${screenPaperCss}
    </style>
</head>
<body>
    <div class="${forWord ? 'WordSection1' : 'surat-sheet'}">
        ${buildKopResmiHtml(peng)}

        <!-- Tanggal di kanan atas -->
        <div style="text-align:right;margin-bottom:10pt;">
            ${esc(tempatTgl)}
        </div>

        <!-- Alamat Tujuan Resmi (Permendagri No. 1 Tahun 2023) -->
        <table style="width:100%;border-collapse:collapse;margin-bottom:14pt;">
            <tr>
                <td style="width:36px;vertical-align:top;padding:0;">Yth.</td>
                <td style="vertical-align:top;padding:0;">
                    <div>${esc(meta.tujuanYth || 'Kepala Dinas Pendidikan')}</div>
                    ${wilayahTujuan ? `<div>${esc(wilayahTujuan)}</div>` : ''}
                </td>
            </tr>
            <tr>
                <td style="vertical-align:top;padding:2pt 0 0 0;">di</td>
                <td style="vertical-align:top;padding:2pt 0 0 0;">${esc(meta.diKota || 'Tempat')}</td>
            </tr>
        </table>

        <!-- Judul & Nomor Surat Pengantar -->
        <div style="text-align:center;margin-bottom:12pt;">
            <div style="font-size:12pt;font-weight:700;letter-spacing:0.6px;">SURAT PENGANTAR</div>
            <div style="font-size:11.5pt;">NOMOR : ${esc(meta.nomorSurat || '-')}</div>
        </div>

        <!-- Tabel Rincian 4 Kolom Resmi Permendagri No. 1 Tahun 2023 -->
        <table class="pengantar-tbl">
            <colgroup>
                <col style="width:6%;" />
                <col style="width:52%;" />
                <col style="width:18%;" />
                <col style="width:24%;" />
            </colgroup>
            <thead>
                <tr>
                    <th>No.</th>
                    <th>Naskah Dinas / Barang yang Dikirimkan</th>
                    <th>Banyaknya</th>
                    <th>Keterangan</th>
                </tr>
            </thead>
            <tbody>
                ${rowsHtml}
            </tbody>
        </table>

        <!-- Blok Tanda Tangan Sejajar: Penerima (Kiri) & Kepala Sekolah (Kanan) -->
        <table style="width:100%;border-collapse:collapse;margin-top:22pt;page-break-inside:avoid;">
            <tr>
                <td style="width:50%;vertical-align:top;padding-right:16pt;">
                    <div>Diterima tanggal .......................................</div>
                    <div style="margin-top:10pt;">Penerima,</div>
                    <div>Nama Jabatan,</div>
                    <div style="height:56pt;"></div>
                    <div>........................................................</div>
                    <div>Pangkat/Golongan</div>
                    <div>NIP ....................................................</div>
                    <div style="margin-top:8pt;">Nomor Telepon .......................................</div>
                </td>
                <td style="width:50%;vertical-align:top;padding-left:16pt;">
                    <div>&nbsp;</div>
                    <div style="margin-top:10pt;">Pengirim,</div>
                    <div>Kepala Sekolah,</div>
                    <div style="height:56pt;"></div>
                    <div style="font-weight:700;">${esc(kepsekNama)}</div>
                    <div>${kepsekGol ? esc(kepsekGol) : '&nbsp;'}</div>
                    <div>NIP ${esc(kepsekNip)}</div>
                    <div style="margin-top:8pt;">${hpSekolah ? `Nomor Telepon ${esc(hpSekolah)}` : '&nbsp;'}</div>
                </td>
            </tr>
        </table>
    </div>
</body>
</html>`;
    }

    async function bukaPratinjauPengantarKGB() {
        const { matched, allPegawai } = await getActiveSubmittedEmployees();
        const meta = readMetaFromInputs(allPegawai);
        const store = getKgbPengantarStore();
        store.meta = meta;
        await saveKgbPengantarStore(store, true);

        if (matched.length === 0) {
            if (typeof Swal !== 'undefined') {
                Swal.fire('Daftar Pengantar Kosong', 'Belum ada pegawai yang berstatus Sedang Diusulkan.', 'info');
            }
            return;
        }

        lastPreviewHtml = buildSuratPengantarKgbHtml(matched, allPegawai, meta, false);
        const iframe = document.getElementById('iframePratinjauPengantarKGB');
        if (iframe) {
            iframe.srcdoc = lastPreviewHtml;
        }

        const previewModalEl = document.getElementById('modalPratinjauPengantarKGB');
        if (previewModalEl && window.bootstrap) {
            window.bootstrap.Modal.getOrCreateInstance(previewModalEl).show();
        }
    }

    function cetakIframePengantarKGB() {
        const iframe = document.getElementById('iframePratinjauPengantarKGB');
        if (!iframe || !iframe.contentWindow) return;
        try {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
        } catch (err) {
            console.warn('[KGB Pengantar] Gagal print iframe langsung, gunakan jendela cetak fallback:', err);
            const w = window.open('', '_blank');
            if (w && lastPreviewHtml) {
                w.document.write(lastPreviewHtml);
                w.document.close();
                w.focus();
                w.print();
            }
        }
    }

    async function unduhPdfPengantarKGB() {
        if (!lastPreviewHtml) return;
        const meta = readMetaFromInputs();
        const fileName = `SURAT_PENGANTAR_KGB_${meta.tanggalSurat || getTodayIso()}`;
        if (window.electronAPI && typeof window.electronAPI.exportHtmlToPdf === 'function') {
            const btn = document.getElementById('btnUnduhPdfPengantarKGB');
            if (btn) btn.disabled = true;
            try {
                const res = await window.electronAPI.exportHtmlToPdf({
                    html: lastPreviewHtml,
                    fileName,
                    landscape: false
                });
                if (res && res.success && typeof Swal !== 'undefined') {
                    Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 2500 }).fire({
                        icon: 'success',
                        title: `PDF berhasil disimpan: ${fileName}.pdf`
                    });
                } else if (res && !res.canceled && typeof Swal !== 'undefined') {
                    Swal.fire('Gagal Menyimpan PDF', res.message || 'Terjadi kesalahan.', 'error');
                }
            } catch (err) {
                if (typeof Swal !== 'undefined') Swal.fire('Gagal Menyimpan PDF', err.message || 'Terjadi kesalahan.', 'error');
            } finally {
                if (btn) btn.disabled = false;
            }
            return;
        }
        if (typeof Swal !== 'undefined') {
            Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 2500 }).fire({
                icon: 'info',
                title: 'Pilih tujuan "Simpan sebagai PDF / Save as PDF" pada jendela cetak.'
            });
        }
        cetakIframePengantarKGB();
    }

    async function unduhWordPengantarKGB() {
        const { matched, allPegawai } = await getActiveSubmittedEmployees();
        const meta = readMetaFromInputs(allPegawai);
        if (matched.length === 0) {
            if (typeof Swal !== 'undefined') {
                Swal.fire('Daftar Pengantar Kosong', 'Belum ada pegawai yang berstatus Sedang Diusulkan.', 'info');
            }
            return;
        }
        // Pastikan logo KOP dikonversi ke Base64 PNG & dikemas sebagai MHTML agar tampil sempurna di Microsoft Word
        let pengForWord = { ...(getPengaturanSync() || {}) };
        if (window.AnjabExporter?.resolveLogoToBase64Png) {
            try {
                pengForWord.logoInstansi = await window.AnjabExporter.resolveLogoToBase64Png(pengForWord.logoInstansi, ['previewLogoInstansi', 'imgInstansi']);
                pengForWord.logoSekolah = await window.AnjabExporter.resolveLogoToBase64Png(pengForWord.logoSekolah, ['previewLogoSekolah', 'imgSekolah', 'sidebar-sekolah-logo']);
            } catch (_) {}
        }
        const wordHtml = buildSuratPengantarKgbHtml(matched, allPegawai, meta, true, pengForWord);
        const fname = `SURAT_PENGANTAR_KGB_${meta.tanggalSurat || getTodayIso()}`;
        if (window.AnjabExporter?.downloadWordDocumentWithEmbeddedImages) {
            await window.AnjabExporter.downloadWordDocumentWithEmbeddedImages(wordHtml, fname);
            return;
        }
        const blob = new Blob(['\ufeff', wordHtml], { type: 'application/msword' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fname}.doc`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            URL.revokeObjectURL(url);
            a.remove();
        }, 1200);
    }

    // Ekspos ke global agar mudah dipanggil dari HTML, pegawai.js, dan app.js
    window.isKgbSedangDiajukan = isKgbSedangDiajukan;
    window.updateKgbUrgentBadges = updateKgbUrgentBadges;
    window.bukaModalAjukanKGB = bukaModalAjukanKGB;
    window.konfirmasiAjukanKGB = konfirmasiAjukanKGB;
    window.bukaModalLihatPengantarKGB = bukaModalLihatPengantarKGB;
    window.hapusDariPengantarKGB = hapusDariPengantarKGB;
    window.simpanMetaPengantarKGBDebounce = simpanMetaPengantarKGBDebounce;
    window.onTanggalPengantarKGBChanged = onTanggalPengantarKGBChanged;
    window.bukaPratinjauPengantarKGB = bukaPratinjauPengantarKGB;
    window.cetakIframePengantarKGB = cetakIframePengantarKGB;
    window.unduhPdfPengantarKGB = unduhPdfPengantarKGB;
    window.unduhWordPengantarKGB = unduhWordPengantarKGB;
    window.buildSuratPengantarKgbHtml = buildSuratPengantarKgbHtml;
})();
