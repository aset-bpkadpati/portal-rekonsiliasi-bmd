// Portal Rekonsiliasi BMD 2026 — script terikat pada log_upload_rekon_tw4.
// Jalankan setupUploadIV() satu kali sebelum deployment sebagai aplikasi web.
const LOG_ID = 'ISI_LOG_ID';
const AUTH_DATABASE_ID = 'ISI_AUTH_DATABASE_ID';
const RESOURCES_SHEET = 'Resources';
const clean_ = value => String(value || '').trim();
const values_ = sheet => sheet.getDataRange().getValues();
function sheet_(name) { return SpreadsheetApp.openById(AUTH_DATABASE_ID).getSheetByName(name); }
function json_(data) { return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON); }

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.action !== 'uploadReportIV') throw new Error('Permintaan tidak valid.');
    return json_({success:true, ...uploadReportIV_(data)});
  } catch (err) {
    console.error(err);
    return json_({success:false, error:'Pengiriman gagal. Periksa OPD, email, kelengkapan dan ukuran PDF.'});
  }
}

function doGet(e) {
  try {
    if (e && e.parameter && e.parameter.action === 'publicReportStatus') return json_(statusIV_());
    return json_({success:true, period:'IV', message:'API Upload Triwulan IV 2026 aktif.'});
  } catch (err) {
    console.error(err);
    return json_({success:false, error:'Status Triwulan IV belum tersedia.'});
  }
}

function statusIV_() {
  const db = SpreadsheetApp.openById(LOG_ID);
  const reports = ['asetTetap','persediaan','penyusutanAmortisasi'];
  const sources = ['aset-tetap','persediaan','penyusutan-amortisasi'];
  const submitted = sources.map(type => {
    const spec = REPORTS_IV[type];
    const sheet = db.getSheetByName(spec.sheet);
    if (!sheet) throw new Error('Jalankan setupUploadIV dahulu.');
    return new Set(values_(sheet).slice(1)
      .filter(r => r[0] && r[2] && spec.files.every(([field], i) => !spec.required.includes(field) || r[i + 3]))
      .map(r => normalizeOpdStatus_(r[2])));
  });
  const rows = values_(sheet_(RESOURCES_SHEET)).slice(1)
    .filter(r => r[0] && r[1] && r[4] !== false && clean_(r[3]).toLowerCase() !== 'disdikbud')
    .map(r => {
      const name = clean_(r[0]);
      const key = normalizeOpdStatus_(name);
      const uploads = {};
      reports.forEach((type,i) => { uploads[type] = submitted[i].has(key); });
      const uploadedCount = Object.values(uploads).filter(Boolean).length;
      return {name, reconciliation:normalizeReconciliationStatus_(r[14]), uploads, uploadedCount,
        requiredCount:reports.length, complete:uploadedCount === reports.length};
    }).sort((a,b) => a.name.localeCompare(b.name,'id'));
  return {success:true, period:'IV', configured:true, reports, rows, generatedAt:new Date().toISOString()};
}

function normalizeReconciliationStatus_(value) {
  const status = clean_(value).toLowerCase();
  if (['sudah rekon','rekon selesai','selesai','complete','completed'].includes(status)) return 'selesai';
  if (['sedang berjalan','proses','berjalan','in progress'].includes(status)) return 'proses';
  return 'belum';
}

