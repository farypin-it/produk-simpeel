/**
 * ============================================================================
 * MODUL EKSPOR RESMI EXCEL (.XLSX A4 PRINT LAYOUT) & WORD (.DOC PROPORSIONAL)
 * UNTUK ANJAB & ABK SIMPEEL — MENGACU FORMAT RESMI CONTOH ANJAB ABK
 * ============================================================================
 * - ExcelJS: Tampilan langsung Print Layout (pageLayout), ukuran kertas A4
 *   (fitToWidth: 1), lebar kolom proporsional, border penuh, wrapText + tinggi
 *   baris otomatis, rumus Excel aktif (=F*G, =H/1250, =SUM), & lengkap 16 poin.
 * - Word (.doc): Layout berbasis tabel & <colgroup> persentase (tanpa flexbox
 *   agar 100% stabil dan cantik saat dibuka di Microsoft Word A4 Portrait/Landscape).
 * ============================================================================
 */

(function () {
    const THIN_BORDER = {
        top: { style: 'thin', color: { argb: 'FF0F172A' } },
        left: { style: 'thin', color: { argb: 'FF0F172A' } },
        bottom: { style: 'thin', color: { argb: 'FF0F172A' } },
        right: { style: 'thin', color: { argb: 'FF0F172A' } }
    };

    const HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    const SUBTOTAL_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    const ACCENT_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } };
    const DARK_HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    const GREEN_HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } };
    const INFO_HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBAE6FD' } };

    function esc(val) {
        return String(val ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function sanitizeCell(v) {
        if (typeof v !== 'string') return v;
        const t = v.trim();
        if (!t || t === '-' || /^-\d+(?:[.,]\d+)?$/.test(t)) return v;
        return /^[=+\-@]/.test(t) ? "'" + v : v;
    }

    function estimateRowHeight(textsAndWidths, baseLineHeight = 14.5, minHeight = 20) {
        let maxLines = 1;
        textsAndWidths.forEach(([txt, colChars]) => {
            const s = String(txt ?? '');
            if (!s) return;
            const effectiveWidth = Math.max(8, Number(colChars || 20) - 2);
            const paragraphs = s.split(/\r?\n/);
            let totalLines = 0;
            paragraphs.forEach(p => {
                totalLines += Math.max(1, Math.ceil(p.length / effectiveWidth));
            });
            if (totalLines > maxLines) maxLines = totalLines;
        });
        return Math.max(minHeight, Math.min(260, maxLines * baseLineHeight + 6));
    }

    function applyA4PrintLayout(ws, landscape = false, printArea = '') {
        ws.views = [{
            style: 'pageLayout',
            showGridLines: true,
            zoomScale: 80
        }];
        ws.pageSetup = {
            paperSize: 9, // A4
            orientation: landscape ? 'landscape' : 'portrait',
            scale: 80,
            fitToPage: false,
            horizontalCentered: true,
            margins: {
                left: 0.35,
                right: 0.35,
                top: 0.4,
                bottom: 0.4,
                header: 0.15,
                footer: 0.15
            }
        };
        if (printArea) {
            ws.pageSetup.printArea = printArea;
        }
    }

    function readRenderedImgToBase64Png(imgEl, maxSize = 200) {
        try {
            if (!imgEl || !imgEl.complete || !imgEl.naturalWidth) return '';
            const w = imgEl.naturalWidth;
            const h = imgEl.naturalHeight;
            const scale = Math.min(1, maxSize / Math.max(w, h));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(w * scale));
            canvas.height = Math.max(1, Math.round(h * scale));
            const ctx2d = canvas.getContext('2d');
            ctx2d.drawImage(imgEl, 0, 0, canvas.width, canvas.height);
            return canvas.toDataURL('image/png');
        } catch (_) {
            return '';
        }
    }

    async function resolveLogoToBase64Png(rawSrc, domFallbackIds = []) {
        const raw = String(rawSrc || '').trim();
        if (!raw || raw.includes('logo-simpeel.png')) return '';
        if (/^data:image\/(png|jpeg|jpg|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(raw)) {
            return raw.replace(/\s+/g, '');
        }
        // Konversi format data:image lain (mis. webp / svg) ke PNG agar 100% kompatibel dengan MS Word & ExcelJS
        if (raw.startsWith('data:image/') && typeof convertImageToBase64 === 'function') {
            try {
                const png = await convertImageToBase64(raw, 220, 'image/png');
                if (png && /^data:image\/(png|jpeg|jpg);base64,/i.test(png)) return png.replace(/\s+/g, '');
            } catch (_) {}
        }

        const resolved = (typeof resolveImageAssetSrc === 'function')
            ? String(resolveImageAssetSrc(raw, '') || '').trim()
            : raw;

        // 1. Jika logo berasal dari Google Drive di mode Web Online, ambil Base64 langsung via GAS apiCall('getFile') (bebas CORS)
        const parts = raw.split('|').map(x => x.trim()).filter(Boolean);
        const driveUrl = parts.find(p => /drive\.google\.com/i.test(p) && /^https?:\/\//i.test(p))
            || (/drive\.google\.com/i.test(resolved) ? resolved : '');
        const driveIdMatch = driveUrl
            ? (driveUrl.match(/\/file\/d\/([-\w]{25,})/) || driveUrl.match(/[?&]id=([-\w]{25,})/) || driveUrl.match(/[-\w]{25,}/))
            : null;
        if (driveIdMatch && typeof apiCall === 'function' && !(typeof isElectron !== 'undefined' && isElectron)) {
            try {
                const res = await apiCall('getFile', { fileId: driveIdMatch[1] || driveIdMatch[0], url: driveUrl });
                if (res?.success && res.data?.base64Data) {
                    const mime = String(res.data.mimeType || 'image/png').toLowerCase();
                    const dataUri = `data:${mime};base64,${String(res.data.base64Data).replace(/\s+/g, '')}`;
                    if (/^data:image\/(png|jpeg|jpg|gif);base64,/i.test(dataUri)) return dataUri;
                    if (typeof convertImageToBase64 === 'function') {
                        const png = await convertImageToBase64(dataUri, 220, 'image/png');
                        if (png && /^data:image\/(png|jpeg|jpg);base64,/i.test(png)) return png.replace(/\s+/g, '');
                    }
                }
            } catch (_) {}
        }

        // 2. Coba gunakan convertImageToBase64 bawaan SiMPeEL (untuk URL publik / local file)
        if (typeof convertImageToBase64 === 'function' && resolved && /^https?:\/\//i.test(resolved)) {
            try {
                const b64 = await convertImageToBase64(resolved, 220, 'image/png');
                if (b64 && /^data:image\/(png|jpeg|jpg);base64,/i.test(b64)) return b64.replace(/\s+/g, '');
            } catch (_) {}
        }

        // 3. Fallback: ambil dari elemen <img> yang sudah ter-render di DOM SiMPeEL (termasuk blob: URL hasil setSimpeelImageAsset)
        if (typeof document !== 'undefined' && Array.isArray(domFallbackIds)) {
            for (const id of domFallbackIds) {
                const el = document.getElementById(id);
                if (el && el.src && !String(el.src).includes('logo-simpeel.png')) {
                    if (/^data:image\/(png|jpeg|jpg|gif);base64,/i.test(String(el.src))) {
                        return String(el.src).replace(/\s+/g, '');
                    }
                    const drawn = readRenderedImgToBase64Png(el, 220);
                    if (drawn && /^data:image\/(png|jpeg|jpg);base64,/i.test(drawn)) return drawn;
                }
            }
        }
        return '';
    }

    async function enrichProfileWithEmbeddedLogos(profile) {
        const p = { ...(profile || {}) };
        p.logoInstansi = await resolveLogoToBase64Png(p.logoInstansi, ['previewLogoInstansi', 'imgInstansi']);
        p.logoSekolah = await resolveLogoToBase64Png(p.logoSekolah, ['previewLogoSekolah', 'imgSekolah', 'sidebar-sekolah-logo', 'mobile-top-sekolah-logo']);
        return p;
    }

    /**
     * Kemas dokumen HTML menjadi format MHTML (.doc) menggunakan Content-ID (cid:)
     * mengikuti pola standar Microsoft Word & import.js SiMPeEL agar logo KOP
     * 100% tertanam offline dan bebas error "The linked image cannot be displayed".
     */
    function packHtmlToWordMhtml(htmlStr) {
        const boundary = '----=_NextPart_SIMPEEL_WORD_001';
        const parts = [];
        let imgIndex = 0;

        // Ubah setiap <img ... src="data:image/..."> menjadi part MIME dengan Content-ID (cid:)
        const cleanedHtml = String(htmlStr || '').replace(
            /<img\b([^>]*?)\bsrc=(["'])([^"']+)\2([^>]*?)>/gi,
            (full, before, quote, srcVal, after) => {
                const m = String(srcVal || '').trim().match(/^data:(image\/(?:png|jpeg|jpg|gif));base64,([A-Za-z0-9+/=\s]+)$/i);
                if (!m) {
                    // Hapus <img> eksternal yang tidak tertanam agar MS Word tidak menampilkan kotak merah error
                    return '';
                }
                imgIndex++;
                const mime = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase();
                const rawB64 = m[2].replace(/\s+/g, '');
                const wrappedB64 = rawB64.replace(/.{1,76}/g, '$&\r\n');
                const cid = `simpeel_img_${imgIndex}`;
                parts.push(
                    `--${boundary}\r\n` +
                    `Content-Type: ${mime}\r\n` +
                    `Content-Transfer-Encoding: base64\r\n` +
                    `Content-ID: <${cid}>\r\n\r\n` +
                    `${wrappedB64}\r\n`
                );
                return `<img${before}src="cid:${cid}"${after}>`;
            }
        );

        return (
            `MIME-Version: 1.0\r\n` +
            `Content-Type: multipart/related; boundary="${boundary}"\r\n\r\n` +
            `--${boundary}\r\n` +
            `Content-Type: text/html; charset="utf-8"\r\n` +
            `Content-Transfer-Encoding: 8bit\r\n\r\n` +
            `${cleanedHtml}\r\n\r\n` +
            parts.join('') +
            `--${boundary}--\r\n`
        );
    }

    function styleRangeBorder(ws, rowNum, startCol, endCol, opts = {}) {
        for (let c = startCol; c <= endCol; c++) {
            const cell = ws.getRow(rowNum).getCell(c);
            cell.border = THIN_BORDER;
            if (opts.fill) cell.fill = opts.fill;
            if (opts.font) cell.font = opts.font;
            if (opts.alignment) cell.alignment = opts.alignment;
        }
    }

    function tryEmbedKopLogos(wb, ws, p, totalCols, kopEndRow) {
        try {
            const addBase64Logo = (rawUri, colPos) => {
                const s = String(rawUri || '').trim();
                const m = s.match(/^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=\s]+)$/i);
                if (!m) return;
                const ext = m[1].toLowerCase() === 'jpg' ? 'jpeg' : m[1].toLowerCase();
                const imgId = wb.addImage({ base64: m[2].replace(/\s+/g, ''), extension: ext });
                ws.addImage(imgId, {
                    tl: { col: colPos, row: 0.15 },
                    ext: { width: 56, height: 56 }
                });
            };
            if (p.logoInstansi) addBase64Logo(p.logoInstansi, 0.15);
            if (p.logoSekolah) addBase64Logo(p.logoSekolah, Math.max(1, totalCols - 1.05));
        } catch (_) {}
        return kopEndRow;
    }

    function writeKopToWorksheet(wb, ws, p, totalCols) {
        const contacts = [];
        if (p.emailSekolah) contacts.push(`Email: ${p.emailSekolah}`);
        if (p.noHpSekolah) contacts.push(`Telp: ${p.noHpSekolah}`);
        if (p.websiteSekolah) contacts.push(`Web: ${p.websiteSekolah}`);

        const lines = [];
        if (p.jptMadya) lines.push({ text: p.jptMadya.toUpperCase(), size: 11, bold: true, height: 18 });
        if (p.jptPratama) lines.push({ text: p.jptPratama.toUpperCase(), size: 11, bold: true, height: 18 });
        if (p.namaSekolah) lines.push({ text: p.namaSekolah.toUpperCase(), size: 13.5, bold: true, height: 22 });
        if (p.alamat) lines.push({ text: p.alamat, size: 9, bold: false, height: 16 });
        if (contacts.length) lines.push({ text: contacts.join(' • '), size: 8.5, bold: false, height: 15 });

        let r = 1;
        if (lines.length === 0) return 1;

        // Pastikan tinggi total KOP cukup lega (min 64pt) agar logo 56x56px duduk sempurna
        const sumH = lines.reduce((acc, ln) => acc + ln.height, 0);
        if (sumH < 64 && lines.length > 0) {
            lines[lines.length - 1].height += (64 - sumH);
        }

        lines.forEach((ln, idx) => {
            ws.mergeCells(r, 1, r, totalCols);
            const cell = ws.getRow(r).getCell(1);
            cell.value = sanitizeCell(ln.text);
            cell.font = { name: 'Arial', size: ln.size, bold: ln.bold, color: { argb: 'FF0F172A' } };
            cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
            ws.getRow(r).height = ln.height;

            if (idx === lines.length - 1) {
                for (let c = 1; c <= totalCols; c++) {
                    ws.getRow(r).getCell(c).border = {
                        bottom: { style: 'double', color: { argb: 'FF0F172A' } }
                    };
                }
            }
            r++;
        });

        tryEmbedKopLogos(wb, ws, p, totalCols, r - 1);
        ws.getRow(r).height = 8;
        return r + 1;
    }

    async function downloadExcelWorkbook(wb, filename) {
        const buffer = await wb.xlsx.writeBuffer();
        const blob = new Blob([buffer], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });
        if (typeof saveAs === 'function') {
            saveAs(blob, filename);
        } else {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
        }
    }

    // =========================================================================
    // 1. EKSPOR EXCEL LENGKAP 16 POIN ANJAB & ABK (FORMAT CONTOH ANJAB ABK, A4)
    // =========================================================================
    async function createSingleAnjabWorkbook(j, ctx) {
        const ExcelJS = window.ExcelJS;
        const wb = new ExcelJS.Workbook();
        wb.creator = 'SiMPeEL Hybrid';
        wb.created = new Date();

        const p = await enrichProfileWithEmbeddedLogos(ctx.profile);
        const cleanName = ctx.formatDisplayJabatanNama(j);
        const sheetName = (cleanName.replace(/[\\/?*[\]:]/g, '').trim() || 'ANJAB').slice(0, 31);
        const ws = wb.addWorksheet(sheetName);
        applyA4PrintLayout(ws, false);

        // 10 Kolom Proporsional (A..J = 108.5 karakter, pas 1 halaman A4 Portrait pada scale 80%):
        // A(4.5: No) | B(4.5: Sub) | C(19.5: Label) | D(3: :) | E(25: Isi/Uraian) | F(11.5: Hasil) | G(9.5: Beban) | H(9.5: Waktu) | I(10.5: Efektif) | J(11: Kebutuhan)
        const colWidths = [4.5, 4.5, 19.5, 3, 25, 11.5, 9.5, 9.5, 10.5, 11];
        colWidths.forEach((w, idx) => { ws.getColumn(idx + 1).width = w; });
        const TOTAL_COLS = 10;

        const jamStd = Math.max(1, Number(p.jamEfektif || 1250));
        const anjab = j.anjab || {};
        const diklatList = Array.isArray(anjab.diklat) && anjab.diklat.length ? anjab.diklat : ['-'];
        const bahanList = Array.isArray(anjab.bahanKerja) ? anjab.bahanKerja : [];
        const perangkatList = Array.isArray(anjab.perangkatKerja) ? anjab.perangkatKerja : [];
        const tjList = Array.isArray(anjab.tanggungJawab) && anjab.tanggungJawab.length ? anjab.tanggungJawab : ['Keberhasilan pelaksanaan tugas.'];
        const wewList = Array.isArray(anjab.wewenang) && anjab.wewenang.length ? anjab.wewenang : ['Memberi saran kepada atasan.'];
        const korList = Array.isArray(anjab.korelasiJabatan) ? anjab.korelasiJabatan : [];
        const lingList = Array.isArray(anjab.lingkunganKerja) ? anjab.lingkunganKerja : [];
        const resList = Array.isArray(anjab.resikoBahaya) && anjab.resikoBahaya.length ? anjab.resikoBahaya : [{ fisikMental: '-', penyebab: '-' }];
        const sl = anjab.syaratLain || {};
        const pemangku = ctx.pemangku || [];

        let r = writeKopToWorksheet(wb, ws, p, TOTAL_COLS);

        // JUDUL
        ws.mergeCells(r, 1, r, TOTAL_COLS);
        const titleCell = ws.getRow(r).getCell(1);
        titleCell.value = 'INFORMASI JABATAN';
        titleCell.font = { name: 'Arial', size: 12, bold: true, underline: true, color: { argb: 'FF0F172A' } };
        titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
        ws.getRow(r).height = 22;
        r += 2;

        const addSectionHeader = (noStr, label) => {
            const row = ws.getRow(r);
            row.getCell(1).value = noStr;
            row.getCell(1).font = { name: 'Arial', size: 10, bold: true };
            row.getCell(1).alignment = { horizontal: 'center', vertical: 'top' };
            ws.mergeCells(r, 2, r, TOTAL_COLS);
            row.getCell(2).value = sanitizeCell(label);
            row.getCell(2).font = { name: 'Arial', size: 10, bold: true };
            row.getCell(2).alignment = { horizontal: 'left', vertical: 'top' };
            row.height = 19;
            r++;
        };

        const addMetaRow = (noStr, label, val, opts = {}) => {
            const row = ws.getRow(r);
            row.getCell(1).value = noStr;
            row.getCell(1).font = { name: 'Arial', size: 10, bold: true };
            row.getCell(1).alignment = { horizontal: 'center', vertical: 'top' };

            ws.mergeCells(r, 2, r, 3);
            row.getCell(2).value = sanitizeCell(label);
            row.getCell(2).font = { name: 'Arial', size: 10, bold: true };
            row.getCell(2).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };

            row.getCell(4).value = ':';
            row.getCell(4).font = { name: 'Arial', size: 10, bold: true };
            row.getCell(4).alignment = { horizontal: 'center', vertical: 'top' };

            ws.mergeCells(r, 5, r, TOTAL_COLS);
            row.getCell(5).value = sanitizeCell(val);
            row.getCell(5).font = { name: 'Arial', size: 10, bold: Boolean(opts.boldVal), color: opts.color ? { argb: opts.color } : undefined };
            row.getCell(5).alignment = { horizontal: opts.justify ? 'justify' : 'left', vertical: 'top', wrapText: true };
            row.height = estimateRowHeight([[val, 78]], 14.5, 19);
            r++;
        };

        const addSubMetaRow = (letter, label, val) => {
            const row = ws.getRow(r);
            row.getCell(2).value = letter;
            row.getCell(2).font = { name: 'Arial', size: 10 };
            row.getCell(2).alignment = { horizontal: 'center', vertical: 'top' };

            row.getCell(3).value = sanitizeCell(label);
            row.getCell(3).font = { name: 'Arial', size: 10 };
            row.getCell(3).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };

            row.getCell(4).value = ':';
            row.getCell(4).font = { name: 'Arial', size: 10 };
            row.getCell(4).alignment = { horizontal: 'center', vertical: 'top' };

            ws.mergeCells(r, 5, r, TOTAL_COLS);
            row.getCell(5).value = sanitizeCell(val);
            row.getCell(5).font = { name: 'Arial', size: 10 };
            row.getCell(5).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
            row.height = estimateRowHeight([[val, 78]], 14.5, 18);
            r++;
        };

        // 1. NAMA JABATAN
        const namaJabFull = (j.namaAnjab && j.namaAnjab !== cleanName && j.namaAnjab !== j.nama)
            ? `${cleanName} (Jabatan Tugas: ${j.namaAnjab})`
            : cleanName;
        addMetaRow('1.', 'NAMA JABATAN', namaJabFull, { boldVal: true });

        // 2. KODE JABATAN
        addMetaRow('2.', 'KODE JABATAN', p.kodeSekolah || '-');

        // 3. UNIT KERJA
        addSectionHeader('3.', 'UNIT KERJA');
        const unitItems = [
            ['JPT Madya', p.jptMadya],
            ['JPT Pratama', p.jptPratama],
            ['Administrator', p.administrator],
            ['Pengawas', j.subKategori === 'Staf TU' ? 'Kepala Sub Bagian Tata Usaha' : p.pengawas]
        ].filter(it => String(it[1] || '').trim());
        if (unitItems.length === 0) addSubMetaRow('a.', 'Unit Kerja', '-');
        else unitItems.forEach((it, idx) => addSubMetaRow(`${String.fromCharCode(97 + idx)}.`, it[0], it[1]));

        // 4. IKHTISAR JABATAN
        addMetaRow('4.', 'IKHTISAR JABATAN', j.ikhtisar || '-', { justify: true });

        // 5. SYARAT JABATAN
        addSectionHeader('5.', 'SYARAT JABATAN');
        addSubMetaRow('a.', 'Pendidikan', j.kualifikasiPendidikan || '-');
        addSubMetaRow('b.', 'Diklat', diklatList.map((d, i) => `${i + 1}. ${d}`).join('\n'));
        addSubMetaRow('c.', 'Pengalaman', anjab.pengalaman || '-');

        ws.getRow(r).height = 7;
        r++;

        // 6. TUGAS POKOK (Tabel 7 kolom: A=NO, B..E=URAIAN TUGAS, F=HASIL, G=BEBAN 1 THN, H=WAKTU JAM, I=WAKTU EFEKTIF, J=KEBUTUHAN)
        addSectionHeader('6.', 'TUGAS POKOK');
        const hTugasRow = ws.getRow(r);
        ws.mergeCells(r, 2, r, 5);
        hTugasRow.getCell(1).value = 'NO';
        hTugasRow.getCell(2).value = 'URAIAN TUGAS';
        hTugasRow.getCell(6).value = 'HASIL KERJA';
        hTugasRow.getCell(7).value = 'BEBAN\n1 THN';
        hTugasRow.getCell(8).value = 'WAKTU\n(JAM)';
        hTugasRow.getCell(9).value = 'WAKTU\nEFEKTIF';
        hTugasRow.getCell(10).value = `KEBUTUHAN\n(${jamStd})`;
        styleRangeBorder(ws, r, 1, TOTAL_COLS, {
            fill: HEADER_FILL,
            font: { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF0F172A' } },
            alignment: { horizontal: 'center', vertical: 'middle', wrapText: true }
        });
        hTugasRow.height = 30;
        r++;

        const tugasStartRow = r;
        const tugasList = Array.isArray(j.tugasPokok) ? j.tugasPokok : [];
        tugasList.forEach((t, idx) => {
            const row = ws.getRow(r);
            ws.mergeCells(r, 2, r, 5);
            const beban = Number(t.bebanKerja || 0);
            const waktu = Number(t.waktuPenyelesaian || 0);
            const we = beban * waktu;
            const kp = Number((we / jamStd).toFixed(4));

            row.getCell(1).value = idx + 1;
            row.getCell(2).value = sanitizeCell(t.uraian || '-');
            row.getCell(6).value = sanitizeCell(t.hasilKerja || '-');
            row.getCell(7).value = beban;
            row.getCell(8).value = waktu;
            row.getCell(9).value = { formula: `G${r}*H${r}`, result: we };
            row.getCell(10).value = { formula: `I${r}/${jamStd}`, result: kp };

            styleRangeBorder(ws, r, 1, TOTAL_COLS, { font: { name: 'Arial', size: 9.5 } });
            row.getCell(1).alignment = { horizontal: 'center', vertical: 'top' };
            row.getCell(2).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
            row.getCell(6).alignment = { horizontal: 'center', vertical: 'top', wrapText: true };
            row.getCell(7).alignment = { horizontal: 'center', vertical: 'top' };
            row.getCell(8).alignment = { horizontal: 'center', vertical: 'top' };
            row.getCell(9).alignment = { horizontal: 'center', vertical: 'top' };
            row.getCell(9).font = { name: 'Arial', size: 9.5, bold: true };
            row.getCell(10).alignment = { horizontal: 'center', vertical: 'top' };
            row.getCell(10).numFmt = '0.000';
            row.getCell(10).font = { name: 'Arial', size: 9.5, bold: true };

            row.height = estimateRowHeight([[t.uraian, 52], [t.hasilKerja, 12]], 14, 20);
            r++;
        });
        const tugasEndRow = r - 1;

        // Subtotal Waktu Efektif & ABK
        const totJamVal = Number(j.totalWaktuEfektif || 0);
        const totAbkVal = Number(j.kebutuhanAbk || 0);
        ws.mergeCells(r, 1, r, 8);
        const subRow = ws.getRow(r);
        subRow.getCell(1).value = 'JUMLAH WAKTU EFEKTIF & KEBUTUHAN ABK';
        subRow.getCell(9).value = tugasList.length > 0 ? { formula: `SUM(I${tugasStartRow}:I${tugasEndRow})`, result: totJamVal } : totJamVal;
        subRow.getCell(10).value = tugasList.length > 0 ? { formula: `SUM(J${tugasStartRow}:J${tugasEndRow})`, result: totAbkVal } : totAbkVal;
        styleRangeBorder(ws, r, 1, TOTAL_COLS, {
            fill: SUBTOTAL_FILL,
            font: { name: 'Arial', size: 9.5, bold: true }
        });
        subRow.getCell(1).alignment = { horizontal: 'right', vertical: 'middle' };
        subRow.getCell(9).alignment = { horizontal: 'center', vertical: 'middle' };
        subRow.getCell(10).alignment = { horizontal: 'center', vertical: 'middle' };
        subRow.getCell(10).numFmt = '0.000';
        subRow.height = 21;
        r++;

        // Formasi Kebutuhan (K) & Eksisting (B)
        ws.mergeCells(r, 1, r, 8);
        ws.mergeCells(r, 9, r, 10);
        const formasiRow = ws.getRow(r);
        formasiRow.getCell(1).value = 'FORMASI KEBUTUHAN BULAT (K) & PEGAWAI EKSISTING SIMPEEL (B)';
        formasiRow.getCell(9).value = `K: ${Number(j.kebutuhanBulat || 0)} Orang • B: ${pemangku.length} Orang`;
        styleRangeBorder(ws, r, 1, TOTAL_COLS, {
            fill: ACCENT_FILL,
            font: { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF1E3A8A' } }
        });
        formasiRow.getCell(1).alignment = { horizontal: 'right', vertical: 'middle' };
        formasiRow.getCell(9).alignment = { horizontal: 'center', vertical: 'middle' };
        formasiRow.height = 21;
        r += 2;

        // Helper tabel 3 kolom (NO | KOL1 | KOL2) -> A(1), B..E(2..5), F..J(6..10)
        const addThreeColTable = (secNo, secTitle, h1, h2, items, getNo, getC1, getC2) => {
            addSectionHeader(secNo, secTitle);
            ws.mergeCells(r, 2, r, 5);
            ws.mergeCells(r, 6, r, TOTAL_COLS);
            const hr = ws.getRow(r);
            hr.getCell(1).value = 'NO';
            hr.getCell(2).value = h1;
            hr.getCell(6).value = h2;
            styleRangeBorder(ws, r, 1, TOTAL_COLS, {
                fill: HEADER_FILL,
                font: { name: 'Arial', size: 9.5, bold: true },
                alignment: { horizontal: 'center', vertical: 'middle', wrapText: true }
            });
            hr.height = 22;
            r++;

            const safeItems = items.length ? items : [{}];
            safeItems.forEach((it, idx) => {
                ws.mergeCells(r, 2, r, 5);
                ws.mergeCells(r, 6, r, TOTAL_COLS);
                const row = ws.getRow(r);
                const v1 = items.length ? getC1(it) : '-';
                const v2 = items.length ? getC2(it) : '-';
                row.getCell(1).value = getNo(idx);
                row.getCell(2).value = sanitizeCell(v1 || '-');
                row.getCell(6).value = sanitizeCell(v2 || '-');
                styleRangeBorder(ws, r, 1, TOTAL_COLS, { font: { name: 'Arial', size: 9.5 } });
                row.getCell(1).alignment = { horizontal: 'center', vertical: 'top' };
                row.getCell(2).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
                row.getCell(6).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
                row.height = estimateRowHeight([[v1, 52], [v2, 52]], 14, 19);
                r++;
            });
            ws.getRow(r).height = 7;
            r++;
        };

        // 7. BAHAN KERJA
        addThreeColTable('7.', 'BAHAN KERJA', 'BAHAN KERJA', 'PENGGUNAAN DALAM TUGAS', bahanList, i => i + 1, x => x.bahan, x => x.penggunaan);

        // 8. PERANGKAT KERJA
        addThreeColTable('8.', 'PERANGKAT KERJA', 'PERANGKAT KERJA', 'PENGGUNAAN DALAM TUGAS', perangkatList, i => i + 1, x => x.perangkat, x => x.penggunaan);

        // 9. TANGGUNG JAWAB
        addSectionHeader('9.', 'TANGGUNG JAWAB');
        tjList.forEach((t, idx) => {
            const row = ws.getRow(r);
            row.getCell(2).value = `${String.fromCharCode(97 + idx)}.`;
            row.getCell(2).font = { name: 'Arial', size: 10 };
            row.getCell(2).alignment = { horizontal: 'center', vertical: 'top' };
            ws.mergeCells(r, 3, r, TOTAL_COLS);
            row.getCell(3).value = sanitizeCell(t);
            row.getCell(3).font = { name: 'Arial', size: 10 };
            row.getCell(3).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
            row.height = estimateRowHeight([[t, 95]], 14.5, 18);
            r++;
        });
        ws.getRow(r).height = 7;
        r++;

        // 10. WEWENANG
        addSectionHeader('10.', 'WEWENANG');
        wewList.forEach((w, idx) => {
            const row = ws.getRow(r);
            row.getCell(2).value = `${String.fromCharCode(97 + idx)}.`;
            row.getCell(2).font = { name: 'Arial', size: 10 };
            row.getCell(2).alignment = { horizontal: 'center', vertical: 'top' };
            ws.mergeCells(r, 3, r, TOTAL_COLS);
            row.getCell(3).value = sanitizeCell(w);
            row.getCell(3).font = { name: 'Arial', size: 10 };
            row.getCell(3).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
            row.height = estimateRowHeight([[w, 95]], 14.5, 18);
            r++;
        });
        ws.getRow(r).height = 7;
        r++;

        // 11. KORELASI JABATAN (4 kolom: A=NO, B..D=JABATAN, E..G=UNIT KERJA/INSTANSI, H..J=DALAM HAL)
        addSectionHeader('11.', 'KORELASI JABATAN');
        ws.mergeCells(r, 2, r, 4);
        ws.mergeCells(r, 5, r, 7);
        ws.mergeCells(r, 8, r, TOTAL_COLS);
        const hKor = ws.getRow(r);
        hKor.getCell(1).value = 'NO';
        hKor.getCell(2).value = 'JABATAN';
        hKor.getCell(5).value = 'UNIT KERJA / INSTANSI';
        hKor.getCell(8).value = 'DALAM HAL';
        styleRangeBorder(ws, r, 1, TOTAL_COLS, {
            fill: HEADER_FILL,
            font: { name: 'Arial', size: 9.5, bold: true },
            alignment: { horizontal: 'center', vertical: 'middle', wrapText: true }
        });
        hKor.height = 22;
        r++;
        (korList.length ? korList : [{ jabatan: '-', instansi: '-', dalamHal: '-' }]).forEach((k, idx) => {
            ws.mergeCells(r, 2, r, 4);
            ws.mergeCells(r, 5, r, 7);
            ws.mergeCells(r, 8, r, TOTAL_COLS);
            const row = ws.getRow(r);
            row.getCell(1).value = String.fromCharCode(97 + idx);
            row.getCell(2).value = sanitizeCell(k.jabatan || '-');
            row.getCell(5).value = sanitizeCell(k.instansi || '-');
            row.getCell(8).value = sanitizeCell(k.dalamHal || '-');
            styleRangeBorder(ws, r, 1, TOTAL_COLS, { font: { name: 'Arial', size: 9.5 } });
            row.getCell(1).alignment = { horizontal: 'center', vertical: 'top' };
            row.getCell(2).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
            row.getCell(5).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
            row.getCell(8).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
            row.height = estimateRowHeight([[k.jabatan, 26], [k.instansi, 45], [k.dalamHal, 32]], 14, 19);
            r++;
        });
        ws.getRow(r).height = 7;
        r++;

        // 12. KONDISI LINGKUNGAN KERJA
        addThreeColTable('12.', 'KONDISI LINGKUNGAN KERJA', 'ASPEK', 'FAKTOR', lingList, i => String.fromCharCode(97 + i), x => x.aspek, x => x.faktor);

        // 13. RESIKO BAHAYA
        addThreeColTable('13.', 'RESIKO BAHAYA', 'FISIK / MENTAL', 'PENYEBAB', resList, i => String.fromCharCode(97 + i), x => x.fisikMental, x => x.penyebab);

        // 14. SYARAT JABATAN LAIN
        addSectionHeader('14.', 'SYARAT JABATAN LAIN');
        addSubMetaRow('a.', 'Keterampilan Kerja', sl.keterampilan || 'Memiliki penilaian kinerja yang baik.');
        addSubMetaRow('b.', 'Bakat Kerja', sl.bakat || 'G, V');
        addSubMetaRow('c.', 'Temperamen Kerja', sl.temperamen || 'D, P');
        addSubMetaRow('d.', 'Minat Kerja', sl.minat || '1b, 3a');
        addSubMetaRow('e.', 'Upaya Fisik', sl.upayaFisik || 'Berdiri, berjalan, duduk, berbicara.');
        addSubMetaRow('f.', 'Kondisi Fisik', sl.kondisiFisik || 'Laki-laki/Perempuan | Sehat Jasmani dan Rohani');
        addSubMetaRow('g.', 'Fungsi Pekerjaan', sl.fungsiPekerjaan || 'D2, O2, B3');
        ws.getRow(r).height = 7;
        r++;

        // 15. PRESTASI KERJA
        addMetaRow('15.', 'PRESTASI KERJA', anjab.prestasiKerja || 'Baik, Sangat Baik.', { boldVal: true });

        // 16. KELAS JABATAN
        addMetaRow('16.', 'KELAS JABATAN', `Kelas ${j.kelasJabatan ?? '-'}`, { boldVal: true, color: 'FF1E3A8A' });

        r += 2;

        // BLOK PEMANGKU JABATAN (KIRI) & TANDA TANGAN KEPALA SEKOLAH (KANAN)
        const sigStartRow = r;
        const leftLines = [
            { text: `Pemangku Jabatan Saat Ini (B = ${pemangku.length}):`, bold: true },
            ...(pemangku.length > 0 ? pemangku.map((nm, i) => ({ text: `${i + 1}. ${nm}`, bold: false })) : [{ text: '(Belum Terisi)', bold: false }])
        ];
        const rightLines = [
            { text: `${p.kabupaten ? p.kabupaten + ', ' : ''}Tahun ${ctx.activeYear}`, bold: false },
            { text: `Kepala ${p.namaSekolah || 'Sekolah'}`, bold: true },
            { text: '', bold: false },
            { text: '', bold: false },
            { text: '', bold: false },
            { text: p.namaKepsek || '-', bold: true, underline: true },
            { text: `NIP. ${p.nipKepsek || '-'}`, bold: false }
        ];
        const maxSigLines = Math.max(leftLines.length, rightLines.length);
        for (let i = 0; i < maxSigLines; i++) {
            const rowNum = sigStartRow + i;
            const row = ws.getRow(rowNum);
            ws.mergeCells(rowNum, 1, rowNum, 5);
            ws.mergeCells(rowNum, 6, rowNum, TOTAL_COLS);
            if (leftLines[i]) {
                row.getCell(1).value = sanitizeCell(leftLines[i].text);
                row.getCell(1).font = { name: 'Arial', size: 10, bold: leftLines[i].bold };
                row.getCell(1).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
            }
            if (rightLines[i]) {
                row.getCell(6).value = sanitizeCell(rightLines[i].text);
                row.getCell(6).font = { name: 'Arial', size: 10, bold: rightLines[i].bold, underline: Boolean(rightLines[i].underline) };
                row.getCell(6).alignment = { horizontal: 'center', vertical: 'top', wrapText: true };
            }
            row.height = 18;
        }

        const lastRow = sigStartRow + maxSigLines;
        ws.pageSetup.printArea = `A1:J${lastRow}`;
        return wb;
    }

    // =========================================================================
    // 2. EKSPOR EXCEL PETA JABATAN & DAFTAR NOMENKLATUR (2 SHEET, A4 LANDSCAPE)
    // =========================================================================
    async function createPetaAndNomenklaturWorkbook(ctx) {
        const ExcelJS = window.ExcelJS;
        const wb = new ExcelJS.Workbook();
        wb.creator = 'SiMPeEL Hybrid';
        wb.created = new Date();

        const p = await enrichProfileWithEmbeddedLogos(ctx.profile);
        const jabs = ctx.jabatan || [];

        // ---------- SHEET 1: BAGAN PETA JABATAN VISUAL (SEPERTI TAMPILAN WEB & CONTOH PETA.XLSX) ----------
        const wsBagan = wb.addWorksheet('BAGAN_PETA_JABATAN');
        applyA4PrintLayout(wsBagan, true);
        // 13 Kolom: Kiri (A..F = Kelompok Guru) | G = Spacer | Kanan (H..M = Tendik + BK + Rekap Total)
        const wBagan = [5, 30, 6, 6, 6, 7, 3, 5, 28, 6, 6, 6, 7];
        wBagan.forEach((w, i) => { wsBagan.getColumn(i + 1).width = w; });
        const CB = 13;

        let rb = writeKopToWorksheet(wb, wsBagan, p, CB);
        wsBagan.mergeCells(rb, 1, rb, CB);
        wsBagan.getRow(rb).getCell(1).value = `PETA JABATAN ${String(p.namaSekolah || '').toUpperCase()} — TAHUN ${ctx.activeYear}`;
        wsBagan.getRow(rb).getCell(1).font = { name: 'Arial', size: 12, bold: true, underline: true };
        wsBagan.getRow(rb).getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
        wsBagan.getRow(rb).height = 22;
        rb += 2;

        // Kotak Kepala Sekolah di tengah (Kolom E..I)
        const kepsekJab = jabs.find(j => j.kategori === 'Kepala Sekolah') || jabs[0];
        const kepsekK = kepsekJab ? Number(kepsekJab.kebutuhanBulat || 1) : 1;
        const kepsekB = kepsekJab ? ctx.getBezetting(kepsekJab.id) : 0;
        wsBagan.mergeCells(rb, 5, rb, 9);
        wsBagan.getRow(rb).getCell(5).value = 'KEPALA SEKOLAH';
        styleRangeBorder(wsBagan, rb, 5, 9, {
            fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } },
            font: { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } },
            alignment: { horizontal: 'center', vertical: 'middle' }
        });
        wsBagan.getRow(rb).height = 22;
        rb++;

        wsBagan.mergeCells(rb, 5, rb, 6);
        wsBagan.getRow(rb).getCell(5).value = 'KLS';
        wsBagan.getRow(rb).getCell(7).value = 'K';
        wsBagan.getRow(rb).getCell(8).value = 'B';
        wsBagan.getRow(rb).getCell(9).value = '+/-';
        styleRangeBorder(wsBagan, rb, 5, 9, {
            fill: HEADER_FILL, font: { name: 'Arial', size: 9, bold: true },
            alignment: { horizontal: 'center', vertical: 'middle' }
        });
        wsBagan.getRow(rb).height = 18;
        rb++;

        wsBagan.mergeCells(rb, 5, rb, 6);
        wsBagan.getRow(rb).getCell(5).value = kepsekJab ? (kepsekJab.kelasJabatan ?? 11) : 11;
        wsBagan.getRow(rb).getCell(7).value = kepsekK;
        wsBagan.getRow(rb).getCell(8).value = kepsekB;
        wsBagan.getRow(rb).getCell(9).value = { formula: `H${rb}-G${rb}`, result: kepsekB - kepsekK };
        styleRangeBorder(wsBagan, rb, 5, 9, {
            font: { name: 'Arial', size: 9.5, bold: true },
            alignment: { horizontal: 'center', vertical: 'middle' }
        });
        wsBagan.getRow(rb).height = 20;
        rb += 2;

        // Tabel Kiri (Guru Fungsional, Col 1..6) & Tabel Kanan (Tendik + BK, Col 8..13)
        const guruList = jabs.filter(j => j.kategori === 'Guru' && j.subKategori !== 'Guru BK');
        const tendikList = jabs.filter(j => j.kategori === 'Tendik');
        const bkList = jabs.filter(j => j.kategori === 'Guru' && j.subKategori === 'Guru BK');

        const startSideRow = rb;
        // Header Kiri: Guru
        wsBagan.mergeCells(rb, 1, rb, 6);
        wsBagan.getRow(rb).getCell(1).value = 'KELOMPOK JABATAN FUNGSIONAL GURU';
        styleRangeBorder(wsBagan, rb, 1, 6, {
            fill: DARK_HEADER_FILL, font: { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } },
            alignment: { horizontal: 'center', vertical: 'middle' }
        });
        // Header Kanan: Tendik
        wsBagan.mergeCells(rb, 8, rb, 13);
        wsBagan.getRow(rb).getCell(8).value = 'TENAGA KEPENDIDIKAN (KEPALA TU & STAF TU)';
        styleRangeBorder(wsBagan, rb, 8, 13, {
            fill: GREEN_HEADER_FILL, font: { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } },
            alignment: { horizontal: 'center', vertical: 'middle' }
        });
        wsBagan.getRow(rb).height = 22;

        // Subheader kolom kiri & kanan
        const subRowIdx = startSideRow + 1;
        ['NO', 'NAMA JABATAN GURU', 'KLS', 'K', 'B', '+/-'].forEach((t, i) => { wsBagan.getRow(subRowIdx).getCell(i + 1).value = t; });
        ['NO', 'JABATAN TENDIK', 'KLS', 'K', 'B', '+/-'].forEach((t, i) => { wsBagan.getRow(subRowIdx).getCell(i + 8).value = t; });
        styleRangeBorder(wsBagan, subRowIdx, 1, 6, { fill: HEADER_FILL, font: { name: 'Arial', size: 9, bold: true }, alignment: { horizontal: 'center', vertical: 'middle' } });
        styleRangeBorder(wsBagan, subRowIdx, 8, 13, { fill: HEADER_FILL, font: { name: 'Arial', size: 9, bold: true }, alignment: { horizontal: 'center', vertical: 'middle' } });
        wsBagan.getRow(subRowIdx).height = 20;

        // Isi Kiri (Guru)
        let rLeft = subRowIdx + 1;
        guruList.forEach((g, idx) => {
            const k = Number(g.kebutuhanBulat || 0);
            const b = ctx.getBezetting(g.id);
            const row = wsBagan.getRow(rLeft);
            row.getCell(1).value = idx + 1;
            row.getCell(2).value = sanitizeCell(ctx.formatDisplayJabatanNama(g));
            row.getCell(3).value = g.kelasJabatan ?? 8;
            row.getCell(4).value = k;
            row.getCell(5).value = b;
            row.getCell(6).value = { formula: `E${rLeft}-D${rLeft}`, result: b - k };
            styleRangeBorder(wsBagan, rLeft, 1, 6, { font: { name: 'Arial', size: 9 } });
            [1, 3, 4, 5, 6].forEach(c => { row.getCell(c).alignment = { horizontal: 'center', vertical: 'middle' }; });
            row.getCell(2).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
            row.getCell(6).font = { name: 'Arial', size: 9, bold: true, color: { argb: (b - k) < 0 ? 'FFB91C1C' : 'FF15803D' } };
            row.height = Math.max(row.height || 0, 19);
            rLeft++;
        });

        // Isi Kanan (Tendik -> lalu Guru BK -> lalu Rekap Total)
        let rRight = subRowIdx + 1;
        tendikList.forEach((t, idx) => {
            const k = Number(t.kebutuhanBulat || 0);
            const b = ctx.getBezetting(t.id);
            const row = wsBagan.getRow(rRight);
            row.getCell(8).value = t.subKategori === 'Kepala TU' ? '*' : idx;
            row.getCell(9).value = sanitizeCell(t.nama);
            row.getCell(10).value = t.kelasJabatan ?? '-';
            row.getCell(11).value = k;
            row.getCell(12).value = b;
            row.getCell(13).value = { formula: `L${rRight}-K${rRight}`, result: b - k };
            styleRangeBorder(wsBagan, rRight, 8, 13, {
                fill: t.subKategori === 'Kepala TU' ? { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFECFDF5' } } : undefined,
                font: { name: 'Arial', size: 9, bold: t.subKategori === 'Kepala TU' }
            });
            [8, 10, 11, 12, 13].forEach(c => { row.getCell(c).alignment = { horizontal: 'center', vertical: 'middle' }; });
            row.getCell(9).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
            row.getCell(13).font = { name: 'Arial', size: 9, bold: true, color: { argb: (b - k) < 0 ? 'FFB91C1C' : 'FF15803D' } };
            row.height = Math.max(row.height || 0, 19);
            rRight++;
        });

        rRight++;
        wsBagan.mergeCells(rRight, 8, rRight, 13);
        wsBagan.getRow(rRight).getCell(8).value = 'GURU BIMBINGAN & KONSELING (BK)';
        styleRangeBorder(wsBagan, rRight, 8, 13, {
            fill: INFO_HEADER_FILL, font: { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF0F172A' } },
            alignment: { horizontal: 'center', vertical: 'middle' }
        });
        wsBagan.getRow(rRight).height = 20;
        rRight++;
        ['NO', 'JABATAN', 'KLS', 'K', 'B', '+/-'].forEach((t, i) => { wsBagan.getRow(rRight).getCell(i + 8).value = t; });
        styleRangeBorder(wsBagan, rRight, 8, 13, { fill: HEADER_FILL, font: { name: 'Arial', size: 9, bold: true }, alignment: { horizontal: 'center', vertical: 'middle' } });
        wsBagan.getRow(rRight).height = 18;
        rRight++;
        bkList.forEach((g, idx) => {
            const k = Number(g.kebutuhanBulat || 0);
            const b = ctx.getBezetting(g.id);
            const row = wsBagan.getRow(rRight);
            row.getCell(8).value = idx + 1;
            row.getCell(9).value = sanitizeCell(ctx.formatDisplayJabatanNama(g));
            row.getCell(10).value = g.kelasJabatan ?? 8;
            row.getCell(11).value = k;
            row.getCell(12).value = b;
            row.getCell(13).value = { formula: `L${rRight}-K${rRight}`, result: b - k };
            styleRangeBorder(wsBagan, rRight, 8, 13, { font: { name: 'Arial', size: 9 } });
            [8, 10, 11, 12, 13].forEach(c => { row.getCell(c).alignment = { horizontal: 'center', vertical: 'middle' }; });
            row.getCell(9).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
            row.height = Math.max(row.height || 0, 19);
            rRight++;
        });

        // Kotak Rekap Total Kanan
        const totKAll = jabs.reduce((a, j) => a + Number(j.kebutuhanBulat || 0), 0);
        const totBAll = jabs.reduce((a, j) => a + ctx.getBezetting(j.id), 0);
        rRight++;
        wsBagan.mergeCells(rRight, 8, rRight, 13);
        wsBagan.getRow(rRight).getCell(8).value = `REKAPITULASI TOTAL FORMASI TAHUN ${ctx.activeYear}`;
        styleRangeBorder(wsBagan, rRight, 8, 13, {
            fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } },
            font: { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } },
            alignment: { horizontal: 'center', vertical: 'middle' }
        });
        wsBagan.getRow(rRight).height = 22;
        rRight++;
        wsBagan.mergeCells(rRight, 8, rRight, 9);
        wsBagan.mergeCells(rRight, 10, rRight, 11);
        wsBagan.mergeCells(rRight, 12, rRight, 13);
        wsBagan.getRow(rRight).getCell(8).value = `KEBUTUHAN (K): ${totKAll}`;
        wsBagan.getRow(rRight).getCell(10).value = `ADA (B): ${totBAll}`;
        wsBagan.getRow(rRight).getCell(12).value = `SELISIH: ${totBAll - totKAll > 0 ? '+' : ''}${totBAll - totKAll}`;
        styleRangeBorder(wsBagan, rRight, 8, 13, {
            fill: ACCENT_FILL, font: { name: 'Arial', size: 10, bold: true, color: { argb: 'FF1E3A8A' } },
            alignment: { horizontal: 'center', vertical: 'middle' }
        });
        wsBagan.getRow(rRight).height = 24;

        const maxBaganRow = Math.max(rLeft, rRight) + 1;
        wsBagan.pageSetup.printArea = `A1:M${maxBaganRow}`;

        // ---------- SHEET 2: REKAP PETA JABATAN ----------
        const ws1 = wb.addWorksheet('PETA_JABATAN');
        applyA4PrintLayout(ws1, true);
        // 8 Kolom pas A4 Landscape: NO | KELOMPOK | NAMA JABATAN SK | JABATAN TUGAS | KLS | K | B | +/- | PEMANGKU
        const w1 = [5, 16, 30, 26, 7, 7, 7, 8, 34];
        w1.forEach((w, i) => { ws1.getColumn(i + 1).width = w; });
        const C1 = 9;

        let r = writeKopToWorksheet(wb, ws1, p, C1);
        ws1.mergeCells(r, 1, r, C1);
        ws1.getRow(r).getCell(1).value = `PETA JABATAN ${String(p.namaSekolah || '').toUpperCase()} — TAHUN ${ctx.activeYear}`;
        ws1.getRow(r).getCell(1).font = { name: 'Arial', size: 12, bold: true, underline: true };
        ws1.getRow(r).getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
        ws1.getRow(r).height = 22;
        r += 2;

        const h1 = ['NO', 'KELOMPOK', 'NAMA JABATAN SK', 'JABATAN TUGAS', 'KLS', 'K', 'B', '+/-', 'PEMANGKU SAAT INI (SIMPEEL)'];
        h1.forEach((txt, i) => { ws1.getRow(r).getCell(i + 1).value = txt; });
        styleRangeBorder(ws1, r, 1, C1, {
            fill: DARK_HEADER_FILL,
            font: { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } },
            alignment: { horizontal: 'center', vertical: 'middle', wrapText: true }
        });
        ws1.getRow(r).height = 26;
        r++;

        const start1 = r;
        jabs.forEach((j, idx) => {
            const k = Number(j.kebutuhanBulat || 0);
            const b = ctx.getBezetting(j.id);
            const pemangkuStr = ctx.getPemangkuNames(j.id).join('; ') || '-';
            const namaSk = ctx.formatDisplayJabatanNama(j);
            const namaTugas = j.namaAnjab || j.nama;
            const row = ws1.getRow(r);
            row.getCell(1).value = idx + 1;
            row.getCell(2).value = sanitizeCell(j.kategori || '-');
            row.getCell(3).value = sanitizeCell(namaSk);
            row.getCell(4).value = sanitizeCell(namaTugas);
            row.getCell(5).value = j.kelasJabatan ?? '-';
            row.getCell(6).value = k;
            row.getCell(7).value = b;
            row.getCell(8).value = { formula: `G${r}-F${r}`, result: b - k };
            row.getCell(9).value = sanitizeCell(pemangkuStr);

            styleRangeBorder(ws1, r, 1, C1, {
                fill: idx % 2 === 1 ? SUBTOTAL_FILL : undefined,
                font: { name: 'Arial', size: 9.5 }
            });
            [1, 2, 5, 6, 7, 8].forEach(ci => { row.getCell(ci).alignment = { horizontal: 'center', vertical: 'top', wrapText: true }; });
            [3, 4, 9].forEach(ci => { row.getCell(ci).alignment = { horizontal: 'left', vertical: 'top', wrapText: true }; });
            row.getCell(6).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF1D4ED8' } };
            row.getCell(7).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF15803D' } };
            row.getCell(8).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: (b - k) < 0 ? 'FFB91C1C' : 'FF0F172A' } };
            row.height = estimateRowHeight([[namaSk, 28], [namaTugas, 24], [pemangkuStr, 32]], 14, 20);
            r++;
        });
        const end1 = r - 1;

        ws1.mergeCells(r, 1, r, 5);
        const tot1 = ws1.getRow(r);
        tot1.getCell(1).value = 'JUMLAH TOTAL FORMASI';
        tot1.getCell(6).value = jabs.length ? { formula: `SUM(F${start1}:F${end1})`, result: jabs.reduce((a, j) => a + Number(j.kebutuhanBulat || 0), 0) } : 0;
        tot1.getCell(7).value = jabs.length ? { formula: `SUM(G${start1}:G${end1})`, result: jabs.reduce((a, j) => a + ctx.getBezetting(j.id), 0) } : 0;
        tot1.getCell(8).value = { formula: `G${r}-F${r}`, result: 0 };
        tot1.getCell(9).value = '';
        styleRangeBorder(ws1, r, 1, C1, {
            fill: HEADER_FILL,
            font: { name: 'Arial', size: 10, bold: true },
            alignment: { horizontal: 'center', vertical: 'middle' }
        });
        tot1.getCell(1).alignment = { horizontal: 'right', vertical: 'middle' };
        tot1.height = 24;
        ws1.pageSetup.printArea = `A1:I${r}`;

        // ---------- SHEET 3: DAFTAR NOMENKLATUR (SESUAI CONTOH DAFTAR NOMENKLATUR.XLSX) ----------
        const ws2 = wb.addWorksheet('DAFTAR_NOMENKLATUR');
        applyA4PrintLayout(ws2, true);
        const w2 = [5, 24, 26, 7, 26, 40, 7, 7, 8];
        w2.forEach((w, i) => { ws2.getColumn(i + 1).width = w; });
        const C2 = 9;

        let r2 = writeKopToWorksheet(wb, ws2, p, C2);
        ws2.mergeCells(r2, 1, r2, C2);
        ws2.getRow(r2).getCell(1).value = `DAFTAR NOMENKLATUR JABATAN, KUALIFIKASI PENDIDIKAN, TUGAS JABATAN, DAN KEBUTUHAN ABK — TAHUN ${ctx.activeYear}`;
        ws2.getRow(r2).getCell(1).font = { name: 'Arial', size: 11, bold: true };
        ws2.getRow(r2).getCell(1).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        ws2.getRow(r2).height = 24;
        r2 += 2;

        const h2 = [
            'NO',
            'JABATAN ADMINISTRATOR / PENGAWAS',
            'JABATAN PELAKSANA & FUNGSIONAL GURU',
            'KLS',
            'KUALIFIKASI PENDIDIKAN',
            'TUGAS / IKHTISAR JABATAN',
            'K',
            'B',
            '+/-'
        ];
        h2.forEach((txt, i) => { ws2.getRow(r2).getCell(i + 1).value = txt; });
        styleRangeBorder(ws2, r2, 1, C2, {
            fill: GREEN_HEADER_FILL,
            font: { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } },
            alignment: { horizontal: 'center', vertical: 'middle', wrapText: true }
        });
        ws2.getRow(r2).height = 30;
        r2++;

        const activeJabs = jabs.filter(j => Number(j.kebutuhanBulat || 0) > 0 || ctx.getBezetting(j.id) > 0);
        const start2 = r2;
        activeJabs.forEach((j, idx) => {
            const k = Number(j.kebutuhanBulat || 0);
            const b = ctx.getBezetting(j.id);
            const isStruk = j.kategori === 'Kepala Sekolah' || j.subKategori === 'Kepala TU';
            const colStruk = isStruk ? (j.namaAnjab || j.nama) : '';
            const colPel = isStruk ? '-' : ctx.formatDisplayJabatanNama(j);
            const row = ws2.getRow(r2);
            row.getCell(1).value = idx + 1;
            row.getCell(2).value = sanitizeCell(colStruk);
            row.getCell(3).value = sanitizeCell(colPel);
            row.getCell(4).value = j.kelasJabatan ?? '-';
            row.getCell(5).value = sanitizeCell(j.kualifikasiPendidikan || '-');
            row.getCell(6).value = sanitizeCell(j.ikhtisar || '-');
            row.getCell(7).value = k;
            row.getCell(8).value = b;
            row.getCell(9).value = { formula: `H${r2}-G${r2}`, result: b - k };

            styleRangeBorder(ws2, r2, 1, C2, { font: { name: 'Arial', size: 9 } });
            [1, 4, 7, 8, 9].forEach(ci => { row.getCell(ci).alignment = { horizontal: 'center', vertical: 'top' }; });
            [2, 3, 5].forEach(ci => { row.getCell(ci).alignment = { horizontal: 'left', vertical: 'top', wrapText: true }; });
            row.getCell(6).alignment = { horizontal: 'justify', vertical: 'top', wrapText: true };
            row.height = estimateRowHeight([[colStruk, 22], [colPel, 24], [j.kualifikasiPendidikan, 24], [j.ikhtisar, 38]], 13.5, 22);
            r2++;
        });
        const end2 = r2 - 1;

        ws2.mergeCells(r2, 1, r2, 6);
        const tot2 = ws2.getRow(r2);
        tot2.getCell(1).value = 'JUMLAH TOTAL';
        tot2.getCell(7).value = activeJabs.length ? { formula: `SUM(G${start2}:G${end2})`, result: activeJabs.reduce((a, j) => a + Number(j.kebutuhanBulat || 0), 0) } : 0;
        tot2.getCell(8).value = activeJabs.length ? { formula: `SUM(H${start2}:H${end2})`, result: activeJabs.reduce((a, j) => a + ctx.getBezetting(j.id), 0) } : 0;
        tot2.getCell(9).value = { formula: `H${r2}-G${r2}`, result: 0 };
        styleRangeBorder(ws2, r2, 1, C2, {
            fill: HEADER_FILL,
            font: { name: 'Arial', size: 10, bold: true },
            alignment: { horizontal: 'center', vertical: 'middle' }
        });
        tot2.height = 24;
        ws2.pageSetup.printArea = `A1:I${r2}`;

        return wb;
    }

    // =========================================================================
    // 3. EKSPOR EXCEL REKAP PEGAWAI ANJAB (A4 LANDSCAPE PRINT LAYOUT)
    // =========================================================================
    async function createPegawaiAnjabWorkbook(ctx) {
        const ExcelJS = window.ExcelJS;
        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet('REKAP_PEGAWAI_ANJAB');
        applyA4PrintLayout(ws, true);

        const p = await enrichProfileWithEmbeddedLogos(ctx.profile);
        // 14 Kolom Proporsional (total 159 karakter, pas 1 halaman A4 Landscape pada scale 80%)
        const widths = [4, 20, 15, 13, 8, 13, 13, 15, 14, 15, 7, 11, 5.5, 5.5];
        widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
        const C = widths.length;

        let r = writeKopToWorksheet(wb, ws, p, C);
        ws.mergeCells(r, 1, r, C);
        ws.getRow(r).getCell(1).value = `REKAP PEGAWAI ANJAB & ABK (TERINTEGRASI SIMPEEL) — TAHUN ${ctx.activeYear}`;
        ws.getRow(r).getCell(1).font = { name: 'Arial', size: 12, bold: true };
        ws.getRow(r).getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
        ws.getRow(r).height = 22;
        r += 2;

        const headers = [
            'NO', 'NAMA LENGKAP', 'NIP / NI PPPK', 'NIK', 'STATUS',
            'PANGKAT / GOLONGAN', 'PENDIDIKAN & JURUSAN', 'SERTIFIKASI',
            'JABATAN (DATA PEGAWAI)', 'FORMASI ANJAB', 'JTM', 'TUGAS TAMBAHAN', 'EKV', 'TOTAL JP'
        ];
        headers.forEach((h, i) => { ws.getRow(r).getCell(i + 1).value = h; });
        styleRangeBorder(ws, r, 1, C, {
            fill: DARK_HEADER_FILL,
            font: { name: 'Arial', size: 9, bold: true, color: { argb: 'FFFFFFFF' } },
            alignment: { horizontal: 'center', vertical: 'middle', wrapText: true }
        });
        ws.getRow(r).height = 28;
        r++;

        (ctx.pegawai || []).forEach((emp, idx) => {
            const jtm = Number(emp.jtmAktual || 0);
            const ekv = Number(emp.ekuivalensiJp || 0);
            const pendStr = (emp.pendidikanTerakhir && emp.pendidikanTerakhir !== '-')
                ? (emp.jurusanPendidikan && emp.jurusanPendidikan !== '-' ? `${emp.pendidikanTerakhir} — ${emp.jurusanPendidikan}` : emp.pendidikanTerakhir)
                : '-';
            const formasiNama = (ctx.jabatan || []).find(j => j.id === emp.jabatanId)?.nama || '-';
            const row = ws.getRow(r);
            const vals = [
                idx + 1,
                sanitizeCell(emp.nama || '-'),
                sanitizeCell(emp.nip || '-'),
                sanitizeCell(emp.nik || '-'),
                sanitizeCell(emp.statusKepegawaian || '-'),
                sanitizeCell(emp.pangkatGolongan || '-'),
                sanitizeCell(pendStr),
                sanitizeCell(emp.sertifikasi || '-'),
                sanitizeCell(emp.namaJabatan || '-'),
                sanitizeCell(formasiNama),
                jtm,
                sanitizeCell(emp.tugasTambahan || '-'),
                ekv,
                { formula: `K${r}+M${r}`, result: jtm + ekv }
            ];
            vals.forEach((v, i) => { row.getCell(i + 1).value = v; });
            styleRangeBorder(ws, r, 1, C, {
                fill: idx % 2 === 1 ? SUBTOTAL_FILL : undefined,
                font: { name: 'Arial', size: 9 }
            });
            [1, 5, 11, 13, 14].forEach(ci => { row.getCell(ci).alignment = { horizontal: 'center', vertical: 'top' }; });
            [2, 3, 4, 6, 7, 8, 9, 10, 12].forEach(ci => { row.getCell(ci).alignment = { horizontal: 'left', vertical: 'top', wrapText: true }; });
            row.getCell(14).font = { name: 'Arial', size: 9, bold: true };
            row.height = estimateRowHeight([[emp.nama, 24], [pendStr, 17], [emp.namaJabatan, 22], [formasiNama, 22], [emp.tugasTambahan, 20]], 13.5, 20);
            r++;
        });
        ws.pageSetup.printArea = `A1:N${Math.max(1, r - 1)}`;

        return wb;
    }

    // =========================================================================
    // 4. EKSPOR EXCEL MATRIKS KEBUTUHAN GURU (A4 LANDSCAPE PRINT LAYOUT)
    // =========================================================================
    async function createKurikulumWorkbook(ctx) {
        const ExcelJS = window.ExcelJS;
        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet('MATRIKS_GURU');
        applyA4PrintLayout(ws, true);

        const p = await enrichProfileWithEmbeddedLogos(ctx.profile);
        const rombels = ctx.rombel || [];
        const mapels = ctx.mapel || [];
        const fixedLeft = [5, 28, 16];
        const rombelW = rombels.map(() => 11);
        const fixedRight = [11, 11, 10, 10, 10];
        const widths = [...fixedLeft, ...rombelW, ...fixedRight];
        widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
        const C = widths.length;

        let r = writeKopToWorksheet(wb, ws, p, C);
        ws.mergeCells(r, 1, r, C);
        ws.getRow(r).getCell(1).value = `MATRIKS KEBUTUHAN GURU (JP × ROMBEL) — TAHUN ${ctx.activeYear}`;
        ws.getRow(r).getCell(1).font = { name: 'Arial', size: 12, bold: true };
        ws.getRow(r).getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
        ws.getRow(r).height = 22;
        r += 2;

        const headers = [
            'NO', 'MATA PELAJARAN', 'KELOMPOK',
            ...rombels.map(rb => `${rb.namaKelas}\n(${rb.jumlahRombel} Rbl)`),
            'TUGAS\nTAMB (JP)', 'TOTAL\nJP/MG', 'KEBUTUHAN\n(K)', 'ADA\n(B)', 'SELISIH\n(+/-)'
        ];
        headers.forEach((h, i) => { ws.getRow(r).getCell(i + 1).value = h; });
        styleRangeBorder(ws, r, 1, C, {
            fill: DARK_HEADER_FILL,
            font: { name: 'Arial', size: 9, bold: true, color: { argb: 'FFFFFFFF' } },
            alignment: { horizontal: 'center', vertical: 'middle', wrapText: true }
        });
        ws.getRow(r).height = 30;
        r++;

        const startRow = r;
        const colTotalJp = 3 + rombels.length + 2;
        const colK = colTotalJp + 1;
        const colB = colK + 1;
        const colDiff = colB + 1;

        mapels.forEach((m, idx) => {
            const b = m.jabatanId ? ctx.getBezetting(m.jabatanId) : 0;
            const k = Number(m.kebutuhanGuru || 0);
            const rVals = rombels.map(rb => Number((m.alokasiJp && m.alokasiJp[rb.id]) || 0));
            const row = ws.getRow(r);
            const vals = [idx + 1, sanitizeCell(m.namaMapel || '-'), sanitizeCell(m.kelompok || '-'), ...rVals, Number(m.jpTugasTambahan || 0), Number(m.totalJp || 0), k, b, b - k];
            vals.forEach((v, i) => { row.getCell(i + 1).value = v; });
            styleRangeBorder(ws, r, 1, C, {
                fill: idx % 2 === 1 ? SUBTOTAL_FILL : undefined,
                font: { name: 'Arial', size: 9.5 }
            });
            for (let ci = 1; ci <= C; ci++) {
                row.getCell(ci).alignment = { horizontal: (ci === 2) ? 'left' : 'center', vertical: 'middle', wrapText: true };
            }
            row.getCell(colTotalJp).fill = ACCENT_FILL;
            row.getCell(colTotalJp).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF1E3A8A' } };
            row.getCell(colK).fill = INFO_HEADER_FILL;
            row.getCell(colK).font = { name: 'Arial', size: 9.5, bold: true };
            row.getCell(colB).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF15803D' } };
            row.getCell(colDiff).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: (b - k) < 0 ? 'FFB91C1C' : 'FF0F172A' } };
            row.height = 20;
            r++;
        });
        const endRow = r - 1;

        ws.mergeCells(r, 1, r, colTotalJp - 1);
        const totRow = ws.getRow(r);
        totRow.getCell(1).value = 'JUMLAH TOTAL JAM PELAJARAN & KEBUTUHAN GURU';
        const colL = (n) => ws.getColumn(n).letter;
        totRow.getCell(colTotalJp).value = mapels.length ? { formula: `SUM(${colL(colTotalJp)}${startRow}:${colL(colTotalJp)}${endRow})`, result: mapels.reduce((a, m) => a + Number(m.totalJp || 0), 0) } : 0;
        totRow.getCell(colK).value = mapels.length ? { formula: `SUM(${colL(colK)}${startRow}:${colL(colK)}${endRow})`, result: mapels.reduce((a, m) => a + Number(m.kebutuhanGuru || 0), 0) } : 0;
        totRow.getCell(colB).value = mapels.length ? { formula: `SUM(${colL(colB)}${startRow}:${colL(colB)}${endRow})`, result: mapels.reduce((a, m) => a + (m.jabatanId ? ctx.getBezetting(m.jabatanId) : 0), 0) } : 0;
        totRow.getCell(colDiff).value = { formula: `${colL(colB)}${r}-${colL(colK)}${r}`, result: 0 };
        styleRangeBorder(ws, r, 1, C, {
            fill: HEADER_FILL,
            font: { name: 'Arial', size: 10, bold: true },
            alignment: { horizontal: 'center', vertical: 'middle' }
        });
        totRow.getCell(1).alignment = { horizontal: 'right', vertical: 'middle' };
        totRow.height = 24;
        ws.pageSetup.printArea = `A1:${ws.getColumn(C).letter}${r}`;

        return wb;
    }

    // =========================================================================
    // 5. GENERATOR WORD (.DOC) PROPORSIONAL & CANTIK (TABEL + COLGROUP, A4)
    // =========================================================================
    function buildWordKopTableHtml(p) {
        const contacts = [];
        if (p.emailSekolah) contacts.push(`Email: ${esc(p.emailSekolah)}`);
        if (p.noHpSekolah) contacts.push(`Telp: ${esc(p.noHpSekolah)}`);
        if (p.websiteSekolah) contacts.push(`Web: ${esc(p.websiteSekolah)}`);

        const lines = [];
        if (p.jptMadya) lines.push(`<div style="font-size:11pt;font-weight:bold;text-transform:uppercase;line-height:125%;margin:0;">${esc(p.jptMadya)}</div>`);
        if (p.jptPratama) lines.push(`<div style="font-size:11pt;font-weight:bold;text-transform:uppercase;line-height:125%;margin:0;">${esc(p.jptPratama)}</div>`);
        if (p.namaSekolah) lines.push(`<div style="font-size:13.5pt;font-weight:bold;text-transform:uppercase;line-height:125%;margin:0;">${esc(p.namaSekolah)}</div>`);
        if (p.alamat) lines.push(`<div style="font-size:9pt;line-height:125%;margin:0;">${esc(p.alamat)}</div>`);
        if (contacts.length) lines.push(`<div style="font-size:8.5pt;line-height:125%;margin:0;">${contacts.join(' &bull; ')}</div>`);

        return `
            <table style="width:100%;border-collapse:collapse;table-layout:fixed;border-bottom:2.5pt double #000000;margin-bottom:8pt;">
                <colgroup>
                    <col style="width:12%;" />
                    <col style="width:76%;" />
                    <col style="width:12%;" />
                </colgroup>
                <tr>
                    <td style="text-align:center;vertical-align:middle;padding:0 4pt 4pt 0;">
                        ${p.logoInstansi ? `<img src="${esc(p.logoInstansi)}" width="54" height="54" style="width:54px;height:54px;" />` : '&nbsp;'}
                    </td>
                    <td style="text-align:center;vertical-align:middle;padding:0 4pt 4pt 4pt;">${lines.join('')}</td>
                    <td style="text-align:center;vertical-align:middle;padding:0 0 4pt 4pt;">
                        ${p.logoSekolah ? `<img src="${esc(p.logoSekolah)}" width="54" height="54" style="width:54px;height:54px;" />` : '&nbsp;'}
                    </td>
                </tr>
            </table>
        `;
    }

    function wrapWordDocument(title, bodyHtml, landscape = false) {
        const sizeDecl = landscape ? '29.7cm 21.0cm' : '21.0cm 29.7cm';
        const orientDecl = landscape ? 'landscape' : 'portrait';
        return `<!DOCTYPE html>
<html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
    <meta charset="utf-8" />
    <title>${esc(title)}</title>
    <!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->
    <style>
        @page {
            size: ${sizeDecl};
            mso-page-orientation: ${orientDecl};
            margin: 1.0cm 1.4cm 1.0cm 1.5cm;
            mso-header-margin: 0.5cm;
            mso-footer-margin: 0.5cm;
            mso-paper-source: 0;
        }
        @page WordSection1 {
            size: ${sizeDecl};
            mso-page-orientation: ${orientDecl};
            margin: 1.0cm 1.4cm 1.0cm 1.5cm;
            mso-header-margin: 0.5cm;
            mso-footer-margin: 0.5cm;
            mso-paper-source: 0;
        }
        div.WordSection1 { page: WordSection1; }
        body {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 10pt;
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
        table.doc-tbl {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
            margin: 3pt 0 6pt 0;
            font-size: 9.5pt;
        }
        table.doc-tbl th, table.doc-tbl td {
            border: 1pt solid #000000;
            mso-border-alt: solid windowtext .5pt;
            padding: 3pt 4.5pt;
            vertical-align: top;
            word-wrap: break-word;
            line-height: 125%;
        }
        table.doc-tbl th {
            background-color: #E2E8F0;
            font-weight: bold;
            text-align: center;
            vertical-align: middle;
        }
        table.meta-tbl {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
            font-size: 10pt;
            margin-bottom: 4pt;
        }
        table.meta-tbl td {
            padding: 1.5pt 2pt;
            vertical-align: top;
            word-wrap: break-word;
            line-height: 125%;
        }
        .sec-title {
            font-weight: bold;
            font-size: 10pt;
            margin-top: 6pt;
            margin-bottom: 2pt;
            mso-para-margin-top: 0.2cm;
            mso-para-margin-bottom: 0.05cm;
            line-height: 125%;
        }
    </style>
</head>
<body>
    <div class="WordSection1">${bodyHtml}</div>
</body>
</html>`;
    }

    function buildSingleAnjabWordHtml(j, ctx) {
        const p = ctx.profile;
        const cleanName = ctx.formatDisplayJabatanNama(j);
        const jamStd = Math.max(1, Number(p.jamEfektif || 1250));
        const anjab = j.anjab || {};
        const diklatList = Array.isArray(anjab.diklat) && anjab.diklat.length ? anjab.diklat : ['-'];
        const bahanList = Array.isArray(anjab.bahanKerja) ? anjab.bahanKerja : [];
        const perangkatList = Array.isArray(anjab.perangkatKerja) ? anjab.perangkatKerja : [];
        const tjList = Array.isArray(anjab.tanggungJawab) && anjab.tanggungJawab.length ? anjab.tanggungJawab : ['Keberhasilan pelaksanaan tugas.'];
        const wewList = Array.isArray(anjab.wewenang) && anjab.wewenang.length ? anjab.wewenang : ['Memberi saran kepada atasan.'];
        const korList = Array.isArray(anjab.korelasiJabatan) ? anjab.korelasiJabatan : [];
        const lingList = Array.isArray(anjab.lingkunganKerja) ? anjab.lingkunganKerja : [];
        const resList = Array.isArray(anjab.resikoBahaya) && anjab.resikoBahaya.length ? anjab.resikoBahaya : [{ fisikMental: '-', penyebab: '-' }];
        const sl = anjab.syaratLain || {};
        const pemangku = ctx.pemangku || [];

        const unitItems = [
            ['JPT Madya', p.jptMadya],
            ['JPT Pratama', p.jptPratama],
            ['Administrator', p.administrator],
            ['Pengawas', j.subKategori === 'Staf TU' ? 'Kepala Sub Bagian Tata Usaha' : p.pengawas]
        ].filter(it => String(it[1] || '').trim());
        const unitHtml = unitItems.length
            ? unitItems.map((it, i) => `<div>${String.fromCharCode(97 + i)}. ${esc(it[0])} : ${esc(it[1])}</div>`).join('')
            : '<div>-</div>';

        const tugasRows = (j.tugasPokok || []).map((t, i) => {
            const we = Number(t.bebanKerja || 0) * Number(t.waktuPenyelesaian || 0);
            const kp = we / jamStd;
            return `<tr>
                <td style="text-align:center;">${i + 1}</td>
                <td>${esc(t.uraian)}</td>
                <td style="text-align:center;">${esc(t.hasilKerja)}</td>
                <td style="text-align:center;">${t.bebanKerja}</td>
                <td style="text-align:center;">${t.waktuPenyelesaian}</td>
                <td style="text-align:center;font-weight:bold;">${we}</td>
                <td style="text-align:center;font-weight:bold;">${kp.toFixed(3)}</td>
            </tr>`;
        }).join('');

        const bodyHtml = `
            ${buildWordKopTableHtml(p)}
            <div style="text-align:center;font-size:12pt;font-weight:bold;text-decoration:underline;margin-bottom:10pt;">INFORMASI JABATAN</div>

            <table class="meta-tbl">
                <colgroup><col style="width:5%;" /><col style="width:27%;" /><col style="width:3%;" /><col style="width:65%;" /></colgroup>
                <tr>
                    <td style="font-weight:bold;">1.</td>
                    <td style="font-weight:bold;">NAMA JABATAN</td>
                    <td>:</td>
                    <td><b>${esc(cleanName)}</b>${j.namaAnjab && j.namaAnjab !== cleanName && j.namaAnjab !== j.nama ? `<br/><span style="font-size:9pt;color:#334155;">Jabatan Tugas: ${esc(j.namaAnjab)}</span>` : ''}</td>
                </tr>
                <tr><td style="font-weight:bold;">2.</td><td style="font-weight:bold;">KODE JABATAN</td><td>:</td><td>${esc(p.kodeSekolah || '-')}</td></tr>
                <tr><td style="font-weight:bold;">3.</td><td style="font-weight:bold;">UNIT KERJA</td><td>:</td><td>${unitHtml}</td></tr>
                <tr><td style="font-weight:bold;">4.</td><td style="font-weight:bold;">IKHTISAR JABATAN</td><td>:</td><td style="text-align:justify;">${esc(j.ikhtisar || '-')}</td></tr>
                <tr>
                    <td style="font-weight:bold;">5.</td>
                    <td style="font-weight:bold;">SYARAT JABATAN</td>
                    <td>:</td>
                    <td>
                        <div><b>a. Pendidikan :</b> ${esc(j.kualifikasiPendidikan || '-')}</div>
                        <div><b>b. Diklat :</b> ${diklatList.map(d => esc(d)).join('; ')}</div>
                        <div><b>c. Pengalaman :</b> ${esc(anjab.pengalaman || '-')}</div>
                    </td>
                </tr>
            </table>

            <div class="sec-title">6. TUGAS POKOK</div>
            <table class="doc-tbl">
                <colgroup>
                    <col style="width:5%;" />
                    <col style="width:39%;" />
                    <col style="width:12%;" />
                    <col style="width:10%;" />
                    <col style="width:11%;" />
                    <col style="width:11%;" />
                    <col style="width:12%;" />
                </colgroup>
                <thead>
                    <tr>
                        <th>NO</th><th>URAIAN TUGAS</th><th>HASIL KERJA</th>
                        <th>BEBAN 1 THN</th><th>WAKTU (JAM)</th><th>WAKTU EFEKTIF</th><th>KEBUTUHAN (${jamStd})</th>
                    </tr>
                </thead>
                <tbody>
                    ${tugasRows}
                    <tr style="background-color:#F1F5F9;font-weight:bold;">
                        <td colspan="5" style="text-align:right;">JUMLAH WAKTU EFEKTIF &amp; ABK</td>
                        <td style="text-align:center;">${Number(j.totalWaktuEfektif || 0)}</td>
                        <td style="text-align:center;">${Number(j.kebutuhanAbk || 0).toFixed(3)}</td>
                    </tr>
                    <tr style="background-color:#EFF6FF;font-weight:bold;">
                        <td colspan="5" style="text-align:right;">FORMASI KEBUTUHAN (K) &amp; EKSISTING SIMPEEL (B)</td>
                        <td colspan="2" style="text-align:center;color:#1E3A8A;">K: ${Number(j.kebutuhanBulat || 0)} Orang &bull; B: ${pemangku.length} Orang</td>
                    </tr>
                </tbody>
            </table>

            <div class="sec-title">7. BAHAN KERJA</div>
            <table class="doc-tbl">
                <colgroup><col style="width:6%;" /><col style="width:42%;" /><col style="width:52%;" /></colgroup>
                <thead><tr><th>NO</th><th>BAHAN KERJA</th><th>PENGGUNAAN DALAM TUGAS</th></tr></thead>
                <tbody>${bahanList.map((b, i) => `<tr><td style="text-align:center;">${i + 1}</td><td>${esc(b.bahan)}</td><td>${esc(b.penggunaan)}</td></tr>`).join('') || '<tr><td style="text-align:center;">-</td><td>-</td><td>-</td></tr>'}</tbody>
            </table>

            <div class="sec-title">8. PERANGKAT KERJA</div>
            <table class="doc-tbl">
                <colgroup><col style="width:6%;" /><col style="width:42%;" /><col style="width:52%;" /></colgroup>
                <thead><tr><th>NO</th><th>PERANGKAT KERJA</th><th>PENGGUNAAN DALAM TUGAS</th></tr></thead>
                <tbody>${perangkatList.map((pr, i) => `<tr><td style="text-align:center;">${i + 1}</td><td>${esc(pr.perangkat)}</td><td>${esc(pr.penggunaan)}</td></tr>`).join('') || '<tr><td style="text-align:center;">-</td><td>-</td><td>-</td></tr>'}</tbody>
            </table>

            <table class="meta-tbl" style="margin-top:6pt;">
                <colgroup><col style="width:50%;" /><col style="width:50%;" /></colgroup>
                <tr>
                    <td style="padding-right:8pt;">
                        <div style="font-weight:bold;margin-bottom:2pt;">9. TANGGUNG JAWAB :</div>
                        ${tjList.map((t, i) => `<div>${String.fromCharCode(97 + i)}. ${esc(t)}</div>`).join('')}
                    </td>
                    <td style="padding-left:8pt;">
                        <div style="font-weight:bold;margin-bottom:2pt;">10. WEWENANG :</div>
                        ${wewList.map((w, i) => `<div>${String.fromCharCode(97 + i)}. ${esc(w)}</div>`).join('')}
                    </td>
                </tr>
            </table>

            <div class="sec-title">11. KORELASI JABATAN</div>
            <table class="doc-tbl">
                <colgroup><col style="width:6%;" /><col style="width:30%;" /><col style="width:32%;" /><col style="width:32%;" /></colgroup>
                <thead><tr><th>NO</th><th>JABATAN</th><th>UNIT KERJA / INSTANSI</th><th>DALAM HAL</th></tr></thead>
                <tbody>${korList.map((k, i) => `<tr><td style="text-align:center;">${String.fromCharCode(97 + i)}</td><td>${esc(k.jabatan)}</td><td>${esc(k.instansi)}</td><td>${esc(k.dalamHal)}</td></tr>`).join('') || '<tr><td style="text-align:center;">-</td><td>-</td><td>-</td><td>-</td></tr>'}</tbody>
            </table>

            <div class="sec-title">12. KONDISI LINGKUNGAN KERJA</div>
            <table class="doc-tbl">
                <colgroup><col style="width:6%;" /><col style="width:42%;" /><col style="width:52%;" /></colgroup>
                <thead><tr><th>NO</th><th>ASPEK</th><th>FAKTOR</th></tr></thead>
                <tbody>${lingList.map((l, i) => `<tr><td style="text-align:center;">${String.fromCharCode(97 + i)}</td><td>${esc(l.aspek)}</td><td>${esc(l.faktor)}</td></tr>`).join('') || '<tr><td style="text-align:center;">-</td><td>-</td><td>-</td></tr>'}</tbody>
            </table>

            <div class="sec-title">13. RESIKO BAHAYA</div>
            <table class="doc-tbl">
                <colgroup><col style="width:6%;" /><col style="width:42%;" /><col style="width:52%;" /></colgroup>
                <thead><tr><th>NO</th><th>FISIK / MENTAL</th><th>PENYEBAB</th></tr></thead>
                <tbody>${resList.map((r, i) => `<tr><td style="text-align:center;">${String.fromCharCode(97 + i)}</td><td>${esc(r.fisikMental)}</td><td>${esc(r.penyebab)}</td></tr>`).join('')}</tbody>
            </table>

            <table class="meta-tbl" style="margin-top:6pt;">
                <colgroup><col style="width:5%;" /><col style="width:27%;" /><col style="width:3%;" /><col style="width:65%;" /></colgroup>
                <tr>
                    <td style="font-weight:bold;">14.</td>
                    <td style="font-weight:bold;">SYARAT JABATAN LAIN</td>
                    <td>:</td>
                    <td>
                        <div>a. Keterampilan Kerja : ${esc(sl.keterampilan || 'Memiliki penilaian kinerja yang baik.')}</div>
                        <div>b. Bakat Kerja : ${esc(sl.bakat || 'G, V')}</div>
                        <div>c. Temperamen Kerja : ${esc(sl.temperamen || 'D, P')}</div>
                        <div>d. Minat Kerja : ${esc(sl.minat || '1b, 3a')}</div>
                        <div>e. Upaya Fisik : ${esc(sl.upayaFisik || 'Berdiri, berjalan, duduk, berbicara.')}</div>
                        <div>f. Kondisi Fisik : ${esc(sl.kondisiFisik || 'Laki-laki/Perempuan | Sehat Jasmani dan Rohani')}</div>
                        <div>g. Fungsi Pekerjaan : ${esc(sl.fungsiPekerjaan || 'D2, O2, B3')}</div>
                    </td>
                </tr>
                <tr><td style="font-weight:bold;">15.</td><td style="font-weight:bold;">PRESTASI KERJA</td><td>:</td><td style="font-weight:bold;">${esc(anjab.prestasiKerja || 'Baik, Sangat Baik.')}</td></tr>
                <tr><td style="font-weight:bold;">16.</td><td style="font-weight:bold;">KELAS JABATAN</td><td>:</td><td style="font-weight:bold;color:#1E3A8A;">Kelas ${esc(j.kelasJabatan ?? '-')}</td></tr>
            </table>

            <table class="meta-tbl" style="margin-top:16pt;border-top:1pt solid #CBD5E1;padding-top:8pt;">
                <colgroup><col style="width:55%;" /><col style="width:45%;" /></colgroup>
                <tr>
                    <td style="padding-top:8pt;padding-right:10pt;">
                        <b>Pemangku Jabatan Saat Ini (B = ${pemangku.length}):</b><br/>
                        ${pemangku.length > 0 ? pemangku.map((nm, i) => `${i + 1}. ${esc(nm)}`).join('<br/>') : '<i>(Belum Terisi)</i>'}
                    </td>
                    <td style="padding-top:8pt;text-align:center;">
                        <div>${esc(p.kabupaten ? p.kabupaten + ', ' : '')}Tahun ${ctx.activeYear}</div>
                        <div style="font-weight:bold;">Kepala ${esc(p.namaSekolah || 'Sekolah')}</div>
                        <div style="height:48pt;">&nbsp;</div>
                        <div style="font-weight:bold;text-decoration:underline;">${esc(p.namaKepsek || '-')}</div>
                        <div>NIP. ${esc(p.nipKepsek || '-')}</div>
                    </td>
                </tr>
            </table>
        `;

        return wrapWordDocument(`ANJAB_${cleanName}_${ctx.activeYear}`, bodyHtml, false);
    }

    function buildPetaOrNomenklaturWordHtml(isBagan, ctx) {
        const p = ctx.profile;
        const jabs = ctx.jabatan || [];
        let bodyHtml = buildWordKopTableHtml(p);

        if (isBagan) {
            const kepsek = jabs.find(j => j.kategori === 'Kepala Sekolah') || jabs[0];
            const guruList = jabs.filter(j => j.kategori === 'Guru' && j.subKategori !== 'Guru BK');
            const tendikList = jabs.filter(j => j.kategori === 'Tendik');
            const bkList = jabs.filter(j => j.kategori === 'Guru' && j.subKategori === 'Guru BK');
            const kepsekK = kepsek ? Number(kepsek.kebutuhanBulat || 1) : 1;
            const kepsekB = kepsek ? ctx.getBezetting(kepsek.id) : 0;

            const renderMiniRows = (list) => list.map((it, i) => {
                const k = Number(it.kebutuhanBulat || 0);
                const b = ctx.getBezetting(it.id);
                const d = b - k;
                return `<tr>
                    <td style="text-align:center;">${i + 1}</td>
                    <td>${esc(ctx.formatDisplayJabatanNama(it))}</td>
                    <td style="text-align:center;">${esc(it.kelasJabatan ?? '-')}</td>
                    <td style="text-align:center;font-weight:bold;">${k}</td>
                    <td style="text-align:center;font-weight:bold;">${b}</td>
                    <td style="text-align:center;font-weight:bold;">${d > 0 ? '+' + d : d}</td>
                </tr>`;
            }).join('');

            bodyHtml += `
                <div style="text-align:center;font-size:12pt;font-weight:bold;text-decoration:underline;margin-bottom:8pt;">
                    PETA JABATAN ${esc(String(p.namaSekolah || '').toUpperCase())} — TAHUN ${ctx.activeYear}
                </div>
                <table class="doc-tbl" style="width:45%;margin:0 auto 10pt auto;">
                    <colgroup><col style="width:25%;" /><col style="width:25%;" /><col style="width:25%;" /><col style="width:25%;" /></colgroup>
                    <thead>
                        <tr><th colspan="4" style="background-color:#0F172A;color:#FFFFFF;">KEPALA SEKOLAH</th></tr>
                        <tr><th>KLS</th><th>K</th><th>B</th><th>+/-</th></tr>
                    </thead>
                    <tbody>
                        <tr style="text-align:center;font-weight:bold;">
                            <td>${kepsek ? esc(kepsek.kelasJabatan) : '11'}</td><td>${kepsekK}</td><td>${kepsekB}</td><td>${kepsekB - kepsekK}</td>
                        </tr>
                    </tbody>
                </table>
                <table style="width:100%;border-collapse:collapse;table-layout:fixed;">
                    <colgroup><col style="width:56%;" /><col style="width:2%;" /><col style="width:42%;" /></colgroup>
                    <tr>
                        <td style="vertical-align:top;">
                            <table class="doc-tbl">
                                <colgroup><col style="width:8%;" /><col style="width:52%;" /><col style="width:10%;" /><col style="width:10%;" /><col style="width:10%;" /><col style="width:10%;" /></colgroup>
                                <thead>
                                    <tr><th colspan="6" style="background-color:#1E3A8A;color:#FFFFFF;">KELOMPOK JABATAN FUNGSIONAL GURU</th></tr>
                                    <tr><th>NO</th><th>NAMA JABATAN GURU</th><th>KLS</th><th>K</th><th>B</th><th>+/-</th></tr>
                                </thead>
                                <tbody>${renderMiniRows(guruList)}</tbody>
                            </table>
                        </td>
                        <td>&nbsp;</td>
                        <td style="vertical-align:top;">
                            <table class="doc-tbl">
                                <colgroup><col style="width:10%;" /><col style="width:50%;" /><col style="width:10%;" /><col style="width:10%;" /><col style="width:10%;" /><col style="width:10%;" /></colgroup>
                                <thead>
                                    <tr><th colspan="6" style="background-color:#065F46;color:#FFFFFF;">TENAGA KEPENDIDIKAN (TENDIK)</th></tr>
                                    <tr><th>NO</th><th>JABATAN TENDIK</th><th>KLS</th><th>K</th><th>B</th><th>+/-</th></tr>
                                </thead>
                                <tbody>${renderMiniRows(tendikList)}</tbody>
                            </table>
                            <table class="doc-tbl" style="margin-top:8pt;">
                                <colgroup><col style="width:10%;" /><col style="width:50%;" /><col style="width:10%;" /><col style="width:10%;" /><col style="width:10%;" /><col style="width:10%;" /></colgroup>
                                <thead>
                                    <tr><th colspan="6" style="background-color:#BAE6FD;color:#0F172A;">GURU BIMBINGAN &amp; KONSELING (BK)</th></tr>
                                    <tr><th>NO</th><th>JABATAN</th><th>KLS</th><th>K</th><th>B</th><th>+/-</th></tr>
                                </thead>
                                <tbody>${renderMiniRows(bkList)}</tbody>
                            </table>
                        </td>
                    </tr>
                </table>
            `;
            return wrapWordDocument(`PETA_JABATAN_${ctx.activeYear}`, bodyHtml, true);
        }

        // Daftar Nomenklatur (A4 Landscape proporsional)
        const activeRows = jabs.filter(j => Number(j.kebutuhanBulat || 0) > 0 || ctx.getBezetting(j.id) > 0);
        let sumK = 0, sumB = 0;
        const rowsHtml = activeRows.map((j, idx) => {
            const k = Number(j.kebutuhanBulat || 0);
            const b = ctx.getBezetting(j.id);
            const d = b - k;
            sumK += k; sumB += b;
            const isStruk = j.kategori === 'Kepala Sekolah' || j.subKategori === 'Kepala TU';
            return `<tr>
                <td style="text-align:center;">${idx + 1}</td>
                <td><b>${isStruk ? esc(j.namaAnjab || j.nama) : ''}</b></td>
                <td><b>${isStruk ? '-' : esc(ctx.formatDisplayJabatanNama(j))}</b></td>
                <td style="text-align:center;">${esc(j.kelasJabatan ?? '-')}</td>
                <td>${esc(j.kualifikasiPendidikan || '-')}</td>
                <td style="text-align:justify;">${esc(j.ikhtisar || '-')}</td>
                <td style="text-align:center;font-weight:bold;">${k}</td>
                <td style="text-align:center;font-weight:bold;">${b}</td>
                <td style="text-align:center;font-weight:bold;">${d > 0 ? '+' + d : d}</td>
            </tr>`;
        }).join('');

        bodyHtml += `
            <div style="text-align:center;font-size:11.5pt;font-weight:bold;margin-bottom:8pt;">
                DAFTAR NOMENKLATUR JABATAN, KUALIFIKASI PENDIDIKAN, TUGAS JABATAN, DAN KEBUTUHAN ABK — TAHUN ${ctx.activeYear}
            </div>
            <table class="doc-tbl">
                <colgroup>
                    <col style="width:4%;" />
                    <col style="width:15%;" />
                    <col style="width:17%;" />
                    <col style="width:5%;" />
                    <col style="width:16%;" />
                    <col style="width:28%;" />
                    <col style="width:5%;" />
                    <col style="width:5%;" />
                    <col style="width:5%;" />
                </colgroup>
                <thead>
                    <tr>
                        <th>NO</th><th>JABATAN ADMINISTRATOR / PENGAWAS</th><th>JABATAN PELAKSANA &amp; GURU</th>
                        <th>KLS</th><th>KUALIFIKASI PENDIDIKAN</th><th>TUGAS / IKHTISAR JABATAN</th>
                        <th>K</th><th>B</th><th>+/-</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                    <tr style="background-color:#E2E8F0;font-weight:bold;">
                        <td colspan="6" style="text-align:center;">JUMLAH TOTAL</td>
                        <td style="text-align:center;">${sumK}</td>
                        <td style="text-align:center;">${sumB}</td>
                        <td style="text-align:center;">${sumB - sumK > 0 ? '+' + (sumB - sumK) : (sumB - sumK)}</td>
                    </tr>
                </tbody>
            </table>
        `;
        return wrapWordDocument(`DAFTAR_NOMENKLATUR_${ctx.activeYear}`, bodyHtml, true);
    }

    async function downloadWordDocumentWithEmbeddedImages(htmlStr, fileName) {
        const mhtml = packHtmlToWordMhtml(htmlStr);
        const blob = new Blob([mhtml], { type: 'application/msword' });
        const safeName = String(fileName || 'DOKUMEN_SIMPEEL').replace(/\.doc$/i, '') + '.doc';
        if (typeof saveAs === 'function') {
            saveAs(blob, safeName);
            return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = safeName;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            URL.revokeObjectURL(url);
            a.remove();
        }, 1200);
    }

    window.AnjabExporter = {
        createSingleAnjabWorkbook,
        createPetaAndNomenklaturWorkbook,
        createPegawaiAnjabWorkbook,
        createKurikulumWorkbook,
        downloadExcelWorkbook,
        buildSingleAnjabWordHtml,
        buildPetaOrNomenklaturWordHtml,
        enrichProfileWithEmbeddedLogos,
        resolveLogoToBase64Png,
        packHtmlToWordMhtml,
        downloadWordDocumentWithEmbeddedImages
    };
})();
