/**
 * ============================================================================
 * KATALOG REGULASI ASN & DATA STANDAR AWAL — MODUL ANJAB & ABK SIMPEEL
 * ============================================================================
 * Berisi katalog nomenklatur jabatan ASN (Kepmenpan-RB No. 11 Tahun 2024,
 * JF Guru, & JF Tendik), ekuivalensi tugas tambahan Dapodik (Kepmendikbudristek
 * No. 495/M/2024), serta data awal Rombel, Mapel, dan 24 Jabatan Sekolah (16 Poin ANJAB).
 * ============================================================================
 */

(function () {
    const IKHTISAR_GURU_DEFAULT =
        'Mengajar, mendidik, membuat perencanaan pengajaran, melaksanakan pengajaran, melakukan penilaian, melaksanakan kegiatan remedial dan pengayaan, membuat administrasi berhubungan dengan kegiatan perencanaan, pelaksanaan, penilaian, remedial, dan pengayaan untuk peserta didik, serta mengerjakan tugas lain yang diberikan atasan dan melakukan pengembangan profesi, sesuai bunyi tujuan pendidikan nasional.';

    function buildTugasGuru(w1, w2, w3, b4, w4, w5, w6, jamEfektifStd = 1250) {
        const std = Math.max(1, Number(jamEfektifStd || 1250));
        const list = [
            { no: 1, uraian: 'Merencanakan pembelajaran/ program pengajaran (berpedoman kepada kurikulum yang berlaku sebagai pedoman pelaksanaan)', hasilKerja: 'Dokumen', bebanKerja: 10, waktuPenyelesaian: w1 },
            { no: 2, uraian: 'Mengajar Peserta Didik sesuai jadwal dan alokasi Jam Tatap Muka (JTM) kurikulum', hasilKerja: 'Kegiatan', bebanKerja: 10, waktuPenyelesaian: w2 },
            { no: 3, uraian: 'Menilai Peserta Didik (evaluasi hasil belajar, remedial, dan pengayaan)', hasilKerja: 'Kegiatan', bebanKerja: 10, waktuPenyelesaian: w3 },
            { no: 4, uraian: 'Pengembangan Profesi Guru (MGMP, diklat, publikasi ilmiah/karya inovatif)', hasilKerja: 'Kegiatan', bebanKerja: b4, waktuPenyelesaian: w4 },
            { no: 5, uraian: 'Mengadministrasikan Kegiatan Pembelajaran', hasilKerja: 'Dokumen', bebanKerja: 10, waktuPenyelesaian: w5 },
            { no: 6, uraian: 'Melaksanakan tugas-tugas lainnya yang diberikan atasan (Kepala Sekolah dan Dinas Pendidikan) sesuai Tupoksi guru sebagai pengajar, wali kelas, guru piket, dan pembina.', hasilKerja: 'Kegiatan', bebanKerja: 10, waktuPenyelesaian: w6 }
        ];
        return list.map(t => ({
            ...t,
            waktuEfektif: Number(t.bebanKerja) * Number(t.waktuPenyelesaian),
            kebutuhanPegawai: Number(((Number(t.bebanKerja) * Number(t.waktuPenyelesaian)) / std).toFixed(4))
        }));
    }

    function buildAnjabDetailGuru() {
        return {
            diklat: ['Diklat Kompetensi Guru', 'Diklat Implementasi Kurikulum & Pembelajaran'],
            pengalaman: '-',
            bahanKerja: [
                { bahan: 'Kurikulum yang berlaku', penggunaan: 'Pedoman penyusunan rencana, pelaksanaan, dan evaluasi pembelajaran' },
                { bahan: 'Materi / Bahan ajar', penggunaan: 'Bahan ajar untuk mencapai tujuan pembelajaran' },
                { bahan: 'Capaian Pembelajaran / SKL', penggunaan: 'Menyusun Silabus dan RPP / Modul Ajar' },
                { bahan: 'Buku pegangan guru dan siswa', penggunaan: 'Pedoman pelaksanaan pembelajaran' },
                { bahan: 'Kalender pendidikan & Rencana kerja sekolah', penggunaan: 'Menghitung minggu efektif dan rencana kegiatan' }
            ],
            perangkatKerja: [
                { perangkat: 'UU Nomor 14 Tahun 2005 tentang Guru dan Dosen', penggunaan: 'Pedoman pelaksanaan tugas guru' },
                { perangkat: 'UU Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional', penggunaan: 'Aturan pelaksanaan pendidikan' },
                { perangkat: 'Regulasi Beban Kerja Guru (Min. 24 JP/Minggu)', penggunaan: 'Pedoman pemenuhan beban kerja mengajar' },
                { perangkat: 'SK Pembagian Tugas Kepala Sekolah & Sarpras Pembelajaran', penggunaan: 'Dasar penugasan dan alat bantu mengajar' }
            ],
            tanggungJawab: [
                'Keberhasilan pelaksanaan tugas pembelajaran dan pembimbingan peserta didik.',
                'Penggunaan Alat Tulis Kantor dan Alat Perlengkapan Kantor secara efektif dan efisien.'
            ],
            wewenang: ['Memberikan penilaian hasil belajar peserta didik dan memberi saran kepada atasan.'],
            korelasiJabatan: [
                { jabatan: 'Kepala Dinas Pendidikan', instansi: 'Dinas Pendidikan', dalamHal: 'Pembinaan dan arahan' },
                { jabatan: 'Kepala Sekolah', instansi: 'Satuan Pendidikan', dalamHal: 'Konsultasi, pelaporan, dan arahan' },
                { jabatan: 'Wakil Kepala Sekolah & Kepala TU', instansi: 'Satuan Pendidikan', dalamHal: 'Koordinasi pelaksanaan tugas' },
                { jabatan: 'Anggota MGMP', instansi: 'Kabupaten / Provinsi', dalamHal: 'Kerjasama pengembangan profesi' }
            ],
            lingkunganKerja: [
                { aspek: 'Tempat kerja', faktor: 'Di dalam dan di luar ruangan' },
                { aspek: 'Suhu', faktor: 'Sejuk' },
                { aspek: 'Udara', faktor: 'Cukup' },
                { aspek: 'Keadaan Ruangan', faktor: 'Cukup' },
                { aspek: 'Letak', faktor: 'Cukup' },
                { aspek: 'Penerangan', faktor: 'Cukup' },
                { aspek: 'Suara', faktor: 'Cukup Tenang' },
                { aspek: 'Keadaan tempat kerja', faktor: 'Cukup' },
                { aspek: 'Getaran', faktor: 'Cukup Tenang' }
            ],
            resikoBahaya: [
                { fisikMental: 'Kejenuhan / Kelelahan Fisik', penyebab: 'Aktivitas mengajar tatap muka dan rutinitas administrasi' }
            ],
            syaratLain: {
                keterampilan: 'Memiliki penilaian kinerja yang baik dan kemampuan komunikasi pedagogik.',
                bakat: 'G (Intelegensi), V (Bakat Verbal), Q (Ketelitian)',
                temperamen: 'D (Directing), P (Dealing with People)',
                minat: '1b (Komunikasi data/ilmu), 3a (Kegiatan rutin, konkrit, dan teratur)',
                upayaFisik: 'Berdiri, berbicara, berjalan, dan duduk saat melaksanakan pembelajaran.',
                kondisiFisik: 'Laki-laki/Perempuan | Sehat Jasmani dan Rohani',
                fungsiPekerjaan: 'D2, O2, B3'
            },
            prestasiKerja: 'Baik, Sangat Baik.'
        };
    }

    const KATALOG_JABATAN_ASN = {
        subJenisByKategori: {
            'Kepala Sekolah': [
                { value: 'Kepala Sekolah', label: 'Kepala Satuan Pendidikan' }
            ],
            'Guru': [
                { value: 'Mapel Umum', label: 'Guru Mata Pelajaran Umum / Wajib' },
                { value: 'Mapel IPA', label: 'Guru Mata Pelajaran Rumpun MIPA' },
                { value: 'Mapel IPS', label: 'Guru Mata Pelajaran Rumpun IPS' },
                { value: 'Kejuruan SMK', label: 'Guru Kejuruan / Produktif SMK' },
                { value: 'Muatan Lokal', label: 'Guru Muatan Lokal' },
                { value: 'Guru BK', label: 'Guru Bimbingan dan Konseling (BK)' }
            ],
            'Tendik': [
                { value: 'Kepala TU', label: 'Kepala Sub Bagian Tata Usaha (Pengawas)' },
                { value: 'Staf TU', label: 'Staf Tata Usaha (Jabatan Pelaksana - Kepmenpan 11/2024)' },
                { value: 'Fungsional Tendik', label: 'Jabatan Fungsional Tendik (Arsiparis, Pustakawan, PLP, dll.)' }
            ]
        },

        jenjangGuru: [
            { suffix: 'Ahli Pertama', kelas: 8, label: 'Ahli Pertama (Kelas 8 / Gol. III/a - III/b / PPPK IX)' },
            { suffix: 'Ahli Muda', kelas: 9, label: 'Ahli Muda (Kelas 9 / Gol. III/c - III/d)' },
            { suffix: 'Ahli Madya', kelas: 11, label: 'Ahli Madya (Kelas 11 / Gol. IV/a - IV/c)' },
            { suffix: 'Ahli Utama', kelas: 13, label: 'Ahli Utama (Kelas 13 / Gol. IV/d - IV/e)' },
            { suffix: '', kelas: 9, label: 'Umum Tanpa Jenjang (Guru Mata Pelajaran)' }
        ],

        skKepsek: [
            { namaSk: 'Kepala Sekolah', kelas: 11, pendidikan: 'S-1 / D-IV Kependidikan + Sertifikat Pendidik & Sertifikat Kepala Sekolah' },
            { namaSk: 'Guru Ahli Madya (Kepala Sekolah)', kelas: 11, pendidikan: 'S-1 / D-IV Kependidikan + Sertifikat Pendidik & Kepala Sekolah' },
            { namaSk: 'Guru Ahli Muda (Kepala Sekolah)', kelas: 9, pendidikan: 'S-1 / D-IV Kependidikan + Sertifikat Pendidik & Kepala Sekolah' }
        ],

        skTendikBySub: {
            'Kepala TU': [
                {
                    namaSk: 'Kepala Sub Bagian Tata Usaha',
                    kelas: 9,
                    pendidikan: 'S-1 / D-IV / D-III di bidang Manajemen / Administrasi / relevan',
                    ikhtisar: 'Memimpin dan melaksanakan kegiatan pelayanan ketatausahaan, kesiswaan, sarana dan prasarana pendidikan, kepegawaian, dan keuangan sesuai peraturan perundang-undangan.'
                },
                {
                    namaSk: 'Kepala Urusan Tata Usaha',
                    kelas: 8,
                    pendidikan: 'S-1 / D-III Administrasi / Manajemen Perkantoran',
                    ikhtisar: 'Mengoordinasikan pelaksanaan urusan ketatausahaan, persuratan, kepegawaian, keuangan, dan rumah tangga sekolah.'
                }
            ],
            'Staf TU': [
                {
                    namaSk: 'Penata Layanan Operasional',
                    kelas: 7,
                    pendidikan: 'S-1 / D-IV semua jurusan yang relevan dengan tugas jabatan',
                    ikhtisar: 'Melaksanakan kegiatan tata kelola, penataan, dan pelayanan teknis operasional administrasi pada satuan pendidikan.'
                },
                {
                    namaSk: 'Pengelola Layanan Operasional',
                    kelas: 6,
                    pendidikan: 'Diploma III (D-III) di bidang yang relevan dengan tugas jabatan',
                    ikhtisar: 'Melaksanakan kegiatan pengelolaan layanan teknis operasional dan administrasi pendukung satuan pendidikan.'
                },
                {
                    namaSk: 'Pengolah Data dan Informasi',
                    kelas: 6,
                    pendidikan: 'Diploma III (D-III) / Strata I (S-1) di bidang yang relevan dengan tugas jabatan',
                    ikhtisar: 'Melaksanakan pengelolaan, verifikasi, dan penyusunan terhadap data, dan laporan di lingkungan Instansi Pemerintah.'
                },
                {
                    namaSk: 'Penelaah Teknis Kebijakan',
                    kelas: 7,
                    pendidikan: 'S-1 / D-IV di bidang Manajemen / Administrasi / Pendidikan / relevan',
                    ikhtisar: 'Melaksanakan pengumpulan bahan, pengkajian, dan penelaahan teknis kebijakan operasional di lingkungan satuan pendidikan.'
                },
                {
                    namaSk: 'Operator Layanan Operasional',
                    kelas: 5,
                    pendidikan: 'SLTA / SMA / SMK sederajat di bidang yang relevan',
                    ikhtisar: 'Melaksanakan kegiatan pengoperasian peralatan, layanan teknis harian, dan dukungan operasional perkantoran sekolah.'
                },
                {
                    namaSk: 'Pengadministrasi Perkantoran',
                    kelas: 5,
                    pendidikan: 'SLTA / SMA / SMK sederajat di bidang yang relevan dengan tugas jabatan',
                    ikhtisar: 'Melaksanakan kegiatan dukungan administrasi perkantoran, pemerintahan, dan pelayanan publik (customer service).'
                },
                {
                    namaSk: 'Pengelola Umum Operasional',
                    kelas: 3,
                    pendidikan: 'SD / SLTP / SMP sederajat',
                    ikhtisar: 'Melaksanakan kegiatan pelayanan umum, kerumahtanggaan, kebersihan, dan ketertiban lingkungan kerja sekolah.'
                }
            ],
            'Fungsional Tendik': [
                {
                    namaSk: 'Arsiparis Ahli Pertama',
                    kelas: 8,
                    pendidikan: 'S-1 / D-IV Kearsipan / Administrasi Publik / bidang relevan',
                    ikhtisar: 'Melaksanakan kegiatan pengelolaan arsip dinamis, arsip statis, dan pembinaan kearsipan di lingkungan satuan pendidikan.'
                },
                {
                    namaSk: 'Arsiparis Terampil',
                    kelas: 6,
                    pendidikan: 'Diploma III (D-III) Kearsipan / Administrasi Perkantoran',
                    ikhtisar: 'Melaksanakan kegiatan pemberkasan, penataan, penyimpanan, dan pemeliharaan arsip satuan pendidikan.'
                },
                {
                    namaSk: 'Pustakawan Ahli Pertama',
                    kelas: 8,
                    pendidikan: 'S-1 / D-IV Ilmu Perpustakaan dan Informasi',
                    ikhtisar: 'Melaksanakan pengelolaan perpustakaan sekolah, pengembangan koleksi literasi, dan pelayanan pemustaka.'
                },
                {
                    namaSk: 'Pustakawan Terampil',
                    kelas: 6,
                    pendidikan: 'Diploma III (D-III) Ilmu Perpustakaan',
                    ikhtisar: 'Melaksanakan pengatalogan, sirkulasi bahan pustaka, dan perawatan koleksi perpustakaan sekolah.'
                },
                {
                    namaSk: 'Pranata Laboratorium Pendidikan Ahli Pertama',
                    kelas: 8,
                    pendidikan: 'S-1 / D-IV Bidang Sains (MIPA) / Teknik / Komputer sesuai laboratorium',
                    ikhtisar: 'Melaksanakan pengelolaan, perancangan kegiatan praktikum, kalibrasi, dan pemeliharaan peralatan laboratorium pendidikan.'
                },
                {
                    namaSk: 'Pranata Laboratorium Pendidikan Terampil',
                    kelas: 6,
                    pendidikan: 'Diploma III (D-III) Bidang IPA / Teknik / Komputer',
                    ikhtisar: 'Melaksanakan penyiapan bahan, pengoperasian alat praktikum, dan pemeliharaan laboratorium/bengkel sekolah.'
                },
                {
                    namaSk: 'Pranata Komputer Ahli Pertama',
                    kelas: 8,
                    pendidikan: 'S-1 / D-IV Teknik Informatika / Sistem Informasi / Ilmu Komputer',
                    ikhtisar: 'Melaksanakan pengelolaan infrastruktur teknologi informasi, jaringan, dan sistem informasi sekolah.'
                },
                {
                    namaSk: 'Pranata Komputer Terampil',
                    kelas: 6,
                    pendidikan: 'Diploma III (D-III) Teknik Komputer / Manajemen Informatika',
                    ikhtisar: 'Melaksanakan dukungan teknis operasional perangkat komputer, jaringan internet, dan basis data sekolah.'
                },
                {
                    namaSk: 'Pengembang Teknologi Pembelajaran Ahli Pertama',
                    kelas: 8,
                    pendidikan: 'S-1 / D-IV Teknologi Pendidikan',
                    ikhtisar: 'Melaksanakan analisis, perancangan, dan pengembangan media serta teknologi pembelajaran di sekolah.'
                }
            ]
        },

        tugasTendikOptions: [
            'Kepala Tata Usaha Sekolah',
            'Staf Administrasi Kepegawaian',
            'Staf Administrasi Keuangan / Bendahara BOS',
            'Staf Administrasi Persuratan dan Arsip',
            'Staf Administrasi Kesiswaan',
            'Staf Administrasi Sarana dan Prasarana (Inventaris/BMN)',
            'Staf Administrasi Kurikulum dan Evaluasi',
            'Operator Dapodik dan Pengolah Data Sekolah',
            'Pengelola Perpustakaan Sekolah',
            'Teknisi / Laboran Laboratorium IPA',
            'Teknisi Laboratorium Komputer / Bengkel Praktik',
            'Staf Layanan Hubungan Masyarakat (Humas)',
            'Petugas Keamanan Sekolah (Satpam)',
            'Petugas Kebersihan & Pramubakti Sekolah'
        ]
    };

    const KATALOG_KEPEGAWAIAN_DAPODIK = {
        tugasTambahanUtama: [
            { nama: '-', label: 'Tidak Ada Tugas Tambahan (0 JP)', jp: 0 },
            { nama: 'Kepala Satuan Pendidikan', label: 'Kepala Satuan Pendidikan / Kepala Sekolah (24 JP)', jp: 24 },
            { nama: 'Wakil Kepala Sekolah Bidang Kurikulum', label: 'Wakil Kepala Sekolah Bidang Kurikulum (12 JP)', jp: 12 },
            { nama: 'Wakil Kepala Sekolah Bidang Kesiswaan', label: 'Wakil Kepala Sekolah Bidang Kesiswaan (12 JP)', jp: 12 },
            { nama: 'Wakil Kepala Sekolah Bidang Sarana dan Prasarana', label: 'Wakil Kepala Sekolah Bidang Sarana & Prasarana (12 JP)', jp: 12 },
            { nama: 'Wakil Kepala Sekolah Bidang Humas / Hubin', label: 'Wakil Kepala Sekolah Bidang Humas / Hubin (12 JP)', jp: 12 },
            { nama: 'Ketua Program Keahlian (Kaprogli SMK)', label: 'Ketua Program Keahlian / Kaprogli SMK (12 JP)', jp: 12 },
            { nama: 'Kepala Perpustakaan Sekolah', label: 'Kepala Perpustakaan Sekolah (12 JP)', jp: 12 },
            { nama: 'Kepala Laboratorium IPA', label: 'Kepala Laboratorium IPA — Fisika/Kimia/Biologi (12 JP)', jp: 12 },
            { nama: 'Kepala Laboratorium Komputer / Bahasa', label: 'Kepala Laboratorium Komputer / Bahasa (12 JP)', jp: 12 },
            { nama: 'Kepala Bengkel / Unit Produksi SMK', label: 'Kepala Bengkel / Workshop / Unit Produksi SMK (12 JP)', jp: 12 },
            { nama: 'Pembimbing Khusus Inklusif (GPK)', label: 'Guru Pembimbing Khusus Pendidikan Inklusif (6 JP)', jp: 6 },
            { nama: 'Wali Kelas', label: 'Wali Kelas (2 JP)', jp: 2 },
            { nama: 'Pembina OSIS', label: 'Pembina OSIS (2 JP)', jp: 2 },
            { nama: 'Pembina Ekstrakurikuler', label: 'Pembina Ekstrakurikuler — Pramuka/PMR/Paskibra/KIR/Olahraga/Seni (2 JP)', jp: 2 },
            { nama: 'Koordinator P5 (1 Rombel)', label: 'Koordinator Projek P5 — Mengampu 1 Rombel (2 JP)', jp: 2 },
            { nama: 'Koordinator P5 (2 Rombel)', label: 'Koordinator Projek P5 — Mengampu 2 Rombel (4 JP)', jp: 4 },
            { nama: 'Koordinator P5 (3 Rombel)', label: 'Koordinator Projek P5 — Mengampu 3 Rombel (6 JP)', jp: 6 },
            { nama: 'Koordinator PKB / PKG', label: 'Koordinator Pengembangan Keprofesian Berkelanjutan / PKG (2 JP)', jp: 2 },
            { nama: 'Koordinator Bursa Kerja Khusus (BKK)', label: 'Koordinator Bursa Kerja Khusus / BKK SMK (2 JP)', jp: 2 },
            { nama: 'Koordinator LSP-P1 SMK', label: 'Koordinator Lembaga Sertifikasi Profesi / LSP-P1 (2 JP)', jp: 2 },
            { nama: 'Tim Pencegahan & Penanganan Kekerasan (TPPK)', label: 'Tim Pencegahan dan Penanganan Kekerasan / TPPK (2 JP)', jp: 2 },
            { nama: 'Guru Piket', label: 'Guru Piket (1 JP)', jp: 1 },
            { nama: 'Kepala Sub Bagian Tata Usaha', label: 'Kepala Sub Bagian Tata Usaha — Struktural Tendik (0 JP)', jp: 0 },
            { nama: 'Bendahara BOS / Pengelola Keuangan', label: 'Bendahara Dana BOS / Pengelola Keuangan (0 JP)', jp: 0 },
            { nama: 'Operator Dapodik Sekolah', label: 'Operator Dapodik Satuan Pendidikan (0 JP)', jp: 0 }
        ],

        tugasTambahanKedua: [
            { nama: '', label: 'Tidak Ada Tugas Tambahan Kedua (0 JP)', jp: 0 },
            { nama: 'Wali Kelas', label: '+ Merangkap Wali Kelas (2 JP)', jp: 2 },
            { nama: 'Pembina OSIS', label: '+ Merangkap Pembina OSIS (2 JP)', jp: 2 },
            { nama: 'Pembina Ekstrakurikuler', label: '+ Merangkap Pembina Ekstrakurikuler (2 JP)', jp: 2 },
            { nama: 'Koordinator P5 (1 Rombel)', label: '+ Merangkap Koordinator P5 — 1 Rombel (2 JP)', jp: 2 },
            { nama: 'Koordinator P5 (2 Rombel)', label: '+ Merangkap Koordinator P5 — 2 Rombel (4 JP)', jp: 4 },
            { nama: 'Koordinator P5 (3 Rombel)', label: '+ Merangkap Koordinator P5 — 3 Rombel (6 JP)', jp: 6 },
            { nama: 'Koordinator PKB / PKG', label: '+ Merangkap Koordinator PKB / PKG (2 JP)', jp: 2 },
            { nama: 'Koordinator BKK SMK', label: '+ Merangkap Koordinator BKK SMK (2 JP)', jp: 2 },
            { nama: 'Anggota TPPK', label: '+ Merangkap Anggota TPPK (2 JP)', jp: 2 },
            { nama: 'Guru Piket', label: '+ Merangkap Guru Piket (1 JP)', jp: 1 }
        ]
    };

    function createDefaultRombel() {
        return [
            { id: 'RMB-X', kodeKelas: 'KLS-X', namaKelas: 'Kelas X', tingkat: 'X', programJurusan: 'Umum / Fase E', jumlahRombel: 3, jumlahSiswa: 96, keterangan: 'Tingkat Kelas X' },
            { id: 'RMB-XI', kodeKelas: 'KLS-XI', namaKelas: 'Kelas XI', tingkat: 'XI', programJurusan: 'Fase F (Peminatan/Pilihan)', jumlahRombel: 3, jumlahSiswa: 95, keterangan: 'Tingkat Kelas XI' },
            { id: 'RMB-XII', kodeKelas: 'KLS-XII', namaKelas: 'Kelas XII', tingkat: 'XII', programJurusan: 'Fase F (Peminatan/Pilihan)', jumlahRombel: 3, jumlahSiswa: 94, keterangan: 'Tingkat Kelas XII' }
        ];
    }

    function createDefaultJabatan(kodeSekolah = 'Sekolah', namaSekolah = 'Satuan Pendidikan', namaDinas = '') {
        const kd = kodeSekolah || 'Sekolah';
        const dinasLabel = String(namaDinas || '').trim();
        const sekLabel = String(namaSekolah || '').trim() || 'Satuan Pendidikan';
        return [
            {
                id: 'JAB-KEPSEK',
                kode: kd,
                noUrut: 1,
                kategori: 'Kepala Sekolah',
                subKategori: 'Kepala Sekolah',
                mapelId: '',
                nama: 'Kepala Sekolah',
                namaAnjab: 'Kepala Satuan Pendidikan',
                atasanLangsung: dinasLabel ? `Kepala ${dinasLabel}` : 'Pimpinan Instansi',
                kelasJabatan: 11,
                kualifikasiPendidikan: 'S-1 / D-IV Kependidikan (Diutamakan S-2) + Sertifikat Pendidik & Sertifikat Kepala Sekolah',
                ikhtisar: 'Memimpin dan mengelola satuan pendidikan melalui pelaksanaan tugas manajerial, pengembangan kewirausahaan, dan supervisi kepada guru dan tenaga kependidikan sesuai standar nasional pendidikan.',
                kebutuhanAbk: 1.24,
                kebutuhanBulat: 1,
                totalWaktuEfektif: 1550,
                tugasPokok: [
                    { no: 1, uraian: 'Merencanakan program sekolah (RKJM, RKT, dan RKAS) berdasarkan rapor pendidikan', hasilKerja: 'Dokumen', bebanKerja: 4, waktuPenyelesaian: 45, waktuEfektif: 180, kebutuhanPegawai: 0.144 },
                    { no: 2, uraian: 'Melaksanakan pengelolaan standar nasional pendidikan (kurikulum, GTK, sarpras, pembiayaan)', hasilKerja: 'Kegiatan', bebanKerja: 24, waktuPenyelesaian: 25, waktuEfektif: 600, kebutuhanPegawai: 0.48 },
                    { no: 3, uraian: 'Melaksanakan pengawasan, evaluasi, dan pelaporan penyelenggaraan satuan pendidikan', hasilKerja: 'Laporan', bebanKerja: 12, waktuPenyelesaian: 15, waktuEfektif: 180, kebutuhanPegawai: 0.144 },
                    { no: 4, uraian: 'Melaksanakan pengembangan kewirausahaan dan kemitraan satuan pendidikan', hasilKerja: 'Kegiatan', bebanKerja: 10, waktuPenyelesaian: 20, waktuEfektif: 200, kebutuhanPegawai: 0.16 },
                    { no: 5, uraian: 'Melaksanakan supervisi akademik terhadap guru dan supervisi tenaga kependidikan', hasilKerja: 'Laporan', bebanKerja: 24, waktuPenyelesaian: 10, waktuEfektif: 240, kebutuhanPegawai: 0.192 },
                    { no: 6, uraian: 'Melaksanakan kepemimpinan pembelajaran dan tugas kedinasan lainnya', hasilKerja: 'Kegiatan', bebanKerja: 15, waktuPenyelesaian: 10, waktuEfektif: 150, kebutuhanPegawai: 0.12 }
                ],
                anjab: {
                    ...buildAnjabDetailGuru(),
                    diklat: ['Diklat Calon Kepala Sekolah / Guru Penggerak', 'Diklat Manajerial Satuan Pendidikan'],
                    pengalaman: 'Minimal 5 tahun sebagai Guru ASN'
                }
            },
            {
                id: 'JAB-KASUBBAG',
                kode: kd,
                noUrut: 2,
                kategori: 'Tendik',
                subKategori: 'Kepala TU',
                mapelId: '',
                nama: 'Kepala Sub Bagian Tata Usaha',
                namaAnjab: 'Kepala Tata Usaha Sekolah',
                atasanLangsung: `Kepala ${namaSekolah}`,
                kelasJabatan: 9,
                kualifikasiPendidikan: 'D.III diutamakan S.1',
                ikhtisar: 'Memimpin dan melaksanakan kegiatan pelayanan ketatausahaan, kesiswaan, sarana dan prasarana pendidikan, kepegawaian, keuangan sesuai dengan peraturan perundang-undangan untuk mendukung tugas pokok UPTD Satuan Pendidikan berjalan dengan lancar.',
                kebutuhanAbk: 1.412,
                kebutuhanBulat: 1,
                totalWaktuEfektif: 1765,
                tugasPokok: [
                    { no: 1, uraian: 'Melaksanakan prosedur dan mekanisme kepegawaian', hasilKerja: 'Dokumen', bebanKerja: 60, waktuPenyelesaian: 5, waktuEfektif: 300, kebutuhanPegawai: 0.24 },
                    { no: 2, uraian: 'Melaksanakan administrasi keuangan sekolah', hasilKerja: 'Dokumen', bebanKerja: 40, waktuPenyelesaian: 5, waktuEfektif: 200, kebutuhanPegawai: 0.16 },
                    { no: 3, uraian: 'Merencanakan kebutuhan dan mengelola sarana prasarana sekolah', hasilKerja: 'Kegiatan', bebanKerja: 6, waktuPenyelesaian: 10, waktuEfektif: 60, kebutuhanPegawai: 0.048 },
                    { no: 4, uraian: 'Melaksanakan hubungan sekolah dan masyarakat', hasilKerja: 'Kegiatan', bebanKerja: 235, waktuPenyelesaian: 3, waktuEfektif: 705, kebutuhanPegawai: 0.564 },
                    { no: 5, uraian: 'Melaksanakan tugas kesekretariatan di bidang tata persuratan dan kearsipan', hasilKerja: 'Kegiatan', bebanKerja: 60, waktuPenyelesaian: 3, waktuEfektif: 180, kebutuhanPegawai: 0.144 },
                    { no: 6, uraian: 'Melaksanakan proses administrasi kesiswaan', hasilKerja: 'Data', bebanKerja: 20, waktuPenyelesaian: 3, waktuEfektif: 60, kebutuhanPegawai: 0.048 },
                    { no: 7, uraian: 'Melaksanakan fungsi koordinator layanan khusus', hasilKerja: 'Kegiatan', bebanKerja: 20, waktuPenyelesaian: 3, waktuEfektif: 60, kebutuhanPegawai: 0.048 },
                    { no: 8, uraian: 'Melaksanakan fungsi koordinator layanan data dan informasi', hasilKerja: 'Data', bebanKerja: 20, waktuPenyelesaian: 10, waktuEfektif: 200, kebutuhanPegawai: 0.16 }
                ],
                anjab: {
                    ...buildAnjabDetailGuru(),
                    diklat: ['Diklat Kepemimpinan Tingkat IV', 'Manajemen Ketatausahaan & Kearsipan', 'Manajemen Keuangan Daerah'],
                    pengalaman: 'Minimal 1 Tahun di UPTD Pendidikan & tidak menduduki JF Guru'
                }
            },
            {
                id: 'JAB-TU-PENGOLAH',
                kode: kd,
                noUrut: 3,
                kategori: 'Tendik',
                subKategori: 'Staf TU',
                mapelId: '',
                nama: 'Pengolah Data dan Informasi',
                namaAnjab: 'Operator Dapodik dan Pengolah Data Sekolah',
                atasanLangsung: 'Kepala Sub Bagian Tata Usaha',
                kelasJabatan: 6,
                kualifikasiPendidikan: 'Diploma III (D.3), Strata I (S.1) di Bidang yang relevan dengan tugas jabatan',
                ikhtisar: 'Melaksanakan pengelolaan, verifikasi, dan penyusunan terhadap data, dan laporan di lingkungan Instansi Pemerintah.',
                kebutuhanAbk: 2.0504,
                kebutuhanBulat: 2,
                totalWaktuEfektif: 2563,
                tugasPokok: [
                    { no: 1, uraian: 'Mempelajari pedoman dan petunjuk sesuai prosedur untuk mengetahui metode dan teknik dalam mengolah data;', hasilKerja: 'Kegiatan', bebanKerja: 150, waktuPenyelesaian: 6, waktuEfektif: 900, kebutuhanPegawai: 0.72 },
                    { no: 2, uraian: 'Mengumpulkan dan memeriksa data sesuai prosedur sebagai bahan kegiatan;', hasilKerja: 'Kegiatan', bebanKerja: 75, waktuPenyelesaian: 5, waktuEfektif: 375, kebutuhanPegawai: 0.3 },
                    { no: 3, uraian: 'Menganalisis data untuk menghasilkan kebenaran informasi dan volume kegiatan;', hasilKerja: 'Data', bebanKerja: 40, waktuPenyelesaian: 6, waktuEfektif: 240, kebutuhanPegawai: 0.192 },
                    { no: 4, uraian: 'Menyusun rekapitulasi kegiatan data berdasarkan jenis data yang masuk;', hasilKerja: 'Kegiatan', bebanKerja: 100, waktuPenyelesaian: 5, waktuEfektif: 500, kebutuhanPegawai: 0.4 },
                    { no: 5, uraian: 'Mencatat perkembangan dan permasalahan data secara periodik;', hasilKerja: 'Dokumen', bebanKerja: 80, waktuPenyelesaian: 5, waktuEfektif: 400, kebutuhanPegawai: 0.32 },
                    { no: 6, uraian: 'Mengolah dan menyajikan data dalam bentuk yang telah ditetapkan;', hasilKerja: 'Data', bebanKerja: 20, waktuPenyelesaian: 5, waktuEfektif: 100, kebutuhanPegawai: 0.08 },
                    { no: 7, uraian: 'Membuat laporan berdasarkan hasil kerja untuk disampaikan kepada pimpinan.', hasilKerja: 'Laporan', bebanKerja: 12, waktuPenyelesaian: 4, waktuEfektif: 48, kebutuhanPegawai: 0.0384 }
                ],
                anjab: {
                    ...buildAnjabDetailGuru(),
                    diklat: ['Diklat Manajemen Persuratan', 'Diklat Manajemen Perkantoran', 'Diklat Aplikasi Komputer']
                }
            },
            {
                id: 'JAB-TU-PENGADMIN',
                kode: kd,
                noUrut: 4,
                kategori: 'Tendik',
                subKategori: 'Staf TU',
                mapelId: '',
                nama: 'Pengadministrasi Perkantoran',
                namaAnjab: 'Staf Administrasi Persuratan, Kepegawaian dan Arsip',
                atasanLangsung: 'Kepala Sub Bagian Tata Usaha',
                kelasJabatan: 5,
                kualifikasiPendidikan: 'SLTA/SMA sederajat di Bidang yang relevan dengan tugas jabatan',
                ikhtisar: 'Melaksanakan kegiatan dukungan administrasi perkantoran, pemerintahan, dan pelayanan publik (customer service).',
                kebutuhanAbk: 2.04,
                kebutuhanBulat: 2,
                totalWaktuEfektif: 2550,
                tugasPokok: [
                    { no: 1, uraian: 'Mengendalikan administrasi data barang sesuai prosedur dalam rangka penyimpanan barang;', hasilKerja: 'Kegiatan', bebanKerja: 150, waktuPenyelesaian: 5, waktuEfektif: 750, kebutuhanPegawai: 0.6 },
                    { no: 2, uraian: 'Mengklasifikasikan bahan dan data barang sesuai spesifikasi dan prosedur;', hasilKerja: 'Kegiatan', bebanKerja: 120, waktuPenyelesaian: 5, waktuEfektif: 600, kebutuhanPegawai: 0.48 },
                    { no: 3, uraian: 'Menyimpan barang sesuai dengan prosedur untuk tercapainya sasaran;', hasilKerja: 'Kegiatan', bebanKerja: 80, waktuPenyelesaian: 6, waktuEfektif: 480, kebutuhanPegawai: 0.384 },
                    { no: 4, uraian: 'Mengevaluasi sistem penyimpanan barang sesuai prosedur;', hasilKerja: 'Kegiatan', bebanKerja: 70, waktuPenyelesaian: 6, waktuEfektif: 420, kebutuhanPegawai: 0.336 },
                    { no: 5, uraian: 'Membuat laporan hasil pelaksanaan tugas sebagai bahan evaluasi dan pertanggungjawaban;', hasilKerja: 'Laporan', bebanKerja: 30, waktuPenyelesaian: 8, waktuEfektif: 240, kebutuhanPegawai: 0.192 },
                    { no: 6, uraian: 'Melaksanakan tugas kedinasan lain yang diperintahkan oleh pimpinan.', hasilKerja: 'Kegiatan', bebanKerja: 12, waktuPenyelesaian: 5, waktuEfektif: 60, kebutuhanPegawai: 0.048 }
                ],
                anjab: {
                    ...buildAnjabDetailGuru(),
                    diklat: ['Diklat Manajemen Persuratan', 'Diklat Manajemen Perkantoran', 'Diklat Pengembangan Kearsipan']
                }
            },
            { id: 'JAB-GURU-PPKN', kode: kd, noUrut: 5, kategori: 'Guru', subKategori: 'Mapel Umum', mapelId: 'MPL-01', nama: 'Guru PPKN Ahli Pertama', namaAnjab: 'Guru Mapel Pendidikan Pancasila / PPKN', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Guru Kewarganegaraan', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.28, kebutuhanBulat: 1, totalWaktuEfektif: 1600, tugasPokok: buildTugasGuru(20, 60, 20, 10, 20, 20, 20), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-PAI', kode: kd, noUrut: 6, kategori: 'Guru', subKategori: 'Mapel Umum', mapelId: 'MPL-02', nama: 'Guru Pendidikan Agama Islam Ahli Pertama', namaAnjab: 'Guru Mapel Pendidikan Agama Islam & Budi Pekerti', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Guru Agama Islam', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.104, kebutuhanBulat: 1, totalWaktuEfektif: 1380, tugasPokok: buildTugasGuru(10, 40, 40, 2, 40, 30, 10), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-KRISTEN', kode: kd, noUrut: 7, kategori: 'Guru', subKategori: 'Mapel Umum', mapelId: 'MPL-03', nama: 'Guru Agama Kristen Ahli Pertama', namaAnjab: 'Guru Mapel Pendidikan Agama Kristen', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Guru Agama Kristen', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.008, kebutuhanBulat: 1, totalWaktuEfektif: 1260, tugasPokok: buildTugasGuru(15, 80, 20, 10, 4, 5, 2), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-HINDU', kode: kd, noUrut: 8, kategori: 'Guru', subKategori: 'Mapel Umum', mapelId: 'MPL-04', nama: 'Guru Agama Hindu Ahli Pertama', namaAnjab: 'Guru Mapel Pendidikan Agama Hindu', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Agama Hindu', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 0, kebutuhanBulat: 0, totalWaktuEfektif: 0, tugasPokok: buildTugasGuru(0, 0, 0, 0, 0, 0, 0), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-KATOLIK', kode: kd, noUrut: 9, kategori: 'Guru', subKategori: 'Mapel Umum', mapelId: 'MPL-05', nama: 'Guru Agama Katolik Ahli Pertama', namaAnjab: 'Guru Mapel Pendidikan Agama Katolik', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Agama Katolik', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 0, kebutuhanBulat: 0, totalWaktuEfektif: 0, tugasPokok: buildTugasGuru(0, 0, 0, 0, 0, 0, 0), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-BINDO', kode: kd, noUrut: 10, kategori: 'Guru', subKategori: 'Mapel Umum', mapelId: 'MPL-06', nama: 'Guru Bahasa Indonesia Ahli Pertama', namaAnjab: 'Guru Mapel Bahasa dan Sastra Indonesia', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Guru Bahasa Indonesia', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.5, kebutuhanBulat: 2, totalWaktuEfektif: 1875, tugasPokok: buildTugasGuru(20, 80, 40, 2, 40, 20, 10), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-SEJARAH', kode: kd, noUrut: 11, kategori: 'Guru', subKategori: 'Mapel Umum', mapelId: 'MPL-07', nama: 'Guru Sejarah Ahli Pertama', namaAnjab: 'Guru Mapel Sejarah', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Guru Sejarah', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.312, kebutuhanBulat: 1, totalWaktuEfektif: 1640, tugasPokok: buildTugasGuru(20, 80, 40, 2, 20, 10, 10), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-BING', kode: kd, noUrut: 12, kategori: 'Guru', subKategori: 'Mapel Umum', mapelId: 'MPL-08', nama: 'Guru Bahasa Inggris Ahli Muda', namaAnjab: 'Guru Mapel Bahasa Inggris', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 9, kualifikasiPendidikan: 'S1 Pendidikan Guru Bahasa Inggris', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.104, kebutuhanBulat: 1, totalWaktuEfektif: 1380, tugasPokok: buildTugasGuru(10, 40, 40, 2, 40, 30, 10), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-PJOK', kode: kd, noUrut: 13, kategori: 'Guru', subKategori: 'Mapel Umum', mapelId: 'MPL-09', nama: 'Guru Penjasorkes Ahli Pertama', namaAnjab: 'Guru Mapel Pendidikan Jasmani, Olahraga & Kesehatan', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Jasmani, Olahraga dan Kesehatan', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.104, kebutuhanBulat: 1, totalWaktuEfektif: 1380, tugasPokok: buildTugasGuru(10, 40, 40, 2, 40, 30, 10), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-MTK', kode: kd, noUrut: 14, kategori: 'Guru', subKategori: 'Mapel Umum', mapelId: 'MPL-10', nama: 'Guru Matematika Ahli Pertama', namaAnjab: 'Guru Mapel Matematika', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Guru Matematika', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.5, kebutuhanBulat: 2, totalWaktuEfektif: 1875, tugasPokok: buildTugasGuru(20, 80, 40, 2, 40, 20, 10), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-PKWU', kode: kd, noUrut: 15, kategori: 'Guru', subKategori: 'Mapel Umum', mapelId: 'MPL-11', nama: 'Guru Prakarya dan Kewirausahaan Ahli Pertama', namaAnjab: 'Guru Mapel Prakarya dan Kewirausahaan (PKWU)', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Prakarya dan Kewirausahaan / Relevan', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.104, kebutuhanBulat: 1, totalWaktuEfektif: 1380, tugasPokok: buildTugasGuru(10, 40, 40, 2, 40, 30, 10), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-TIK', kode: kd, noUrut: 16, kategori: 'Guru', subKategori: 'Mapel Umum', mapelId: 'MPL-12', nama: 'Guru TIK / Informatika Ahli Pertama', namaAnjab: 'Guru Mapel Informatika / TIK', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan TIK / Informatika', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.104, kebutuhanBulat: 1, totalWaktuEfektif: 1380, tugasPokok: buildTugasGuru(10, 40, 40, 2, 40, 30, 10), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-FISIKA', kode: kd, noUrut: 17, kategori: 'Guru', subKategori: 'Mapel IPA', mapelId: 'MPL-13', nama: 'Guru Fisika Ahli Pertama', namaAnjab: 'Guru Mapel Fisika', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Guru Fisika', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.104, kebutuhanBulat: 1, totalWaktuEfektif: 1380, tugasPokok: buildTugasGuru(10, 40, 40, 2, 40, 30, 10), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-BIOLOGI', kode: kd, noUrut: 18, kategori: 'Guru', subKategori: 'Mapel IPA', mapelId: 'MPL-14', nama: 'Guru Biologi Ahli Pertama', namaAnjab: 'Guru Mapel Biologi', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Guru Biologi', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.104, kebutuhanBulat: 1, totalWaktuEfektif: 1380, tugasPokok: buildTugasGuru(10, 40, 40, 2, 40, 30, 10), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-KIMIA', kode: kd, noUrut: 19, kategori: 'Guru', subKategori: 'Mapel IPA', mapelId: 'MPL-15', nama: 'Guru Kimia Ahli Muda', namaAnjab: 'Guru Mapel Kimia', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 9, kualifikasiPendidikan: 'S1 Pendidikan Guru Kimia', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 2.064, kebutuhanBulat: 2, totalWaktuEfektif: 2580, tugasPokok: buildTugasGuru(40, 100, 80, 2, 40, 20, 10), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-EKONOMI', kode: kd, noUrut: 20, kategori: 'Guru', subKategori: 'Mapel IPS', mapelId: 'MPL-16', nama: 'Guru Ekonomi Ahli Pertama', namaAnjab: 'Guru Mapel Ekonomi', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Guru Ekonomi', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.104, kebutuhanBulat: 1, totalWaktuEfektif: 1380, tugasPokok: buildTugasGuru(10, 40, 40, 2, 40, 30, 10), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-SOSIOLOGI', kode: kd, noUrut: 21, kategori: 'Guru', subKategori: 'Mapel IPS', mapelId: 'MPL-17', nama: 'Guru Sosiologi Ahli Pertama', namaAnjab: 'Guru Mapel Sosiologi', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Guru Sosiologi', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.104, kebutuhanBulat: 1, totalWaktuEfektif: 1380, tugasPokok: buildTugasGuru(10, 40, 40, 2, 40, 30, 10), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-GEOGRAFI', kode: kd, noUrut: 22, kategori: 'Guru', subKategori: 'Mapel IPS', mapelId: 'MPL-18', nama: 'Guru Geografi Ahli Pertama', namaAnjab: 'Guru Mapel Geografi', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Guru Geografi', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.104, kebutuhanBulat: 1, totalWaktuEfektif: 1380, tugasPokok: buildTugasGuru(10, 40, 40, 2, 40, 30, 10), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-SENI', kode: kd, noUrut: 23, kategori: 'Guru', subKategori: 'Mapel IPS', mapelId: 'MPL-19', nama: 'Guru Seni Budaya Ahli Pertama', namaAnjab: 'Guru Mapel Seni Budaya', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Guru Seni Budaya / Relevan', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.104, kebutuhanBulat: 1, totalWaktuEfektif: 1380, tugasPokok: buildTugasGuru(10, 40, 40, 2, 40, 30, 10), anjab: buildAnjabDetailGuru() },
            { id: 'JAB-GURU-BK', kode: kd, noUrut: 24, kategori: 'Guru', subKategori: 'Guru BK', mapelId: 'MPL-20', nama: 'Guru Bimbingan dan Konseling Ahli Pertama', namaAnjab: 'Guru Bimbingan dan Konseling (BK)', atasanLangsung: 'Kepala Sekolah', kelasJabatan: 8, kualifikasiPendidikan: 'S1 Pendidikan Bimbingan dan Konseling', ikhtisar: IKHTISAR_GURU_DEFAULT, kebutuhanAbk: 1.5, kebutuhanBulat: 2, totalWaktuEfektif: 1875, tugasPokok: buildTugasGuru(20, 80, 40, 2, 40, 20, 10), anjab: buildAnjabDetailGuru() }
        ];
    }

    function createDefaultMapel() {
        return [
            { id: 'MPL-01', kodeMapel: 'PPKN', namaMapel: 'Pendidikan Pancasila / PPKN', kelompok: 'Umum / Wajib', jabatanId: 'JAB-GURU-PPKN', alokasiJp: { 'RMB-X': 2, 'RMB-XI': 2, 'RMB-XII': 2 }, jpTugasTambahan: 6, keterangan: 'Mapel Umum' },
            { id: 'MPL-02', kodeMapel: 'PAI', namaMapel: 'Pendidikan Agama Islam & Budi Pekerti', kelompok: 'Umum / Wajib', jabatanId: 'JAB-GURU-PAI', alokasiJp: { 'RMB-X': 3, 'RMB-XI': 3, 'RMB-XII': 2 }, jpTugasTambahan: 0, keterangan: 'Mapel Umum' },
            { id: 'MPL-03', kodeMapel: 'PAK', namaMapel: 'Pendidikan Agama Kristen', kelompok: 'Umum / Wajib', jabatanId: 'JAB-GURU-KRISTEN', alokasiJp: { 'RMB-X': 2, 'RMB-XI': 2, 'RMB-XII': 2 }, jpTugasTambahan: 0, keterangan: 'Mapel Agama' },
            { id: 'MPL-04', kodeMapel: 'PAH', namaMapel: 'Pendidikan Agama Hindu', kelompok: 'Umum / Wajib', jabatanId: 'JAB-GURU-HINDU', alokasiJp: { 'RMB-X': 0, 'RMB-XI': 0, 'RMB-XII': 0 }, jpTugasTambahan: 0, keterangan: 'Mapel Agama' },
            { id: 'MPL-05', kodeMapel: 'PAKAT', namaMapel: 'Pendidikan Agama Katolik', kelompok: 'Umum / Wajib', jabatanId: 'JAB-GURU-KATOLIK', alokasiJp: { 'RMB-X': 0, 'RMB-XI': 0, 'RMB-XII': 0 }, jpTugasTambahan: 0, keterangan: 'Mapel Agama' },
            { id: 'MPL-06', kodeMapel: 'BINDO', namaMapel: 'Bahasa dan Sastra Indonesia', kelompok: 'Umum / Wajib', jabatanId: 'JAB-GURU-BINDO', alokasiJp: { 'RMB-X': 4, 'RMB-XI': 4, 'RMB-XII': 4 }, jpTugasTambahan: 0, keterangan: 'Mapel Umum' },
            { id: 'MPL-07', kodeMapel: 'SEJ', namaMapel: 'Sejarah', kelompok: 'Umum / Wajib', jabatanId: 'JAB-GURU-SEJARAH', alokasiJp: { 'RMB-X': 3, 'RMB-XI': 2, 'RMB-XII': 2 }, jpTugasTambahan: 3, keterangan: 'Mapel Umum' },
            { id: 'MPL-08', kodeMapel: 'BING', namaMapel: 'Bahasa Inggris', kelompok: 'Umum / Wajib', jabatanId: 'JAB-GURU-BING', alokasiJp: { 'RMB-X': 3, 'RMB-XI': 2, 'RMB-XII': 2 }, jpTugasTambahan: 3, keterangan: 'Mapel Umum' },
            { id: 'MPL-09', kodeMapel: 'PJOK', namaMapel: 'Pendidikan Jasmani, Olahraga & Kesehatan', kelompok: 'Umum / Wajib', jabatanId: 'JAB-GURU-PJOK', alokasiJp: { 'RMB-X': 3, 'RMB-XI': 2, 'RMB-XII': 2 }, jpTugasTambahan: 3, keterangan: 'Mapel Umum' },
            { id: 'MPL-10', kodeMapel: 'MTK', namaMapel: 'Matematika', kelompok: 'Umum / Wajib', jabatanId: 'JAB-GURU-MTK', alokasiJp: { 'RMB-X': 4, 'RMB-XI': 4, 'RMB-XII': 4 }, jpTugasTambahan: 0, keterangan: 'Mapel Umum' },
            { id: 'MPL-11', kodeMapel: 'PKWU', namaMapel: 'Prakarya dan Kewirausahaan (PKWU)', kelompok: 'Umum / Wajib', jabatanId: 'JAB-GURU-PKWU', alokasiJp: { 'RMB-X': 2, 'RMB-XI': 2, 'RMB-XII': 2 }, jpTugasTambahan: 6, keterangan: 'Mapel Umum' },
            { id: 'MPL-12', kodeMapel: 'INF', namaMapel: 'Informatika / TIK', kelompok: 'Umum / Wajib', jabatanId: 'JAB-GURU-TIK', alokasiJp: { 'RMB-X': 2, 'RMB-XI': 2, 'RMB-XII': 2 }, jpTugasTambahan: 6, keterangan: 'Mapel Umum' },
            { id: 'MPL-13', kodeMapel: 'FIS', namaMapel: 'Fisika', kelompok: 'MIPA / Peminatan', jabatanId: 'JAB-GURU-FISIKA', alokasiJp: { 'RMB-X': 2, 'RMB-XI': 3, 'RMB-XII': 3 }, jpTugasTambahan: 0, keterangan: 'Rumpun IPA' },
            { id: 'MPL-14', kodeMapel: 'BIO', namaMapel: 'Biologi', kelompok: 'MIPA / Peminatan', jabatanId: 'JAB-GURU-BIOLOGI', alokasiJp: { 'RMB-X': 2, 'RMB-XI': 3, 'RMB-XII': 3 }, jpTugasTambahan: 0, keterangan: 'Rumpun IPA' },
            { id: 'MPL-15', kodeMapel: 'KIM', namaMapel: 'Kimia', kelompok: 'MIPA / Peminatan', jabatanId: 'JAB-GURU-KIMIA', alokasiJp: { 'RMB-X': 3, 'RMB-XI': 4, 'RMB-XII': 4 }, jpTugasTambahan: 12, keterangan: 'Rumpun IPA' },
            { id: 'MPL-16', kodeMapel: 'EKO', namaMapel: 'Ekonomi', kelompok: 'IPS / Peminatan', jabatanId: 'JAB-GURU-EKONOMI', alokasiJp: { 'RMB-X': 2, 'RMB-XI': 3, 'RMB-XII': 3 }, jpTugasTambahan: 0, keterangan: 'Rumpun IPS' },
            { id: 'MPL-17', kodeMapel: 'SOS', namaMapel: 'Sosiologi', kelompok: 'IPS / Peminatan', jabatanId: 'JAB-GURU-SOSIOLOGI', alokasiJp: { 'RMB-X': 2, 'RMB-XI': 3, 'RMB-XII': 3 }, jpTugasTambahan: 0, keterangan: 'Rumpun IPS' },
            { id: 'MPL-18', kodeMapel: 'GEO', namaMapel: 'Geografi', kelompok: 'IPS / Peminatan', jabatanId: 'JAB-GURU-GEOGRAFI', alokasiJp: { 'RMB-X': 2, 'RMB-XI': 3, 'RMB-XII': 3 }, jpTugasTambahan: 0, keterangan: 'Rumpun IPS' },
            { id: 'MPL-19', kodeMapel: 'SENI', namaMapel: 'Seni Budaya', kelompok: 'Umum / Wajib', jabatanId: 'JAB-GURU-SENI', alokasiJp: { 'RMB-X': 2, 'RMB-XI': 2, 'RMB-XII': 2 }, jpTugasTambahan: 6, keterangan: 'Mapel Seni' },
            { id: 'MPL-20', kodeMapel: 'BK', namaMapel: 'Bimbingan dan Konseling (BK)', kelompok: 'Bimbingan Konseling', jabatanId: 'JAB-GURU-BK', alokasiJp: { 'RMB-X': 0, 'RMB-XI': 0, 'RMB-XII': 0 }, jpTugasTambahan: 24, keterangan: 'Dihitung Rasio 1:150 Siswa' }
        ];
    }

    window.ANJAB_DEFAULTS = {
        IKHTISAR_GURU_DEFAULT,
        buildTugasGuru,
        buildAnjabDetailGuru,
        KATALOG_JABATAN_ASN,
        KATALOG_KEPEGAWAIAN_DAPODIK,
        createDefaultRombel,
        createDefaultJabatan,
        createDefaultMapel
    };
})();
