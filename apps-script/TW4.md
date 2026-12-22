# Pengumpulan Triwulan IV 2026

Gunakan Apps Script yang terikat pada spreadsheet log Triwulan IV. Versi publik Code-TW4.gs memakai penanda ISI_ untuk ID privat. Isi ID spreadsheet log, ID spreadsheet Resources, dan ID folder sesuai jenis berkas pada salinan privat sebelum menjalankannya.

1. Tempel script lengkap pada proyek log TW IV. Jangan menimpa proyek TW III atau Auth.gs.
2. Jalankan setupUploadIV dengan akun yang dapat membaca Resources dan menulis log serta folder berkas. Setup memeriksa folder, membuat tiga tab, dan mempertahankan tab lain.
3. Deploy sebagai Web App yang dijalankan oleh pemilik, dengan akses Anyone sesuai portal publik. Simpan URL /exec di UPLOAD_IV_URL pada assets/js/api-client.js dan naikkan versi referensi api-client.js pada halaman terkait.
4. Cek respons /exec dan status publik melalui ?action=publicReportStatus&period=IV. Status dihitung dari tiga tab log dan kolom O Resources. Hanya OPD aktif di luar UPT Disdikbud yang dapat mengirim.

Batas PDF adalah 8 MB per berkas dan 24 MB per pengiriman. Kedua PDF Penyusutan dan Amortisasi wajib dalam satu pengiriman.
