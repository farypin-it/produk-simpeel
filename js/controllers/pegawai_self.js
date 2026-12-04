/**
 * Toggle visibility password field dengan ikon mata
 */
window.togglePassVisibility = function(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const icon = btn.querySelector('i');
    if (input.type === 'password') {
        input.type = 'text';
        if (icon) { icon.classList.remove('fa-eye'); icon.classList.add('fa-eye-slash'); }
    } else {
        input.type = 'password';
        if (icon) { icon.classList.remove('fa-eye-slash'); icon.classList.add('fa-eye'); }
    }
};

function resolvePegawaiLatestInfoForSelf(p) {
    if (!p) {
        return {
            namaLengkap: '-',
            ttl: '-',
            kelamin: '-',
            statusPegawai: '-',
            pangkatGol: '-',
            jabatan: '-',
            unitKerja: '-',
            gajiPokok: '-',
            tmtKgbLalu: '',
            tmtKgbBaru: ''
        };
    }

    const namaLengkap = typeof generateNamaBergelar === 'function'
        ? generateNamaBergelar(p.nama || '-', p.riwayatPendidikan)
        : (p.nama || '-');

    const tglFmt = p.tglLahir
        ? (typeof formatTanggalIndo === 'function' ? formatTanggalIndo(p.tglLahir) : p.tglLahir)
        : '';
    const ttl = [String(p.tempatLahir || '').trim(), String(tglFmt || '').trim()].filter(Boolean).join(', ') || '-';

    const kelamin = String(p.kelamin || p.jenisKelamin || '-').trim() || '-';
    const statusPegawai = String(p.statusPegawai || '-').trim() || '-';

    let pangkatGol = String(p.golongan || p.pangkat || '').trim();
    if (Array.isArray(p.riwayatPangkat) && p.riwayatPangkat.length > 0) {
        const latestP = (typeof getLatestRiwayat === 'function' ? getLatestRiwayat(p.riwayatPangkat, 1) : null)
            || p.riwayatPangkat[p.riwayatPangkat.length - 1];
        if (latestP && latestP[0]) pangkatGol = String(latestP[0]).trim();
    } else if (!pangkatGol && Array.isArray(p.riwayatKontrak) && p.riwayatKontrak.length > 0) {
        const latestK = (typeof getLatestRiwayat === 'function' ? getLatestRiwayat(p.riwayatKontrak, 2) : null)
            || p.riwayatKontrak[p.riwayatKontrak.length - 1];
        if (latestK && latestK[1]) pangkatGol = String(latestK[1]).trim();
    }
    if (!pangkatGol) pangkatGol = '-';

    let jabatan = String(p.jabatan || '').trim();
    if (Array.isArray(p.riwayatJabatan) && p.riwayatJabatan.length > 0) {
        const latestJ = (typeof getLatestRiwayat === 'function' ? getLatestRiwayat(p.riwayatJabatan, 4) : null)
            || p.riwayatJabatan[p.riwayatJabatan.length - 1];
        if (latestJ && latestJ[2]) jabatan = String(latestJ[2]).trim();
    } else if (!jabatan && Array.isArray(p.riwayatKontrak) && p.riwayatKontrak.length > 0) {
        const latestK = (typeof getLatestRiwayat === 'function' ? getLatestRiwayat(p.riwayatKontrak, 2) : null)
            || p.riwayatKontrak[p.riwayatKontrak.length - 1];
        if (latestK && latestK[0]) jabatan = String(latestK[0]).trim();
    }
    if (!jabatan) jabatan = '-';

    const unitKerja = String(p.unitKerja || '-').trim() || '-';

    // Sinkronisasi KGB 100% identik dengan Admin (pegawai.js): prioritaskan tmtKgbBaru lalu fallback riwayatKGB + 2 tahun
    let tmtKgbLalu = String(p.tmtKgbLalu || '').trim();
    let tmtKgbBaru = String(p.tmtKgbBaru || '').trim();
    let gajiPokok = String(p.gajiPokok || '').trim();

    if (Array.isArray(p.riwayatKGB) && p.riwayatKGB.length > 0) {
        const sortedKGB = [...p.riwayatKGB].sort((a, b) => new Date(b[2] || 0) - new Date(a[2] || 0));
        const latestKGB = sortedKGB[0];
        if (latestKGB) {
            if (!tmtKgbLalu && latestKGB[2]) tmtKgbLalu = String(latestKGB[2]).trim();
            if (!gajiPokok && latestKGB[3]) gajiPokok = String(latestKGB[3]).trim();
        }
    }
    if (!tmtKgbBaru && tmtKgbLalu && /^\d{4}-\d{2}-\d{2}/.test(tmtKgbLalu)) {
        tmtKgbBaru = `${parseInt(tmtKgbLalu.substring(0, 4), 10) + 2}${tmtKgbLalu.substring(4, 10)}`;
    }

    return {
        namaLengkap,
        ttl,
        kelamin,
        statusPegawai,
        pangkatGol,
        jabatan,
        unitKerja,
        gajiPokok: gajiPokok || '-',
        tmtKgbLalu,
        tmtKgbBaru
    };
}

function getStatusPegawaiBadgeClassSelf(status) {
    const s = String(status || '').trim().toUpperCase();
    if (s === 'PNS' || s.startsWith('PNS ')) return 'bg-primary text-white';
    if (s.includes('PPPK') && (s.includes('PARUH') || /\bPW\b/.test(s))) return 'bg-info text-dark';
    if (s.includes('PPPK') && s.includes('PUSAT')) return 'bg-purple text-white';
    if (s.includes('PPPK')) return 'bg-success text-white';
    if (/HONOR|GTT|PTT|NON|KONTRAK/.test(s)) return 'bg-warning text-dark';
    return 'bg-secondary text-white';
}

function getAdminWhatsappInfoSelf(settings = {}) {
    const adminName = String(settings.helpdeskNama || 'Admin Sekolah').trim() || 'Admin Sekolah';
    const rawNumber = String(
        settings.helpdeskNomor ||
        settings.hp ||
        settings.telepon ||
        settings.noHp ||
        settings.no_hp ||
        settings.telp ||
        settings.nomorTelepon ||
        settings.nomorHp ||
        ''
    ).trim();
    const digits = rawNumber.replace(/\D/g, '');
    const waDigits = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
    const schoolName = String(settings.sekolah || settings.namaSekolah || settings.instansi || 'Sekolah').trim();
    return { adminName, rawNumber, waDigits, schoolName };
}

