/**
 * ============================================================================
 * CONTROLLER UTAMA MODUL ANJAB & ABK — TERINTEGRASI SIMPEEL (SHARDING TAHUNAN)
 * ============================================================================
 * Fitur Utama:
 * 1. Portal Kamar Tahun (Sharding Spreadsheet per Tahun di 1 Folder Induk / SQLite Shard)
 * 2. Penarikan Otomatis Pegawai Aktif SiMPeEL (Status, Pangkat, Jabatan, Pendidikan, & Sertifikasi Terakhir)
 * 3. Integrasi Otomatis Identitas Sekolah, Logo, & Kepala Sekolah dari Pengaturan SiMPeEL
 * 4. Master Formasi (Jabatan Kepmenpan 11/2024 & JF, Rombel Dinamis, Mata Pelajaran)
 * 5. Matriks Kebutuhan Guru (Alokasi JP x Rombel) & Tendik/Kepsek (Jam Efektif / 1.250)
 * 6. Dokumen Resmi 16 Poin ANJAB & ABK + Editor Uraian + Peta Jabatan + Cetak PDF & Export Excel
 * ============================================================================
 */

(function () {
    const LOCAL_SHARD_CACHE_PREFIX = 'SIMPEEL_ANJAB_SHARD_CACHE_';

    const state = {
        initialized: false,
        loadingRooms: false,
        yearRooms: [],
        activeYear: new Date().getFullYear(),
        isInsideYearRoom: false,
        regulasi: {
            jamEfektif: 1250,
            minJtm: 24,
            maxJtm: 40,
            rasioBk: 150,
            modeAturanGuru: 'CEIL_24',
            kodeSekolah: '',
            npsn: '',
            jenjang: 'SMA',
            statusSekolah: 'Negeri',
            kurikulum: 'Kurikulum Merdeka',
            kabupaten: '',
            administrator: '',
            pengawas: '',
            namaKasubbag: '',
            nipKasubbag: ''
        },
        jabatan: [],
        pegawai: [],
        rombel: [],
        mapel: [],
        activeMainTab: 'dashboard',
        activeMasterSubTab: 'jabatan',
        activeMatriksSubTab: 'guru',
        activeAnjabTopTab: 'Kepala Sekolah',
        activeJabatanId: 'JAB-KEPSEK',
        activePetaSubTab: 'bagan',
        pagination: {
            pegawai: { page: 1, pageSize: '10' },
            jabatan: { page: 1, pageSize: '10' },
            rombel: { page: 1, pageSize: '10' },
            mapel: { page: 1, pageSize: '10' }
        }
    };

    let chartKategori = null;
    let chartStatus = null;
    let tempModalTugasList = [];
    let saveDebounceTimer = null;

    // =========================================================================
    // 1. HELPER DOM, ESCAPE, & TOAST
    // =========================================================================
    function esc(val) {
        return String(val ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function setText(id, text) {
        const el = document.getElementById(id);
        if (el) el.textContent = text ?? '';
    }

    function setVal(id, val) {
        const el = document.getElementById(id);
        if (el) el.value = val ?? '';
    }

    function getVal(id) {
        const el = document.getElementById(id);
        return el ? String(el.value || '').trim() : '';
    }

    function cloneDeep(obj) {
        if (typeof structuredClone === 'function') {
            try { return structuredClone(obj); } catch (_) {}
        }
        return JSON.parse(JSON.stringify(obj));
    }

    function notifyToast(title, icon = 'success') {
        if (typeof Swal !== 'undefined') {
            Swal.mixin({
                toast: true,
                position: 'top-end',
                showConfirmButton: false,
                timer: 2400,
                timerProgressBar: true
            }).fire({ icon, title });
        }
    }

    function showModalById(id) {
        const el = document.getElementById(id);
        if (el && window.bootstrap) {
            window.bootstrap.Modal.getOrCreateInstance(el).show();
        }
    }

    function hideModalById(id) {
        const el = document.getElementById(id);
        if (el && window.bootstrap) {
            const inst = window.bootstrap.Modal.getInstance(el);
            if (inst) inst.hide();
        }
    }

    function saveLocalShardCache(tahun, shard) {
        try {
            localStorage.setItem(LOCAL_SHARD_CACHE_PREFIX + String(tahun), JSON.stringify(shard));
        } catch (_) {}
    }

    function loadLocalShardCache(tahun) {
        try {
            const raw = localStorage.getItem(LOCAL_SHARD_CACHE_PREFIX + String(tahun));
            return raw ? JSON.parse(raw) : null;
        } catch (_) {
            return null;
        }
    }

    // =========================================================================
    // 2. PEMBACAAN IDENTITAS SEKOLAH & PEGAWAI AKTIF DARI SIMPEEL
    // =========================================================================
    async function getSimpeelPengaturanSafe() {
        if (window.cachedPengaturan && typeof window.cachedPengaturan === 'object') {
            return window.cachedPengaturan;
        }
        if (typeof dbManager !== 'undefined' && typeof dbManager.getPengaturan === 'function') {
            try {
                const p = await dbManager.getPengaturan(true);
                if (p && typeof p === 'object') return p;
            } catch (_) {}
        }
        try {
            return JSON.parse(localStorage.getItem('SIMPEEL_SETTINGS_CACHE') || '{}') || {};
        } catch (_) {
            return {};
        }
    }

    function getMergedSchoolProfileSync() {
        const peng = window.cachedPengaturan || (() => {
            try { return JSON.parse(localStorage.getItem('SIMPEEL_SETTINGS_CACHE') || '{}') || {}; }
            catch (_) { return {}; }
        })();

        const namaSekolah = String(peng.sekolah || peng.namaSekolah || '').trim();
        const jptMadya = String(peng.instansi || peng.namaInstansi || '').trim();
        const jptPratama = String(peng.opd || peng.namaOpd || peng.dinas || '').trim();
        const alamat = String(peng.alamat || peng.alamatSekolah || '').trim();
        const emailSekolah = String(peng.email || '').trim();
        const noHpSekolah = String(peng.hp || peng.telepon || peng.noHp || '').trim();
        const websiteSekolah = String(peng.web || peng.website || '').trim();

        // Cari fallback Kasubbag dari daftar pegawai jika belum diisi
        const kasubbagEmp = state.pegawai.find(p => p.jabatanId === 'JAB-KASUBBAG' || /kasubbag|kepala.*tata usaha/i.test(p.namaJabatan || ''));

        const namaKepsek = String(peng.kepsekNama || peng.kepalaSekolah || peng.namaKepsek || '-').trim() || '-';
        const nipKepsek = String(peng.kepsekNip || peng.nipKepsek || peng.nipKepalaSekolah || '-').trim() || '-';

        const resolveKopLogo = (rawLogo) => {
            const s = String(rawLogo || '').trim();
            if (!s || s.includes('logo-simpeel.png')) return '';
            if (typeof resolveImageAssetSrc === 'function') {
                const resolved = resolveImageAssetSrc(s, '');
                return (resolved && !String(resolved).includes('logo-simpeel.png')) ? resolved : '';
            }
            return s;
        };

        const reg = state.regulasi || {};
        const kodeSekolah = String(reg.kodeSekolah || peng.anjabKodeSekolah || namaSekolah).trim();
        const jenjangGuess = /\bsmk\b/i.test(namaSekolah) ? 'SMK'
            : (/\bslb\b/i.test(namaSekolah) ? 'SLB'
                : (/\bsmp\b/i.test(namaSekolah) ? 'SMP'
                    : (/\bsd\b/i.test(namaSekolah) ? 'SD' : 'SMA')));

        let kabupatenGuess = reg.kabupaten || peng.anjabKabupaten || '';
        if (!kabupatenGuess && alamat) {
            const mKab = alamat.match(/\b(Kab(?:upaten|\.)?\s+[A-Za-z\s]+|Kota\s+[A-Za-z\s]+)/i);
            if (mKab) kabupatenGuess = mKab[1].trim();
        }

        return {
            namaSekolah,
            kodeSekolah,
            npsn: String(reg.npsn || peng.anjabNpsn || '-').trim(),
            jenjang: String(reg.jenjang || peng.anjabJenjang || jenjangGuess).trim(),
            statusSekolah: String(reg.statusSekolah || peng.anjabStatusSekolah || 'Negeri').trim(),
            kurikulum: String(reg.kurikulum || peng.anjabKurikulum || 'Kurikulum Merdeka').trim(),
            kabupaten: String(kabupatenGuess || '').trim(),
            alamat,
            emailSekolah,
            noHpSekolah,
            websiteSekolah,
            jptMadya,
            jptPratama,
            administrator: String(reg.administrator || peng.anjabAdministrator || '').trim(),
            pengawas: String(reg.pengawas || peng.anjabPengawas || '').trim(),
            namaKepsek,
            nipKepsek,
            namaKasubbag: String(reg.namaKasubbag || peng.anjabKasubbagNama || (kasubbagEmp ? kasubbagEmp.nama : '') || '-').trim(),
            nipKasubbag: String(reg.nipKasubbag || peng.anjabKasubbagNip || (kasubbagEmp ? kasubbagEmp.nip : '') || '-').trim(),
            logoInstansi: resolveKopLogo(peng.logoInstansi),
            logoSekolah: resolveKopLogo(peng.logoSekolah),
            jamEfektif: Number(reg.jamEfektif || 1250),
            minJtm: Number(reg.minJtm || 24),
            maxJtm: Number(reg.maxJtm || 40),
            rasioBk: Number(reg.rasioBk || 150),
            modeAturanGuru: String(reg.modeAturanGuru || 'CEIL_24')
        };
    }

    function getLatestFromHistoryArray(arr, dateIdx, isYear = false) {
        if (!Array.isArray(arr) || arr.length === 0) return null;
        if (typeof getLatestRiwayat === 'function') {
            try { return getLatestRiwayat(arr, dateIdx, isYear); } catch (_) {}
        }
        return arr.reduce((latest, curr) => {
            if (!Array.isArray(curr)) return latest;
            if (!Array.isArray(latest)) return curr;
            if (isYear) {
                return (parseInt(curr[dateIdx], 10) || 0) >= (parseInt(latest[dateIdx], 10) || 0) ? curr : latest;
            }
            const dL = new Date(latest[dateIdx]);
            const dC = new Date(curr[dateIdx]);
            if (isNaN(dL.getTime())) return curr;
            if (isNaN(dC.getTime())) return latest;
            return dC >= dL ? curr : latest;
        }, null);
    }

    function normalizeDigits(raw) {
        const s = String(raw ?? '').trim();
        if (!s || s === '-' || s === '0') return '';
        return s.replace(/[^0-9]/g, '');
    }

    /**
     * Auto-matching cerdas dari data pegawai SiMPeEL (Jabatan Terakhir, Mapel Sertifikasi, Jurusan)
     * ke Master Jabatan AnJab.
     */
    function matchJabatanForSimpeelEmployee(empInfo, jabatanList, mapelList, kepsekNipNormalized) {
        const jabs = Array.isArray(jabatanList) && jabatanList.length > 0
            ? jabatanList
            : window.ANJAB_DEFAULTS.createDefaultJabatan();

        const empNipNorm = normalizeDigits(empInfo.nip);
        const rawJab = String(empInfo.jabatanSimpeel || '').toLowerCase().trim();
        const rawMapel = String(empInfo.certMapel || '').toLowerCase().trim();
        const rawJurusan = String(empInfo.jurusanPendidikan || '').toLowerCase().trim();
        const combinedHint = `${rawJab} ${rawMapel} ${rawJurusan}`.trim();

        // 1. Cek Kepala Sekolah
        if (
            (kepsekNipNormalized && empNipNorm && kepsekNipNormalized === empNipNorm) ||
            /\bkepala\s+(sekolah|satuan\s+pendidikan|sman|smkn|slbn|smpn|sdn)\b/i.test(rawJab)
        ) {
            const kepsekJab = jabs.find(j => j.kategori === 'Kepala Sekolah') || jabs[0];
            return kepsekJab;
        }

        // 2. Cek Kasubbag / Kepala TU
        if (/\b(kasubbag|ka\.?\s*sub\s*bag|kepala\s+sub\s*bagian|kepala\s+tata\s+usaha|kepala\s+tu|ka\.?\s*tu|kepala\s+urusan\s+tata\s+usaha|kaur\s+tu)\b/i.test(rawJab)) {
            const kaTu = jabs.find(j => j.id === 'JAB-KASUBBAG' || j.subKategori === 'Kepala TU');
            if (kaTu) return kaTu;
        }

        // 3. Cek Exact / Partial Match langsung terhadap nama Jabatan di Master Jabatan
        // Jika Data Pegawai belum mengisi jabatan/mapel sama sekali, biarkan belum dipetakan (tanda "-")
        if (!rawJab && !rawMapel) return null;
        if (rawJab) {
            const cleanRawNoJenjang = rawJab
                .replace(/\b(ahli\s+(pertama|muda|madya|utama)|terampil|mahir|penyelia)\b/gi, '')
                .replace(/\s{2,}/g, ' ')
                .trim();

            const direct = jabs.find(j => {
                const n1 = String(j.nama || '').toLowerCase().trim();
                const n2 = String(j.namaAnjab || '').toLowerCase().trim();
                const n1Clean = n1.replace(/\b(ahli\s+(pertama|muda|madya|utama))\b/gi, '').replace(/\s{2,}/g, ' ').trim();
                return n1 === rawJab || n2 === rawJab || (cleanRawNoJenjang.length > 4 && n1Clean === cleanRawNoJenjang);
            });
            if (direct) return direct;
        }

        // 4. Cek apakah Tendik (Non-Guru)
        const isGuruExplicit = /\bguru\b|\bpendidik\b|\bkonselor\b/i.test(rawJab) || Boolean(rawMapel);
        const isTendikHint = !isGuruExplicit && /\b(pengolah\s+data|operator|pengadministrasi|penata\s+layanan|pengelola\s+layanan|penelaah|pengelola\s+umum|tata\s+usaha|staf\s+tu|administrasi|arsiparis|pustakawan|perpustakaan|laboran|pranata|bendahara|keuangan|persuratan|kesiswaan|sarpras|inventaris|satpam|keamanan|penjaga|pramubakti|kebersihan|caraka|tenaga\s+kependidikan|tendik)\b/i.test(rawJab);

        if (isTendikHint) {
            if (/pengolah\s+data|operator|dapodik|komputer|informasi/i.test(rawJab)) {
                const found = jabs.find(j => j.id === 'JAB-TU-PENGOLAH' || /pengolah data|operator|pranata komputer/i.test(j.nama));
                if (found) return found;
            }
            const tendikMatch = jabs.find(j => j.kategori === 'Tendik' && j.subKategori !== 'Kepala TU' && (
                rawJab.includes(String(j.nama || '').toLowerCase()) ||
                String(j.nama || '').toLowerCase().includes(rawJab)
            ));
            if (tendikMatch) return tendikMatch;
            const firstStafTu = jabs.find(j => j.kategori === 'Tendik' && j.subKategori !== 'Kepala TU') || jabs.find(j => j.kategori === 'Tendik');
            if (firstStafTu) return firstStafTu;
        }

        // 5. Pencocokan Guru berdasarkan Mapel / Kata Kunci
        if (Array.isArray(mapelList)) {
            for (const m of mapelList) {
                const nmMapel = String(m.namaMapel || '').toLowerCase().trim();
                if (nmMapel && nmMapel.length >= 4 && combinedHint.includes(nmMapel) && m.jabatanId) {
                    const linked = jabs.find(j => j.id === m.jabatanId);
                    if (linked) return linked;
                }
            }
        }

        const keywordMap = [
            { keys: ['bimbingan', 'konseling', 'guru bk', 'bp/bk'], id: 'JAB-GURU-BK' },
            { keys: ['ppkn', 'pkn', 'pancasila', 'kewarganegaraan'], id: 'JAB-GURU-PPKN' },
            { keys: ['agama islam', 'pai', 'pendidikan agama islam'], id: 'JAB-GURU-PAI' },
            { keys: ['agama kristen', 'pak', 'kristen'], id: 'JAB-GURU-KRISTEN' },
            { keys: ['agama katolik', 'katolik'], id: 'JAB-GURU-KATOLIK' },
            { keys: ['agama hindu', 'hindu'], id: 'JAB-GURU-HINDU' },
            { keys: ['bahasa indonesia', 'sastra indonesia', 'b. indonesia', 'bindo'], id: 'JAB-GURU-BINDO' },
            { keys: ['bahasa inggris', 'b. inggris', 'inggris'], id: 'JAB-GURU-BING' },
            { keys: ['matematika', 'mtk'], id: 'JAB-GURU-MTK' },
            { keys: ['fisika'], id: 'JAB-GURU-FISIKA' },
            { keys: ['kimia'], id: 'JAB-GURU-KIMIA' },
            { keys: ['biologi'], id: 'JAB-GURU-BIOLOGI' },
            { keys: ['ekonomi', 'akuntansi'], id: 'JAB-GURU-EKONOMI' },
            { keys: ['sosiologi', 'antropologi'], id: 'JAB-GURU-SOSIOLOGI' },
            { keys: ['geografi'], id: 'JAB-GURU-GEOGRAFI' },
            { keys: ['sejarah'], id: 'JAB-GURU-SEJARAH' },
            { keys: ['pjok', 'penjas', 'jasmani', 'olahraga'], id: 'JAB-GURU-PJOK' },
            { keys: ['tik', 'informatika', 'komputer', 'kkpi'], id: 'JAB-GURU-TIK' },
            { keys: ['prakarya', 'pkwu', 'kewirausahaan'], id: 'JAB-GURU-PKWU' },
            { keys: ['seni', 'seni budaya', 'kesenian'], id: 'JAB-GURU-SENI' }
        ];

        for (const kw of keywordMap) {
            if (kw.keys.some(k => combinedHint.includes(k))) {
                const found = jabs.find(j => j.id === kw.id);
                if (found) return found;
            }
        }

        // Fallback: jika non-guru, arahkan ke staf TU; selain itu biarkan belum dipetakan agar Admin menetapkan manual
        if (!isGuruExplicit && rawJab && !rawJab.includes('guru')) {
            const fallbackTendik = jabs.find(j => j.kategori === 'Tendik' && j.subKategori !== 'Kepala TU');
            if (fallbackTendik) return fallbackTendik;
        }
        return null;
    }

    /**
     * Mengonversi 1 objek Pegawai Aktif dari SiMPeEL menjadi objek Rekap Pegawai AnJab
     * dengan mengambil seluruh status paling akhir (Pangkat terakhir, Jabatan terakhir, Pendidikan terakhir, Sertifikasi).
     */
    function convertSimpeelPegawaiRecord(p, jabatanList, mapelList, kepsekNipNormalized, existingAnjabRec = null) {
        const rawNip = String(p.nip || '').trim();
        const rawNik = String(p.nik || '').trim();

        // 1. Status Pegawai (tanda "-" jika belum diisi di Data Pegawai; mendukung 5 kategori: PNS, PPPK, PPPK Paruh Waktu, PPPK Pusat, Non-ASN)
        const rawStatusPgw = String(p.statusPegawai || p.jenisPegawai || '').trim();
        const upperStat = rawStatusPgw.toUpperCase();
        const isPppkPw = (upperStat.includes('PPPK') || upperStat.includes('P3K')) && (upperStat.includes('PARUH') || /\bPW\b/.test(upperStat));
        const isPppkPusat = (upperStat.includes('PPPK') || upperStat.includes('P3K')) && upperStat.includes('PUSAT');
        const statusKepegawaian = !rawStatusPgw
            ? '-'
            : (isPppkPw
                ? 'PPPK Paruh Waktu'
                : (isPppkPusat
                    ? 'PPPK Pusat'
                    : (upperStat.includes('PPPK') || upperStat.includes('P3K')
                        ? 'PPPK'
                        : (upperStat === 'PNS' || upperStat.startsWith('PNS ') ? 'PNS' : 'Non-ASN'))));

        // 2. Pangkat / Golongan Terakhir & TMT
        let pangkatGolongan = '';
        let tmtPengangkatan = '';
        const latestPangkat = getLatestFromHistoryArray(p.riwayatPangkat, 1, false);
        const latestKontrak = getLatestFromHistoryArray(p.riwayatKontrak, 2, false);

        if (latestPangkat && latestPangkat[0]) {
            pangkatGolongan = String(latestPangkat[0]).trim();
            tmtPengangkatan = String(latestPangkat[1] || '').trim();
        } else if (latestKontrak && latestKontrak[1]) {
            pangkatGolongan = String(latestKontrak[1]).trim();
            tmtPengangkatan = String(latestKontrak[2] || '').trim();
        } else {
            pangkatGolongan = [p.pangkat, p.golongan].filter(Boolean).join(' / ') || String(p.golongan || '-').trim();
        }
        if (upperStat.includes('PARUH') && pangkatGolongan && !pangkatGolongan.toLowerCase().includes('paruh')) {
            pangkatGolongan = `${pangkatGolongan} (PPPK PW)`;
        }

        // 3. Jabatan Terakhir di SiMPeEL & TMT Jabatan
        let jabatanSimpeel = '';
        let tmtJabatan = '';
        const latestJabatan = getLatestFromHistoryArray(p.riwayatJabatan, 4, false);
        if (latestJabatan && latestJabatan[2]) {
            jabatanSimpeel = String(latestJabatan[2]).trim();
            tmtJabatan = String(latestJabatan[4] || p.tmtJabatan || '').trim();
        } else if (latestKontrak && latestKontrak[0]) {
            jabatanSimpeel = String(latestKontrak[0] || p.jabatan || '').trim();
            tmtJabatan = String(p.tmtJabatan || latestKontrak[2] || '').trim();
        } else {
            jabatanSimpeel = String(p.jabatan || '').trim();
            tmtJabatan = String(p.tmtJabatan || '').trim();
        }

        // 4. Pendidikan & Jurusan Terakhir + Gelar
        let pendidikanTerakhir = String(p.pendidikan || '').trim();
        let jurusanPendidikan = String(p.jurusan || '').trim();
        let tahunLulus = String(p.tahunLulus || '').trim();
        let namaTampil = String(p.nama || '').trim();

        const latestPend = getLatestFromHistoryArray(p.riwayatPendidikan, 4, true);
        if (latestPend) {
            if (latestPend[0]) pendidikanTerakhir = String(latestPend[0]).trim();
            if (latestPend[2]) jurusanPendidikan = String(latestPend[2]).trim();
            if (latestPend[4]) tahunLulus = String(latestPend[4]).trim();

            const gelarDepan = String(latestPend[5] || '').trim();
            const gelarBelakang = String(latestPend[6] || '').trim();
            if (typeof formatNamaLengkapDenganGelar === 'function') {
                try { namaTampil = formatNamaLengkapDenganGelar(namaTampil, p.riwayatPendidikan); } catch (_) {}
            } else {
                if (gelarDepan && gelarDepan !== '-' && !namaTampil.toLowerCase().startsWith(gelarDepan.toLowerCase())) {
                    namaTampil = `${gelarDepan} ${namaTampil}`;
                }
                if (gelarBelakang && gelarBelakang !== '-' && !namaTampil.toLowerCase().includes(gelarBelakang.toLowerCase())) {
                    namaTampil = `${namaTampil}, ${gelarBelakang}`;
                }
            }
        }
        if (!pendidikanTerakhir) pendidikanTerakhir = '-';

        // 5. Diklat Terakhir
        let diklatStr = '';
        const latestDiklat = getLatestFromHistoryArray(p.riwayatDiklat, 2, true);
        if (latestDiklat && latestDiklat[0]) {
            diklatStr = String(latestDiklat[0]).trim();
        }

        // 6. Sertifikasi & NUPTK (murni mengikuti Data Pegawai SiMPeEL; tanda "-" jika belum diisi)
        const nuptk = String(p.certNuptk || p.nuptk || '').trim() || '-';
        const certMapel = String(p.certMapel || p.certBidangStudi || '').trim();
        const isFilledVal = (val) => {
            const s = String(val ?? '').trim();
            return Boolean(s && s !== '-');
        };
        const hasCert = Boolean(
            isFilledVal(p.certNo) ||
            isFilledVal(p.certNrg) ||
            isFilledVal(p.certTahun) ||
            isFilledVal(certMapel) ||
            isFilledVal(p.certTgl) ||
            isFilledVal(p.certLptk)
        );

        const jkRaw = String(p.kelamin || p.jenisKelamin || '').trim().toUpperCase();
        const jk = !jkRaw ? '-' : ((jkRaw.startsWith('P') || jkRaw.startsWith('W')) ? 'P' : 'L');

        // 7. Pemetaan ke Master Jabatan AnJab (pertahankan setting sebelumnya bila valid)
        const matchedJab = matchJabatanForSimpeelEmployee(
            { nip: rawNip, jabatanSimpeel, certMapel, jurusanPendidikan },
            jabatanList,
            mapelList,
            kepsekNipNormalized
        );

        let finalJab = matchedJab;
        if (existingAnjabRec && existingAnjabRec.jabatanId) {
            const prevJab = (jabatanList || []).find(j => j.id === existingAnjabRec.jabatanId);
            if (prevJab) {
                // Jika pegawai baru saja diangkat jadi Kepsek di SiMPeEL, ikuti Kepsek; selain itu pertahankan pilihan Admin
                if (matchedJab && matchedJab.kategori === 'Kepala Sekolah' && prevJab.kategori !== 'Kepala Sekolah') {
                    finalJab = matchedJab;
                } else {
                    finalJab = prevJab;
                }
            }
        }

        const kategoriJabatan = finalJab ? finalJab.kategori : '-';
        // Sertifikasi MURNI mengikuti Data Pegawai SiMPeEL; tanda "-" jika belum diisi
        const sertifikasi = hasCert
            ? (isFilledVal(certMapel) ? `Sudah Sertifikasi (${certMapel})` : 'Sudah Sertifikasi')
            : '-';

        let defaultJtm = kategoriJabatan === 'Guru' ? 24 : 0;
        let defaultTugas = kategoriJabatan === 'Kepala Sekolah'
            ? 'Kepala Satuan Pendidikan'
            : (finalJab && finalJab.id === 'JAB-KASUBBAG' ? 'Kepala Sub Bagian Tata Usaha' : '-');
        let defaultEkv = kategoriJabatan === 'Kepala Sekolah' ? 24 : 0;

        if (existingAnjabRec) {
            if (existingAnjabRec.jtmAktual !== undefined && kategoriJabatan === existingAnjabRec.kategoriJabatan) {
                defaultJtm = Number(existingAnjabRec.jtmAktual || 0);
            }
            if (existingAnjabRec.tugasTambahan && kategoriJabatan === existingAnjabRec.kategoriJabatan) {
                defaultTugas = existingAnjabRec.tugasTambahan;
                defaultEkv = Number(existingAnjabRec.ekuivalensiJp || 0);
            }
        }

        return {
            id: existingAnjabRec?.id || ('PEG-SMP-' + (normalizeDigits(rawNip) || normalizeDigits(rawNik) || Date.now() + '-' + Math.random().toString(36).slice(2, 6))),
            nama: namaTampil || p.nama || '-',
            nip: rawNip || '-',
            nuptk,
            nik: rawNik || '',
            jk,
            tempatLahir: String(p.tempatLahir || '').trim(),
            tglLahir: String(p.tglLahir || '').trim(),
            agama: String(p.agama || '').trim() || '-',
            statusKepegawaian,
            pangkatGolongan: pangkatGolongan || '-',
            tmtPengangkatan,
            pendidikanTerakhir,
            jurusanPendidikan: jurusanPendidikan || '-',
            tahunLulus,
            sertifikasi,
            kategoriJabatan,
            jabatanId: finalJab ? finalJab.id : '',
            namaJabatan: jabatanSimpeel || '-',
            jabatanSimpeel: jabatanSimpeel || '',
            kelasJabatan: finalJab ? finalJab.kelasJabatan : '-',
            jtmAktual: defaultJtm,
            tugasTambahan: defaultTugas,
            ekuivalensiJp: defaultEkv,
            noHp: String(p.noHp || '').trim(),
            email: String(p.email || '').trim(),
            alamat: [p.alamat, p.alamatKabKota, p.alamatProvinsi].filter(Boolean).join(', '),
            diklat: diklatStr,
            tmtJabatan,
            syncedAt: new Date().toISOString()
        };
    }

    /**
     * Menarik seluruh Pegawai Aktif dari SiMPeEL dan menggabungkannya secara cerdas
     * dengan daftar pegawai Kamar Tahun aktif.
     */
    async function pullActivePegawaiFromSimpeelList(jabatanList, mapelList, existingAnjabPegawai = []) {
        let allSimpeel = [];
        if (typeof dbManager !== 'undefined' && typeof dbManager.getAllPegawai === 'function') {
            allSimpeel = await dbManager.getAllPegawai();
        }
        if (!Array.isArray(allSimpeel)) allSimpeel = [];

        const peng = await getSimpeelPengaturanSafe();
        const kepsekNipNorm = normalizeDigits(peng.kepsekNip || '');

        const activeSimpeel = allSimpeel.filter(p => {
            if (!p || (!p.nama && !p.nip)) return false;
            const st = String(p.statusKepegawaian || p.status || '').trim().toLowerCase();
            return !st || st === 'aktif' || st === 'undefined';
        });

        const existingByNip = new Map();
        const existingByNik = new Map();
        (existingAnjabPegawai || []).forEach(ep => {
            const nNip = normalizeDigits(ep.nip);
            const nNik = normalizeDigits(ep.nik);
            if (nNip) existingByNip.set(nNip, ep);
            if (nNik) existingByNik.set(nNik, ep);
        });

        const mergedList = [];
        const matchedManualIds = new Set();

        activeSimpeel.forEach(sp => {
            const nNip = normalizeDigits(sp.nip);
            const nNik = normalizeDigits(sp.nik);
            const prev = (nNip && existingByNip.get(nNip)) || (nNik && existingByNik.get(nNik)) || null;
            if (prev && prev.id) matchedManualIds.add(prev.id);
            const converted = convertSimpeelPegawaiRecord(sp, jabatanList, mapelList, kepsekNipNorm, prev);
            mergedList.push(converted);
        });

        // Pertahankan entri manual murni (PEG-MAN-*) yang sengaja ditambahkan manual oleh Admin pada tahun tersebut
        (existingAnjabPegawai || []).forEach(ep => {
            if (ep && ep.id && String(ep.id).startsWith('PEG-MAN-') && !matchedManualIds.has(ep.id)) {
                mergedList.push(ep);
            }
        });

        return {
            pegawai: mergedList,
            simpeelActiveCount: activeSimpeel.length
        };
    }

    // =========================================================================
    // 3. PERHITUNGAN OTOMATIS MATRIKS GURU & RINGKASAN ABK
    // =========================================================================
    function getBezettingByJabatanId(jabatanId) {
        return state.pegawai.filter(p => p.jabatanId === jabatanId).length;
    }

    function getPegawaiNamesByJabatanId(jabatanId) {
        return state.pegawai.filter(p => p.jabatanId === jabatanId).map(p => p.nama);
    }

    function getTotalRombelAndSiswa() {
        let totalRombel = 0;
        let totalSiswa = 0;
        (state.rombel || []).forEach(r => {
            totalRombel += Number(r.jumlahRombel || 0);
            totalSiswa += Number(r.jumlahSiswa || 0);
        });
        return { totalRombel, totalSiswa };
    }

    function computeGuruNeedFromJp(totalJp, minJtm, mode, isBk = false, totalSiswa = 300, rasioBk = 150) {
        if (isBk) {
            return Math.max(1, Math.ceil(Number(totalSiswa || 150) / Math.max(1, Number(rasioBk || 150))));
        }
        const jp = Number(totalJp || 0);
        const std = Math.max(1, Number(minJtm || 24));
        if (jp <= 0) return 0;
        if (mode === 'CEIL_24') return Math.ceil(jp / std);
        if (mode === 'RANGE_24_40') return jp <= 36 ? 1 : Math.ceil(jp / std);
        return Math.max(1, Math.round(jp / std));
    }

    function recalculateAllGuruNeedsFromMatrix() {
        const reg = state.regulasi || {};
        const minJtm = Number(reg.minJtm || 24);
        const mode = reg.modeAturanGuru || 'CEIL_24';
        const rasioBk = Number(reg.rasioBk || 150);
        const jamEfektifStd = Math.max(1, Number(reg.jamEfektif || 1250));
        const { totalSiswa } = getTotalRombelAndSiswa();
        const buildTugasGuru = window.ANJAB_DEFAULTS.buildTugasGuru;

        (state.mapel || []).forEach(m => {
            if (!m.alokasiJp || typeof m.alokasiJp !== 'object') m.alokasiJp = {};
            const isBk = m.kelompok === 'Bimbingan Konseling' || m.kodeMapel === 'BK';

            let sumJpRombel = 0;
            (state.rombel || []).forEach(r => {
                const jpPerRombel = Number(m.alokasiJp[r.id] || 0);
                sumJpRombel += jpPerRombel * Number(r.jumlahRombel || 0);
            });

            const totalJp = isBk ? Number(m.jpTugasTambahan || 24) : (sumJpRombel + Number(m.jpTugasTambahan || 0));
            const kGuru = computeGuruNeedFromJp(totalJp, minJtm, mode, isBk, totalSiswa, rasioBk);

            m.totalJp = totalJp;
            m.kebutuhanGuru = kGuru;

            if (m.jabatanId) {
                const jab = state.jabatan.find(j => j.id === m.jabatanId);
                if (jab) {
                    jab.kebutuhanBulat = kGuru;
                    if (kGuru === 0) {
                        jab.totalWaktuEfektif = 0;
                        jab.kebutuhanAbk = 0;
                    } else if (kGuru === 1) {
                        jab.tugasPokok = buildTugasGuru(10, 40, 40, 2, 40, 30, 10, jamEfektifStd);
                        jab.totalWaktuEfektif = 1380;
                        jab.kebutuhanAbk = Number((1380 / jamEfektifStd).toFixed(4));
                    } else {
                        jab.tugasPokok = buildTugasGuru(20 * kGuru, 50 * kGuru, 40 * kGuru, 2, 40, 10 * kGuru, 5 * kGuru, jamEfektifStd);
                        const sumJam = jab.tugasPokok.reduce((acc, t) => acc + Number(t.waktuEfektif || 0), 0);
                        jab.totalWaktuEfektif = sumJam;
                        jab.kebutuhanAbk = Number((sumJam / jamEfektifStd).toFixed(4));
                    }
                }
            }
        });
    }

    function computeSchoolSummary() {
        const groups = ['Kepala Sekolah', 'Guru', 'Tendik'];
        const byCategory = {};
        groups.forEach(g => {
            byCategory[g] = {
                kategori: g,
                jumlahNomenklatur: 0,
                totalWaktuEfektif: 0,
                kebutuhanK: 0,
                bezettingB: 0,
                selisih: 0
            };
        });

        let totalK = 0;
        let totalB = 0;

        (state.jabatan || []).forEach(j => {
            const cat = byCategory[j.kategori] ? j.kategori : 'Tendik';
            const k = Number(j.kebutuhanBulat || 0);
            const b = state.pegawai.filter(p => p.jabatanId === j.id).length;
            const jam = Number(j.totalWaktuEfektif || 0);

            byCategory[cat].jumlahNomenklatur += 1;
            byCategory[cat].totalWaktuEfektif += jam;
            byCategory[cat].kebutuhanK += k;
            byCategory[cat].bezettingB += b;
            byCategory[cat].selisih += (b - k);

            totalK += k;
            totalB += b;
        });

        // Jika ada pegawai yang belum terpetakan ke jabatan mana pun, tetap terhitung di ringkasan status
        const pnsCount = state.pegawai.filter(p => p.statusKepegawaian === 'PNS').length;
        const pppkCount = state.pegawai.filter(p => p.statusKepegawaian === 'PPPK').length;
        const pppkPwCount = state.pegawai.filter(p => p.statusKepegawaian === 'PPPK Paruh Waktu').length;
        const pppkPusatCount = state.pegawai.filter(p => p.statusKepegawaian === 'PPPK Pusat').length;
        const nonAsnCount = state.pegawai.filter(p => !['PNS', 'PPPK', 'PPPK Paruh Waktu', 'PPPK Pusat'].includes(p.statusKepegawaian)).length;

        return {
            totalK,
            totalB,
            totalSelisih: totalB - totalK,
            pnsCount,
            pppkCount,
            pppkPwCount,
            pppkPusatCount,
            nonAsnCount,
            byCategory
        };
    }

    function formatDisplayJabatanNama(jabOrName, kategori = 'Guru') {
        const isObj = jabOrName && typeof jabOrName === 'object';
        const rawName = String(isObj ? (jabOrName.nama || '') : (jabOrName || '')).trim();
        const kat = isObj ? (jabOrName.kategori || '') : kategori;
        if (kat !== 'Guru') return rawName;
        return rawName
            .replace(/\s*[-–—(]*\bAhli\s+(Pertama|Muda|Madya|Utama)\b[)]*/gi, '')
            .replace(/\s{2,}/g, ' ')
            .trim();
    }

    // =========================================================================
    // 4. PORTAL KAMAR TAHUN & PENYIMPANAN SHARDING
    // =========================================================================
    async function buildFreshDefaultShardWithSimpeel() {
        const peng = await getSimpeelPengaturanSafe();
        const namaSekolah = String(peng.sekolah || peng.namaSekolah || 'Satuan Pendidikan').trim();
        const namaDinas = String(peng.opd || peng.namaOpd || peng.dinas || '').trim();
        const kodeSekolah = String(peng.anjabKodeSekolah || namaSekolah).trim();

        const rombel = window.ANJAB_DEFAULTS.createDefaultRombel();
        const jabatan = window.ANJAB_DEFAULTS.createDefaultJabatan(kodeSekolah, namaSekolah, namaDinas);
        const mapel = window.ANJAB_DEFAULTS.createDefaultMapel();
        const regulasi = {
            jamEfektif: 1250,
            minJtm: 24,
            maxJtm: 40,
            rasioBk: 150,
            modeAturanGuru: 'CEIL_24',
            kodeSekolah,
            npsn: String(peng.anjabNpsn || ''),
            jenjang: /\bsmk\b/i.test(namaSekolah) ? 'SMK' : (/\bslb\b/i.test(namaSekolah) ? 'SLB' : 'SMA'),
            statusSekolah: 'Negeri',
            kurikulum: 'Kurikulum Merdeka',
            kabupaten: String(peng.anjabKabupaten || ''),
            administrator: String(peng.anjabAdministrator || ''),
            pengawas: String(peng.anjabPengawas || ''),
            namaKasubbag: String(peng.anjabKasubbagNama || ''),
            nipKasubbag: String(peng.anjabKasubbagNip || '')
        };

        const pulled = await pullActivePegawaiFromSimpeelList(jabatan, mapel, []);
        return {
            regulasi,
            jabatan,
            pegawai: pulled.pegawai,
            rombel,
            mapel
        };
    }

    async function onEnterMenu() {
        updateHeaderModeUI();
        if (state.isInsideYearRoom) {
            renderAllWorkspaceViews();
            return;
        }
        await loadYearRoomsAndEnsureInitial();
    }

    async function refreshActiveView() {
        if (state.isInsideYearRoom) {
            await enterYearRoom(state.activeYear, true);
        } else {
            await loadYearRoomsAndEnsureInitial(true);
        }
    }

    async function loadYearRoomsAndEnsureInitial(forceReload = false) {
        if (state.loadingRooms) return;
        state.loadingRooms = true;

        const grid = document.getElementById('ajb-year-rooms-grid');
        if (grid && (!state.initialized || forceReload)) {
            grid.innerHTML = `
                <div class="col-12 text-center py-5 text-muted">
                    <i class="fas fa-spinner fa-spin fa-2x text-primary mb-2"></i>
                    <div class="small fw-semibold">Memuat daftar Kamar Tahun AnJab &amp; ABK...</div>
                </div>
            `;
        }

        try {
            const res = await dbManager.getAnjabYearRooms();
            if (res && res.success && res.data && Array.isArray(res.data.yearRooms)) {
                state.yearRooms = res.data.yearRooms;
            } else {
                try {
                    state.yearRooms = JSON.parse(localStorage.getItem('SIMPEEL_ANJAB_YEAR_ROOMS') || '[]') || [];
                } catch (_) {
                    state.yearRooms = [];
                }
            }

            // Jika belum ada Kamar Tahun sama sekali, buat otomatis Kamar Tahun berjalan lengkap dengan Pegawai Aktif SiMPeEL!
            if (state.yearRooms.length === 0) {
                const currentYear = new Date().getFullYear();
                if (grid) {
                    grid.innerHTML = `
                        <div class="col-12 text-center py-5 text-muted">
                            <i class="fas fa-cog fa-spin fa-2x text-primary mb-2"></i>
                            <div class="fw-bold text-dark">Menyiapkan Kamar Tahun ${currentYear} &amp; Menarik Pegawai Aktif SiMPeEL...</div>
                            <div class="small">Membuat file database/Spreadsheet sharding khusus Tahun ${currentYear}.</div>
                        </div>
                    `;
                }
                const seedShard = await buildFreshDefaultShardWithSimpeel();
                const createRes = await dbManager.createAnjabYearRoom({
                    tahun: currentYear,
                    namaKamar: `Analisis Jabatan & ABK Tahun ${currentYear}`,
                    deskripsi: `Ruang kerja utama penyusunan AnJab & ABK Tahun ${currentYear}`,
                    isPublic: true,
                    seedData: seedShard
                });
                if (createRes && createRes.success && createRes.data) {
                    state.yearRooms = Array.isArray(createRes.data.yearRooms) ? createRes.data.yearRooms : [createRes.data.room];
                    saveLocalShardCache(currentYear, createRes.data.shard || seedShard);
                } else {
                    // Fallback lokal penuh jika backend GAS belum diperbarui
                    const fallbackRoom = {
                        id: `YR-${currentYear}`,
                        tahun: currentYear,
                        namaKamar: `Analisis Jabatan & ABK Tahun ${currentYear}`,
                        deskripsi: 'Mode Cache Lokal (Perbarui & Deploy ulang kode.gs untuk mengaktifkan Sharding Cloud)',
                        spreadsheetId: '',
                        spreadsheetUrl: '',
                        isPublic: true,
                        summary: {
                            totalK: seedShard.jabatan.reduce((a, j) => a + Number(j.kebutuhanBulat || 0), 0),
                            totalB: seedShard.pegawai.length,
                            totalSelisih: seedShard.pegawai.length - seedShard.jabatan.reduce((a, j) => a + Number(j.kebutuhanBulat || 0), 0),
                            jumlahJabatan: seedShard.jabatan.length,
                            jumlahRombel: seedShard.rombel.reduce((a, r) => a + Number(r.jumlahRombel || 0), 0),
                            jumlahMapel: seedShard.mapel.length
                        },
                        createdAt: new Date().toISOString(),
                        updatedAt: new Date().toISOString()
                    };
                    state.yearRooms = [fallbackRoom];
                    saveLocalShardCache(currentYear, seedShard);
                    try { localStorage.setItem('SIMPEEL_ANJAB_YEAR_ROOMS', JSON.stringify(state.yearRooms)); } catch (_) {}
                }
            }

            state.initialized = true;
            renderYearPortal();
        } finally {
            state.loadingRooms = false;
        }
    }

    function updateHeaderModeUI() {
        const portalEl = document.getElementById('ajb-portal-view');
        const wsEl = document.getElementById('ajb-workspace-view');
        const badgeEl = document.getElementById('ajb-active-year-badge');
        const exitBtn = document.getElementById('ajb-btn-exit-room');
        const sheetBtn = document.getElementById('ajb-btn-open-shard-sheet');

        if (portalEl) portalEl.classList.toggle('d-none', state.isInsideYearRoom);
        if (wsEl) wsEl.classList.toggle('d-none', !state.isInsideYearRoom);
        if (exitBtn) exitBtn.classList.toggle('d-none', !state.isInsideYearRoom);

        const activeRoom = state.yearRooms.find(r => Number(r.tahun) === Number(state.activeYear));
        if (badgeEl) {
            badgeEl.innerHTML = state.isInsideYearRoom
                ? `<i class="fas fa-door-open me-1"></i>Kamar Tahun ${state.activeYear}`
                : `<i class="fas fa-calendar-check me-1"></i>Portal Kamar Tahun (${state.yearRooms.length})`;
        }

        if (sheetBtn) {
            const hasUrl = Boolean(state.isInsideYearRoom && activeRoom && activeRoom.spreadsheetUrl);
            sheetBtn.classList.toggle('d-none', !hasUrl);
            if (hasUrl) sheetBtn.setAttribute('data-url', activeRoom.spreadsheetUrl);
        }
    }

    function openActiveShardSpreadsheet(e) {
        if (e) e.preventDefault();
        const activeRoom = state.yearRooms.find(r => Number(r.tahun) === Number(state.activeYear));
        const url = activeRoom && activeRoom.spreadsheetUrl ? activeRoom.spreadsheetUrl : '';
        if (!url) return;
        openExternalSafe(url);
    }

    function openExternalSafe(url) {
        if (!url) return;
        if (window.electronAPI && typeof window.electronAPI.openExternalUrl === 'function') {
            window.electronAPI.openExternalUrl(url);
            return;
        }
        window.open(url, '_blank', 'noopener,noreferrer');
    }

    function renderYearPortal() {
        updateHeaderModeUI();
        const grid = document.getElementById('ajb-year-rooms-grid');
        if (!grid) return;

        const sorted = [...(state.yearRooms || [])].sort((a, b) => Number(b.tahun) - Number(a.tahun));
        const cardsHtml = sorted.map(room => {
            const yr = Number(room.tahun);
            const sum = room.summary || { totalK: 0, totalB: 0, totalSelisih: 0, jumlahJabatan: 0, jumlahRombel: 0 };
            const diff = Number(sum.totalSelisih ?? (Number(sum.totalB || 0) - Number(sum.totalK || 0)));
            const diffText = diff > 0 ? `+${diff}` : `${diff}`;
            const diffClass = diff < 0 ? 'text-danger' : (diff === 0 ? 'text-success' : 'text-warning');

            const sheetBadge = room.spreadsheetUrl
                ? `<a href="#" onclick="AnjabApp.openRoomSpreadsheet(event, ${yr})" class="text-success fw-bold text-decoration-none small">
                     <i class="fas fa-file-excel me-1"></i>Buka Sheet Tahun ${yr} <i class="fas fa-external-link-alt ms-1" style="font-size:0.7rem;"></i>
                   </a>`
                : `<span class="text-muted small"><i class="fas fa-database text-primary me-1"></i>Shard Terisolasi Tahun ${yr}</span>`;

            const mainBadge = room.isPublic
                ? `<span class="badge bg-success-subtle text-success border border-success-subtle"><i class="fas fa-star me-1"></i>Tahun Utama</span>`
                : `<button type="button" class="btn btn-sm btn-light border py-0 px-2 small text-muted" onclick="AnjabApp.setAsMainYear(${yr})" title="Jadikan Tahun Utama">Set Utama</button>`;

            return `
                <div class="col-md-6 col-xl-4">
                    <div class="ajb-year-card shadow-sm">
                        <div class="p-4">
                            <div class="d-flex align-items-center justify-content-between gap-2 mb-3">
                                <span class="badge bg-dark px-3 py-2" style="font-size: 0.82rem;">
                                    <i class="fas fa-calendar-alt text-info me-1"></i>KAMAR ${yr}
                                </span>
                                ${mainBadge}
                            </div>
                            <h5 class="fw-bold text-dark mb-1">${esc(room.namaKamar || ('Analisis Jabatan & ABK Tahun ' + yr))}</h5>
                            <p class="text-muted small mb-3">${esc(room.deskripsi || ('Ruang kerja mandiri AnJab & ABK Tahun ' + yr))}</p>

                            <div class="row g-0 text-center bg-light rounded-3 border p-2 mb-3">
                                <div class="col-4">
                                    <div class="text-muted" style="font-size: 0.68rem; font-weight: 700;">KEBUTUHAN (K)</div>
                                    <div class="fw-bold text-primary fs-6">${sum.totalK ?? 0}</div>
                                </div>
                                <div class="col-4 border-start border-end">
                                    <div class="text-muted" style="font-size: 0.68rem; font-weight: 700;">PEGAWAI (B)</div>
                                    <div class="fw-bold text-success fs-6">${sum.totalB ?? 0}</div>
                                </div>
                                <div class="col-4">
                                    <div class="text-muted" style="font-size: 0.68rem; font-weight: 700;">SELISIH</div>
                                    <div class="fw-bold ${diffClass} fs-6">${diffText}</div>
                                </div>
                            </div>

                            <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
                                <span class="small text-secondary">
                                    <strong>${sum.jumlahJabatan ?? 0}</strong> Jabatan &bull; <strong>${sum.jumlahRombel ?? 0}</strong> Rombel
                                </span>
                                ${sheetBadge}
                            </div>
                        </div>
                        <div class="px-4 py-3 bg-light border-top d-flex align-items-center gap-2 rounded-bottom-4">
                            <button class="btn btn-primary btn-sm fw-bold flex-grow-1" onclick="AnjabApp.enterYearRoom(${yr})" type="button">
                                Masuk Kamar Tahun ${yr} <i class="fas fa-arrow-right ms-1"></i>
                            </button>
                            <button class="btn btn-outline-danger btn-sm" onclick="AnjabApp.confirmDeleteYearRoom(${yr})"
                                title="Hapus Kamar Tahun ${yr}" type="button">
                                <i class="fas fa-trash-alt"></i>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        const addCardHtml = `
            <div class="col-md-6 col-xl-4">
                <div class="ajb-year-add-card d-flex flex-column align-items-center justify-content-center text-center p-4 h-100"
                    onclick="AnjabApp.openCreateYearModal()">
                    <div class="rounded-circle bg-primary bg-opacity-10 text-primary d-flex align-items-center justify-content-center mb-3"
                        style="width: 56px; height: 56px; font-size: 1.35rem;">
                        <i class="fas fa-folder-plus"></i>
                    </div>
                    <h6 class="fw-bold text-dark mb-1">Tambah Kamar Tahun Baru</h6>
                    <p class="text-muted small mb-0" style="max-width: 260px;">
                        Otomatis membuat <strong>Spreadsheet Shard terpisah</strong> di folder Induk &amp; menarik pegawai aktif SiMPeEL
                    </p>
                </div>
            </div>
        `;

        grid.innerHTML = cardsHtml + addCardHtml;
    }

    function openRoomSpreadsheet(e, tahun) {
        if (e) e.preventDefault();
        const room = state.yearRooms.find(r => Number(r.tahun) === Number(tahun));
        if (room && room.spreadsheetUrl) openExternalSafe(room.spreadsheetUrl);
    }

    async function applyShardToState(tahun, shard) {
        const peng = await getSimpeelPengaturanSafe();
        const namaSekolah = String(peng.sekolah || peng.namaSekolah || 'Satuan Pendidikan').trim();
        const namaDinas = String(peng.opd || peng.namaOpd || peng.dinas || '').trim();
        const kodeSekolah = String(shard?.regulasi?.kodeSekolah || peng.anjabKodeSekolah || namaSekolah).trim();

        state.activeYear = Number(tahun);
        state.regulasi = {
            ...state.regulasi,
            kodeSekolah,
            ...(shard?.regulasi || {})
        };
        state.rombel = Array.isArray(shard?.rombel) && shard.rombel.length > 0
            ? cloneDeep(shard.rombel)
            : window.ANJAB_DEFAULTS.createDefaultRombel();
        state.jabatan = Array.isArray(shard?.jabatan) && shard.jabatan.length > 0
            ? cloneDeep(shard.jabatan)
            : window.ANJAB_DEFAULTS.createDefaultJabatan(kodeSekolah, namaSekolah, namaDinas);
        state.mapel = Array.isArray(shard?.mapel) && shard.mapel.length > 0
            ? cloneDeep(shard.mapel)
            : window.ANJAB_DEFAULTS.createDefaultMapel();
        state.pegawai = Array.isArray(shard?.pegawai) ? cloneDeep(shard.pegawai) : [];

        recalculateAllGuruNeedsFromMatrix();
    }

    async function enterYearRoom(tahun, silent = false) {
        const yr = Number(tahun);
        if (!yr) return;

        if (!silent && typeof Swal !== 'undefined') {
            Swal.fire({
                title: `Membuka Kamar Tahun ${yr}...`,
                text: 'Memuat shard data AnJab & ABK tahun terpilih...',
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });
        }

        try {
            let loadedShard = null;
            const res = await dbManager.getAnjabYearData(yr);
            if (res && res.success && res.data && res.data.shard) {
                loadedShard = res.data.shard;
                if (Array.isArray(res.data.yearRooms)) state.yearRooms = res.data.yearRooms;
                saveLocalShardCache(yr, loadedShard);
            } else {
                loadedShard = loadLocalShardCache(yr);
            }

            if (!loadedShard) {
                loadedShard = await buildFreshDefaultShardWithSimpeel();
            }

            await applyShardToState(yr, loadedShard);

            // Jika daftar pegawai pada tahun ini masih 0 padahal di SiMPeEL sudah ada pegawai aktif, tarik otomatis!
            if (state.pegawai.length === 0) {
                const pulled = await pullActivePegawaiFromSimpeelList(state.jabatan, state.mapel, []);
                if (pulled.pegawai.length > 0) {
                    state.pegawai = pulled.pegawai;
                    await persistActiveYearData('pegawai_auto_seed', true);
                }
            }

            state.isInsideYearRoom = true;
            updateHeaderModeUI();
            renderAllWorkspaceViews();
            switchMainTab(state.activeMainTab || 'dashboard');

            if (!silent && typeof Swal !== 'undefined') {
                Swal.close();
                notifyToast(`Kamar Tahun ${yr} berhasil dibuka`);
            }
        } catch (err) {
            if (!silent && typeof Swal !== 'undefined') {
                Swal.fire('Gagal Membuka Kamar Tahun', err.message || 'Terjadi kesalahan.', 'error');
            }
        }
    }

    function exitToYearPortal() {
        state.isInsideYearRoom = false;
        updateHeaderModeUI();
        renderYearPortal();
    }

    function openCreateYearModal() {
        const years = state.yearRooms.map(r => Number(r.tahun || new Date().getFullYear()));
        const nextYear = (years.length > 0 ? Math.max(...years) : new Date().getFullYear() - 1) + 1;

        setVal('ajb-yr-tahun', nextYear);
        setVal('ajb-yr-nama', `Analisis Jabatan & ABK Tahun ${nextYear}`);
        setVal('ajb-yr-deskripsi', `Penyusunan formasi ASN & analisis beban kerja Tahun ${nextYear}`);

        const pullCheck = document.getElementById('ajb-yr-pull-simpeel');
        if (pullCheck) pullCheck.checked = true;
        const pubCheck = document.getElementById('ajb-yr-is-public');
        if (pubCheck) pubCheck.checked = false;

        const copySel = document.getElementById('ajb-yr-copy-from');
        if (copySel) {
            const sorted = [...state.yearRooms].sort((a, b) => Number(b.tahun) - Number(a.tahun));
            const opts = sorted.map((r, idx) =>
                `<option value="${r.tahun}" ${idx === 0 ? 'selected' : ''}>Salin Jabatan, Rombel &amp; Mapel dari Kamar Tahun ${r.tahun} (Direkomendasikan)</option>`
            );
            opts.push('<option value="DEFAULT">Mulai dari Template Standar Baru</option>');
            copySel.innerHTML = opts.join('');
        }

        showModalById('ajbModalTambahTahun');
    }

    function onYearInputChanged() {
        const yr = getVal('ajb-yr-tahun');
        const namaEl = document.getElementById('ajb-yr-nama');
        if (namaEl && yr && /^Analisis Jabatan & ABK Tahun \d*$/i.test(namaEl.value.trim())) {
            namaEl.value = `Analisis Jabatan & ABK Tahun ${yr}`;
        }
    }

    async function handleCreateYearRoom(e) {
        e.preventDefault();
        const tahunBaru = Number(getVal('ajb-yr-tahun'));
        const namaKamar = getVal('ajb-yr-nama') || `Analisis Jabatan & ABK Tahun ${tahunBaru}`;
        const deskripsi = getVal('ajb-yr-deskripsi') || `Spreadsheet Terpisah Tahun ${tahunBaru}`;
        const copyFrom = getVal('ajb-yr-copy-from');
        const pullSimpeel = Boolean(document.getElementById('ajb-yr-pull-simpeel')?.checked);
        const isPublic = Boolean(document.getElementById('ajb-yr-is-public')?.checked);

        if (!tahunBaru || tahunBaru < 2000 || tahunBaru > 2100) {
            return Swal.fire('Tahun Tidak Valid', 'Masukkan angka tahun antara 2000 hingga 2100.', 'warning');
        }
        if (state.yearRooms.some(r => Number(r.tahun) === tahunBaru)) {
            return Swal.fire('Sudah Terdaftar', `Kamar Tahun ${tahunBaru} sudah ada di daftar.`, 'warning');
        }

        const btn = document.getElementById('ajb-btn-submit-year');
        if (btn) btn.disabled = true;

        Swal.fire({
            title: `Membuat Kamar Tahun ${tahunBaru}...`,
            text: 'Menyiapkan file Spreadsheet Shard terpisah & menyinkronkan pegawai aktif SiMPeEL...',
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading()
        });

        try {
            let baseShard = await buildFreshDefaultShardWithSimpeel();
            const copyFromNum = copyFrom && copyFrom !== 'DEFAULT' ? Number(copyFrom) : 0;

            if (copyFromNum) {
                const srcRes = await dbManager.getAnjabYearData(copyFromNum);
                const srcShard = (srcRes && srcRes.success && srcRes.data?.shard) ? srcRes.data.shard : loadLocalShardCache(copyFromNum);
                if (srcShard) {
                    baseShard = cloneDeep(srcShard);
                    if (pullSimpeel) {
                        const pulled = await pullActivePegawaiFromSimpeelList(baseShard.jabatan, baseShard.mapel, baseShard.pegawai || []);
                        baseShard.pegawai = pulled.pegawai;
                    }
                }
            } else if (!pullSimpeel) {
                baseShard.pegawai = [];
            }

            const res = await dbManager.createAnjabYearRoom({
                tahun: tahunBaru,
                namaKamar,
                deskripsi,
                copyFromTahun: copyFromNum,
                useFreshSimpeelPegawai: pullSimpeel,
                isPublic,
                seedData: baseShard
            });

            hideModalById('ajbModalTambahTahun');

            if (res && res.success && res.data) {
                state.yearRooms = Array.isArray(res.data.yearRooms) ? res.data.yearRooms : state.yearRooms;
                saveLocalShardCache(tahunBaru, res.data.shard || baseShard);
                Swal.close();
                renderYearPortal();
                notifyToast(`Kamar Tahun ${tahunBaru} berhasil dibuat!`);
            } else {
                throw new Error(res?.message || 'Gagal membuat Kamar Tahun baru di server.');
            }
        } catch (err) {
            Swal.fire('Gagal Membuat Kamar Tahun', err.message, 'error');
        } finally {
            if (btn) btn.disabled = false;
        }
    }

    async function confirmDeleteYearRoom(tahun) {
        const yr = Number(tahun);
        if (state.yearRooms.length <= 1) {
            return Swal.fire('Tidak Dapat Dihapus', 'Minimal harus tersisa 1 Kamar Tahun aktif di dalam sistem.', 'warning');
        }
        const ask = await Swal.fire({
            title: `Hapus Kamar Tahun ${yr}?`,
            html: `Seluruh arsip AnJab &amp; ABK Tahun <b>${yr}</b> akan dihapus dari daftar (dan file Spreadsheet Tahun ${yr} dipindahkan ke Sampah Drive).`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal'
        });
        if (!ask.isConfirmed) return;

        Swal.fire({ title: `Menghapus Tahun ${yr}...`, allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        const res = await dbManager.deleteAnjabYearRoom(yr);
        if (res && res.success) {
            state.yearRooms = Array.isArray(res.data?.yearRooms) ? res.data.yearRooms : state.yearRooms.filter(r => Number(r.tahun) !== yr);
            try { localStorage.removeItem(LOCAL_SHARD_CACHE_PREFIX + String(yr)); } catch (_) {}
            if (Number(state.activeYear) === yr) {
                state.isInsideYearRoom = false;
                state.activeYear = state.yearRooms[0] ? Number(state.yearRooms[0].tahun) : new Date().getFullYear();
            }
            Swal.close();
            renderYearPortal();
            notifyToast(`Kamar Tahun ${yr} telah dihapus.`, 'info');
        } else {
            Swal.fire('Gagal Menghapus', res?.message || 'Terjadi kesalahan saat menghapus Kamar Tahun.', 'error');
        }
    }

    async function setAsMainYear(tahun) {
        const yr = Number(tahun);
        const res = await dbManager.setAnjabPublicYear(yr);
        if (res && res.success && Array.isArray(res.data?.yearRooms)) {
            state.yearRooms = res.data.yearRooms;
        } else {
            state.yearRooms.forEach(r => { r.isPublic = Number(r.tahun) === yr; });
        }
        renderYearPortal();
        notifyToast(`Kamar Tahun ${yr} diatur sebagai Tahun Utama.`);
    }

    async function persistActiveYearData(reason = 'update', immediate = false) {
        const yr = Number(state.activeYear);
        if (!yr) return;

        const shardSnapshot = {
            regulasi: cloneDeep(state.regulasi),
            jabatan: cloneDeep(state.jabatan),
            pegawai: cloneDeep(state.pegawai),
            rombel: cloneDeep(state.rombel),
            mapel: cloneDeep(state.mapel)
        };
        saveLocalShardCache(yr, shardSnapshot);

        // Update ringkasan lokal pada daftar yearRooms segera
        const sum = computeSchoolSummary();
        const { totalRombel } = getTotalRombelAndSiswa();
        const roomIdx = state.yearRooms.findIndex(r => Number(r.tahun) === yr);
        if (roomIdx >= 0) {
            state.yearRooms[roomIdx].summary = {
                totalK: sum.totalK,
                totalB: sum.totalB,
                totalSelisih: sum.totalSelisih,
                jumlahJabatan: state.jabatan.length,
                jumlahRombel: totalRombel,
                jumlahMapel: state.mapel.length
            };
            state.yearRooms[roomIdx].updatedAt = new Date().toISOString();
        }

        const executeSave = async () => {
            try {
                const res = await dbManager.saveAnjabYearData({
                    tahun: yr,
                    shard: shardSnapshot,
                    updatedAt: new Date().toISOString()
                });
                if (res && res.success && res.data && Array.isArray(res.data.yearRooms)) {
                    state.yearRooms = res.data.yearRooms;
                    updateHeaderModeUI();
                }
            } catch (e) {
                console.warn('[AnjabApp] Gagal menyimpan shard tahunan (' + reason + '):', e);
            }
        };

        if (immediate) {
            if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
            await executeSave();
        } else {
            if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
            saveDebounceTimer = setTimeout(executeSave, 450);
        }
    }

    // =========================================================================
    // 5. SINKRONISASI PEGAWAI AKTIF DARI SIMPEEL (TOMBOL UTAMA TAB REKAP PEGAWAI)
    // =========================================================================
    async function syncPegawaiFromSimpeel(interactive = true) {
        if (interactive) {
            Swal.fire({
                title: 'Menarik Data Pegawai Aktif SiMPeEL...',
                text: 'Membaca status kepegawaian, pangkat/golongan terakhir, jabatan terakhir, pendidikan, & sertifikasi...',
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });
        }

        try {
            if (!isElectron && typeof API_URL !== 'undefined' && API_URL && typeof dbManager.forceFetchFromServer === 'function') {
                try { await dbManager.forceFetchFromServer({ refreshUI: false }); } catch (_) {}
            }

            const pulled = await pullActivePegawaiFromSimpeelList(state.jabatan, state.mapel, state.pegawai);
            state.pegawai = pulled.pegawai;
            renderAllWorkspaceViews();
            await persistActiveYearData('sync_pegawai_simpeel', true);

            if (interactive) {
                Swal.close();
                if (typeof recordSimpeelActivity === 'function') {
                    recordSimpeelActivity('Sinkron Pegawai AnJab', 'success', `Menarik ${pulled.simpeelActiveCount} pegawai aktif SiMPeEL ke Kamar Tahun ${state.activeYear}.`);
                }
                Swal.fire({
                    icon: 'success',
                    title: 'Berhasil Ditarik dari SiMPeEL!',
                    html: `Sebanyak <b>${pulled.simpeelActiveCount}</b> pegawai aktif dari SiMPeEL telah disinkronkan ke <b>Kamar Tahun ${state.activeYear}</b> lengkap dengan pangkat, jabatan, dan pendidikan terakhirnya.`,
                    timer: 2800,
                    showConfirmButton: true
                });
            }
        } catch (err) {
            if (interactive) {
                Swal.fire('Gagal Menarik Data', err.message || 'Terjadi kesalahan.', 'error');
            }
        }
    }

    // =========================================================================
    // 6. NAVIGASI TAB & RENDER SELURUH RUANG KERJA
    // =========================================================================
    function switchMainTab(tabName) {
        state.activeMainTab = tabName;
        const tabs = ['dashboard', 'pegawai', 'master', 'matriks', 'dokumen', 'peta'];
        tabs.forEach(t => {
            document.getElementById(`ajb-pane-${t}`)?.classList.toggle('d-none', t !== tabName);
            document.getElementById(`ajb-tab-btn-${t}`)?.classList.toggle('active', t === tabName);
        });

        if (tabName === 'dashboard') renderDashboard();
        else if (tabName === 'pegawai') renderPegawaiTable();
        else if (tabName === 'master') renderMasterAll();
        else if (tabName === 'matriks') renderMatriksAll();
        else if (tabName === 'dokumen') renderDokumenAnjabView();
        else if (tabName === 'peta') {
            renderPetaBagan();
            renderDaftarNomenklatur();
        }
    }

    function renderAllWorkspaceViews() {
        setText('ajb-badge-pegawai', state.pegawai.length);
        setText('ajb-badge-jabatan', state.jabatan.length);
        renderDashboard();
        renderPegawaiTable();
        renderMasterAll();
        renderMatriksAll();
        renderDokumenAnjabView();
        renderPetaBagan();
        renderDaftarNomenklatur();
    }

    // ---------------- TAB 1: DASHBOARD ABK ----------------
    function renderDashboard() {
        const p = getMergedSchoolProfileSync();
        const s = computeSchoolSummary();
        const { totalRombel, totalSiswa } = getTotalRombelAndSiswa();

        setText('ajb-dash-instansi', [p.jptMadya, p.jptPratama].filter(Boolean).join(' • '));
        setText('ajb-dash-sekolah', `${p.namaSekolah} (Tahun ${state.activeYear})`);
        setText('ajb-dash-meta', `${p.jenjang} ${p.statusSekolah} • ${p.kurikulum} • ${totalRombel} Rombel (${totalSiswa} Siswa) • Standar Guru: Min. ${p.minJtm} JP/Mg`);

        const logosWrap = document.getElementById('ajb-dash-logos');
        if (logosWrap) {
            const imgs = [];
            if (p.logoInstansi) imgs.push(`<img src="${esc(p.logoInstansi)}" alt="Instansi" class="bg-white rounded-3 p-1 shadow-sm" style="width:48px;height:48px;object-fit:contain;" />`);
            if (p.logoSekolah) imgs.push(`<img src="${esc(p.logoSekolah)}" alt="Sekolah" class="bg-white rounded-3 p-1 shadow-sm" style="width:48px;height:48px;object-fit:contain;" />`);
            logosWrap.innerHTML = imgs.join('');
        }

        setText('ajb-kpi-k', s.totalK);
        setText('ajb-kpi-detail-k', `Kepsek: ${s.byCategory['Kepala Sekolah'].kebutuhanK} | Guru: ${s.byCategory['Guru'].kebutuhanK} | Tendik: ${s.byCategory['Tendik'].kebutuhanK}`);

        setText('ajb-kpi-b', s.totalB);
        setText('ajb-kpi-detail-b', `PNS: ${s.pnsCount} | PPPK: ${s.pppkCount} | PW: ${s.pppkPwCount} | Pusat: ${s.pppkPusatCount} | Non-ASN: ${s.nonAsnCount}`);

        setText('ajb-kpi-selisih', s.totalSelisih > 0 ? `+${s.totalSelisih}` : `${s.totalSelisih}`);
        setText('ajb-kpi-label-selisih', s.totalSelisih < 0 ? `Kekurangan ${Math.abs(s.totalSelisih)} Formasi` : (s.totalSelisih === 0 ? 'Formasi Ideal (0)' : `Kelebihan +${s.totalSelisih} Pegawai`));

        setText('ajb-kpi-rombel', `${totalRombel} Rombel`);
        setText('ajb-kpi-siswa-label', `${totalSiswa} Siswa • ${state.mapel.length} Mapel Aktif`);

        const tbody = document.getElementById('ajb-dash-rekap-tbody');
        if (tbody) {
            tbody.innerHTML = Object.values(s.byCategory).map(cat => {
                const diff = cat.selisih;
                const badge = diff === 0
                    ? '<span class="badge bg-success">Ideal (0)</span>'
                    : (diff < 0
                        ? `<span class="badge bg-danger">Kurang ${Math.abs(diff)}</span>`
                        : `<span class="badge bg-warning text-dark">Lebih +${diff}</span>`);
                return `
                    <tr>
                        <td class="fw-bold text-dark">${esc(cat.kategori)}</td>
                        <td class="text-center">${cat.jumlahNomenklatur} Jabatan</td>
                        <td class="text-center fw-semibold">${cat.totalWaktuEfektif.toLocaleString('id-ID')} Jam</td>
                        <td class="text-center fw-bold text-primary">${cat.kebutuhanK}</td>
                        <td class="text-center fw-bold text-success">${cat.bezettingB}</td>
                        <td class="text-center fw-bold ${diff < 0 ? 'text-danger' : ''}">${diff > 0 ? '+' + diff : diff}</td>
                        <td class="text-center">${badge}</td>
                    </tr>
                `;
            }).join('');
        }

        const ctxBar = document.getElementById('ajbChartKategori');
        const ctxPie = document.getElementById('ajbChartStatus');
        if (ctxBar && ctxPie && typeof Chart !== 'undefined') {
            const cats = Object.values(s.byCategory);
            if (chartKategori) chartKategori.destroy();
            chartKategori = new Chart(ctxBar, {
                type: 'bar',
                data: {
                    labels: cats.map(c => c.kategori),
                    datasets: [
                        { label: 'Kebutuhan (K)', data: cats.map(c => c.kebutuhanK), backgroundColor: '#2563eb', borderRadius: 6 },
                        { label: 'Pegawai Ada (B)', data: cats.map(c => c.bezettingB), backgroundColor: '#10b981', borderRadius: 6 }
                    ]
                },
                options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
            });

            if (chartStatus) chartStatus.destroy();
            const hasEmp = (s.pnsCount + s.pppkCount + s.pppkPwCount + s.pppkPusatCount + s.nonAsnCount) > 0;
            chartStatus = new Chart(ctxPie, {
                type: 'doughnut',
                data: {
                    labels: hasEmp ? ['PNS', 'PPPK', 'PPPK PW', 'PPPK Pusat', 'Non-ASN'] : ['Belum Ada Data'],
                    datasets: [{
                        data: hasEmp ? [s.pnsCount, s.pppkCount, s.pppkPwCount, s.pppkPusatCount, s.nonAsnCount] : [1],
                        backgroundColor: hasEmp ? ['#2563eb', '#0d9488', '#06b6d4', '#7c3aed', '#f59e0b'] : ['#e2e8f0']
                    }]
                },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
            });
        }
    }

    // ---------------- PAGINASI GENERIK ----------------
    function paginateList(items, key, resetPage = false) {
        const st = state.pagination[key] || { page: 1, pageSize: '10' };
        if (resetPage) st.page = 1;
        const totalItems = items.length;
        if (st.pageSize === 'ALL' || totalItems === 0) {
            st.page = 1;
            return { pagedItems: items, startIndex: 0, totalItems, totalPages: 1, currentPage: 1, pageSize: st.pageSize };
        }
        const size = Math.max(1, Number(st.pageSize) || 10);
        const totalPages = Math.max(1, Math.ceil(totalItems / size));
        if (st.page > totalPages) st.page = totalPages;
        if (st.page < 1) st.page = 1;
        const startIndex = (st.page - 1) * size;
        return { pagedItems: items.slice(startIndex, startIndex + size), startIndex, totalItems, totalPages, currentPage: st.page, pageSize: String(size) };
    }

    function renderPaginationBar(containerId, key, meta) {
        const el = document.getElementById(containerId);
        if (!el) return;
        const fromNum = meta.totalItems === 0 ? 0 : meta.startIndex + 1;
        const toNum = meta.startIndex + meta.pagedItems.length;

        el.innerHTML = `
            <div class="px-3 py-2 bg-light border-top d-flex flex-wrap align-items-center justify-content-between gap-2 small">
                <div class="d-flex align-items-center gap-2">
                    <span class="text-muted fw-semibold">Tampilkan:</span>
                    <select class="form-select form-select-sm py-0 fw-bold" style="width: auto; min-height: 28px;"
                        onchange="AnjabApp.changePageSize('${key}', this.value)">
                        <option value="10" ${meta.pageSize === '10' ? 'selected' : ''}>10</option>
                        <option value="25" ${meta.pageSize === '25' ? 'selected' : ''}>25</option>
                        <option value="ALL" ${meta.pageSize === 'ALL' ? 'selected' : ''}>Semua</option>
                    </select>
                    <span class="text-muted">${meta.totalItems === 0 ? '0 data' : `Menampilkan <b>${fromNum}–${toNum}</b> dari <b>${meta.totalItems}</b> data`}</span>
                </div>
                <div class="btn-group btn-group-sm">
                    <button type="button" class="btn btn-outline-secondary py-0" ${meta.currentPage <= 1 ? 'disabled' : ''}
                        onclick="AnjabApp.goToPage('${key}', ${meta.currentPage - 1})">&laquo; Prev</button>
                    <button type="button" class="btn btn-primary py-0 fw-bold" disabled>${meta.currentPage} / ${meta.totalPages}</button>
                    <button type="button" class="btn btn-outline-secondary py-0" ${meta.currentPage >= meta.totalPages ? 'disabled' : ''}
                        onclick="AnjabApp.goToPage('${key}', ${meta.currentPage + 1})">Next &raquo;</button>
                </div>
            </div>
        `;
    }

    function changePageSize(key, val) {
        if (!state.pagination[key]) return;
        state.pagination[key].pageSize = val;
        state.pagination[key].page = 1;
        refreshTableByKey(key);
    }

    function goToPage(key, pageNum) {
        if (!state.pagination[key]) return;
        state.pagination[key].page = Number(pageNum) || 1;
        refreshTableByKey(key);
    }

    function refreshTableByKey(key) {
        if (key === 'pegawai') renderPegawaiTable();
        else if (key === 'jabatan') renderJabatanTable();
        else if (key === 'rombel') renderRombelTable();
        else if (key === 'mapel') renderMapelTable();
    }

    // ---------------- TAB 2: REKAP PEGAWAI (OTOMATIS DARI SIMPEEL) ----------------
    function renderPegawaiTable(resetPage = false) {
        setText('ajb-badge-pegawai', state.pegawai.length);
        const sumRow = document.getElementById('ajb-pegawai-summary-row');
        if (sumRow) {
            const cKepsek = state.pegawai.filter(p => p.kategoriJabatan === 'Kepala Sekolah').length;
            const cGuru = state.pegawai.filter(p => p.kategoriJabatan === 'Guru').length;
            const cTendik = state.pegawai.filter(p => p.kategoriJabatan === 'Tendik').length;
            sumRow.innerHTML = `
                <div class="col-6 col-md-3"><div class="p-2 px-3 rounded-3 bg-white border shadow-sm d-flex justify-content-between align-items-center"><span class="small fw-bold text-secondary">Total Pegawai (B)</span><strong class="fs-5 text-success">${state.pegawai.length}</strong></div></div>
                <div class="col-6 col-md-3"><div class="p-2 px-3 rounded-3 bg-white border shadow-sm d-flex justify-content-between align-items-center"><span class="small fw-semibold text-muted">Kepala Sekolah</span><strong class="fs-6 text-dark">${cKepsek}</strong></div></div>
                <div class="col-6 col-md-3"><div class="p-2 px-3 rounded-3 bg-white border shadow-sm d-flex justify-content-between align-items-center"><span class="small fw-semibold text-muted">Guru</span><strong class="fs-6 text-primary">${cGuru}</strong></div></div>
                <div class="col-6 col-md-3"><div class="p-2 px-3 rounded-3 bg-white border shadow-sm d-flex justify-content-between align-items-center"><span class="small fw-semibold text-muted">Tendik</span><strong class="fs-6 text-info">${cTendik}</strong></div></div>
            `;
        }

        const search = getVal('ajb-filter-peg-search').toLowerCase();
        const katFilter = getVal('ajb-filter-peg-kat') || 'ALL';
        const statFilter = getVal('ajb-filter-peg-status') || 'ALL';

        const filtered = state.pegawai.filter(p => {
            const mKat = katFilter === 'ALL' || p.kategoriJabatan === katFilter;
            const mStat = statFilter === 'ALL' || p.statusKepegawaian === statFilter;
            const hay = `${p.nama} ${p.nip} ${p.nik} ${p.pangkatGolongan} ${p.namaJabatan} ${p.jurusanPendidikan} ${p.diklat || ''}`.toLowerCase();
            return mKat && mStat && (!search || hay.includes(search));
        });

        const tbody = document.getElementById('ajb-tbody-pegawai');
        if (!tbody) return;
        const meta = paginateList(filtered, 'pegawai', resetPage);

        if (meta.pagedItems.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-muted">Belum ada data pegawai pada filter ini. Klik <b>"Tarik / Perbarui dari SiMPeEL"</b> di atas untuk mengambil otomatis dari Data Induk SiMPeEL.</td></tr>`;
            renderPaginationBar('ajb-pagination-pegawai', 'pegawai', meta);
            return;
        }

        const minStd = Number(state.regulasi.minJtm || 24);
        tbody.innerHTML = meta.pagedItems.map((p, idx) => {
            const jtm = Number(p.jtmAktual || 0);
            const ekv = Number(p.ekuivalensiJp || 0);
            const totalJp = jtm + ekv;
            const isGuru = p.kategoriJabatan === 'Guru';
            const isKepsek = p.kategoriJabatan === 'Kepala Sekolah';
            const hasTugas = p.tugasTambahan && p.tugasTambahan !== '-';

            let simpeelJabLabel = p.jabatanSimpeel || '';
            const mSim = String(p.diklat || '').match(/\[Jabatan SiMPeEL:\s*([^\]]+)\]/);
            if (!simpeelJabLabel && mSim) simpeelJabLabel = mSim[1];

            let bebanHtml = '';
            if (isGuru) {
                const badgeCls = totalJp >= minStd ? 'bg-success' : 'bg-warning text-dark';
                bebanHtml = `
                    <div class="fw-bold text-dark">${totalJp} JP <span class="badge ${badgeCls}" style="font-size:0.65rem;">${totalJp >= minStd ? '✓ ≥' + minStd : '<' + minStd}</span></div>
                    <div class="text-muted" style="font-size:0.72rem;">${jtm} JTM + ${ekv} Ekv</div>
                    ${hasTugas ? `<div class="text-primary fw-semibold text-truncate mx-auto" style="max-width:170px;font-size:0.7rem;" title="${esc(p.tugasTambahan)}">${esc(p.tugasTambahan)}</div>` : ''}
                `;
            } else if (isKepsek) {
                bebanHtml = `<div class="fw-bold text-dark">${totalJp || 24} JP Ekv</div><div class="text-muted" style="font-size:0.72rem;">Kepala Sekolah</div>`;
            } else {
                bebanHtml = `<span class="badge bg-secondary-subtle text-secondary border">${esc(hasTugas ? p.tugasTambahan : 'Tupoksi 1.250 Jam')}</span>`;
            }

            const statBadge = p.statusKepegawaian === 'PNS'
                ? 'bg-primary'
                : (p.statusKepegawaian === 'PPPK'
                    ? 'bg-success'
                    : (p.statusKepegawaian === 'PPPK Paruh Waktu'
                        ? 'bg-info text-dark'
                        : (p.statusKepegawaian === 'PPPK Pusat'
                            ? 'bg-purple text-white'
                            : (p.statusKepegawaian === '-' ? 'bg-secondary' : 'bg-warning text-dark'))));
            const jabAnjabObj = state.jabatan.find(j => j.id === p.jabatanId);
            const formasiLabel = jabAnjabObj
                ? `<span class="badge bg-info-subtle text-primary border border-primary-subtle mb-1">${esc(p.kategoriJabatan)}</span><div class="fw-bold text-dark">${esc(formatDisplayJabatanNama(jabAnjabObj))}</div>`
                : `<span class="badge bg-secondary-subtle text-secondary border">-</span><div class="text-muted" style="font-size:0.7rem;">Belum dipetakan</div>`;

            const pendDisplay = (p.pendidikanTerakhir && p.pendidikanTerakhir !== '-')
                ? (p.jurusanPendidikan && p.jurusanPendidikan !== '-' ? `${p.pendidikanTerakhir} — ${p.jurusanPendidikan}` : p.pendidikanTerakhir)
                : (p.jurusanPendidikan && p.jurusanPendidikan !== '-' ? p.jurusanPendidikan : '-');
            const sertDisplay = p.sertifikasi || '-';
            const sertClass = sertDisplay === '-' ? 'text-muted' : 'text-success fw-semibold';

            return `
                <tr>
                    <td class="text-center fw-bold text-muted">${meta.startIndex + idx + 1}</td>
                    <td>
                        <div class="fw-bold text-dark">${esc(p.nama)}</div>
                        <div class="text-muted" style="font-size:0.73rem;">NIP: ${esc(p.nip || '-')}</div>
                        ${p.nik ? `<div class="text-muted" style="font-size:0.7rem;">NIK: ${esc(p.nik)}</div>` : ''}
                    </td>
                    <td>
                        <span class="badge ${statBadge}">${esc(p.statusKepegawaian || '-')}</span>
                        <div class="fw-semibold text-dark mt-1">${esc(p.pangkatGolongan || '-')}</div>
                        ${p.tmtPengangkatan ? `<div class="text-muted" style="font-size:0.7rem;">TMT: ${esc(p.tmtPengangkatan)}</div>` : ''}
                    </td>
                    <td>
                        <div class="fw-semibold text-dark">${esc(simpeelJabLabel || p.namaJabatan || '-')}</div>
                        <div class="text-muted" style="font-size:0.73rem;">${esc(pendDisplay)}</div>
                        <div class="${sertClass}" style="font-size:0.7rem;">Sertifikasi: ${esc(sertDisplay)}</div>
                    </td>
                    <td>${formasiLabel}</td>
                    <td class="text-center">${bebanHtml}</td>
                    <td class="text-center text-nowrap">
                        <button class="btn btn-sm btn-primary py-1 px-2 me-1" onclick="AnjabApp.openPenugasanPegawaiModal('${esc(p.id)}')" title="Atur Penempatan Formasi &amp; JTM">
                            <i class="fas fa-sliders-h"></i>
                        </button>
                        ${p.nip && p.nip !== '-' && typeof lihatPegawai === 'function' ? `
                        <button class="btn btn-sm btn-info text-white py-1 px-2 me-1" onclick="lihatPegawai('${esc(p.nip)}')" title="Lihat Profil Lengkap di SiMPeEL">
                            <i class="fas fa-id-card"></i>
                        </button>` : ''}
                        <button class="btn btn-sm btn-outline-danger py-1 px-2" onclick="AnjabApp.deletePegawaiFromYear('${esc(p.id)}')" title="Keluarkan dari Kamar Tahun Ini">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

        renderPaginationBar('ajb-pagination-pegawai', 'pegawai', meta);
    }

    function populatePegawaiJabatanDropdown(selectedId = '') {
        const kat = getVal('ajb-peg-kategori') || 'Guru';
        const sel = document.getElementById('ajb-peg-jabatan-id');
        if (!sel) return;
        const list = state.jabatan.filter(j => j.kategori === kat);
        sel.innerHTML = `<option value="">- (Belum Dipetakan)</option>` + list.map(j => {
            const label = (j.namaAnjab && j.namaAnjab !== j.nama) ? `${j.nama} — [${j.namaAnjab}]` : j.nama;
            return `<option value="${esc(j.id)}">${esc(label)}</option>`;
        }).join('');
        if (selectedId && list.some(j => j.id === selectedId)) sel.value = selectedId;
    }

    function populatePegawaiTugasDropdowns(existingTugas = '-', existingEkv = null) {
        const selUtama = document.getElementById('ajb-peg-tugas-utama');
        const selKedua = document.getElementById('ajb-peg-tugas-kedua');
        const customWrap = document.getElementById('ajb-peg-tugas-custom-wrap');
        if (!selUtama || !selKedua) return;

        const katDapodik = window.ANJAB_DEFAULTS.KATALOG_KEPEGAWAIAN_DAPODIK;
        const listUtama = katDapodik.tugasTambahanUtama || [];
        const listKedua = katDapodik.tugasTambahanKedua || [];

        selUtama.innerHTML = listUtama.map((it, idx) => `<option value="${idx}">${esc(it.label)}</option>`).join('') +
            `<option value="CUSTOM">[Lainnya / Ketik Manual]</option>`;
        selKedua.innerHTML = listKedua.map((it, idx) => `<option value="${idx}">${esc(it.label)}</option>`).join('');

        const raw = String(existingTugas || '').trim();
        if (!raw || raw === '-') {
            selUtama.value = '0';
            selKedua.value = '0';
            customWrap?.classList.add('d-none');
            setVal('ajb-peg-tugas-custom', '');
            setVal('ajb-peg-tugas-final', '-');
            setVal('ajb-peg-ekv-jp', existingEkv !== null && existingEkv !== undefined ? Number(existingEkv) : 0);
            recalcPegawaiTotalJpLive();
            return;
        }

        const parts = raw.split(/\s*;\s*/).filter(Boolean);
        const part1 = (parts[0] || '').trim();
        const part2 = parts.slice(1).join('; ').trim();
        const findIdx = (list, txt) => {
            if (!txt) return -1;
            const low = txt.toLowerCase();
            let i = list.findIndex(it => it.nama && it.nama.toLowerCase() === low);
            if (i < 0) i = list.findIndex(it => it.nama && it.nama !== '-' && low.startsWith(it.nama.toLowerCase()));
            return i;
        };

        const idx1 = findIdx(listUtama, part1);
        if (idx1 >= 0) {
            selUtama.value = String(idx1);
            customWrap?.classList.add('d-none');
            const idx2 = part2 ? findIdx(listKedua, part2) : 0;
            selKedua.value = String(idx2 >= 0 ? idx2 : 0);
        } else {
            selUtama.value = 'CUSTOM';
            selKedua.value = '0';
            customWrap?.classList.remove('d-none');
            setVal('ajb-peg-tugas-custom', raw);
        }
        setVal('ajb-peg-tugas-final', raw);
        if (existingEkv !== null && existingEkv !== undefined) {
            setVal('ajb-peg-ekv-jp', Number(existingEkv || 0));
            recalcPegawaiTotalJpLive();
        } else {
            onChangePegawaiTugasTambahan();
        }
    }

    function onChangePegawaiKategori() {
        populatePegawaiJabatanDropdown();
        const kat = getVal('ajb-peg-kategori') || 'Guru';
        const listUtama = window.ANJAB_DEFAULTS.KATALOG_KEPEGAWAIAN_DAPODIK.tugasTambahanUtama || [];
        const selUtama = document.getElementById('ajb-peg-tugas-utama');
        const selKedua = document.getElementById('ajb-peg-tugas-kedua');

        if (kat === '-') {
            setVal('ajb-peg-jtm', 0);
            setVal('ajb-peg-ekv-jp', 0);
            if (selUtama) selUtama.value = '0';
            if (selKedua) selKedua.value = '0';
            setVal('ajb-peg-tugas-final', '-');
            recalcPegawaiTotalJpLive();
        } else if (kat === 'Kepala Sekolah') {
            setVal('ajb-peg-jtm', 0);
            const idxK = listUtama.findIndex(it => it.nama === 'Kepala Satuan Pendidikan');
            if (selUtama && idxK >= 0) selUtama.value = String(idxK);
            if (selKedua) selKedua.value = '0';
            onChangePegawaiTugasTambahan();
        } else if (kat === 'Tendik') {
            setVal('ajb-peg-jtm', 0);
            if (selUtama) selUtama.value = '0';
            if (selKedua) selKedua.value = '0';
            onChangePegawaiTugasTambahan();
        } else {
            if (Number(getVal('ajb-peg-jtm') || 0) === 0) setVal('ajb-peg-jtm', 24);
            recalcPegawaiTotalJpLive();
        }
    }

    function onChangePegawaiTugasTambahan() {
        const selUtama = document.getElementById('ajb-peg-tugas-utama');
        const selKedua = document.getElementById('ajb-peg-tugas-kedua');
        const customWrap = document.getElementById('ajb-peg-tugas-custom-wrap');
        if (!selUtama || !selKedua) return;

        const katDapodik = window.ANJAB_DEFAULTS.KATALOG_KEPEGAWAIAN_DAPODIK;
        const listUtama = katDapodik.tugasTambahanUtama || [];
        const listKedua = katDapodik.tugasTambahanKedua || [];
        const val1 = selUtama.value;
        const item2 = listKedua[Number(selKedua.value || 0)] || { nama: '', jp: 0 };

        if (val1 === 'CUSTOM') {
            customWrap?.classList.remove('d-none');
            syncCustomTugasTambahanText();
            recalcPegawaiTotalJpLive();
            return;
        }

        customWrap?.classList.add('d-none');
        const item1 = listUtama[Number(val1 || 0)] || { nama: '-', jp: 0 };
        let combined = item1.nama || '-';
        let sumJp = Number(item1.jp || 0);

        if (item2.nama) {
            if (combined === '-') {
                combined = item2.nama;
                sumJp = Number(item2.jp || 0);
            } else if (combined.toLowerCase() !== item2.nama.toLowerCase()) {
                combined = `${combined}; ${item2.nama}`;
                sumJp += Number(item2.jp || 0);
            }
        }
        setVal('ajb-peg-tugas-final', combined);
        setVal('ajb-peg-ekv-jp', sumJp);
        recalcPegawaiTotalJpLive();
    }

    function syncCustomTugasTambahanText() {
        const customText = getVal('ajb-peg-tugas-custom') || '-';
        const selKedua = document.getElementById('ajb-peg-tugas-kedua');
        const listKedua = window.ANJAB_DEFAULTS.KATALOG_KEPEGAWAIAN_DAPODIK.tugasTambahanKedua || [];
        const item2 = listKedua[Number(selKedua?.value || 0)] || { nama: '', jp: 0 };
        const combined = (item2.nama && customText !== '-') ? `${customText}; ${item2.nama}` : customText;
        setVal('ajb-peg-tugas-final', combined);
    }

    function recalcPegawaiTotalJpLive() {
        const kat = getVal('ajb-peg-kategori') || 'Guru';
        const jtm = Math.max(0, Number(getVal('ajb-peg-jtm') || 0));
        const ekv = Math.max(0, Number(getVal('ajb-peg-ekv-jp') || 0));
        const total = jtm + ekv;
        const minStd = Number(state.regulasi.minJtm || 24);

        setText('ajb-peg-total-jp-val', `${total} JP`);
        setText('ajb-peg-total-jp-desc', `${jtm} Tatap Muka + ${ekv} Ekuivalensi`);

        const box = document.getElementById('ajb-peg-total-jp-box');
        const badge = document.getElementById('ajb-peg-total-jp-badge');
        if (!box || !badge) return;

        if (kat === '-') {
            box.className = 'alert alert-secondary py-2 px-3 mb-0 d-flex align-items-center justify-content-between';
            badge.className = 'badge bg-secondary';
            badge.textContent = '- (Formasi belum dipilih)';
        } else if (kat === 'Tendik') {
            box.className = 'alert alert-secondary py-2 px-3 mb-0 d-flex align-items-center justify-content-between';
            badge.className = 'badge bg-secondary';
            badge.textContent = 'Jam Efektif ASN (Non-JTM)';
        } else if (total >= minStd) {
            box.className = 'alert alert-success py-2 px-3 mb-0 d-flex align-items-center justify-content-between';
            badge.className = 'badge bg-success';
            badge.textContent = `✓ Memenuhi ≥${minStd} JP`;
        } else {
            box.className = 'alert alert-warning py-2 px-3 mb-0 d-flex align-items-center justify-content-between';
            badge.className = 'badge bg-warning text-dark';
            badge.textContent = `Kurang ${minStd - total} JP (<${minStd})`;
        }
    }

    let currentModalPegawaiNip = '';
    let pegawaiResyncTimer = null;

    function dashIfEmpty(v) {
        const s = String(v ?? '').trim();
        return s ? s : '-';
    }

    function openPenugasanPegawaiModal(id = '') {
        if (!id) return;
        const p = state.pegawai.find(x => x.id === id);
        if (!p) return;
        document.getElementById('ajb-form-pegawai')?.reset();

        currentModalPegawaiNip = String(p.nip || '').trim();
        setText('ajb-peg-modal-title', `Atur Formasi & Beban Kerja: ${p.nama}`);
        setVal('ajb-peg-id', p.id);

        // Data utama: murni dari Data Pegawai SiMPeEL (tanda "-" jika belum diisi)
        setVal('ajb-peg-nama', dashIfEmpty(p.nama));
        setVal('ajb-peg-nip', dashIfEmpty(p.nip));
        setVal('ajb-peg-nik', dashIfEmpty(p.nik));
        setVal('ajb-peg-status', dashIfEmpty(p.statusKepegawaian));
        setVal('ajb-peg-golongan', dashIfEmpty(p.pangkatGolongan));
        setVal('ajb-peg-jabatan-simpeel', dashIfEmpty(p.jabatanSimpeel || (p.namaJabatan !== '-' ? p.namaJabatan : '')));
        const pend = dashIfEmpty(p.pendidikanTerakhir);
        const jur = dashIfEmpty(p.jurusanPendidikan);
        setVal('ajb-peg-pendidikan-gabung', pend === '-' && jur === '-' ? '-' : `${pend} — ${jur}`);
        setVal('ajb-peg-sertifikasi', dashIfEmpty(p.sertifikasi));

        // Pengaturan formasi & beban kerja (yang diisi Admin pada AnJab)
        setVal('ajb-peg-kategori', p.kategoriJabatan && p.kategoriJabatan !== '' ? p.kategoriJabatan : '-');
        populatePegawaiJabatanDropdown(p.jabatanId);
        setVal('ajb-peg-jtm', p.jtmAktual ?? 0);
        populatePegawaiTugasDropdowns(p.tugasTambahan || '-', p.ekuivalensiJp ?? 0);
        recalcPegawaiTotalJpLive();
        showModalById('ajbModalPenugasanPegawai');
    }

    function openEditInSimpeelPegawai() {
        const nip = currentModalPegawaiNip;
        hideModalById('ajbModalPenugasanPegawai');
        if (typeof nav === 'function') nav('pegawai');
        setTimeout(() => {
            if (nip && nip !== '-' && typeof editPegawai === 'function') {
                try { editPegawai(nip); } catch (e) { console.warn('[AnjabApp] editPegawai gagal:', e); }
            }
        }, 450);
    }

    async function handleSavePenugasanPegawai(e) {
        e.preventDefault();
        const id = getVal('ajb-peg-id');
        const idx = state.pegawai.findIndex(x => x.id === id);
        if (idx < 0) return;

        const prev = state.pegawai[idx];
        const kategori = getVal('ajb-peg-kategori') || '-';
        const jabatanId = getVal('ajb-peg-jabatan-id');
        const jabObj = state.jabatan.find(j => j.id === jabatanId);

        // Hanya field formasi & beban kerja yang diubah; data utama tetap dari Data Pegawai SiMPeEL
        state.pegawai[idx] = {
            ...prev,
            kategoriJabatan: jabObj ? jabObj.kategori : kategori,
            jabatanId: jabObj ? jabObj.id : '',
            kelasJabatan: jabObj ? jabObj.kelasJabatan : '-',
            jtmAktual: Number(getVal('ajb-peg-jtm') || 0),
            tugasTambahan: getVal('ajb-peg-tugas-final') || '-',
            ekuivalensiJp: Number(getVal('ajb-peg-ekv-jp') || 0)
        };

        hideModalById('ajbModalPenugasanPegawai');
        renderAllWorkspaceViews();
        await persistActiveYearData('save_pegawai', false);
        notifyToast(`Formasi & beban kerja "${prev.nama}" disimpan!`);
    }

    // Dipanggil dari Pengaturan SiMPeEL: KOP & identitas langsung menyesuaikan
    function onSimpeelSettingsUpdated() {
        if (!state.isInsideYearRoom) return;
        try {
            renderDashboard();
            renderDokumenAnjabView();
            renderPetaBagan();
            renderDaftarNomenklatur();
            populateRegulasiForm();
        } catch (err) {
            console.warn('[AnjabApp] Gagal menyegarkan identitas dari Pengaturan:', err);
        }
    }

    // Dipanggil saat Data Pegawai SiMPeEL disimpan: Rekap Pegawai AnJab ikut diperbarui otomatis
    function onSimpeelPegawaiUpdated() {
        if (!state.isInsideYearRoom) return;
        if (pegawaiResyncTimer) clearTimeout(pegawaiResyncTimer);
        pegawaiResyncTimer = setTimeout(() => {
            syncPegawaiFromSimpeel(false).catch(err => console.warn('[AnjabApp] Resync pegawai gagal:', err));
        }, 900);
    }

    async function deletePegawaiFromYear(id) {
        const emp = state.pegawai.find(p => p.id === id);
        if (!emp) return;
        const ask = await Swal.fire({
            title: 'Keluarkan dari Kamar Tahun Ini?',
            text: `Keluarkan "${emp.nama}" dari perhitungan Bezetting (B) Tahun ${state.activeYear}? (Data Induk di SiMPeEL tetap aman dan tidak terhapus).`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            confirmButtonText: 'Ya, Keluarkan',
            cancelButtonText: 'Batal'
        });
        if (!ask.isConfirmed) return;

        state.pegawai = state.pegawai.filter(p => p.id !== id);
        renderAllWorkspaceViews();
        await persistActiveYearData('delete_pegawai_year', false);
        notifyToast('Pegawai dikeluarkan dari Kamar Tahun ini.', 'info');
    }

    // ---------------- TAB 3: MASTER FORMASI (JABATAN, ROMBEL, MAPEL) ----------------
    function switchMasterSubTab(sub) {
        state.activeMasterSubTab = sub;
        ['jabatan', 'rombel', 'mapel'].forEach(t => {
            document.getElementById(`ajb-mpane-${t}`)?.classList.toggle('d-none', t !== sub);
            const btn = document.getElementById(`ajb-mbtn-${t}`);
            if (btn) {
                btn.className = t === sub ? 'btn btn-primary fw-bold' : 'btn btn-outline-primary fw-bold';
            }
        });
    }

    function renderMasterAll() {
        renderJabatanTable();
        renderRombelTable();
        renderMapelTable();
    }

    function renderJabatanTable(resetPage = false) {
        setText('ajb-badge-jabatan', state.jabatan.length);
        const katFilter = getVal('ajb-filter-jab-kat') || 'ALL';
        const tbody = document.getElementById('ajb-tbody-jabatan');
        if (!tbody) return;

        const list = state.jabatan.filter(j => katFilter === 'ALL' || j.kategori === katFilter);
        const meta = paginateList(list, 'jabatan', resetPage);

        if (meta.pagedItems.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4 text-muted">Tidak ada data jabatan.</td></tr>';
        } else {
            tbody.innerHTML = meta.pagedItems.map((j, i) => {
                const b = getBezettingByJabatanId(j.id);
                return `
                    <tr>
                        <td class="text-center fw-bold text-muted">${meta.startIndex + i + 1}</td>
                        <td>
                            <span class="badge bg-primary-subtle text-primary border border-primary-subtle">${esc(j.kategori)}</span>
                            <div class="text-muted" style="font-size:0.72rem;">${esc(j.subKategori || '-')}</div>
                        </td>
                        <td class="fw-bold text-dark">${esc(j.nama)}</td>
                        <td class="text-secondary">${esc(j.namaAnjab || j.nama)}</td>
                        <td class="text-center fw-bold">${esc(j.kelasJabatan ?? '-')}</td>
                        <td>${esc(j.kualifikasiPendidikan || '-')}</td>
                        <td class="text-center fw-bold"><span class="text-primary">K:${j.kebutuhanBulat ?? 0}</span> / <span class="text-success">B:${b}</span></td>
                        <td class="text-center text-nowrap">
                            <button class="btn btn-sm btn-outline-primary py-1 px-2 me-1" onclick="AnjabApp.openJabatanModal('${esc(j.id)}')" title="Edit"><i class="fas fa-pen"></i></button>
                            <button class="btn btn-sm btn-outline-danger py-1 px-2" onclick="AnjabApp.deleteJabatan('${esc(j.id)}')" title="Hapus"><i class="fas fa-trash"></i></button>
                        </td>
                    </tr>
                `;
            }).join('');
        }
        renderPaginationBar('ajb-pagination-jabatan', 'jabatan', meta);
    }

    function onChangeJabatanKategori(preferredSub = '', skipAutoFill = false) {
        const kat = getVal('ajb-mj-kategori') || 'Guru';
        const subSel = document.getElementById('ajb-mj-subkategori');
        const guruBuilder = document.getElementById('ajb-mj-guru-builder');
        if (!subSel) return;

        const katalog = window.ANJAB_DEFAULTS.KATALOG_JABATAN_ASN;
        const opts = katalog.subJenisByKategori[kat] || [];
        subSel.innerHTML = opts.map(o => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
        if (preferredSub && opts.some(o => o.value === preferredSub)) subSel.value = preferredSub;

        if (guruBuilder) guruBuilder.classList.toggle('d-none', kat !== 'Guru');
        if (kat === 'Guru') populateGuruBuilderPickers();
        onChangeJabatanSubKategori(skipAutoFill);
    }

    function populateGuruBuilderPickers(selectedMapelId = '') {
        const mapelSel = document.getElementById('ajb-mj-pick-mapel');
        const jenjangSel = document.getElementById('ajb-mj-pick-jenjang');
        const katalog = window.ANJAB_DEFAULTS.KATALOG_JABATAN_ASN;
        if (mapelSel) {
            mapelSel.innerHTML = state.mapel.map(m => `<option value="${esc(m.id)}">${esc(m.namaMapel)}</option>`).join('') +
                `<option value="CUSTOM">[Mata Pelajaran Lain / Ketik Manual]</option>`;
            if (selectedMapelId && state.mapel.some(m => m.id === selectedMapelId)) mapelSel.value = selectedMapelId;
        }
        if (jenjangSel) {
            jenjangSel.innerHTML = (katalog.jenjangGuru || []).map((jg, i) => `<option value="${i}">${esc(jg.label)}</option>`).join('');
        }
    }

    function onChangeJabatanSubKategori(skipAutoFill = false) {
        const kat = getVal('ajb-mj-kategori') || 'Guru';
        const sub = getVal('ajb-mj-subkategori');
        const skSel = document.getElementById('ajb-mj-select-sk');
        const tugasSel = document.getElementById('ajb-mj-select-tugas');
        if (!skSel || !tugasSel) return;

        const katalog = window.ANJAB_DEFAULTS.KATALOG_JABATAN_ASN;
        const prof = getMergedSchoolProfileSync();

        if (kat === 'Kepala Sekolah') {
            skSel.innerHTML = (katalog.skKepsek || []).map((it, i) => `<option value="${i}">${esc(it.namaSk)} (Kelas ${it.kelas})</option>`).join('') +
                `<option value="CUSTOM">[Ketik Manual]</option>`;
            tugasSel.innerHTML = `<option value="Kepala Satuan Pendidikan">Kepala Satuan Pendidikan</option>` +
                `<option value="Kepala ${esc(prof.namaSekolah)}">Kepala ${esc(prof.namaSekolah)}</option>` +
                `<option value="CUSTOM">[Ketik Manual]</option>`;
            if (!skipAutoFill) {
                onSelectPresetSkRegulasi();
                onSelectPresetJabatanTugas();
            }
            return;
        }

        if (kat === 'Guru') {
            onPickGuruMapelOrJenjang(skipAutoFill);
            return;
        }

        const listSk = katalog.skTendikBySub[sub] || [];
        skSel.innerHTML = listSk.map((it, i) => `<option value="${i}">${esc(it.namaSk)} — Kls ${it.kelas}</option>`).join('') +
            `<option value="CUSTOM">[Ketik Manual]</option>`;
        tugasSel.innerHTML = (katalog.tugasTendikOptions || []).map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('') +
            `<option value="CUSTOM">[Ketik Manual]</option>`;
        if (sub === 'Kepala TU') tugasSel.value = 'Kepala Tata Usaha Sekolah';
        else if (tugasSel.options.length > 1) tugasSel.selectedIndex = 1;

        if (!skipAutoFill) {
            onSelectPresetSkRegulasi();
            onSelectPresetJabatanTugas();
        }
    }

    function onPickGuruMapelOrJenjang(skipAutoFill = false) {
        const mapelId = getVal('ajb-mj-pick-mapel');
        const jIdx = Number(getVal('ajb-mj-pick-jenjang') || 0);
        const katalog = window.ANJAB_DEFAULTS.KATALOG_JABATAN_ASN;
        const jObj = (katalog.jenjangGuru || [])[jIdx] || { suffix: 'Ahli Pertama', kelas: 8 };
        const mObj = state.mapel.find(m => m.id === mapelId);
        const baseName = mObj ? mObj.namaMapel : 'Mata Pelajaran';

        const skSel = document.getElementById('ajb-mj-select-sk');
        const tugasSel = document.getElementById('ajb-mj-select-tugas');
        if (skSel) {
            skSel.innerHTML = (katalog.jenjangGuru || []).map((jg, i) => {
                const full = jg.suffix ? `Guru ${baseName} ${jg.suffix}` : `Guru ${baseName}`;
                return `<option value="GURU_${i}" ${i === jIdx ? 'selected' : ''}>${esc(full)} (Kelas ${jg.kelas})</option>`;
            }).join('') + `<option value="CUSTOM">[Ketik Manual]</option>`;
        }
        if (tugasSel) {
            tugasSel.innerHTML = state.mapel.map(m => {
                const isBk = m.kelompok === 'Bimbingan Konseling' || m.kodeMapel === 'BK';
                const lbl = isBk ? `Guru ${m.namaMapel}` : `Guru Mapel ${m.namaMapel}`;
                return `<option value="${esc(lbl)}" ${m.id === mapelId ? 'selected' : ''}>${esc(lbl)}</option>`;
            }).join('') + `<option value="CUSTOM">[Ketik Manual]</option>`;
        }

        if (!skipAutoFill && mObj) {
            const genSk = jObj.suffix ? `Guru ${baseName} ${jObj.suffix}` : `Guru ${baseName}`;
            const isBk = mObj.kelompok === 'Bimbingan Konseling' || mObj.kodeMapel === 'BK';
            setVal('ajb-mj-nama', genSk);
            setVal('ajb-mj-nama-anjab', isBk ? `Guru ${baseName}` : `Guru Mapel ${baseName}`);
            setVal('ajb-mj-kelas', jObj.kelas);
            setVal('ajb-mj-pendidikan', `S-1 / D-IV Pendidikan ${baseName} atau bidang yang relevan`);
            setVal('ajb-mj-ikhtisar', window.ANJAB_DEFAULTS.IKHTISAR_GURU_DEFAULT);
        }
    }

    function onSelectPresetSkRegulasi() {
        const kat = getVal('ajb-mj-kategori');
        const sub = getVal('ajb-mj-subkategori');
        const val = getVal('ajb-mj-select-sk');
        if (!val || val === 'CUSTOM') return;

        const katalog = window.ANJAB_DEFAULTS.KATALOG_JABATAN_ASN;
        if (kat === 'Kepala Sekolah') {
            const it = (katalog.skKepsek || [])[Number(val)];
            if (it) {
                setVal('ajb-mj-nama', it.namaSk);
                setVal('ajb-mj-kelas', it.kelas);
                setVal('ajb-mj-pendidikan', it.pendidikan);
            }
        } else if (kat === 'Guru' && val.startsWith('GURU_')) {
            const jIdx = Number(val.replace('GURU_', ''));
            setVal('ajb-mj-pick-jenjang', String(jIdx));
            const jg = (katalog.jenjangGuru || [])[jIdx];
            const mObj = state.mapel.find(m => m.id === getVal('ajb-mj-pick-mapel'));
            const base = mObj ? mObj.namaMapel : 'Mata Pelajaran';
            if (jg) {
                setVal('ajb-mj-nama', jg.suffix ? `Guru ${base} ${jg.suffix}` : `Guru ${base}`);
                setVal('ajb-mj-kelas', jg.kelas);
            }
        } else if (kat === 'Tendik') {
            const it = (katalog.skTendikBySub[sub] || [])[Number(val)];
            if (it) {
                setVal('ajb-mj-nama', it.namaSk);
                setVal('ajb-mj-kelas', it.kelas);
                setVal('ajb-mj-pendidikan', it.pendidikan);
                if (it.ikhtisar) setVal('ajb-mj-ikhtisar', it.ikhtisar);
            }
        }
    }

    function onSelectPresetJabatanTugas() {
        const val = getVal('ajb-mj-select-tugas');
        if (val && val !== 'CUSTOM') setVal('ajb-mj-nama-anjab', val);
    }

    function openJabatanModal(id = '') {
        document.getElementById('ajb-form-jabatan')?.reset();
        if (id) {
            const j = state.jabatan.find(x => x.id === id);
            if (!j) return;
            setText('ajb-mj-modal-title', `Edit Jabatan: ${j.nama}`);
            setVal('ajb-mj-id', j.id);
            setVal('ajb-mj-kategori', j.kategori);
            onChangeJabatanKategori(j.subKategori, true);
            if (j.kategori === 'Guru' && j.mapelId) populateGuruBuilderPickers(j.mapelId);
            setVal('ajb-mj-nama', j.nama);
            setVal('ajb-mj-nama-anjab', j.namaAnjab || j.nama);
            setVal('ajb-mj-kelas', j.kelasJabatan ?? 8);
            setVal('ajb-mj-pendidikan', j.kualifikasiPendidikan);
            setVal('ajb-mj-ikhtisar', j.ikhtisar);
        } else {
            setText('ajb-mj-modal-title', 'Tambah Master Jabatan Baru');
            setVal('ajb-mj-id', '');
            setVal('ajb-mj-kategori', 'Tendik');
            onChangeJabatanKategori('Staf TU', false);
        }
        showModalById('ajbModalJabatan');
    }

    async function handleSaveJabatan(e) {
        e.preventDefault();
        const id = getVal('ajb-mj-id') || ('JAB-' + Date.now());
        const kategori = getVal('ajb-mj-kategori');
        const subKategori = getVal('ajb-mj-subkategori');
        const nama = getVal('ajb-mj-nama');
        const namaAnjab = getVal('ajb-mj-nama-anjab');
        const klsRaw = getVal('ajb-mj-kelas');
        const kelasJabatan = isNaN(Number(klsRaw)) ? klsRaw : Number(klsRaw);
        const kualifikasiPendidikan = getVal('ajb-mj-pendidikan');
        const ikhtisar = getVal('ajb-mj-ikhtisar');
        const pickedMapel = kategori === 'Guru' ? getVal('ajb-mj-pick-mapel') : '';
        const validMapelId = (pickedMapel && pickedMapel !== 'CUSTOM') ? pickedMapel : '';
        const prof = getMergedSchoolProfileSync();

        const existing = state.jabatan.find(j => j.id === id);
        if (existing) {
            existing.kategori = kategori;
            existing.subKategori = subKategori;
            if (validMapelId) existing.mapelId = validMapelId;
            existing.nama = nama;
            existing.namaAnjab = namaAnjab;
            existing.kelasJabatan = kelasJabatan;
            existing.kualifikasiPendidikan = kualifikasiPendidikan;
            existing.ikhtisar = ikhtisar;
            state.pegawai.forEach(p => {
                if (p.jabatanId === id) {
                    p.kategoriJabatan = kategori;
                    p.kelasJabatan = kelasJabatan;
                }
            });
        } else {
            const tugasPokok = kategori === 'Guru'
                ? window.ANJAB_DEFAULTS.buildTugasGuru(10, 40, 40, 2, 40, 30, 10)
                : [{ no: 1, uraian: `Melaksanakan uraian tugas ${namaAnjab} sesuai prosedur jabatan ${nama}`, hasilKerja: 'Dokumen', bebanKerja: 250, waktuPenyelesaian: 5, waktuEfektif: 1250, kebutuhanPegawai: 1.0 }];
            state.jabatan.push({
                id,
                kode: prof.kodeSekolah,
                noUrut: state.jabatan.length + 1,
                kategori,
                subKategori,
                mapelId: validMapelId,
                nama,
                namaAnjab,
                atasanLangsung: kategori === 'Tendik' && subKategori !== 'Kepala TU' ? 'Kepala Sub Bagian Tata Usaha' : 'Kepala Sekolah',
                kelasJabatan,
                kualifikasiPendidikan,
                ikhtisar,
                kebutuhanAbk: 1.0,
                kebutuhanBulat: 1,
                totalWaktuEfektif: kategori === 'Guru' ? 1380 : 1250,
                tugasPokok,
                anjab: window.ANJAB_DEFAULTS.buildAnjabDetailGuru()
            });
            if (validMapelId) {
                const m = state.mapel.find(x => x.id === validMapelId);
                if (m && !m.jabatanId) m.jabatanId = id;
            }
        }

        hideModalById('ajbModalJabatan');
        renderAllWorkspaceViews();
        await persistActiveYearData('save_jabatan', false);
        notifyToast(`Master Jabatan "${nama}" disimpan!`);
    }

    async function deleteJabatan(id) {
        const jab = state.jabatan.find(j => j.id === id);
        if (!jab) return;
        const used = getBezettingByJabatanId(id);
        if (used > 0) {
            return Swal.fire('Sedang Diduduki Pegawai', `Jabatan "${jab.nama}" sedang ditempati oleh ${used} pegawai pada tab Rekap Pegawai. Pindahkan penugasan pegawai terlebih dahulu.`, 'warning');
        }
        const ask = await Swal.fire({
            title: 'Hapus Jabatan?',
            text: `Hapus jabatan "${jab.nama}" dari Kamar Tahun ${state.activeYear}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal'
        });
        if (!ask.isConfirmed) return;

        state.jabatan = state.jabatan.filter(j => j.id !== id);
        renderAllWorkspaceViews();
        await persistActiveYearData('delete_jabatan', false);
        notifyToast('Jabatan berhasil dihapus.', 'info');
    }

    // --- Rombel ---
    function renderRombelTable(resetPage = false) {
        const tbody = document.getElementById('ajb-tbody-rombel');
        if (!tbody) return;
        const { totalRombel, totalSiswa } = getTotalRombelAndSiswa();
        const meta = paginateList(state.rombel, 'rombel', resetPage);

        tbody.innerHTML = meta.pagedItems.map((r, i) => `
            <tr>
                <td class="text-center fw-bold text-muted">${meta.startIndex + i + 1}</td>
                <td class="text-center fw-bold font-monospace">${esc(r.kodeKelas)}</td>
                <td class="fw-bold text-dark">${esc(r.namaKelas)}</td>
                <td class="text-center fw-bold">${esc(r.tingkat)}</td>
                <td>${esc(r.programJurusan || '-')}</td>
                <td class="text-center fw-bold text-primary">${r.jumlahRombel} Rombel</td>
                <td class="text-center fw-bold text-success">${r.jumlahSiswa} Siswa</td>
                <td class="text-center text-nowrap">
                    <button class="btn btn-sm btn-outline-primary py-1 px-2 me-1" onclick="AnjabApp.openRombelModal('${esc(r.id)}')"><i class="fas fa-pen"></i></button>
                    <button class="btn btn-sm btn-outline-danger py-1 px-2" onclick="AnjabApp.deleteRombel('${esc(r.id)}')"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `).join('') + `
            <tr class="table-dark fw-bold text-center">
                <td colspan="5" class="text-end pe-3">TOTAL ROMBONGAN BELAJAR &amp; PESERTA DIDIK:</td>
                <td>${totalRombel} Rombel</td>
                <td>${totalSiswa} Siswa</td>
                <td></td>
            </tr>
        `;
        renderPaginationBar('ajb-pagination-rombel', 'rombel', meta);
    }

    function openRombelModal(id = '') {
        document.getElementById('ajb-form-rombel')?.reset();
        if (id) {
            const r = state.rombel.find(x => x.id === id);
            if (!r) return;
            setText('ajb-rmb-modal-title', `Edit Rombel: ${r.namaKelas}`);
            setVal('ajb-rmb-id', r.id);
            setVal('ajb-rmb-kode', r.kodeKelas);
            setVal('ajb-rmb-tingkat', r.tingkat);
            setVal('ajb-rmb-nama', r.namaKelas);
            setVal('ajb-rmb-jurusan', r.programJurusan);
            setVal('ajb-rmb-jumlah-rombel', r.jumlahRombel);
            setVal('ajb-rmb-jumlah-siswa', r.jumlahSiswa);
        } else {
            setText('ajb-rmb-modal-title', 'Tambah Kelompok Rombel / Kelas Baru');
            setVal('ajb-rmb-id', '');
            setVal('ajb-rmb-jumlah-rombel', 3);
            setVal('ajb-rmb-jumlah-siswa', 96);
        }
        showModalById('ajbModalRombel');
    }

    async function handleSaveRombel(e) {
        e.preventDefault();
        const id = getVal('ajb-rmb-id') || ('RMB-' + Date.now());
        const rec = {
            id,
            kodeKelas: getVal('ajb-rmb-kode'),
            tingkat: getVal('ajb-rmb-tingkat'),
            namaKelas: getVal('ajb-rmb-nama'),
            programJurusan: getVal('ajb-rmb-jurusan'),
            jumlahRombel: Number(getVal('ajb-rmb-jumlah-rombel') || 1),
            jumlahSiswa: Number(getVal('ajb-rmb-jumlah-siswa') || 30),
            keterangan: ''
        };
        const idx = state.rombel.findIndex(r => r.id === id);
        if (idx >= 0) state.rombel[idx] = rec;
        else state.rombel.push(rec);

        recalculateAllGuruNeedsFromMatrix();
        hideModalById('ajbModalRombel');
        renderAllWorkspaceViews();
        await persistActiveYearData('save_rombel', false);
        notifyToast(`Rombel "${rec.namaKelas}" disimpan!`);
    }

    async function deleteRombel(id) {
        if (state.rombel.length <= 1) {
            return Swal.fire('Tidak Dapat Dihapus', 'Minimal harus ada 1 kelompok Rombel/Kelas.', 'warning');
        }
        const r = state.rombel.find(x => x.id === id);
        if (!r) return;
        const ask = await Swal.fire({
            title: 'Hapus Kelompok Rombel?',
            text: `Hapus "${r.namaKelas}" (${r.jumlahRombel} Rombel)? Matriks Guru akan dihitung ulang.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal'
        });
        if (!ask.isConfirmed) return;
        state.rombel = state.rombel.filter(x => x.id !== id);
        recalculateAllGuruNeedsFromMatrix();
        renderAllWorkspaceViews();
        await persistActiveYearData('delete_rombel', false);
        notifyToast('Rombel berhasil dihapus.', 'info');
    }

    // --- Mapel ---
    function renderMapelTable(resetPage = false) {
        const tbody = document.getElementById('ajb-tbody-mapel');
        if (!tbody) return;
        const meta = paginateList(state.mapel, 'mapel', resetPage);
        if (meta.pagedItems.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted">Belum ada mata pelajaran.</td></tr>';
        } else {
            tbody.innerHTML = meta.pagedItems.map((m, i) => {
                const jab = state.jabatan.find(j => j.id === m.jabatanId);
                return `
                    <tr>
                        <td class="text-center fw-bold text-muted">${meta.startIndex + i + 1}</td>
                        <td class="text-center fw-bold font-monospace">${esc(m.kodeMapel)}</td>
                        <td class="fw-bold text-dark">${esc(m.namaMapel)}</td>
                        <td class="text-center"><span class="badge bg-light text-dark border">${esc(m.kelompok)}</span></td>
                        <td class="fw-semibold text-primary">${jab ? esc(jab.nama) : '<em class="text-muted">Belum terhubung</em>'}</td>
                        <td class="text-center text-nowrap">
                            <button class="btn btn-sm btn-outline-primary py-1 px-2 me-1" onclick="AnjabApp.openMapelModal('${esc(m.id)}')"><i class="fas fa-pen"></i></button>
                            <button class="btn btn-sm btn-outline-danger py-1 px-2" onclick="AnjabApp.deleteMapel('${esc(m.id)}')"><i class="fas fa-trash"></i></button>
                        </td>
                    </tr>
                `;
            }).join('');
        }
        renderPaginationBar('ajb-pagination-mapel', 'mapel', meta);
    }

    function openMapelModal(id = '') {
        document.getElementById('ajb-form-mapel')?.reset();
        const jabSel = document.getElementById('ajb-mpl-jabatan-id');
        const guruJabs = state.jabatan.filter(j => j.kategori === 'Guru');
        if (jabSel) {
            jabSel.innerHTML = `<option value="AUTO_CREATE">[+ Buat Otomatis Jabatan Guru Baru untuk Mapel Ini]</option>` +
                guruJabs.map(j => `<option value="${esc(j.id)}">${esc(j.nama)}</option>`).join('');
        }
        if (id) {
            const m = state.mapel.find(x => x.id === id);
            if (!m) return;
            setText('ajb-mpl-modal-title', `Edit Mata Pelajaran: ${m.namaMapel}`);
            setVal('ajb-mpl-id', m.id);
            setVal('ajb-mpl-kode', m.kodeMapel);
            setVal('ajb-mpl-kelompok', m.kelompok);
            setVal('ajb-mpl-nama', m.namaMapel);
            if (jabSel && m.jabatanId && guruJabs.some(j => j.id === m.jabatanId)) jabSel.value = m.jabatanId;
        } else {
            setText('ajb-mpl-modal-title', 'Tambah Mata Pelajaran Baru');
            setVal('ajb-mpl-id', '');
            if (jabSel) jabSel.value = 'AUTO_CREATE';
        }
        showModalById('ajbModalMapel');
    }

    async function handleSaveMapel(e) {
        e.preventDefault();
        const id = getVal('ajb-mpl-id') || ('MPL-' + Date.now());
        const kodeMapel = getVal('ajb-mpl-kode');
        const namaMapel = getVal('ajb-mpl-nama');
        const kelompok = getVal('ajb-mpl-kelompok');
        let jabatanId = getVal('ajb-mpl-jabatan-id');
        const prof = getMergedSchoolProfileSync();

        if (jabatanId === 'AUTO_CREATE') {
            const newJabId = 'JAB-GURU-' + Date.now();
            const namaSk = namaMapel.toLowerCase().startsWith('guru') ? `${namaMapel} Ahli Pertama` : `Guru ${namaMapel} Ahli Pertama`;
            const namaTugas = kelompok === 'Bimbingan Konseling' ? `Guru ${namaMapel}` : `Guru Mapel ${namaMapel}`;
            const subKat = kelompok.includes('SMK') ? 'Kejuruan SMK' : (kelompok.includes('MIPA') ? 'Mapel IPA' : (kelompok.includes('IPS') ? 'Mapel IPS' : 'Mapel Umum'));
            state.jabatan.push({
                id: newJabId,
                kode: prof.kodeSekolah,
                noUrut: state.jabatan.length + 1,
                kategori: 'Guru',
                subKategori: subKat,
                mapelId: id,
                nama: namaSk,
                namaAnjab: namaTugas,
                atasanLangsung: 'Kepala Sekolah',
                kelasJabatan: 8,
                kualifikasiPendidikan: `S1 Pendidikan ${namaMapel} atau S1 yang relevan`,
                ikhtisar: window.ANJAB_DEFAULTS.IKHTISAR_GURU_DEFAULT,
                kebutuhanAbk: 1.104,
                kebutuhanBulat: 1,
                totalWaktuEfektif: 1380,
                tugasPokok: window.ANJAB_DEFAULTS.buildTugasGuru(10, 40, 40, 2, 40, 30, 10),
                anjab: window.ANJAB_DEFAULTS.buildAnjabDetailGuru()
            });
            jabatanId = newJabId;
        }

        const existing = state.mapel.find(m => m.id === id);
        if (existing) {
            existing.kodeMapel = kodeMapel;
            existing.namaMapel = namaMapel;
            existing.kelompok = kelompok;
            existing.jabatanId = jabatanId;
        } else {
            const alokasiJp = {};
            state.rombel.forEach(r => { alokasiJp[r.id] = 2; });
            state.mapel.push({
                id,
                kodeMapel,
                namaMapel,
                kelompok,
                jabatanId,
                alokasiJp,
                jpTugasTambahan: 0,
                totalJp: 0,
                kebutuhanGuru: 1,
                keterangan: ''
            });
        }

        recalculateAllGuruNeedsFromMatrix();
        hideModalById('ajbModalMapel');
        renderAllWorkspaceViews();
        await persistActiveYearData('save_mapel', false);
        notifyToast(`Mata Pelajaran "${namaMapel}" disimpan!`);
    }

    async function deleteMapel(id) {
        const m = state.mapel.find(x => x.id === id);
        if (!m) return;
        const ask = await Swal.fire({
            title: 'Hapus Mata Pelajaran?',
            text: `Hapus "${m.namaMapel}" dari Master Mapel & Matriks Guru?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal'
        });
        if (!ask.isConfirmed) return;
        state.mapel = state.mapel.filter(x => x.id !== id);
        renderAllWorkspaceViews();
        await persistActiveYearData('delete_mapel', false);
        notifyToast('Mata pelajaran dihapus.', 'info');
    }

    // ---------------- TAB 4: MATRIKS KEBUTUHAN & REGULASI ----------------
    function switchMatriksSubTab(sub) {
        state.activeMatriksSubTab = sub;
        ['guru', 'tendik', 'regulasi'].forEach(t => {
            document.getElementById(`ajb-matpane-${t}`)?.classList.toggle('d-none', t !== sub);
            const btn = document.getElementById(`ajb-matbtn-${t}`);
            if (btn) btn.className = t === sub ? 'btn btn-primary fw-bold' : 'btn btn-outline-primary fw-bold';
        });
    }

    function renderMatriksAll() {
        renderMatriksGuruTable();
        renderMatriksTendikTable();
        populateRegulasiForm();
    }

    function renderMatriksGuruTable() {
        const thead = document.getElementById('ajb-thead-matriks-guru');
        const tbody = document.getElementById('ajb-tbody-matriks-guru');
        if (!thead || !tbody) return;

        const { totalRombel, totalSiswa } = getTotalRombelAndSiswa();
        setText('ajb-matriks-info-rombel', `Total Aktif: ${totalRombel} Rombel • ${totalSiswa} Siswa`);
        const minJtm = Number(state.regulasi.minJtm || 24);

        const rombelCols = state.rombel.map(r => `
            <th class="text-center" style="min-width: 92px;">
                <div>${esc(r.namaKelas)}</div>
                <small class="text-primary fw-bold">(${r.jumlahRombel} Rbl)</small>
            </th>
        `).join('');

        thead.innerHTML = `
            <tr class="table-light text-center">
                <th style="width: 40px;">No</th>
                <th class="text-start" style="min-width: 190px;">Mata Pelajaran</th>
                <th>Kelompok</th>
                ${rombelCols}
                <th style="width: 95px;">Tugas Tamb. (JP)</th>
                <th class="table-primary">Total JP/Mg</th>
                <th>Rasio (/${minJtm})</th>
                <th class="table-info">Kebutuhan (K)</th>
                <th>Ada (B)</th>
                <th>+/-</th>
            </tr>
        `;

        let grandJp = 0, grandK = 0, grandB = 0;
        const rowsHtml = state.mapel.map((m, idx) => {
            const isBk = m.kelompok === 'Bimbingan Konseling' || m.kodeMapel === 'BK';
            const b = m.jabatanId ? getBezettingByJabatanId(m.jabatanId) : 0;
            const k = Number(m.kebutuhanGuru || 0);
            const diff = b - k;
            const rasio = Number(m.totalJp || 0) / minJtm;

            grandJp += Number(m.totalJp || 0);
            grandK += k;
            grandB += b;

            const inputs = state.rombel.map(r => {
                const val = Number((m.alokasiJp && m.alokasiJp[r.id]) || 0);
                const sub = val * Number(r.jumlahRombel || 0);
                return `
                    <td class="text-center">
                        <input type="number" min="0" max="30" value="${val}" ${isBk ? 'disabled' : ''}
                            onchange="AnjabApp.updateMapelAlokasiJp('${esc(m.id)}','${esc(r.id)}',this.value)"
                            class="form-control form-control-sm text-center fw-bold mx-auto py-0" style="width: 58px; min-height: 28px;" />
                        <div class="text-muted" style="font-size: 0.68rem;">= ${sub} JP</div>
                    </td>
                `;
            }).join('');

            return `
                <tr>
                    <td class="text-center fw-bold text-muted">${idx + 1}</td>
                    <td>
                        <div class="fw-bold text-dark">${esc(m.namaMapel)}</div>
                        ${isBk ? `<div class="text-info fw-semibold" style="font-size:0.7rem;">Otomatis Rasio 1:${state.regulasi.rasioBk || 150} (${totalSiswa} Siswa)</div>` : ''}
                    </td>
                    <td class="text-center"><span class="badge bg-light text-secondary border">${esc(m.kelompok)}</span></td>
                    ${inputs}
                    <td class="text-center">
                        <input type="number" min="0" max="48" value="${m.jpTugasTambahan || 0}"
                            onchange="AnjabApp.updateMapelTugasTambahan('${esc(m.id)}',this.value)"
                            class="form-control form-control-sm text-center fw-semibold mx-auto py-0" style="width: 64px; min-height: 28px;" />
                    </td>
                    <td class="text-center fw-bold text-primary table-primary">${m.totalJp || 0} JP</td>
                    <td class="text-center fw-semibold">${rasio.toFixed(2)}</td>
                    <td class="text-center fw-bold table-info">${k}</td>
                    <td class="text-center fw-bold text-success">${b}</td>
                    <td class="text-center fw-bold ${diff < 0 ? 'text-danger' : ''}">${diff > 0 ? '+' + diff : diff}</td>
                </tr>
            `;
        }).join('');

        const colSpan = 4 + state.rombel.length;
        tbody.innerHTML = rowsHtml + `
            <tr class="table-dark fw-bold text-center">
                <td colspan="${colSpan}" class="text-end pe-3">TOTAL JAM PELAJARAN &amp; KEBUTUHAN GURU:</td>
                <td>${grandJp} JP</td>
                <td>${(grandJp / minJtm).toFixed(2)}</td>
                <td class="text-warning">${grandK}</td>
                <td class="text-info">${grandB}</td>
                <td>${grandB - grandK > 0 ? '+' + (grandB - grandK) : (grandB - grandK)}</td>
            </tr>
        `;
    }

    async function updateMapelAlokasiJp(mapelId, rombelId, val) {
        const m = state.mapel.find(x => x.id === mapelId);
        if (!m) return;
        if (!m.alokasiJp) m.alokasiJp = {};
        m.alokasiJp[rombelId] = Math.max(0, Number(val || 0));
        recalculateAllGuruNeedsFromMatrix();
        renderAllWorkspaceViews();
        await persistActiveYearData('update_alokasi_jp', false);
    }

    async function updateMapelTugasTambahan(mapelId, val) {
        const m = state.mapel.find(x => x.id === mapelId);
        if (!m) return;
        m.jpTugasTambahan = Math.max(0, Number(val || 0));
        recalculateAllGuruNeedsFromMatrix();
        renderAllWorkspaceViews();
        await persistActiveYearData('update_tugas_mapel', false);
    }

    function renderMatriksTendikTable() {
        const tbody = document.getElementById('ajb-tbody-matriks-tendik');
        if (!tbody) return;
        const jamStd = Math.max(1, Number(state.regulasi.jamEfektif || 1250));
        const list = state.jabatan.filter(j => j.kategori === 'Kepala Sekolah' || j.kategori === 'Tendik');

        let sumJam = 0, sumK = 0, sumB = 0;
        tbody.innerHTML = list.map((j, i) => {
            const k = Number(j.kebutuhanBulat || 0);
            const b = getBezettingByJabatanId(j.id);
            const diff = b - k;
            const jam = Number(j.totalWaktuEfektif || 0);
            const abk = jam / jamStd;
            sumJam += jam; sumK += k; sumB += b;
            return `
                <tr>
                    <td class="text-center fw-bold text-muted">${i + 1}</td>
                    <td class="text-center"><span class="badge bg-info-subtle text-dark border">${esc(j.kategori)}</span></td>
                    <td class="fw-bold text-dark">${esc(j.nama)}</td>
                    <td class="text-center fw-bold">${esc(j.kelasJabatan ?? '-')}</td>
                    <td class="text-center">${(j.tugasPokok || []).length} Tugas</td>
                    <td class="text-center fw-bold">${jam.toLocaleString('id-ID')} Jam</td>
                    <td class="text-center">${abk.toFixed(3)}</td>
                    <td class="text-center fw-bold table-primary">${k}</td>
                    <td class="text-center fw-bold text-success">${b}</td>
                    <td class="text-center fw-bold ${diff < 0 ? 'text-danger' : ''}">${diff > 0 ? '+' + diff : diff}</td>
                    <td class="text-center">
                        <button class="btn btn-sm btn-warning text-dark fw-bold py-0 px-2" onclick="AnjabApp.openAnjabEditorFor('${esc(j.id)}')">
                            <i class="fas fa-sliders-h me-1"></i>Atur Beban
                        </button>
                    </td>
                </tr>
            `;
        }).join('') + `
            <tr class="table-dark fw-bold text-center">
                <td colspan="5" class="text-end pe-3">TOTAL KEBUTUHAN KEPALA SEKOLAH &amp; TENDIK:</td>
                <td>${sumJam.toLocaleString('id-ID')} Jam</td>
                <td>${(sumJam / jamStd).toFixed(2)}</td>
                <td class="text-warning">${sumK}</td>
                <td class="text-info">${sumB}</td>
                <td>${sumB - sumK > 0 ? '+' + (sumB - sumK) : (sumB - sumK)}</td>
                <td></td>
            </tr>
        `;
    }

    function populateRegulasiForm() {
        const p = getMergedSchoolProfileSync();
        const reg = state.regulasi || {};
        setVal('ajb-reg-min-jtm', reg.minJtm ?? 24);
        setVal('ajb-reg-max-jtm', reg.maxJtm ?? 40);
        setVal('ajb-reg-mode-guru', reg.modeAturanGuru || 'CEIL_24');
        setVal('ajb-reg-rasio-bk', reg.rasioBk ?? 150);
        setVal('ajb-reg-jam-efektif', reg.jamEfektif ?? 1250);

        setVal('ajb-cfg-kode-sekolah', p.kodeSekolah);
        setVal('ajb-cfg-npsn', p.npsn === '-' ? '' : p.npsn);
        setVal('ajb-cfg-jenjang', p.jenjang || 'SMA');
        setVal('ajb-cfg-status-sekolah', p.statusSekolah || 'Negeri');
        setVal('ajb-cfg-kabupaten', p.kabupaten);
        setVal('ajb-cfg-kurikulum', p.kurikulum);
        setVal('ajb-cfg-administrator', p.administrator);
        setVal('ajb-cfg-pengawas', p.pengawas);
        setVal('ajb-cfg-kasubbag-nama', p.namaKasubbag === '-' ? '' : p.namaKasubbag);
        setVal('ajb-cfg-kasubbag-nip', p.nipKasubbag === '-' ? '' : p.nipKasubbag);

        const prevEl = document.getElementById('ajb-cfg-simpeel-preview');
        if (prevEl) {
            const identitasLine = [
                p.namaSekolah ? `<b>${esc(p.namaSekolah)}</b>` : '',
                p.jptPratama ? esc(p.jptPratama) : '',
                p.jptMadya ? esc(p.jptMadya) : ''
            ].filter(Boolean).join(' &bull; ') || '-';
            const alamatLine = p.alamat ? `<div class="text-muted">Alamat: ${esc(p.alamat)}</div>` : '';
            prevEl.innerHTML = `
                <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">
                    <div>
                        <strong class="text-primary"><i class="fas fa-check-circle me-1"></i>Data Induk Instansi &amp; KOP Otomatis dari Pengaturan SiMPeEL:</strong><br/>
                        <span>${identitasLine}</span>
                        ${alamatLine}
                        <div class="text-muted">Kepala Sekolah: <b>${esc(p.namaKepsek)}</b> (NIP: ${esc(p.nipKepsek)})</div>
                    </div>
                    <button type="button" class="btn btn-sm btn-outline-primary" onclick="nav('pengaturan')">
                        <i class="fas fa-cog me-1"></i>Ubah di Pengaturan SiMPeEL
                    </button>
                </div>
            `;
        }
    }

    async function saveRegulasiAndUnitConfig(e) {
        e.preventDefault();
        state.regulasi = {
            ...state.regulasi,
            minJtm: Number(getVal('ajb-reg-min-jtm') || 24),
            maxJtm: Number(getVal('ajb-reg-max-jtm') || 40),
            modeAturanGuru: getVal('ajb-reg-mode-guru') || 'CEIL_24',
            rasioBk: Number(getVal('ajb-reg-rasio-bk') || 150),
            jamEfektif: Number(getVal('ajb-reg-jam-efektif') || 1250),
            kodeSekolah: getVal('ajb-cfg-kode-sekolah'),
            npsn: getVal('ajb-cfg-npsn'),
            jenjang: getVal('ajb-cfg-jenjang') || 'SMA',
            statusSekolah: getVal('ajb-cfg-status-sekolah') || 'Negeri',
            kabupaten: getVal('ajb-cfg-kabupaten'),
            kurikulum: getVal('ajb-cfg-kurikulum') || 'Kurikulum Merdeka',
            administrator: getVal('ajb-cfg-administrator'),
            pengawas: getVal('ajb-cfg-pengawas'),
            namaKasubbag: getVal('ajb-cfg-kasubbag-nama'),
            nipKasubbag: getVal('ajb-cfg-kasubbag-nip')
        };

        if (state.regulasi.kodeSekolah) {
            state.jabatan.forEach(j => { j.kode = state.regulasi.kodeSekolah; });
        }

        recalculateAllGuruNeedsFromMatrix();
        renderAllWorkspaceViews();
        await persistActiveYearData('save_regulasi', true);
        switchMatriksSubTab('guru');
        notifyToast('Parameter Regulasi & KOP ANJAB berhasil disimpan!');
    }

    // ---------------- TAB 5: DOKUMEN 16 POIN ANJAB & ABK ----------------
    function switchAnjabTopTab(kategori) {
        state.activeAnjabTopTab = kategori;
        const first = state.jabatan.find(j => j.kategori === kategori);
        if (first) state.activeJabatanId = first.id;
        renderDokumenAnjabView();
    }

    function selectActiveJabatan(jabatanId) {
        state.activeJabatanId = jabatanId;
        renderDokumenAnjabView();
    }

    function renderDokumenAnjabView() {
        const mapBtn = [
            { key: 'Kepala Sekolah', id: 'ajb-dokbtn-kepsek' },
            { key: 'Guru', id: 'ajb-dokbtn-guru' },
            { key: 'Tendik', id: 'ajb-dokbtn-tendik' }
        ];
        mapBtn.forEach(b => {
            const el = document.getElementById(b.id);
            if (el) el.className = state.activeAnjabTopTab === b.key ? 'btn btn-primary fw-bold' : 'btn btn-outline-primary fw-bold';
        });

        const filtered = state.jabatan.filter(j => j.kategori === state.activeAnjabTopTab);
        setText('ajb-dok-left-title', `Jabatan ${state.activeAnjabTopTab}`);
        setText('ajb-dok-left-count', filtered.length);

        if (filtered.length > 0 && !filtered.some(j => j.id === state.activeJabatanId)) {
            state.activeJabatanId = filtered[0].id;
        }

        const listEl = document.getElementById('ajb-dok-jabatan-list');
        if (listEl) {
            listEl.innerHTML = filtered.map((j, idx) => {
                const active = j.id === state.activeJabatanId;
                const b = getBezettingByJabatanId(j.id);
                return `
                    <button type="button" class="ajb-jabatan-list-item ${active ? 'active' : ''}"
                        onclick="AnjabApp.selectActiveJabatan('${esc(j.id)}')">
                        <span class="text-truncate">${idx + 1}. ${esc(formatDisplayJabatanNama(j))}</span>
                        <span class="badge bg-light text-dark border">K:${j.kebutuhanBulat} | B:${b}</span>
                    </button>
                `;
            }).join('') || '<div class="p-3 text-center text-muted small">Belum ada jabatan pada kelompok ini.</div>';
        }

        const activeJab = state.jabatan.find(j => j.id === state.activeJabatanId);
        const viewer = document.getElementById('ajb-dok-viewer');
        if (viewer) {
            viewer.innerHTML = activeJab
                ? buildAnjabSheetHtml(activeJab)
                : '<div class="p-5 text-center text-muted">Pilih salah satu jabatan di sebelah kiri.</div>';
        }
    }

    function buildAnjabSheetHtml(j) {
        const p = getMergedSchoolProfileSync();
        const jamStd = Math.max(1, Number(p.jamEfektif || 1250));
        const anjab = j.anjab || {};
        const diklatList = Array.isArray(anjab.diklat) ? anjab.diklat : [anjab.diklat || '-'];
        const bahanList = Array.isArray(anjab.bahanKerja) ? anjab.bahanKerja : [];
        const perangkatList = Array.isArray(anjab.perangkatKerja) ? anjab.perangkatKerja : [];
        const tjList = Array.isArray(anjab.tanggungJawab) ? anjab.tanggungJawab : ['Keberhasilan pelaksanaan tugas.'];
        const wewList = Array.isArray(anjab.wewenang) ? anjab.wewenang : ['Memberi saran kepada atasan.'];
        const korList = Array.isArray(anjab.korelasiJabatan) ? anjab.korelasiJabatan : [];
        const lingList = Array.isArray(anjab.lingkunganKerja) ? anjab.lingkunganKerja : [];
        const resList = Array.isArray(anjab.resikoBahaya) ? anjab.resikoBahaya : [{ fisikMental: '-', penyebab: '-' }];
        const sl = anjab.syaratLain || {};
        const pemangku = getPegawaiNamesByJabatanId(j.id);

        // KOP 100% mengikuti Pengaturan SiMPeEL: baris yang kosong dilewati (tanpa jeda/baris kosong)
        const contacts = [];
        if (p.emailSekolah) contacts.push(`Email: ${esc(p.emailSekolah)}`);
        if (p.noHpSekolah) contacts.push(`Telp: ${esc(p.noHpSekolah)}`);
        if (p.websiteSekolah) contacts.push(`Web: ${esc(p.websiteSekolah)}`);

        const kopLines = [];
        if (p.jptMadya) kopLines.push(`<div style="font-size:12px;font-weight:700;text-transform:uppercase;line-height:1.35;">${esc(p.jptMadya)}</div>`);
        if (p.jptPratama) kopLines.push(`<div style="font-size:12px;font-weight:700;text-transform:uppercase;line-height:1.35;">${esc(p.jptPratama)}</div>`);
        if (p.namaSekolah) kopLines.push(`<div style="font-size:16px;font-weight:800;text-transform:uppercase;letter-spacing:0.4px;line-height:1.35;">${esc(p.namaSekolah)}</div>`);
        if (p.alamat) kopLines.push(`<div style="font-size:11px;color:#334155;line-height:1.35;">${esc(p.alamat)}</div>`);
        if (contacts.length) kopLines.push(`<div style="font-size:10px;color:#475569;line-height:1.35;">${contacts.join(' &bull; ')}</div>`);

        const kopHtml = `
            <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:3px double #0f172a;padding-bottom:10px;margin-bottom:16px;gap:14px;">
                <div style="width:62px;height:62px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                    ${p.logoInstansi ? `<img src="${esc(p.logoInstansi)}" style="width:56px;height:56px;object-fit:contain;" />` : ''}
                </div>
                <div style="text-align:center;flex:1;">${kopLines.join('')}</div>
                <div style="width:62px;height:62px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                    ${p.logoSekolah ? `<img src="${esc(p.logoSekolah)}" style="width:56px;height:56px;object-fit:contain;" />` : ''}
                </div>
            </div>
        `;

        const unitKerjaItems = [
            ['JPT Madya', p.jptMadya],
            ['JPT Pratama', p.jptPratama],
            ['Administrator', p.administrator],
            ['Pengawas', j.subKategori === 'Staf TU' ? 'Kepala Sub Bagian Tata Usaha' : p.pengawas]
        ].filter(it => String(it[1] || '').trim());
        const unitKerjaHtml = unitKerjaItems.length
            ? unitKerjaItems.map((it, i) => `<div>${String.fromCharCode(97 + i)}. ${it[0]} : ${esc(it[1])}</div>`).join('')
            : '<div>-</div>';

        const tugasRows = (j.tugasPokok || []).map((t, i) => {
            const we = Number(t.bebanKerja || 0) * Number(t.waktuPenyelesaian || 0);
            const kp = we / jamStd;
            return `
                <tr>
                    <td style="text-align:center;font-weight:700;">${i + 1}</td>
                    <td>${esc(t.uraian)}</td>
                    <td style="text-align:center;">${esc(t.hasilKerja)}</td>
                    <td style="text-align:center;">${t.bebanKerja}</td>
                    <td style="text-align:center;">${t.waktuPenyelesaian}</td>
                    <td style="text-align:center;font-weight:600;">${we}</td>
                    <td style="text-align:center;font-weight:700;">${kp.toFixed(3)}</td>
                </tr>
            `;
        }).join('');

        return `
            ${kopHtml}
            <h2>INFORMASI JABATAN</h2>
            <table style="width:100%;font-size:12.5px;margin-bottom:12px;border-collapse:collapse;">
                <tbody>
                    <tr>
                        <td style="width:28px;font-weight:700;padding:3px 0;vertical-align:top;">1.</td>
                        <td style="width:195px;font-weight:700;padding:3px 0;vertical-align:top;">NAMA JABATAN</td>
                        <td style="width:14px;padding:3px 0;vertical-align:top;">:</td>
                        <td style="padding:3px 0;">
                            <strong>${esc(formatDisplayJabatanNama(j))}</strong>
                            ${j.namaAnjab && j.namaAnjab !== formatDisplayJabatanNama(j) && j.namaAnjab !== j.nama ? `<div style="font-size:11px;color:#475569;">Jabatan Tugas: ${esc(j.namaAnjab)}</div>` : ''}
                        </td>
                    </tr>
                    <tr><td style="font-weight:700;padding:3px 0;">2.</td><td style="font-weight:700;padding:3px 0;">KODE JABATAN</td><td>:</td><td>${esc(p.kodeSekolah)}</td></tr>
                    <tr>
                        <td style="font-weight:700;padding:3px 0;vertical-align:top;">3.</td>
                        <td style="font-weight:700;padding:3px 0;vertical-align:top;">UNIT KERJA</td>
                        <td style="vertical-align:top;">:</td>
                        <td style="padding:3px 0;">
                            ${unitKerjaHtml}
                        </td>
                    </tr>
                    <tr><td style="font-weight:700;padding:4px 0;vertical-align:top;">4.</td><td style="font-weight:700;padding:4px 0;vertical-align:top;">IKHTISAR JABATAN</td><td style="vertical-align:top;">:</td><td style="padding:4px 0;text-align:justify;">${esc(j.ikhtisar)}</td></tr>
                    <tr>
                        <td style="font-weight:700;padding:4px 0;vertical-align:top;">5.</td>
                        <td style="font-weight:700;padding:4px 0;vertical-align:top;">SYARAT JABATAN</td>
                        <td style="vertical-align:top;">:</td>
                        <td style="padding:4px 0;">
                            <div><strong>a. Pendidikan :</strong> ${esc(j.kualifikasiPendidikan)}</div>
                            <div><strong>b. Diklat :</strong> ${diklatList.map(d => esc(d)).join('; ')}</div>
                            <div><strong>c. Pengalaman :</strong> ${esc(anjab.pengalaman || '-')}</div>
                        </td>
                    </tr>
                </tbody>
            </table>

            <div style="font-weight:700;font-size:12.5px;margin-bottom:4px;">6. TUGAS POKOK</div>
            <table class="anjab-table">
                <thead>
                    <tr>
                        <th style="width:36px;">NO</th><th>URAIAN TUGAS</th><th style="width:90px;">HASIL KERJA</th>
                        <th style="width:90px;">BEBAN 1 THN</th><th style="width:90px;">WAKTU (JAM)</th>
                        <th style="width:90px;">WAKTU EFEKTIF</th><th style="width:105px;">KEBUTUHAN (${jamStd})</th>
                    </tr>
                </thead>
                <tbody>
                    ${tugasRows}
                    <tr style="font-weight:800;background:#f1f5f9;">
                        <td colspan="5" style="text-align:right;padding-right:10px;">JUMLAH WAKTU EFEKTIF &amp; ABK</td>
                        <td style="text-align:center;">${Number(j.totalWaktuEfektif || 0)}</td>
                        <td style="text-align:center;">${Number(j.kebutuhanAbk || 0).toFixed(3)}</td>
                    </tr>
                    <tr style="font-weight:800;background:#eff6ff;">
                        <td colspan="5" style="text-align:right;padding-right:10px;">FORMASI KEBUTUHAN (K) &amp; EKSISTING SIMPEEL (B)</td>
                        <td colspan="2" style="text-align:center;color:#1e3a8a;">Kebutuhan (K): ${j.kebutuhanBulat} Orang &bull; Ada (B): ${pemangku.length} Orang</td>
                    </tr>
                </tbody>
            </table>

            <div style="font-weight:700;font-size:12.5px;margin-top:10px;margin-bottom:4px;">7. BAHAN KERJA</div>
            <table class="anjab-table">
                <thead><tr><th style="width:36px;">NO</th><th>BAHAN KERJA</th><th>PENGGUNAAN DALAM TUGAS</th></tr></thead>
                <tbody>${bahanList.map((b, i) => `<tr><td style="text-align:center;">${i + 1}</td><td>${esc(b.bahan)}</td><td>${esc(b.penggunaan)}</td></tr>`).join('')}</tbody>
            </table>

            <div style="font-weight:700;font-size:12.5px;margin-top:10px;margin-bottom:4px;">8. PERANGKAT KERJA</div>
            <table class="anjab-table">
                <thead><tr><th style="width:36px;">NO</th><th>PERANGKAT KERJA</th><th>PENGGUNAAN DALAM TUGAS</th></tr></thead>
                <tbody>${perangkatList.map((pr, i) => `<tr><td style="text-align:center;">${i + 1}</td><td>${esc(pr.perangkat)}</td><td>${esc(pr.penggunaan)}</td></tr>`).join('')}</tbody>
            </table>

            <div class="row g-3 mt-1 mb-2" style="font-size:12.5px;">
                <div class="col-md-6">
                    <div style="font-weight:700;margin-bottom:3px;">9. TANGGUNG JAWAB :</div>
                    <div style="padding-left:8px;">${tjList.map((t, i) => `<div>${String.fromCharCode(97 + i)}. ${esc(t)}</div>`).join('')}</div>
                </div>
                <div class="col-md-6">
                    <div style="font-weight:700;margin-bottom:3px;">10. WEWENANG :</div>
                    <div style="padding-left:8px;">${wewList.map((w, i) => `<div>${String.fromCharCode(97 + i)}. ${esc(w)}</div>`).join('')}</div>
                </div>
            </div>

            <div style="font-weight:700;font-size:12.5px;margin-top:8px;margin-bottom:4px;">11. KORELASI JABATAN</div>
            <table class="anjab-table">
                <thead><tr><th style="width:36px;">NO</th><th>JABATAN</th><th>INSTANSI</th><th>DALAM HAL</th></tr></thead>
                <tbody>${korList.map((k, i) => `<tr><td style="text-align:center;">${String.fromCharCode(97 + i)}</td><td>${esc(k.jabatan)}</td><td>${esc(k.instansi)}</td><td>${esc(k.dalamHal)}</td></tr>`).join('')}</tbody>
            </table>

            <div class="row g-3 mt-1">
                <div class="col-md-6">
                    <div style="font-weight:700;font-size:12.5px;margin-bottom:4px;">12. KONDISI LINGKUNGAN KERJA</div>
                    <table class="anjab-table">
                        <thead><tr><th style="width:36px;">NO</th><th>ASPEK</th><th>FAKTOR</th></tr></thead>
                        <tbody>${lingList.map((l, i) => `<tr><td style="text-align:center;">${String.fromCharCode(97 + i)}</td><td>${esc(l.aspek)}</td><td>${esc(l.faktor)}</td></tr>`).join('')}</tbody>
                    </table>
                </div>
                <div class="col-md-6">
                    <div style="font-weight:700;font-size:12.5px;margin-bottom:4px;">13. RESIKO BAHAYA</div>
                    <table class="anjab-table">
                        <thead><tr><th style="width:36px;">NO</th><th>FISIK / MENTAL</th><th>PENYEBAB</th></tr></thead>
                        <tbody>${resList.map((r, i) => `<tr><td style="text-align:center;">${String.fromCharCode(97 + i)}</td><td>${esc(r.fisikMental)}</td><td>${esc(r.penyebab)}</td></tr>`).join('')}</tbody>
                    </table>
                </div>
            </div>

            <table style="width:100%;font-size:12.5px;margin-top:8px;border-collapse:collapse;">
                <tbody>
                    <tr>
                        <td style="width:28px;font-weight:700;padding:3px 0;vertical-align:top;">14.</td>
                        <td style="width:195px;font-weight:700;padding:3px 0;vertical-align:top;">SYARAT JABATAN LAIN</td>
                        <td style="width:14px;vertical-align:top;">:</td>
                        <td style="padding:3px 0;">Bakat: ${esc(sl.bakat || 'G, V')} | Temperamen: ${esc(sl.temperamen || 'D, P')} | Minat: ${esc(sl.minat || '1b, 3a')} | Fungsi: ${esc(sl.fungsiPekerjaan || 'D2, O2, B3')}</td>
                    </tr>
                    <tr><td style="font-weight:700;padding:3px 0;">15.</td><td style="font-weight:700;padding:3px 0;">PRESTASI KERJA</td><td>:</td><td style="font-weight:700;">${esc(anjab.prestasiKerja || 'Baik, Sangat Baik.')}</td></tr>
                    <tr><td style="font-weight:700;padding:3px 0;">16.</td><td style="font-weight:700;padding:3px 0;">KELAS JABATAN</td><td>:</td><td style="font-weight:800;color:#1e3a8a;">Kelas ${esc(j.kelasJabatan ?? '-')}</td></tr>
                </tbody>
            </table>

            <div style="margin-top:22px;padding-top:14px;border-top:1px solid #cbd5e1;display:flex;justify-content:space-between;font-size:12.5px;gap:20px;">
                <div>
                    <strong>Pemangku Jabatan Saat Ini (B = ${pemangku.length}):</strong><br/>
                    ${pemangku.length > 0 ? pemangku.map((nm, idx) => `${idx + 1}. ${esc(nm)}`).join('<br/>') : '<em>(Belum Terisi)</em>'}
                </div>
                <div style="text-align:center;min-width:240px;">
                    <div>${esc(p.kabupaten ? p.kabupaten + ', ' : '')}Tahun ${state.activeYear}</div>
                    <div style="font-weight:700;">Kepala ${esc(p.namaSekolah || 'Sekolah')}</div>
                    <div style="height:56px;"></div>
                    <div style="font-weight:800;text-decoration:underline;">${esc(p.namaKepsek)}</div>
                    <div>NIP. ${esc(p.nipKepsek)}</div>
                </div>
            </div>
        `;
    }

    function openAnjabEditorFor(jabatanId) {
        const jab = state.jabatan.find(j => j.id === jabatanId);
        if (!jab) return;
        state.activeAnjabTopTab = jab.kategori;
        state.activeJabatanId = jab.id;
        switchMainTab('dokumen');
        openEditAnjabModal();
    }

    function openEditAnjabModal() {
        const j = state.jabatan.find(it => it.id === state.activeJabatanId);
        if (!j) return;
        setText('ajb-ea-modal-title', `Edit Uraian ANJAB & ABK: ${formatDisplayJabatanNama(j)}`);
        setVal('ajb-ea-id', j.id);
        setVal('ajb-ea-nama', j.nama);
        setVal('ajb-ea-nama-anjab', j.namaAnjab || j.nama);
        setVal('ajb-ea-kategori', j.kategori);
        setVal('ajb-ea-kelas', j.kelasJabatan ?? '-');
        setVal('ajb-ea-pendidikan', j.kualifikasiPendidikan);
        setVal('ajb-ea-kebutuhan-bulat', j.kebutuhanBulat ?? 1);
        setVal('ajb-ea-ikhtisar', j.ikhtisar);

        const anjab = j.anjab || {};
        setVal('ajb-ea-diklat', Array.isArray(anjab.diklat) ? anjab.diklat.join('\n') : '');
        setVal('ajb-ea-pengalaman', anjab.pengalaman || '-');
        setVal('ajb-ea-tanggung-jawab', Array.isArray(anjab.tanggungJawab) ? anjab.tanggungJawab.join('\n') : '');
        setVal('ajb-ea-wewenang', Array.isArray(anjab.wewenang) ? anjab.wewenang.join('\n') : '');

        tempModalTugasList = cloneDeep(j.tugasPokok || []);
        renderModalTugasRows();
        showModalById('ajbModalEditAnjab');
    }

    function renderModalTugasRows() {
        const tbody = document.getElementById('ajb-ea-tugas-tbody');
        if (!tbody) return;
        const jamStd = Math.max(1, Number(state.regulasi.jamEfektif || 1250));
        let sumJam = 0;

        tbody.innerHTML = tempModalTugasList.map((t, idx) => {
            const we = Number(t.bebanKerja || 0) * Number(t.waktuPenyelesaian || 0);
            const kp = we / jamStd;
            t.waktuEfektif = we;
            t.kebutuhanPegawai = Number(kp.toFixed(4));
            sumJam += we;
            return `
                <tr>
                    <td class="text-center fw-bold">${idx + 1}</td>
                    <td><input type="text" class="form-control form-control-sm" value="${esc(t.uraian)}" oninput="AnjabApp.updateModalTugasField(${idx},'uraian',this.value)" /></td>
                    <td><input type="text" class="form-control form-control-sm text-center" value="${esc(t.hasilKerja)}" oninput="AnjabApp.updateModalTugasField(${idx},'hasilKerja',this.value)" /></td>
                    <td><input type="number" min="0" class="form-control form-control-sm text-center fw-bold" value="${t.bebanKerja}" oninput="AnjabApp.updateModalTugasField(${idx},'bebanKerja',this.value)" /></td>
                    <td><input type="number" min="0" step="0.5" class="form-control form-control-sm text-center fw-bold" value="${t.waktuPenyelesaian}" oninput="AnjabApp.updateModalTugasField(${idx},'waktuPenyelesaian',this.value)" /></td>
                    <td class="text-center fw-bold" id="ajb-mt-we-${idx}">${we}</td>
                    <td class="text-center fw-bold text-primary" id="ajb-mt-kp-${idx}">${kp.toFixed(3)}</td>
                    <td class="text-center"><button type="button" class="btn btn-sm btn-link text-danger p-0" onclick="AnjabApp.removeModalTugasRow(${idx})"><i class="fas fa-trash"></i></button></td>
                </tr>
            `;
        }).join('');

        setText('ajb-ea-total-jam', sumJam);
        setText('ajb-ea-total-abk', (sumJam / jamStd).toFixed(3));
    }

    function updateModalTugasField(idx, field, val) {
        if (!tempModalTugasList[idx]) return;
        tempModalTugasList[idx][field] = (field === 'bebanKerja' || field === 'waktuPenyelesaian') ? Number(val || 0) : val;
        const jamStd = Math.max(1, Number(state.regulasi.jamEfektif || 1250));
        let sumJam = 0;
        tempModalTugasList.forEach((t, i) => {
            const we = Number(t.bebanKerja || 0) * Number(t.waktuPenyelesaian || 0);
            t.waktuEfektif = we;
            t.kebutuhanPegawai = Number((we / jamStd).toFixed(4));
            sumJam += we;
            setText(`ajb-mt-we-${i}`, we);
            setText(`ajb-mt-kp-${i}`, (we / jamStd).toFixed(3));
        });
        setText('ajb-ea-total-jam', sumJam);
        setText('ajb-ea-total-abk', (sumJam / jamStd).toFixed(3));
    }

    function addModalTugasRow() {
        tempModalTugasList.push({
            no: tempModalTugasList.length + 1,
            uraian: 'Uraian tugas pokok baru',
            hasilKerja: 'Kegiatan',
            bebanKerja: 10,
            waktuPenyelesaian: 10,
            waktuEfektif: 100,
            kebutuhanPegawai: 0.08
        });
        renderModalTugasRows();
    }

    function removeModalTugasRow(idx) {
        tempModalTugasList.splice(idx, 1);
        renderModalTugasRows();
    }

    async function handleSaveEditAnjab(e) {
        e.preventDefault();
        const id = getVal('ajb-ea-id');
        const jab = state.jabatan.find(j => j.id === id);
        if (!jab) return;

        const jamStd = Math.max(1, Number(state.regulasi.jamEfektif || 1250));
        const sumJam = tempModalTugasList.reduce((acc, t) => acc + (Number(t.bebanKerja || 0) * Number(t.waktuPenyelesaian || 0)), 0);

        jab.nama = getVal('ajb-ea-nama');
        jab.namaAnjab = getVal('ajb-ea-nama-anjab');
        jab.kategori = getVal('ajb-ea-kategori');
        const klsRaw = getVal('ajb-ea-kelas');
        jab.kelasJabatan = isNaN(Number(klsRaw)) ? klsRaw : Number(klsRaw);
        jab.kualifikasiPendidikan = getVal('ajb-ea-pendidikan');
        jab.ikhtisar = getVal('ajb-ea-ikhtisar');
        jab.totalWaktuEfektif = sumJam;
        jab.kebutuhanAbk = Number((sumJam / jamStd).toFixed(4));
        jab.kebutuhanBulat = Number(getVal('ajb-ea-kebutuhan-bulat') || 0);
        jab.tugasPokok = cloneDeep(tempModalTugasList);

        if (!jab.anjab) jab.anjab = window.ANJAB_DEFAULTS.buildAnjabDetailGuru();
        jab.anjab.diklat = getVal('ajb-ea-diklat').split('\n').map(s => s.trim()).filter(Boolean);
        jab.anjab.pengalaman = getVal('ajb-ea-pengalaman') || '-';
        jab.anjab.tanggungJawab = getVal('ajb-ea-tanggung-jawab').split('\n').map(s => s.trim()).filter(Boolean);
        jab.anjab.wewenang = getVal('ajb-ea-wewenang').split('\n').map(s => s.trim()).filter(Boolean);

        hideModalById('ajbModalEditAnjab');
        renderAllWorkspaceViews();
        await persistActiveYearData('save_edit_anjab', false);
        notifyToast(`Dokumen ANJAB "${formatDisplayJabatanNama(jab)}" diperbarui!`);
    }

    // ---------------- TAB 6: PETA JABATAN & NOMENKLATUR ----------------
    function switchPetaSubTab(sub) {
        state.activePetaSubTab = sub;
        document.getElementById('ajb-petapane-bagan')?.classList.toggle('d-none', sub !== 'bagan');
        document.getElementById('ajb-petapane-nomenklatur')?.classList.toggle('d-none', sub !== 'nomenklatur');
        const b1 = document.getElementById('ajb-petabtn-bagan');
        const b2 = document.getElementById('ajb-petabtn-nomenklatur');
        if (b1) b1.className = sub === 'bagan' ? 'btn btn-primary fw-bold' : 'btn btn-outline-primary fw-bold';
        if (b2) b2.className = sub === 'nomenklatur' ? 'btn btn-primary fw-bold' : 'btn btn-outline-primary fw-bold';
    }

    function jumpToAnjabDoc(jabatanId, topTab) {
        state.activeAnjabTopTab = topTab;
        state.activeJabatanId = jabatanId;
        switchMainTab('dokumen');
    }

    function renderPetaBagan() {
        const container = document.getElementById('ajb-peta-bagan-content');
        if (!container) return;
        const p = getMergedSchoolProfileSync();
        const kepsek = state.jabatan.find(j => j.kategori === 'Kepala Sekolah') || state.jabatan[0];
        const tendikList = state.jabatan.filter(j => j.kategori === 'Tendik');
        const guruList = state.jabatan.filter(j => j.kategori === 'Guru' && j.subKategori !== 'Guru BK');
        const guruBkList = state.jabatan.filter(j => j.kategori === 'Guru' && j.subKategori === 'Guru BK');

        const kepsekK = kepsek ? Number(kepsek.kebutuhanBulat || 1) : 1;
        const kepsekB = kepsek ? getBezettingByJabatanId(kepsek.id) : 0;
        const s = computeSchoolSummary();

        const petaSubtitle = [p.jptPratama, p.jptMadya].filter(Boolean).join(' • ');
        container.innerHTML = `
            <div class="text-center mb-4">
                <h5 class="fw-bold text-dark text-uppercase text-decoration-underline mb-1">PETA JABATAN ${esc(p.namaSekolah.toUpperCase())} — TAHUN ${state.activeYear}</h5>
                ${petaSubtitle ? `<div class="small fw-semibold text-secondary">${esc(petaSubtitle)}</div>` : ''}
            </div>

            <div class="d-flex flex-column align-items-center">
                <div class="org-box" style="width: 320px;">
                    <div class="bg-dark text-white text-center py-2 fw-bold small text-uppercase">KEPALA SEKOLAH</div>
                    <table class="org-table text-center">
                        <thead><tr><th>KLS</th><th>K</th><th>B</th><th>+/-</th></tr></thead>
                        <tbody><tr class="fw-bold"><td>${kepsek ? kepsek.kelasJabatan : 11}</td><td>${kepsekK}</td><td>${kepsekB}</td><td>${kepsekB - kepsekK}</td></tr></tbody>
                    </table>
                </div>
                <div style="width: 2px; height: 28px; background: #1e293b;"></div>
            </div>

            <div class="row g-4 align-items-start pt-3" style="border-top: 2px solid #1e293b;">
                <div class="col-7">
                    <div class="org-box">
                        <div class="bg-primary text-white py-2 px-3 fw-bold small text-uppercase">KELOMPOK JABATAN FUNGSIONAL GURU</div>
                        <table class="org-table">
                            <thead><tr><th class="text-center" style="width:38px;">NO</th><th>NAMA JABATAN GURU</th><th class="text-center" style="width:52px;">KLS</th><th class="text-center" style="width:48px;">K</th><th class="text-center" style="width:48px;">B</th><th class="text-center" style="width:55px;">+/-</th></tr></thead>
                            <tbody>
                                ${guruList.map((g, i) => {
                                    const k = Number(g.kebutuhanBulat || 0);
                                    const b = getBezettingByJabatanId(g.id);
                                    const diff = b - k;
                                    return `<tr style="cursor:pointer;" onclick="AnjabApp.jumpToAnjabDoc('${esc(g.id)}','Guru')">
                                        <td class="text-center fw-semibold">${i + 1}</td>
                                        <td class="fw-semibold">${esc(formatDisplayJabatanNama(g))}</td>
                                        <td class="text-center">${esc(g.kelasJabatan ?? 8)}</td>
                                        <td class="text-center fw-bold">${k}</td>
                                        <td class="text-center fw-bold">${b}</td>
                                        <td class="text-center fw-bold ${diff < 0 ? 'text-danger' : 'text-success'}">${diff > 0 ? '+' + diff : diff}</td>
                                    </tr>`;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div class="col-5 d-flex flex-column gap-3">
                    <div class="org-box">
                        <div class="bg-success text-white py-2 px-3 fw-bold small text-uppercase">TENAGA KEPENDIDIKAN (KEPALA TU &amp; STAF TU)</div>
                        <table class="org-table">
                            <thead><tr><th class="text-center" style="width:38px;">NO</th><th>JABATAN TENDIK</th><th class="text-center" style="width:52px;">KLS</th><th class="text-center" style="width:48px;">K</th><th class="text-center" style="width:48px;">B</th><th class="text-center" style="width:55px;">+/-</th></tr></thead>
                            <tbody>
                                ${tendikList.map((t, i) => {
                                    const k = Number(t.kebutuhanBulat || 0);
                                    const b = getBezettingByJabatanId(t.id);
                                    const diff = b - k;
                                    return `<tr style="cursor:pointer;${t.subKategori === 'Kepala TU' ? 'background:#ecfdf5;font-weight:700;' : ''}" onclick="AnjabApp.jumpToAnjabDoc('${esc(t.id)}','Tendik')">
                                        <td class="text-center fw-bold">${t.subKategori === 'Kepala TU' ? '*' : i + '.'}</td>
                                        <td class="fw-semibold">
                                            <div>${esc(t.nama)}</div>
                                            ${t.namaAnjab && t.namaAnjab !== t.nama ? `<div style="font-size:10px;color:#64748b;">${esc(t.namaAnjab)}</div>` : ''}
                                        </td>
                                        <td class="text-center">${esc(t.kelasJabatan ?? '-')}</td>
                                        <td class="text-center fw-bold">${k}</td>
                                        <td class="text-center fw-bold">${b}</td>
                                        <td class="text-center fw-bold ${diff < 0 ? 'text-danger' : 'text-success'}">${diff > 0 ? '+' + diff : diff}</td>
                                    </tr>`;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>

                    <div class="org-box">
                        <div class="bg-info text-dark py-2 px-3 fw-bold small text-uppercase">GURU BIMBINGAN &amp; KONSELING (BK)</div>
                        <table class="org-table">
                            <thead><tr><th class="text-center" style="width:38px;">NO</th><th>JABATAN</th><th class="text-center" style="width:52px;">KLS</th><th class="text-center" style="width:48px;">K</th><th class="text-center" style="width:48px;">B</th><th class="text-center" style="width:55px;">+/-</th></tr></thead>
                            <tbody>
                                ${guruBkList.map((g, i) => {
                                    const k = Number(g.kebutuhanBulat || 0);
                                    const b = getBezettingByJabatanId(g.id);
                                    const diff = b - k;
                                    return `<tr style="cursor:pointer;" onclick="AnjabApp.jumpToAnjabDoc('${esc(g.id)}','Guru')">
                                        <td class="text-center">${i + 1}</td>
                                        <td class="fw-semibold">${esc(formatDisplayJabatanNama(g))}</td>
                                        <td class="text-center">${esc(g.kelasJabatan ?? 8)}</td>
                                        <td class="text-center fw-bold">${k}</td>
                                        <td class="text-center fw-bold">${b}</td>
                                        <td class="text-center fw-bold ${diff < 0 ? 'text-danger' : ''}">${diff > 0 ? '+' + diff : diff}</td>
                                    </tr>`;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>

                    <div class="org-box p-3 bg-dark text-white small">
                        <div class="fw-bold text-info text-uppercase mb-2">REKAPITULASI TOTAL FORMASI TAHUN ${state.activeYear}</div>
                        <div class="row g-2 text-center">
                            <div class="col-4"><div class="p-2 rounded bg-secondary bg-opacity-25"><small class="d-block text-white-50">KEBUTUHAN (K)</small><strong class="fs-5 text-info">${s.totalK}</strong></div></div>
                            <div class="col-4"><div class="p-2 rounded bg-secondary bg-opacity-25"><small class="d-block text-white-50">ADA (B)</small><strong class="fs-5 text-success">${s.totalB}</strong></div></div>
                            <div class="col-4"><div class="p-2 rounded bg-secondary bg-opacity-25"><small class="d-block text-white-50">SELISIH (+/-)</small><strong class="fs-5 text-warning">${s.totalSelisih > 0 ? '+' + s.totalSelisih : s.totalSelisih}</strong></div></div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderDaftarNomenklatur() {
        const p = getMergedSchoolProfileSync();
        setText('ajb-nomenklatur-unit-subtitle', `PADA ${[p.jptPratama, p.namaSekolah].filter(Boolean).join(' • ').toUpperCase()} (TAHUN ${state.activeYear})`);
        const tbody = document.getElementById('ajb-tbody-nomenklatur');
        if (!tbody) return;

        let sumK = 0, sumB = 0;
        const activeRows = state.jabatan.filter(j => Number(j.kebutuhanBulat || 0) > 0 || getBezettingByJabatanId(j.id) > 0);
        const rowsHtml = activeRows.map((j, idx) => {
            const k = Number(j.kebutuhanBulat || 0);
            const b = getBezettingByJabatanId(j.id);
            const diff = b - k;
            sumK += k; sumB += b;
            const isStruktural = j.kategori === 'Kepala Sekolah' || j.subKategori === 'Kepala TU';
            return `
                <tr>
                    <td class="text-center fw-bold">${idx + 1}</td>
                    <td class="fw-bold">${isStruktural ? esc(j.namaAnjab || j.nama) : ''}</td>
                    <td class="fw-bold">${isStruktural ? '-' : esc(formatDisplayJabatanNama(j))}</td>
                    <td class="text-center fw-bold">${esc(j.kelasJabatan ?? '-')}</td>
                    <td>${esc(j.kualifikasiPendidikan)}</td>
                    <td style="text-align:justify;">${esc(j.ikhtisar)}</td>
                    <td class="text-center fw-bold text-primary">${k}</td>
                    <td class="text-center fw-bold text-success">${b}</td>
                    <td class="text-center fw-bold ${diff < 0 ? 'text-danger' : ''}">${diff > 0 ? '+' + diff : diff}</td>
                </tr>
            `;
        }).join('');

        tbody.innerHTML = rowsHtml + `
            <tr style="background:#e2e8f0;font-weight:800;">
                <td colspan="6" class="text-center">JUMLAH TOTAL</td>
                <td class="text-center">${sumK}</td>
                <td class="text-center">${sumB}</td>
                <td class="text-center">${sumB - sumK > 0 ? '+' + (sumB - sumK) : (sumB - sumK)}</td>
            </tr>
        `;
    }

    // =========================================================================
    // 7. PRATINJAU IFRAME, UNDUH PDF / WORD, CETAK LANGSUNG & EXPORT EXCEL (.XLSX)
    // =========================================================================
    let currentPreviewDoc = {
        title: '',
        fileName: '',
        html: '',
        wordHtml: '',
        landscape: false
    };

    function buildPrintableAnjabHtml(title, bodyHtml, landscape = false, forWord = false) {
        const paperWidth = landscape ? '297mm' : '210mm';
        const paperMinHeight = landscape ? '210mm' : '297mm';
        const wordXml = forWord
            ? `<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->`
            : '';
        const screenPaperCss = forWord ? '' : `
            @media screen {
                html, body { background: #525659; margin: 0; padding: 18px 12px; }
                .ajb-print-sheet {
                    width: ${paperWidth};
                    min-height: ${paperMinHeight};
                    margin: 0 auto;
                    background: #ffffff;
                    padding: 12mm 14mm;
                    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.35);
                    box-sizing: border-box;
                }
            }
            @media print {
                html, body { background: #ffffff !important; margin: 0 !important; padding: 0 !important; }
                .ajb-print-sheet {
                    width: 100% !important;
                    min-height: auto !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    box-shadow: none !important;
                }
            }
        `;

        return `<!DOCTYPE html>
<html lang="id" ${forWord ? "xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'" : ''}>
<head>
    <meta charset="utf-8" />
    <title>${esc(title)}</title>
    ${wordXml}
    <style>
        @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 12mm; }
        * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 0; font-size: 12px; line-height: 1.5; background: #fff; }
        h2, h5, h6 { margin: 0 0 10px 0; }
        .anjab-sheet h2 { font-size: 15px; font-weight: 800; text-align: center; text-decoration: underline; margin-bottom: 14px; }
        .anjab-table, .org-table, .ajb-nomenklatur-table { width: 100%; border-collapse: collapse; margin: 6px 0 12px 0; }
        .anjab-table th, .anjab-table td, .org-table th, .org-table td, .ajb-nomenklatur-table th, .ajb-nomenklatur-table td {
            border: 1px solid #0f172a; padding: 5px 7px; vertical-align: top; font-size: 11.5px;
        }
        .anjab-table th, .org-table th, .ajb-nomenklatur-table thead th { background: #e2e8f0; font-weight: 700; text-align: center; }
        .row { display: flex; flex-wrap: wrap; margin: 0 -8px; }
        .g-3 > * { padding: 0 8px; }
        .g-4 > * { padding: 0 10px; }
        .g-2 > * { padding: 0 4px; }
        .col-md-6 { width: 50%; padding: 0 8px; }
        .col-7 { width: 58.333%; padding: 0 8px; }
        .col-5 { width: 41.667%; padding: 0 8px; }
        .col-4 { width: 33.333%; padding: 0 4px; }
        .mt-1 { margin-top: 4px; }
        .mb-1 { margin-bottom: 4px; }
        .mb-2 { margin-bottom: 8px; }
        .mb-4 { margin-bottom: 16px; }
        .p-2 { padding: 6px; }
        .p-3 { padding: 10px; }
        .py-2 { padding-top: 6px; padding-bottom: 6px; }
        .px-3 { padding-left: 10px; padding-right: 10px; }
        .pt-3 { padding-top: 10px; }
        .small { font-size: 11px; }
        .fs-5 { font-size: 16px; }
        .d-block { display: block; }
        .rounded { border-radius: 4px; }
        .org-box { border: 2px solid #0f172a; border-radius: 6px; overflow: hidden; margin-bottom: 10px; background: #fff; }
        .text-center { text-align: center; }
        .text-dark { color: #0f172a; }
        .text-secondary { color: #475569; }
        .text-white { color: #ffffff; }
        .text-white-50 { color: #cbd5e1; }
        .text-primary { color: #1d4ed8; }
        .text-success { color: #15803d; }
        .text-danger { color: #b91c1c; }
        .text-info { color: #38bdf8; }
        .text-warning { color: #fbbf24; }
        .fw-bold, .fw-semibold { font-weight: 700; }
        .text-uppercase { text-transform: uppercase; }
        .text-decoration-underline { text-decoration: underline; }
        .bg-dark { background: #0f172a !important; color: #fff !important; }
        .bg-primary { background: #1e3a8a !important; color: #fff !important; }
        .bg-success { background: #065f46 !important; color: #fff !important; }
        .bg-info { background: #bae6fd !important; color: #0f172a !important; }
        .bg-secondary { background: rgba(148, 163, 184, 0.25) !important; }
        .d-flex { display: flex; }
        .flex-column { flex-direction: column; }
        .align-items-center { align-items: center; }
        .align-items-start { align-items: flex-start; }
        .gap-3 { gap: 12px; }
        ${screenPaperCss}
    </style>
</head>
<body>
    <div class="ajb-print-sheet">${bodyHtml}</div>
</body>
</html>`;
    }

    function openAnjabPreviewModal(displayTitle, fileBaseName, bodyHtml, landscape = false, customWordHtml = '') {
        const safeFileName = String(fileBaseName || 'Dokumen_ANJAB_ABK')
            .replace(/[\\/:*?"<>|]+/g, '_')
            .replace(/\s+/g, '_');
        const html = buildPrintableAnjabHtml(safeFileName, bodyHtml, landscape, false);
        const wordHtml = customWordHtml || buildPrintableAnjabHtml(safeFileName, bodyHtml, landscape, true);

        currentPreviewDoc = {
            title: displayTitle,
            fileName: safeFileName,
            html,
            wordHtml,
            landscape
        };

        setText('ajb-preview-title', displayTitle);
        setText('ajb-preview-badge', landscape ? 'A4 Landscape' : 'A4 Portrait');

        const iframe = document.getElementById('ajb-iframe-pratinjau');
        if (iframe) {
            iframe.srcdoc = html;
        }
        showModalById('ajbModalPratinjauCetak');
    }

    function printPreviewIframe() {
        const iframe = document.getElementById('ajb-iframe-pratinjau');
        if (!iframe || !iframe.contentWindow) return;
        try {
            if (iframe.contentDocument && currentPreviewDoc.fileName) {
                iframe.contentDocument.title = currentPreviewDoc.fileName;
            }
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
        } catch (err) {
            const w = window.open('', '_blank');
            if (w && currentPreviewDoc.html) {
                w.document.write(currentPreviewDoc.html);
                w.document.close();
                w.focus();
                w.print();
            }
        }
    }

    async function downloadPreviewPdf() {
        if (!currentPreviewDoc.html) return;

        // Mode Desktop Offline (Electron): langsung ekspor file .PDF asli lewat dialog simpan
        if (window.electronAPI && typeof window.electronAPI.exportHtmlToPdf === 'function') {
            const btn = document.getElementById('ajb-btn-download-pdf');
            if (btn) btn.disabled = true;
            try {
                const res = await window.electronAPI.exportHtmlToPdf({
                    html: currentPreviewDoc.html,
                    fileName: currentPreviewDoc.fileName,
                    landscape: currentPreviewDoc.landscape
                });
                if (res && res.success) {
                    notifyToast(`PDF berhasil disimpan: ${currentPreviewDoc.fileName}.pdf`);
                } else if (res && !res.canceled) {
                    Swal.fire('Gagal Menyimpan PDF', res.message || 'Terjadi kesalahan saat membuat PDF.', 'error');
                }
            } catch (err) {
                Swal.fire('Gagal Menyimpan PDF', err.message || 'Terjadi kesalahan.', 'error');
            } finally {
                if (btn) btn.disabled = false;
            }
            return;
        }

        // Mode Browser Web: arahkan ke Simpan sebagai PDF langsung dari iframe pratinjau
        notifyToast('Pilih tujuan "Simpan sebagai PDF / Save as PDF" pada jendela cetak.', 'info');
        printPreviewIframe();
    }

    async function downloadPreviewWord() {
        if (!currentPreviewDoc.wordHtml && !currentPreviewDoc.html) return;
        let finalWordHtml = currentPreviewDoc.wordHtml || currentPreviewDoc.html;

        // Pastikan logo KOP pada Word sudah berformat Base64 tertanam (MHTML) agar tidak rusak di MS Word
        if (window.AnjabExporter?.enrichProfileWithEmbeddedLogos) {
            try {
                if (currentPreviewDoc.docKind === 'anjab' && currentPreviewDoc.jabatanId) {
                    const j = state.jabatan.find(it => it.id === currentPreviewDoc.jabatanId);
                    if (j) {
                        const ctx = buildAnjabExportContext(j);
                        ctx.profile = await window.AnjabExporter.enrichProfileWithEmbeddedLogos(ctx.profile);
                        finalWordHtml = window.AnjabExporter.buildSingleAnjabWordHtml(j, ctx);
                    }
                } else if (currentPreviewDoc.docKind === 'peta') {
                    const ctx = buildAnjabExportContext();
                    ctx.profile = await window.AnjabExporter.enrichProfileWithEmbeddedLogos(ctx.profile);
                    finalWordHtml = window.AnjabExporter.buildPetaOrNomenklaturWordHtml(Boolean(currentPreviewDoc.isBagan), ctx);
                }
            } catch (err) {
                console.warn('[AnjabApp] Gagal menyematkan logo Word:', err);
            }
        }

        const fname = currentPreviewDoc.fileName || 'DOKUMEN_ANJAB';
        if (window.AnjabExporter?.downloadWordDocumentWithEmbeddedImages) {
            await window.AnjabExporter.downloadWordDocumentWithEmbeddedImages(finalWordHtml, fname);
            return;
        }
        const blob = new Blob(['\ufeff', finalWordHtml], { type: 'application/msword' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fname}.doc`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1200);
    }

    function buildAnjabExportContext(j = null) {
        return {
            profile: getMergedSchoolProfileSync(),
            activeYear: state.activeYear,
            jabatan: state.jabatan,
            pegawai: state.pegawai,
            rombel: state.rombel,
            mapel: state.mapel,
            pemangku: j ? getPegawaiNamesByJabatanId(j.id) : [],
            formatDisplayJabatanNama,
            getBezetting: getBezettingByJabatanId,
            getPemangkuNames: getPegawaiNamesByJabatanId
        };
    }

    function printActiveAnjab() {
        const j = state.jabatan.find(it => it.id === state.activeJabatanId);
        if (!j) return;
        const namaJab = formatDisplayJabatanNama(j);
        const ctx = buildAnjabExportContext(j);
        const customWordHtml = (window.AnjabExporter && typeof window.AnjabExporter.buildSingleAnjabWordHtml === 'function')
            ? window.AnjabExporter.buildSingleAnjabWordHtml(j, ctx)
            : '';
        openAnjabPreviewModal(
            `Pratinjau Dokumen ANJAB & ABK — ${namaJab} (${state.activeYear})`,
            `ANJAB_${namaJab}_TAHUN_${state.activeYear}`,
            `<div class="anjab-sheet">${buildAnjabSheetHtml(j)}</div>`,
            false,
            customWordHtml
        );
        currentPreviewDoc.docKind = 'anjab';
        currentPreviewDoc.jabatanId = j.id;
    }

    function printPetaOrNomenklatur() {
        const isBagan = state.activePetaSubTab === 'bagan';
        const html = isBagan
            ? (document.getElementById('ajb-peta-bagan-content')?.innerHTML || '')
            : (document.getElementById('ajb-petapane-nomenklatur')?.innerHTML || '');
        const label = isBagan ? 'Bagan Peta Jabatan' : 'Daftar Nomenklatur Jabatan';
        const ctx = buildAnjabExportContext();
        const customWordHtml = (window.AnjabExporter && typeof window.AnjabExporter.buildPetaOrNomenklaturWordHtml === 'function')
            ? window.AnjabExporter.buildPetaOrNomenklaturWordHtml(isBagan, ctx)
            : '';
        openAnjabPreviewModal(
            `Pratinjau ${label} — Tahun ${state.activeYear}`,
            `${isBagan ? 'PETA_JABATAN' : 'DAFTAR_NOMENKLATUR'}_TAHUN_${state.activeYear}`,
            `<div>${html}</div>`,
            true,
            customWordHtml
        );
        currentPreviewDoc.docKind = 'peta';
        currentPreviewDoc.isBagan = isBagan;
    }

    async function exportSingleAnjabExcel() {
        const j = state.jabatan.find(it => it.id === state.activeJabatanId);
        if (!j) return;
        const cleanName = formatDisplayJabatanNama(j);
        const fileName = `ANJAB_${cleanName.replace(/[\\/:*?"<>|\s]+/g, '_')}_TAHUN_${state.activeYear}.xlsx`;

        if (typeof window.ExcelJS === 'undefined' || !window.AnjabExporter?.createSingleAnjabWorkbook) {
            return Swal.fire('Pustaka ExcelJS Belum Siap', 'Silakan muat ulang halaman (Ctrl+F5) agar modul ExcelJS aktif.', 'warning');
        }
        try {
            const wb = await window.AnjabExporter.createSingleAnjabWorkbook(j, buildAnjabExportContext(j));
            await window.AnjabExporter.downloadExcelWorkbook(wb, fileName);
            notifyToast(`Excel ANJAB A4 (16 Poin) diunduh: ${fileName}`);
        } catch (err) {
            console.error('[AnjabApp] Gagal ekspor ExcelJS ANJAB:', err);
            Swal.fire('Gagal Ekspor Excel', err.message || 'Terjadi kesalahan saat membuat file Excel.', 'error');
        }
    }

    async function exportPetaExcel() {
        const p = getMergedSchoolProfileSync();
        const safeCode = (p.kodeSekolah || p.namaSekolah || 'SEKOLAH').replace(/[\\/:*?"<>|\s]+/g, '_');
        const fileName = `PETA_JABATAN_NOMENKLATUR_${safeCode}_TAHUN_${state.activeYear}.xlsx`;

        if (typeof window.ExcelJS === 'undefined' || !window.AnjabExporter?.createPetaAndNomenklaturWorkbook) {
            return Swal.fire('Pustaka ExcelJS Belum Siap', 'Silakan muat ulang halaman (Ctrl+F5) agar modul ExcelJS aktif.', 'warning');
        }
        try {
            const wb = await window.AnjabExporter.createPetaAndNomenklaturWorkbook(buildAnjabExportContext());
            await window.AnjabExporter.downloadExcelWorkbook(wb, fileName);
            notifyToast('Excel Bagan Peta Jabatan & Daftar Nomenklatur (A4 Landscape) berhasil diunduh!');
        } catch (err) {
            console.error('[AnjabApp] Gagal ekspor ExcelJS Peta:', err);
            Swal.fire('Gagal Ekspor Excel', err.message || 'Terjadi kesalahan saat membuat file Excel.', 'error');
        }
    }

    async function exportPegawaiExcel() {
        const p = getMergedSchoolProfileSync();
        const safeCode = (p.kodeSekolah || p.namaSekolah || 'SEKOLAH').replace(/[\\/:*?"<>|\s]+/g, '_');
        const fileName = `REKAP_PEGAWAI_ANJAB_${safeCode}_TAHUN_${state.activeYear}.xlsx`;

        if (typeof window.ExcelJS === 'undefined' || !window.AnjabExporter?.createPegawaiAnjabWorkbook) {
            return Swal.fire('Pustaka ExcelJS Belum Siap', 'Silakan muat ulang halaman (Ctrl+F5) agar modul ExcelJS aktif.', 'warning');
        }
        try {
            const wb = await window.AnjabExporter.createPegawaiAnjabWorkbook(buildAnjabExportContext());
            await window.AnjabExporter.downloadExcelWorkbook(wb, fileName);
            notifyToast('Excel Rekap Pegawai AnJab (A4 Landscape) berhasil diunduh!');
        } catch (err) {
            console.error('[AnjabApp] Gagal ekspor ExcelJS Pegawai:', err);
            Swal.fire('Gagal Ekspor Excel', err.message || 'Terjadi kesalahan saat membuat file Excel.', 'error');
        }
    }

    async function exportKurikulumExcel() {
        const p = getMergedSchoolProfileSync();
        const safeCode = (p.kodeSekolah || p.namaSekolah || 'SEKOLAH').replace(/[\\/:*?"<>|\s]+/g, '_');
        const fileName = `MATRIKS_KEBUTUHAN_${safeCode}_TAHUN_${state.activeYear}.xlsx`;

        if (typeof window.ExcelJS === 'undefined' || !window.AnjabExporter?.createKurikulumWorkbook) {
            return Swal.fire('Pustaka ExcelJS Belum Siap', 'Silakan muat ulang halaman (Ctrl+F5) agar modul ExcelJS aktif.', 'warning');
        }
        try {
            const wb = await window.AnjabExporter.createKurikulumWorkbook(buildAnjabExportContext());
            await window.AnjabExporter.downloadExcelWorkbook(wb, fileName);
            notifyToast('Excel Matriks Kebutuhan Guru (A4 Landscape) berhasil diunduh!');
        } catch (err) {
            console.error('[AnjabApp] Gagal ekspor ExcelJS Kurikulum:', err);
            Swal.fire('Gagal Ekspor Excel', err.message || 'Terjadi kesalahan saat membuat file Excel.', 'error');
        }
    }

    // Ekspos API Publik AnjabApp
    window.AnjabApp = {
        onEnterMenu,
        onSimpeelSettingsUpdated,
        onSimpeelPegawaiUpdated,
        openEditInSimpeelPegawai,
        refreshActiveView,
        openCreateYearModal,
        onYearInputChanged,
        handleCreateYearRoom,
        enterYearRoom,
        exitToYearPortal,
        confirmDeleteYearRoom,
        setAsMainYear,
        openRoomSpreadsheet,
        openActiveShardSpreadsheet,
        syncPegawaiFromSimpeel,
        switchMainTab,
        switchMasterSubTab,
        switchMatriksSubTab,
        switchAnjabTopTab,
        switchPetaSubTab,
        selectActiveJabatan,
        jumpToAnjabDoc,
        changePageSize,
        goToPage,
        renderPegawaiTable,
        openPenugasanPegawaiModal,
        onChangePegawaiKategori,
        onChangePegawaiTugasTambahan,
        syncCustomTugasTambahanText,
        recalcPegawaiTotalJpLive,
        handleSavePenugasanPegawai,
        deletePegawaiFromYear,
        renderJabatanTable,
        openJabatanModal,
        onChangeJabatanKategori,
        onChangeJabatanSubKategori,
        onPickGuruMapelOrJenjang,
        onSelectPresetSkRegulasi,
        onSelectPresetJabatanTugas,
        handleSaveJabatan,
        deleteJabatan,
        openRombelModal,
        handleSaveRombel,
        deleteRombel,
        openMapelModal,
        handleSaveMapel,
        deleteMapel,
        updateMapelAlokasiJp,
        updateMapelTugasTambahan,
        saveRegulasiAndUnitConfig,
        openAnjabEditorFor,
        openEditAnjabModal,
        updateModalTugasField,
        addModalTugasRow,
        removeModalTugasRow,
        handleSaveEditAnjab,
        printActiveAnjab,
        printPetaOrNomenklatur,
        printPreviewIframe,
        downloadPreviewPdf,
        downloadPreviewWord,
        exportSingleAnjabExcel,
        exportPetaExcel,
        exportPegawaiExcel,
        exportKurikulumExcel
    };
})();