function normalizeOpdStatus_(value) {
  let name = clean_(value).replace(/^'+/, '').toLowerCase().replace(/\s+/g, ' ');
  const aliases = {
    'badan kepegawaian dan pengembangan sdm':'bkpsdm','badan kesatuan bangsa dan politik':'bakesbangpol','badan penanggulangan bencana daerah':'bpbd','badan pengelolaan keuangan dan aset daerah':'bpkad','badan perencanaan pembangunan riset dan inovasi daerah':'bapperida',
    'dinas kearsipan dan perpustakaan':'arpusda','dinas kelautan dan perikanan':'dkp','dislautkan':'dkp','dinas kepemudaan olahraga dan pariwisata':'dinporapar','dinas kependudukan dan pencatatan sipil':'disdukcapil','dinas kesehatan':'dinkes','dinas ketahanan pangan':'disketapang','dinas komunikasi dan informatika':'diskominfo','dinas koperasi, usaha mikro, kecil dan menengah':'dinkop','dinas lingkungan hidup':'dlh','dinas pekerjaan umum dan penataan ruang':'dputr','dinas pemberdayaan masyarakat dan desa':'dispermades','dinas penanaman modal dan pelayanan terpadu satu pintu':'dpmptsp','dinas pendidikan dan kebudayaan':'disdikbud','dinas perdagangan dan perindustrian':'disdagperin','dinas perhubungan':'dishub','dinas pertanian':'dispertan','dinas perumahan dan kawasan pemukiman':'disperkim','dinas sosial p3akb':'dinsos','dinas tenaga kerja':'disnaker',
    'gudang farmasi':'gudang farmasi','inspektorat daerah':'inspektorat','rumah sakit umum daerah kayen':'rsud kayen','rumah sakit umum daerah raa soewondo':'rsud soewondo','sanggar kegiatan belajar kab. pati':'skb pati','satuan polisi pamong praja':'satpol pp','sekretariat daerah':'setda','sekretariat dprd':'setwan','taman kanak kanak negeri pati':'tkk negeri pati'
  };
  if (aliases[name]) return aliases[name];
  name = name.replace(/^kecamatan /, 'kec. ').replace(/^kelurahan /, 'kel. ')
    .replace(/^uptd pendidikan kecamatan /, 'korwilcam ').replace(/^uptd pendidikan smp /, 'smp ');
  return name;
}

const FOLDERS_IV = {
  "suratPengantar": "ISI_FOLDER_suratPengantar",
  "baInternal": "ISI_FOLDER_baInternal",
  "baEksternal": "ISI_FOLDER_baEksternal",
  "hibah": "ISI_FOLDER_hibah",
  "reklas": "ISI_FOLDER_reklas",
  "baInternalPersediaan": "ISI_FOLDER_baInternalPersediaan",
  "baEksternalPersediaan": "ISI_FOLDER_baEksternalPersediaan",
  "stockOpname": "ISI_FOLDER_stockOpname",
  "mutasi": "ISI_FOLDER_mutasi",
  "penyusutan": "ISI_FOLDER_penyusutan",
  "amortisasi": "ISI_FOLDER_amortisasi"
};
const REPORTS_IV = {
  'aset-tetap': {
    sheet: 'ASET TETAP',
    headers: ['Tanggal', 'Email', 'OPD', 'Surat Pengantar', 'BA Internal', 'BA Eksternal', 'BAST Hibah', 'Surat Reklasifikasi'],
    required: ['suratPengantar', 'baInternal', 'baEksternal'],
    files: [
      ['suratPengantar', 'Surat Pengantar_Laporan BMD_Triwulan IV 2026'],
      ['baInternal', 'BA Internal_Aset Tetap_TW IV 2026'],
      ['baEksternal', 'BA Eksternal_Aset Tetap_TW IV 2026'],
      ['hibah', 'BA Hibah_Aset Tetap_TW IV 2026'],
      ['reklas', 'Surat Reklas_Laporan BMD_Triwulan IV 2026']
    ]
  },
  persediaan: {
    sheet: 'PERSEDIAAN',
    headers: ['Tanggal', 'Email', 'OPD', 'BA Internal', 'BA Eksternal', 'Laporan Stock Opname', 'Rekap Mutasi'],
    required: ['baInternalPersediaan', 'baEksternalPersediaan', 'stockOpname', 'mutasi'],
    files: [
      ['baInternalPersediaan', 'BA Internal_Persediaan_TW IV 2026'],
      ['baEksternalPersediaan', 'BA Eksternal_Persediaan_TW IV 2026'],
      ['stockOpname', 'Laporan Stock Opname_Persediaan_TW IV 2026'],
      ['mutasi', 'Rekap Mutasi_Persediaan_TW IV 2026']
    ]
  },
  'penyusutan-amortisasi': {
    sheet: 'PENYUSUTAN DAN AMORTISASI',
    headers: ['Tanggal', 'Email', 'OPD', 'Laporan Penyusutan Aset Tetap Tahun 2026', 'Laporan Amortisasi Aset Tak Berwujud Tahun 2026'],
    required: ['penyusutan','amortisasi'],
    files: [
      ['penyusutan','Laporan Penyusutan Aset Tetap Tahun 2026'],
      ['amortisasi','Laporan Amortisasi Aset Tak Berwujud Tahun 2026']
    ]
  }
};

function setupUploadIV() {
  const db = SpreadsheetApp.getActiveSpreadsheet();
  if (!db || db.getId() !== LOG_ID) throw new Error('Buka Apps Script dari log_upload_rekon_tw4.');
  values_(sheet_(RESOURCES_SHEET));
  [...new Set(Object.values(FOLDERS_IV))].forEach(id => DriveApp.getFolderById(id).getName());
  Object.values(REPORTS_IV).forEach(report => ensureReportSheetIV_(db, report));
  const status = statusIV_();
  console.log('Setup TW IV selesai. Jumlah perangkat daerah: ' + status.rows.length);
  return status.rows.length;
}

function uploadReportIV_(data) {
  if (data.triwulan !== 'IV' || !Object.prototype.hasOwnProperty.call(REPORTS_IV, data.jenis)) {
    throw new Error('Jenis laporan atau triwulan tidak valid.');
  }
  const report = REPORTS_IV[data.jenis];
  if (!isValidEmailIV_(data.email)) throw new Error('Alamat email tidak valid.');
  const row = values_(sheet_(RESOURCES_SHEET)).slice(1).find(r =>
    r[0] && clean_(r[0]).toLowerCase() === clean_(data.opd).toLowerCase() &&
    r[4] !== false && clean_(r[3]).toLowerCase() !== 'disdikbud');
  if (!row) throw new Error('Perangkat daerah tidak diizinkan mengunggah laporan.');
  if (report.required.some(key => !data[key])) throw new Error('Lengkapi seluruh dokumen wajib.');
  const files = [];
  try {
    const db = SpreadsheetApp.openById(LOG_ID);
    const sheet = db.getSheetByName(report.sheet);
    if (!sheet) throw new Error('Jalankan setupUploadIV terlebih dahulu.');
    let total = 0;
    const links = report.files.map(([key, label]) => {
      if (!data[key]) return '';
      const file = uploadPdfIV_(data[key], FOLDERS_IV[key], label + '_' + safeNameIV_(row[0]) + '.pdf');
      files.push(file);
      total += file.getSize();
      if (total > 24 * 1024 * 1024) throw new Error('Total dokumen melebihi 24 MB.');
      return file.getUrl();
    });
    sheet.appendRow([new Date(), "'" + clean_(data.email), "'" + clean_(row[0]), ...links]);
    return {message:'Upload Triwulan IV berhasil.'};
  } catch (err) {
    files.forEach(file => {
      try { file.setTrashed(true); } catch (cleanupError) { console.error(cleanupError); }
    });
    console.error(err);
    throw new Error('Pengiriman gagal. Periksa format PDF dan batas ukuran dokumen atau hubungi admin.');
  }
}

function ensureReportSheetIV_(spreadsheet, report) {
  let sheet = spreadsheet.getSheetByName(report.sheet);
  if (!sheet) sheet = spreadsheet.insertSheet(report.sheet);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, report.headers.length).setValues([report.headers]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, report.headers.length).setBackground('#144574').setFontColor('#ffffff').setFontWeight('bold').setWrap(true);
    sheet.setColumnWidths(1, report.headers.length, 220);
    sheet.setColumnWidth(1, 170);
    sheet.getRange('A2:A').setNumberFormat('dd/MM/yyyy HH:mm:ss');
  } else {
    const headers = sheet.getRange(1, 1, 1, report.headers.length).getValues()[0];
    if (report.headers.some((h,i) => h !== headers[i])) throw new Error('Periksa header tab ' + report.sheet);
  }
  return sheet;
}

function uploadPdfIV_(fileData, folderId, fileName) {
  const match = /^data:application\/pdf;base64,([\s\S]+)$/.exec(fileData.data || '');
  if (!match) throw new Error(`${fileData.name || 'File'} harus berformat PDF.`);
  const bytes = Utilities.base64Decode(match[1]);
  if (bytes.length > 8 * 1024 * 1024) throw new Error(`${fileData.name || 'File'} melebihi batas 8 MB.`);
  if (bytes.length < 5 || bytes[0] !== 37 || bytes[1] !== 80 || bytes[2] !== 68 || bytes[3] !== 70 || bytes[4] !== 45) {
    throw new Error(`${fileData.name || 'File'} bukan PDF yang valid.`);
  }
  const blob = Utilities.newBlob(bytes, 'application/pdf', fileName);
  return DriveApp.getFolderById(folderId).createFile(blob);
}

function safeNameIV_(value) {
  return String(value).replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim();
}

function isValidEmailIV_(value) {
  const email = String(value || '').trim();
  return email.length <= 254 && !/^[=+\-@]/.test(email) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}