function buildAdminWaKgbUrlSelf(p, info, settings = {}) {
    const wa = getAdminWhatsappInfoSelf(settings);
    if (!wa.waDigits) return '';
    const tmtText = info.tmtKgbBaru
        ? (typeof formatTanggalIndo === 'function' ? formatTanggalIndo(info.tmtKgbBaru) : info.tmtKgbBaru)
        : '-';
    const msg = [
        `Assalamu'alaikum / Halo ${wa.adminName} SiMPeEL ${wa.schoolName},`,
        '',
        `Saya ${info.namaLengkap}`,
        `NIP: ${p.nip || '-'}`,
        `Status: ${info.statusPegawai}`,
        `Pangkat/Gol.: ${info.pangkatGol}`,
        `Jabatan: ${info.jabatan}`,
        `Jadwal TMT KGB Baru: ${tmtText}`,
        '',
        'Mohon bantuan untuk pengusulan Kenaikan Gaji Berkala (KGB) saya. Berkas persyaratan siap saya serahkan. Terima kasih.'
    ].join('\n');
    return `https://wa.me/${wa.waDigits}?text=${encodeURIComponent(msg)}`;
}

window.openWaUsulKgbAdmin = async function(nip) {
    let settings = window.cachedPengaturan || {};
    if (typeof dbManager !== 'undefined') {
        try {
            const latest = await dbManager.getPengaturan();
            if (latest && typeof latest === 'object' && !latest.success) settings = latest;
        } catch (_) {}
    }
    const allPegawai = typeof dbManager !== 'undefined' ? await dbManager.getAllPegawai() : [];
    const p = Array.isArray(allPegawai) ? allPegawai.find(x => String(x.nip) === String(nip)) : null;
    if (!p) return Swal.fire('Info', 'Data pegawai tidak ditemukan.', 'info');
    const info = resolvePegawaiLatestInfoForSelf(p);
    const waUrl = buildAdminWaKgbUrlSelf(p, info, settings);
    if (!waUrl) {
        return Swal.fire(
            'Nomor WhatsApp Admin Belum Diatur',
            'Nomor WhatsApp / Telepon Admin belum diisi pada menu Pengaturan Sekolah. Silakan hubungi Admin Sekolah secara langsung.',
            'info'
        );
    }
    if (window.electronAPI && typeof window.electronAPI.openExternalUrl === 'function') {
        window.electronAPI.openExternalUrl(waUrl);
    } else {
        window.open(waUrl, '_blank', 'noopener,noreferrer');
    }
};

window.bukaModalUsulKgbPegawai = async function(nip) {
    let settings = window.cachedPengaturan || {};
    if (typeof dbManager !== 'undefined') {
        try {
            const latest = await dbManager.getPengaturan();
            if (latest && typeof latest === 'object' && !latest.success) settings = latest;
        } catch (_) {}
    }
    const allPegawai = typeof dbManager !== 'undefined' ? await dbManager.getAllPegawai() : [];
    const p = Array.isArray(allPegawai) ? allPegawai.find(x => String(x.nip) === String(nip)) : null;
    if (!p) return Swal.fire('Info', 'Data pegawai tidak ditemukan.', 'info');
    const info = resolvePegawaiLatestInfoForSelf(p);
    const wa = getAdminWhatsappInfoSelf(settings);
    const tmtLaluText = info.tmtKgbLalu ? (typeof formatTanggalIndo === 'function' ? formatTanggalIndo(info.tmtKgbLalu) : info.tmtKgbLalu) : '-';
    const tmtBaruText = info.tmtKgbBaru ? (typeof formatTanggalIndo === 'function' ? formatTanggalIndo(info.tmtKgbBaru) : info.tmtKgbBaru) : '-';
    const isDiajukan = typeof isKgbSedangDiajukan === 'function' ? isKgbSedangDiajukan(p) : false;

    const res = await Swal.fire({
        title: 'Usulan Kenaikan Gaji Berkala (KGB)',
        width: 560,
        html: `
            <div class="text-start small">
                <div class="p-3 rounded-3 border mb-3" style="background: rgba(78, 115, 223, 0.06);">
                    <div class="fw-bold fs-6 mb-1">${escapeHtml(info.namaLengkap)}</div>
                    <div class="text-muted mb-2">NIP: ${escapeHtml(p.nip || '-')} &bull; ${escapeHtml(info.statusPegawai)}</div>
                    <div class="row g-2">
                        <div class="col-4"><div class="text-muted" style="font-size:0.75rem;">TMT KGB Lalu</div><div class="fw-semibold">${escapeHtml(tmtLaluText)}</div></div>
                        <div class="col-4"><div class="text-muted" style="font-size:0.75rem;">TMT KGB Baru</div><div class="fw-bold text-danger">${escapeHtml(tmtBaruText)}</div></div>
                        <div class="col-4"><div class="text-muted" style="font-size:0.75rem;">Gaji Pokok</div><div class="fw-semibold">Rp ${escapeHtml(info.gajiPokok)}</div></div>
                    </div>
                </div>
                ${isDiajukan ? `<div class="alert alert-info py-2 mb-3"><i class="fas fa-paper-plane me-1"></i><strong>Status: Sedang Diusulkan</strong> — Nama Anda sudah masuk dalam daftar Surat Pengantar KGB oleh Admin.</div>` : ''}
                <div class="fw-bold mb-2"><i class="fas fa-clipboard-check text-primary me-1"></i>Berkas Persyaratan Usulan KGB yang Perlu Disiapkan:</div>
                <ol class="ps-3 mb-3" style="line-height: 1.55;">
                    <li><strong>Surat Pengantar Kepala Sekolah</strong> (disiapkan oleh Admin Sekolah)</li>
                    <li><strong>Fotokopi SK Berkala Terakhir</strong> dilegalisir (dileges)</li>
                    <li><strong>Fotokopi SK Pangkat Terakhir</strong></li>
                    <li><strong>Fotokopi SK Jabatan Terakhir</strong> (jika menduduki jabatan tertentu)</li>
                    <li><strong>Fotokopi SKP 1 Tahun Terakhir</strong></li>
                </ol>
                <div class="p-2 px-3 rounded-2 border small text-muted">
                    <i class="fab fa-whatsapp text-success me-1"></i>
                    Hubungi <strong>${escapeHtml(wa.adminName)}</strong>${wa.rawNumber ? ` (${escapeHtml(wa.rawNumber)})` : ''} via WhatsApp untuk konfirmasi dan penyerahan berkas usulan KGB.
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: '<i class="fab fa-whatsapp me-1"></i>Hubungi Admin via WhatsApp',
        cancelButtonText: 'Tutup',
        confirmButtonColor: '#198754'
    });
    if (res.isConfirmed) {
        window.openWaUsulKgbAdmin(nip);
    }
};

window.cetakDataIndukProfilSaya = function() {
    try {
        const ssoToken = localStorage.getItem(TOKEN_KEY);
        if (!ssoToken) return;
        const session = JSON.parse(ssoToken);
        const nip = session.nip || session.username;
        if (!nip) return Swal.fire('Error', 'NIP tidak ditemukan.', 'error');
        if (typeof cetakCV === 'function') {
            cetakCV(nip);
        } else {
            Swal.fire('Error', 'Fungsi cetak Data Induk belum siap.', 'error');
        }
    } catch (e) {
        Swal.fire('Error', e.message || 'Gagal mencetak Data Induk.', 'error');
    }
};

/**
 * Render halaman Profil Saya - lengkap dengan Data Utama, Email Pemulihan, Foto, & tombol Cetak Data Induk
 */
window.renderProfilPegawai = async function() {
    try {
        const ssoToken = localStorage.getItem(TOKEN_KEY);
        if (!ssoToken) return;
        const session = JSON.parse(ssoToken);
        const namaSession = session.displayName || '-';
        const nip = session.nip || session.username || '-';

        const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || '-'; };
        const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val || '-'; };

        setVal('profil-nama', namaSession);
        setVal('profil-nip', nip);
        setTxt('profil-nama-display', namaSession);

        // Tampilkan foto profil wajah di frame bulat & isi seluruh kolom data utama
        const imgEl = document.getElementById('profil-foto-img');
        const iconEl = document.getElementById('profil-foto-icon');

        if (typeof dbManager !== 'undefined' && nip && nip !== '-') {
            const allPegawai = await dbManager.getAllPegawai();
            const pegawai = Array.isArray(allPegawai) ? allPegawai.find(p => String(p.nip) === String(nip)) : null;
            const info = resolvePegawaiLatestInfoForSelf(pegawai);

            setVal('profil-nama', pegawai ? info.namaLengkap : namaSession);
            setTxt('profil-nama-display', pegawai ? info.namaLengkap : namaSession);
            setVal('profil-ttl', info.ttl);
            setVal('profil-kelamin', info.kelamin);
            setVal('profil-status-pegawai', info.statusPegawai);
            setVal('profil-pangkat-gol', info.pangkatGol);
            setVal('profil-jabatan', info.jabatan);
            setVal('profil-unit-kerja', info.unitKerja);

            const statusBadge = document.getElementById('profil-status-badge');
            if (statusBadge) {
                statusBadge.textContent = info.statusPegawai;
                statusBadge.className = `badge px-3 py-2 shadow-sm ${getStatusPegawaiBadgeClassSelf(info.statusPegawai)}`;
            }

            // Ambil Email Pemulihan dari data akun
            try {
                const allAkun = await dbManager.getAllAkun();
                const akun = Array.isArray(allAkun) ? allAkun.find(a => String(a.nip || a.username) === String(nip)) : null;
                const emailEl = document.getElementById('profil-email-pemulihan');
                if (emailEl) emailEl.value = (akun && akun.emailPemulihan) ? String(akun.emailPemulihan).trim() : '';
            } catch (_) {}

            const resolvedFoto = typeof setSimpeelImageAsset === 'function'
                ? await setSimpeelImageAsset(imgEl, pegawai?.foto, '')
                : (typeof resolveImageAssetSrc === 'function' ? resolveImageAssetSrc(pegawai?.foto, '') : (pegawai?.foto || ''));
            if (resolvedFoto && !resolvedFoto.includes('placeholder.com') && !resolvedFoto.includes('logo-simpeel.png')) {
                if (imgEl) imgEl.classList.remove('d-none');
                if (iconEl) iconEl.classList.add('d-none');

                const topImg = document.getElementById('topAvatarImg');
                const topIcon = document.getElementById('topAvatarIcon');
                if (topImg) {
                    if (typeof setSimpeelImageAsset === 'function') await setSimpeelImageAsset(topImg, pegawai?.foto, '');
                    else topImg.src = resolvedFoto;
                    topImg.classList.remove('d-none');
                }
                if (topIcon) topIcon.classList.add('d-none');
            } else {
                if (imgEl) {
                    imgEl.src = '';
                    imgEl.classList.add('d-none');
                }
                if (iconEl) iconEl.classList.remove('d-none');
            }
        }

        // Clear password fields
        const elPass = document.getElementById('profil-password-baru');
        const elKonfirm = document.getElementById('profil-password-konfirm');
        if (elPass) elPass.value = '';
        if (elKonfirm) elKonfirm.value = '';
    } catch(e) { console.error('renderProfilPegawai error', e); }
};

/**
 * Simpan perubahan Email Pemulihan dari halaman Profil Saya (tersinkronisasi otomatis ke Akun Pegawai Admin)
 */
window.simpanEmailPemulihanSaya = async function() {
    const emailEl = document.getElementById('profil-email-pemulihan');
    const emailPemulihan = String(emailEl?.value || '').trim().toLowerCase();

    if (!emailPemulihan) {
        return Swal.fire('Peringatan', 'Email Pemulihan tidak boleh kosong!', 'warning');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailPemulihan)) {
        emailEl?.focus();
        return Swal.fire('Email Tidak Valid', 'Format Email Pemulihan tidak valid. Contoh: nama.pegawai@gmail.com', 'warning');
    }

    try {
        const ssoToken = localStorage.getItem(TOKEN_KEY);
        if (!ssoToken) return;
        const session = JSON.parse(ssoToken);
        const nip = session.nip || session.username;
        if (!nip) return Swal.fire('Error', 'Sesi tidak valid, silakan login ulang.', 'error');

        Swal.fire({ title: 'Menyimpan Email Pemulihan...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        const res = await apiCall('saveAkun', {
            nip: String(nip),
            emailPemulihan: emailPemulihan,
            updatedAt: new Date().toISOString()
        });

        if (res && res.success) {
            if (emailEl) emailEl.value = emailPemulihan;
            if (typeof recordSimpeelActivity === 'function') {
                recordSimpeelActivity('Ubah Email Pemulihan', 'success', `Email pemulihan akun NIP ${nip} diperbarui menjadi ${emailPemulihan}.`);
            }
            Swal.fire('Berhasil!', 'Email Pemulihan berhasil diperbarui dan tersinkronisasi dengan Admin.', 'success');
        } else {
            Swal.fire('Gagal', (res && res.message) ? res.message : 'Gagal menyimpan Email Pemulihan.', 'error');
        }
    } catch (e) {
        Swal.fire('Error', e.message || 'Gagal menyimpan Email Pemulihan.', 'error');
    }
};

/**
 * Simpan password baru dari halaman Profil Saya
 */
window.simpanUbahPassword = async function() {
    const passBaru = document.getElementById('profil-password-baru').value.trim();
    const passKonfirm = document.getElementById('profil-password-konfirm').value.trim();

    if (!passBaru) return Swal.fire('Peringatan', 'Password baru tidak boleh kosong!', 'warning');
    if (passBaru.length < 8) return Swal.fire('Peringatan', 'Password baru minimal 8 karakter!', 'warning');
    if (passBaru !== passKonfirm) return Swal.fire('Peringatan', 'Password baru dan konfirmasi tidak cocok!', 'warning');

    try {
        const ssoToken = localStorage.getItem(TOKEN_KEY);
        if (!ssoToken) return;
        const session = JSON.parse(ssoToken);
        const nip = session.nip || session.username;
        if (!nip) return Swal.fire('Error', 'Sesi tidak valid, silakan login ulang.', 'error');
        if (['123456', String(nip).trim(), String(session.nik || '').trim()].includes(passBaru)) {
            return Swal.fire('Peringatan', 'Password baru tidak boleh sama dengan NIP, NIK, atau 123456!', 'warning');
        }

        // Ambil data akun yang ada
        const allAkun = await apiCall('getAllAkun');
        const akun = Array.isArray(allAkun) ? allAkun.find(a => String(a.nip) === String(nip)) : null;
        if (!akun) return Swal.fire('Error', 'Data akun tidak ditemukan!', 'error');

        // Simpan dengan password baru (akan di-hash oleh server/main.js)
        const dataUpdate = { ...akun, password: passBaru, updatedAt: new Date().toISOString() };
        const res = await apiCall('saveAkun', dataUpdate);

        if (res && res.success) {
            Swal.fire('Berhasil!', 'Password berhasil diubah.', 'success');
            document.getElementById('profil-password-baru').value = '';
            document.getElementById('profil-password-konfirm').value = '';
        } else {
            Swal.fire('Gagal', (res && res.message) ? res.message : 'Gagal mengubah password.', 'error');
        }
    } catch(e) {
        Swal.fire('Error', e.message, 'error');
    }
};

/**
 * Load data pegawai ke dalam form Input Data Saya (dialihkan ke form Update Data terpadu)
 */
window.loadInputDataPegawai = async function() {
    if (typeof bukaFormUpdateData === 'function') {
        bukaFormUpdateData();
    }
};

/**
 * Simpan data pegawai yang diisi oleh diri sendiri (self-edit)
 */
window.simpanDataPegawaiSelf = async function() {
    const container = document.getElementById('pegawai-input-container');
    const nip = container ? container.dataset.nip : null;
    if (!nip) return Swal.fire('Error', 'Data NIP tidak ditemukan. Refresh halaman.', 'error');

    const allPegawai = await apiCall('getAllPegawai');
    const pegawaiAsli = Array.isArray(allPegawai) ? allPegawai.find(p => String(p.nip) === String(nip)) : null;
    if (!pegawaiAsli) return Swal.fire('Error', 'Data pegawai tidak ditemukan!', 'error');

    // Cek apakah dikunci
    const isLocked = pegawaiAsli.isLocked === true || pegawaiAsli.isLocked === 'true' || pegawaiAsli.kunciData === true || pegawaiAsli.kunciData === 1 || String(pegawaiAsli.kunciData) === '1';
    if (isLocked) {
        return Swal.fire('Terkunci', 'Data Anda dikunci oleh Admin. Tidak dapat menyimpan.', 'warning');
    }

    const getValue = (id) => { const el = document.getElementById(id); return el ? el.value : (pegawaiAsli[id.replace('self-','')] || ''); };

    const jkVal = getValue('self-jenisKelamin');
    const nikahVal = getValue('self-statusNikah');
    const pasanganVal = getValue('self-namaPasangan');

    const dataUpdate = {
        ...pegawaiAsli,
        nama: getValue('self-nama'),
        nik: getValue('self-nik'),
        tempatLahir: getValue('self-tempatLahir'),
        tglLahir: getValue('self-tglLahir'),
        jenisKelamin: jkVal,
        kelamin: jkVal,
        agama: getValue('self-agama'),
        noHp: getValue('self-noHp'),
        alamat: getValue('self-alamat'),
        pendidikan: getValue('self-pendidikan'),
        jurusan: getValue('self-jurusan'),
        namaSekolah: getValue('self-namaSekolah'),
        tahunLulus: getValue('self-tahunLulus'),
        namaIbu: getValue('self-namaIbu'),
        statusNikah: nikahVal,
        statusKawin: nikahVal,
        namaPasangan: pasanganVal,
        pasanganNama: pasanganVal,
        npwp: getValue('self-npwp'),
        bpjsKes: getValue('self-bpjsKes'),
        bpjsTK: getValue('self-bpjsTK'),
        updatedAt: new Date().toISOString()
    };

    Swal.fire({ title: 'Menyimpan...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

    const res = await apiCall('savePegawai', dataUpdate);
    if (res && res.success) {
        await dbManager.forceFetchFromServer();
        Swal.fire('Berhasil!', 'Data Anda berhasil disimpan.', 'success');
    } else {
        Swal.fire('Gagal', (res && res.message) || 'Gagal menyimpan data.', 'error');
    }
};

window.bukaInputDataSendiri = async function() {
    if (typeof bukaFormUpdateData === 'function') {
        bukaFormUpdateData();
    }
};


async function exportAllToExcel(type) {
    if (typeof dbManager === 'undefined') {
        Swal.fire('Error', 'Sistem belum siap', 'error');
        return;
    }

    try {
        const allPegawai = await dbManager.getAllPegawai();
        if (!allPegawai || allPegawai.length === 0) {
            Swal.fire('Info', 'Tidak ada data pegawai.', 'info');
            return;
        }

        const workbook = new ExcelJS.Workbook();
        let fileName = "";
        let sheetsConfig = [];

        if (type === 'Aktif') {
            fileName = "Data_Pegawai_Aktif";
            sheetsConfig = [
                { name: 'PNS', statusFilter: 'Aktif', statusPegawai: 'PNS' },
                { name: 'PPPK', statusFilter: 'Aktif', statusPegawai: 'PPPK' },
                { name: 'PPPK Paruh Waktu', statusFilter: 'Aktif', statusPegawai: 'PPPK Paruh Waktu' },
                { name: 'PPPK Pusat', statusFilter: 'Aktif', statusPegawai: 'PPPK Pusat' },
                { name: 'Honorer', statusFilter: 'Aktif', statusPegawai: 'Honorer' }
            ];
        } else if (type === 'NonAktif') {
            fileName = "Data_Pegawai_Non_Aktif";
            sheetsConfig = [
                { name: 'Pensiun', statusFilter: 'Pensiun', statusPegawai: null },
                { name: 'Mutasi', statusFilter: 'Mutasi', statusPegawai: null },
                { name: 'Meninggal', statusFilter: 'Meninggal', statusPegawai: null },
                { name: 'Berhenti', statusFilter: 'Berhenti', statusPegawai: null }
            ];
        }

        const getPendidikanRow = (p) => {
            if (p.riwayatPendidikan && p.riwayatPendidikan.length > 0) {
                return p.riwayatPendidikan[0][0];
            }
            return p.pendidikan || '-';
        };

        const getMk = (p) => {
            let mk = '-';
            if (p.riwayatPangkat && p.riwayatPangkat.length > 0) {
                const lp = p.riwayatPangkat[0];
                if (lp && lp.length >= 7) mk = `${lp[5]} Thn ${lp[6]} Bln`;
            }
            if (mk === '-' && p.riwayatKGB && p.riwayatKGB.length > 0) {
                const lk = p.riwayatKGB[0];
                if (lk && lk.length >= 6) mk = `${lk[4]} Thn ${lk[5]} Bln`;
            }
            return mk;
        };

        const instansiName = document.getElementById('textSekolah')?.innerText || "INSTANSI / SEKOLAH";
        const currentYear = new Date().getFullYear();

        sheetsConfig.forEach(config => {
            let filtered = [];
            if (type === 'Aktif') {
                filtered = allPegawai.filter(p => p.statusKepegawaian === 'Aktif' && p.statusPegawai === config.statusPegawai);
            } else {
                filtered = allPegawai.filter(p => p.statusKepegawaian === config.statusFilter);
            }

            const worksheet = workbook.addWorksheet(config.name);
            
            let headers = [];
            if (type === 'Aktif') {
                headers = ['No.', 'Nama', 'NIP', 'Golongan', 'Jabatan', 'Pendidikan', 'Status Pegawai', 'Tempat Tanggal Lahir', 'Jenis Kelamin', 'Masa Kerja'];
            } else {
                if (config.name === 'Pensiun') {
                    headers = ['No.', 'NIP', 'Nama', 'Status', 'TMT Pensiun', 'Jabatan Terakhir', 'Pendidikan', 'Masa Kerja'];
                } else if (config.name === 'Mutasi') {
                    headers = ['No.', 'NIP', 'Nama', 'Status', 'TMT Mutasi', 'Keterangan Mutasi', 'Jabatan Terakhir', 'Pendidikan'];
                } else if (config.name === 'Meninggal') {
                    headers = ['No.', 'NIP', 'Nama', 'Status', 'Jabatan Terakhir', 'Tanggal Meninggal', 'Pendidikan'];
                } else if (config.name === 'Berhenti') {
                    headers = ['No.', 'NIP', 'Nama', 'Status', 'Tanggal Berhenti', 'Alasan Berhenti', 'Jabatan Terakhir', 'Pendidikan'];
                }
            }

            const totalCols = headers.length;
            const lastColLetter = typeof getExcelColumnName === 'function' ? getExcelColumnName(totalCols) : 'Z';

            worksheet.mergeCells(`A1:${lastColLetter}1`);
            const titleCell = worksheet.getCell('A1');
            titleCell.value = `${fileName.toUpperCase().replace(/_/g, ' ')} - ${config.name.toUpperCase()}`;
            titleCell.font = { name: 'Arial', size: 14, bold: true };
            titleCell.alignment = { vertical: 'middle', horizontal: 'center' };

            worksheet.mergeCells(`A2:${lastColLetter}2`);
            const schoolCell = worksheet.getCell('A2');
            schoolCell.value = instansiName;
            schoolCell.font = { name: 'Arial', size: 12, bold: true };
            schoolCell.alignment = { vertical: 'middle', horizontal: 'center' };

            worksheet.mergeCells(`A3:${lastColLetter}3`);
            const yearCell = worksheet.getCell('A3');
            yearCell.value = `TAHUN ${currentYear}`;
            yearCell.font = { name: 'Arial', size: 12, bold: true };
            yearCell.alignment = { vertical: 'middle', horizontal: 'center' };

            const headerRow = worksheet.getRow(5);
            headers.forEach((h, i) => {
                const cell = headerRow.getCell(i + 1);
                cell.value = h;
                cell.font = { bold: true };
                cell.alignment = { vertical: 'middle', horizontal: 'center' };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD3D3D3' } };
                cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
            });

            let urut = 1;
            filtered.forEach(p => {
                let rowData = [];
                if (type === 'Aktif') {
                    const ttl = (p.tempatLahir || '') + (p.tempatLahir && p.tglLahir ? ', ' : '') + (p.tglLahir || '-');
                    rowData = [
                        urut++, p.nama, p.nip, p.golongan || '-', p.jabatan || '-', getPendidikanRow(p), p.statusPegawai || '-', ttl, p.kelamin || '-', getMk(p)
                    ];
                } else {
                    if (config.name === 'Pensiun') {
                        rowData = [urut++, p.nip, p.nama, p.statusPegawai || '-', p.tmtPensiun || '-', p.jabatan || '-', getPendidikanRow(p), getMk(p)];
                    } else if (config.name === 'Mutasi') {
                        rowData = [urut++, p.nip, p.nama, p.statusPegawai || '-', p.tmtMutasi || '-', p.mutasiKe || p.keteranganMutasi || '-', p.jabatan || '-', getPendidikanRow(p)];
                    } else if (config.name === 'Meninggal') {
                        rowData = [urut++, p.nip, p.nama, p.statusPegawai || '-', p.jabatan || '-', p.tglMeninggal || p.tanggalMeninggal || '-', getPendidikanRow(p)];
                    } else if (config.name === 'Berhenti') {
                        rowData = [urut++, p.nip, p.nama, p.statusPegawai || '-', p.tanggalBerhenti || '-', p.alasanBerhenti || p.keteranganBerhenti || '-', p.jabatan || '-', getPendidikanRow(p)];
                    }
                }
                const newRow = worksheet.addRow(rowData);
                newRow.eachCell((cell) => {
                    cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
                    cell.alignment = { vertical: 'middle', wrapText: true };
                });
            });

            worksheet.columns.forEach((column, i) => {
                let maxLength = 0;
                column.eachCell({ includeEmpty: true }, (cell, rowNumber) => {
                    if (rowNumber >= 5) {
                        const val = cell.value ? cell.value.toString() : '';
                        const lines = val.split('\n');
                        lines.forEach(line => {
                            if (line.length > maxLength) {
                                maxLength = line.length;
                            }
                        });
                    }
                });
                if (i === 0) {
                    column.width = 6;
                } else {
                    column.width = Math.min(maxLength + 2, 100);
                }
            });
        });

        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        openFilePreview({
            fileName: `${fileName}.xlsx`,
            blob,
            html: workbookPreviewHtml(workbook),
            mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });

    } catch (error) {
        console.error("Export Error:", error);
        Swal.fire('Error', 'Gagal mengekspor data ke Excel.', 'error');
    }
}


document.addEventListener('input', function(e) {
    if (e.target && e.target.classList.contains('format-rupiah')) {
        let val = e.target.value.replace(/\D/g, '');
        if (val) {
            e.target.value = new Intl.NumberFormat('id-ID').format(val);
        } else {
            e.target.value = '';
        }
    }
});

function bukaFormUpdateData() {
    // Sembunyikan semua page-view
    document.querySelectorAll('.page-view').forEach(el => el.classList.add('d-none'));

    // Buat wadah view-update-data jika belum ada
    let viewUpdate = document.getElementById('view-update-data');
    if (!viewUpdate) {
        viewUpdate = document.createElement('div');
        viewUpdate.id = 'view-update-data';
        viewUpdate.className = 'page-view animate-fade-in p-2';
        const container = document.querySelector('#content-wrapper .container-fluid');
        if (container) container.appendChild(viewUpdate);
    }

    // Pindahkan konten modalPegawai ke view ini
    const modalContent = document.querySelector('#modalPegawai .modal-content') ||
                         document.querySelector('#pegawai-input-container .modal-content, #pegawai-input-container .card') ||
                         viewUpdate.querySelector('.modal-content, .card');
    if (modalContent) {
        modalContent.style.boxShadow = 'none';
        modalContent.style.border = 'none';
        modalContent.style.borderRadius = '0.5rem';
        const closeBtn = modalContent.querySelector('.btn-close');
        if (closeBtn) closeBtn.style.display = 'none';
        
        if (modalContent.parentElement !== viewUpdate) {
            viewUpdate.appendChild(modalContent);
        }
    }

    viewUpdate.classList.remove('d-none');
    
    // Muat data pegawai yang sedang login (tanpa popup karena isPegawai = true)
    const ssoToken = localStorage.getItem(TOKEN_KEY);
    let sessionNip = window.currentSessionNip;
    if (ssoToken) {
        try {
            const user = JSON.parse(ssoToken);
            sessionNip = user.username || user.nip || window.currentSessionNip;
        } catch(e) {}
    }
    if (sessionNip && typeof editPegawai === 'function') {
        editPegawai(sessionNip);
    }
}
window.bukaFormUpdateData = bukaFormUpdateData;

async function renderDashboardPegawai() {
    const container = document.getElementById('dashboard-pegawai-content');
    if (!container) return;
    const ssoToken = localStorage.getItem(TOKEN_KEY);
    if (!ssoToken) return;
    const user = JSON.parse(ssoToken);
    
    // Ambil NIP Pegawai dari token
    const nip = user.nip || user.username;

    let kgbInfo = `<div class="alert alert-secondary mb-0"><i class="fas fa-info-circle me-1"></i>Belum ada data jadwal KGB. Lengkapi Riwayat KGB di menu <b>Update Data</b>.</div>`;
    let kgbDateStr = "-";
    let gajiPokok = "-";
    let kgbStatusBadge = `<span class="badge bg-secondary">Belum Terjadwal</span>`;
    let isKgbMerah = false;
    let isKgbDiajukan = false;
    let pegawaiData = null;
    let settings = window.cachedPengaturan || {};
    let fotoPegawai = null;

    try {
        if (typeof dbManager !== 'undefined' && nip) {
            const [allPegawai, latestPeng] = await Promise.all([
                dbManager.getAllPegawai(),
                dbManager.getPengaturan().catch(() => null)
            ]);
            if (latestPeng && typeof latestPeng === 'object' && !latestPeng.success) {
                settings = latestPeng;
                window.cachedPengaturan = latestPeng;
            }
            pegawaiData = Array.isArray(allPegawai) ? allPegawai.find(p => String(p.nip) === String(nip)) : null;

            const resolvedFoto = typeof setSimpeelImageAsset === 'function'
                ? await setSimpeelImageAsset(document.getElementById('topAvatarImg'), pegawaiData?.foto, '')
                : (typeof resolveImageAssetSrc === 'function' ? resolveImageAssetSrc(pegawaiData?.foto, '') : (pegawaiData?.foto || ''));
            if (resolvedFoto && !resolvedFoto.includes('placeholder.com') && !resolvedFoto.includes('logo-simpeel.png')) {
                fotoPegawai = resolvedFoto;
                const topImg = document.getElementById('topAvatarImg');
                const topIcon = document.getElementById('topAvatarIcon');
                if (topImg) { topImg.src = fotoPegawai; topImg.classList.remove('d-none'); }
                if (topIcon) topIcon.classList.add('d-none');
            }

            if (pegawaiData) {
                const info = resolvePegawaiLatestInfoForSelf(pegawaiData);
                gajiPokok = info.gajiPokok || '-';
                const kgbDate = info.tmtKgbBaru || '';
                kgbDateStr = kgbDate
                    ? (typeof formatTanggalIndo === 'function' ? formatTanggalIndo(kgbDate) : kgbDate)
                    : '-';
                isKgbDiajukan = typeof isKgbSedangDiajukan === 'function' ? isKgbSedangDiajukan(pegawaiData) : false;

                if (kgbDate) {
                    const kDate = new Date(kgbDate);
                    const currDate = new Date();
                    if (!isNaN(kDate.getTime())) {
                        const diffDays = Math.ceil((kDate - currDate) / (1000 * 60 * 60 * 24));
                        if (isKgbDiajukan) {
                            kgbStatusBadge = `<span class="badge kgb-badge-diajukan"><i class="fas fa-paper-plane me-1"></i>Sedang Diusulkan</span>`;
                            kgbInfo = `<div class="alert mb-0 border" style="background:#f3e8ff;color:#5b21b6;border-color:#c4b5fd !important;">
                                <i class="fas fa-paper-plane me-1"></i> Usulan KGB Anda untuk TMT <b>${escapeHtml(kgbDateStr)}</b> berstatus <b>Sedang Diusulkan</b> dan sudah masuk dalam daftar Surat Pengantar Admin Sekolah.
                            </div>`;
                        } else if (diffDays < 0) {
                            isKgbMerah = true;
                            kgbStatusBadge = `<span class="badge bg-danger"><i class="fas fa-times-circle me-1"></i>Terlewat</span>`;
                            kgbInfo = `<div class="alert alert-danger mb-0 border border-danger">
                                <i class="fas fa-exclamation-circle me-1"></i> <b>Status Merah (Terlewat):</b> Jadwal KGB Anda (<b>${escapeHtml(kgbDateStr)}</b>) telah tiba/terlewat. Segera klik <b>Usul KGB</b> atau hubungi Admin via WhatsApp!
                            </div>`;
                        } else if (diffDays <= 90) {
                            isKgbMerah = true;
                            kgbStatusBadge = `<span class="badge bg-danger"><i class="fas fa-exclamation-triangle me-1"></i>Segera Proses</span>`;
                            kgbInfo = `<div class="alert alert-danger mb-0 border border-danger">
                                <i class="fas fa-exclamation-triangle me-1"></i> <b>Status Merah (Segera Proses):</b> Jadwal KGB Anda jatuh pada <b>${escapeHtml(kgbDateStr)}</b> (${diffDays} hari lagi). Segera usulkan KGB &amp; hubungi Admin Sekolah!
                            </div>`;
                        } else {
                            kgbStatusBadge = `<span class="badge bg-warning text-dark"><i class="fas fa-clock me-1"></i>Menunggu</span>`;
                            kgbInfo = `<div class="alert alert-info mb-0">
                                <i class="fas fa-info-circle me-1"></i> Jadwal KGB Anda berikutnya jatuh pada <b>${escapeHtml(kgbDateStr)}</b> (${diffDays} hari lagi).
                            </div>`;
                        }
                    }
                }
            }
        }
    } catch (e) {
        console.error("Error fetching KGB for dashboard", e);
    }

    const safePhoto = fotoPegawai ? escapeHtml(fotoPegawai) : '';
    const nipArg = escapeHtmlJsArgument(nip);
    const kgbCardBorder = isKgbMerah ? 'border-danger border-2' : (isKgbDiajukan ? 'border-primary' : '');
    const waAdmin = getAdminWhatsappInfoSelf(settings);
    const displayName = pegawaiData ? resolvePegawaiLatestInfoForSelf(pegawaiData).namaLengkap : (user.displayName || 'Pegawai');
    
    const html = `
        <div class="row">
            <div class="col-12 mb-4">
                <div class="card shadow-sm border-left-primary py-2 custom-card">
                    <div class="card-body">
                        <div class="row no-gutters align-items-center">
                            <div class="col mr-2">
                                <div class="text-xs fw-bold text-primary text-uppercase mb-1">Selamat Datang,</div>
                                <div class="h5 mb-0 fw-bold text-gray-800">${escapeHtml(displayName)}</div>
                                <div class="mt-2 text-sm text-muted">NIP: ${escapeHtml(nip || '-')} &bull; Akses informasi data kepegawaian Anda di sini.</div>
                            </div>
                            <div class="col-auto">
                                ${safePhoto
                                    ? `<img src="${safePhoto}" alt="Foto Profil" class="rounded-circle shadow-sm border border-3 border-primary" style="width:65px;height:65px;object-fit:cover;object-position:center top;">`
                                    : `<i class="fas fa-user-circle fa-3x text-gray-300"></i>`
                                }
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        <div class="row">
            <div class="col-md-6 mb-4">
                <div class="card shadow-sm h-100 ${kgbCardBorder}">
                    <div class="card-header py-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <h6 class="m-0 fw-bold ${isKgbMerah ? 'text-danger' : 'text-primary'}">
                            <i class="fas fa-money-check-dollar me-1"></i>Informasi Kenaikan Gaji Berkala (KGB)
                        </h6>
                        ${kgbStatusBadge}
                    </div>
                    <div class="card-body d-flex flex-column">
                        ${kgbInfo}
                        <ul class="list-group list-group-flush mt-3 mb-3">
                            <li class="list-group-item d-flex justify-content-between align-items-center px-0">
                                Jadwal KGB Berikutnya
                                <span class="badge ${isKgbMerah ? 'bg-danger' : 'bg-primary'} text-white rounded-pill" style="font-size:0.88rem;">${escapeHtml(kgbDateStr)}</span>
                            </li>
                            <li class="list-group-item d-flex justify-content-between align-items-center px-0 border-bottom-0">
                                Gaji Pokok Saat Ini
                                <span class="badge bg-success text-white rounded-pill" style="font-size:0.88rem;">Rp ${escapeHtml(gajiPokok)}</span>
                            </li>
                        </ul>
                        <div class="mt-auto d-flex flex-wrap gap-2">
                            <button class="btn btn-sm ${isKgbMerah ? 'btn-danger' : 'btn-primary'} fw-bold flex-fill shadow-sm" onclick="bukaModalUsulKgbPegawai(${nipArg})" type="button">
                                <i class="fas fa-paper-plane me-1"></i>Usul KGB
                            </button>
                            <button class="btn btn-sm btn-success fw-bold flex-fill shadow-sm" onclick="openWaUsulKgbAdmin(${nipArg})" type="button" title="Hubungi ${escapeHtml(waAdmin.adminName)} via WhatsApp untuk Usulkan KGB">
                                <i class="fab fa-whatsapp me-1"></i>Hubungi Admin (WA)
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-md-6 mb-4">
                <div class="card shadow-sm h-100">
                    <div class="card-header py-3">
                        <h6 class="m-0 fw-bold text-primary"><i class="fas fa-file-invoice me-1"></i>Cetak SKUMPTK</h6>
                    </div>
                    <div class="card-body text-center d-flex flex-column justify-content-center">
                        <p style="font-size:0.9rem;" class="text-muted mb-4">Silakan cetak/unduh formulir SKUMPTK (Surat Keterangan Untuk Mendapatkan Pembayaran Tunjangan Keluarga) langsung melalui tombol di bawah ini.</p>
                        <div class="d-flex flex-wrap justify-content-center gap-2">
                            <button class="btn btn-primary shadow-sm px-4 fw-bold" onclick="if(typeof cetakSkumptk === 'function') { cetakSkumptk(${nipArg}); } else { Swal.fire('Error', 'Fungsi cetak belum siap', 'error'); }">
                                <i class="fas fa-print me-1"></i> Cetak Dokumen SKUMPTK
                            </button>
                            <button class="btn btn-outline-primary shadow-sm px-3" onclick="nav('skumptk-pegawai')" type="button">
                                <i class="fas fa-external-link-alt me-1"></i> Buka Menu SKUMPTK
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    container.innerHTML = html;
}

window.renderSkumptkPegawai = async function() {
    const container = document.getElementById('skumptk-pegawai-content');
    if (!container) return;
    const ssoToken = localStorage.getItem(TOKEN_KEY);
    if (!ssoToken) return;
    const user = JSON.parse(ssoToken);
    const nip = user.nip || user.username;
    const nipArg = escapeHtmlJsArgument(nip);

    let pegawaiData = null;
    try {
        if (typeof dbManager !== 'undefined' && nip) {
            const allPegawai = await dbManager.getAllPegawai();
            pegawaiData = Array.isArray(allPegawai) ? allPegawai.find(p => String(p.nip) === String(nip)) : null;
        }
    } catch (e) {
        console.error('renderSkumptkPegawai error:', e);
    }

    const info = resolvePegawaiLatestInfoForSelf(pegawaiData);
    const statusKawin = String(pegawaiData?.statusKawin || pegawaiData?.statusNikah || '-').trim() || '-';
    const namaPasangan = String(pegawaiData?.pasanganNama || pegawaiData?.namaPasangan || '-').trim() || '-';
    const jmlAnak = Array.isArray(pegawaiData?.riwayatAnak) ? pegawaiData.riwayatAnak.length : 0;

    container.innerHTML = `
        <div class="row g-4">
            <div class="col-lg-7">
                <div class="card shadow-sm h-100">
                    <div class="card-header py-3">
                        <h6 class="m-0 fw-bold text-primary"><i class="fas fa-id-card me-1"></i>Ringkasan Data SKUMPTK Anda</h6>
                    </div>
                    <div class="card-body">
                        <div class="table-responsive">
                            <table class="table table-sm table-bordered align-middle mb-0">
                                <tbody>
                                    <tr><th style="width:38%;">Nama Lengkap</th><td class="fw-bold">${escapeHtml(info.namaLengkap)}</td></tr>
                                    <tr><th>NIP / NI PPPK</th><td>${escapeHtml(nip || '-')}</td></tr>
                                    <tr><th>Status Pegawai</th><td><span class="badge ${getStatusPegawaiBadgeClassSelf(info.statusPegawai)}">${escapeHtml(info.statusPegawai)}</span></td></tr>
                                    <tr><th>Pangkat / Golongan</th><td>${escapeHtml(info.pangkatGol)}</td></tr>
                                    <tr><th>Jabatan Terakhir</th><td>${escapeHtml(info.jabatan)}</td></tr>
                                    <tr><th>Unit Kerja</th><td>${escapeHtml(info.unitKerja)}</td></tr>
                                    <tr><th>Status Perkawinan</th><td>${escapeHtml(statusKawin)}</td></tr>
                                    <tr><th>Nama Suami / Istri</th><td>${escapeHtml(namaPasangan)}</td></tr>
                                    <tr><th>Jumlah Data Anak / Tanggungan</th><td><span class="badge bg-info text-dark">${jmlAnak} Orang</span></td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-lg-5">
                <div class="card shadow-sm h-100 border-left-primary">
                    <div class="card-header py-3">
                        <h6 class="m-0 fw-bold text-primary"><i class="fas fa-print me-1"></i>Cetak Formulir SKUMPTK</h6>
                    </div>
                    <div class="card-body d-flex flex-column justify-content-center text-center">
                        <div class="mx-auto mb-3 rounded-circle d-flex align-items-center justify-content-center bg-primary bg-opacity-10 text-primary"
                            style="width:72px;height:72px;font-size:2rem;">
                            <i class="fas fa-file-invoice"></i>
                        </div>
                        <h6 class="fw-bold mb-2">Dokumen SKUMPTK Resmi</h6>
                        <p class="text-muted small mb-4">
                            Pastikan data pasangan dan anak pada menu <strong>Update Data</strong> sudah lengkap sebelum mencetak dokumen SKUMPTK.
                        </p>
                        <div class="d-grid gap-2">
                            <button class="btn btn-primary fw-bold shadow-sm py-2" onclick="if(typeof cetakSkumptk === 'function') { cetakSkumptk(${nipArg}); } else { Swal.fire('Error', 'Fungsi cetak belum siap', 'error'); }" type="button">
                                <i class="fas fa-print me-1"></i> Cetak Dokumen SKUMPTK
                            </button>
                            <button class="btn btn-outline-secondary btn-sm fw-semibold" onclick="nav('update-data')" type="button">
                                <i class="fas fa-edit me-1"></i> Lengkapi Data Keluarga di Update Data
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
};
