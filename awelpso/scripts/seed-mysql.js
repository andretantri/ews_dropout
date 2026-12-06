// Seed MySQL ews: user awal + tabel referensi + pengaturan.
// Jalankan: node scripts/seed-mysql.js
// Kredensial DB dan password awal WAJIB via env (tidak ada default hardcode).
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

function requiredEnv(name) {
  const v = process.env[name];
  if (!v) throw new Error(`${name} belum di-set di environment`);
  return v;
}

const DB = {
  host: requiredEnv('DB_HOST'),
  port: Number(requiredEnv('DB_PORT')),
  user: requiredEnv('DB_USER'),
  password: requiredEnv('DB_PASSWORD'),
  database: requiredEnv('DB_NAME'),
};

function requiredSeedUsers() {
  const users = [
    { email: 'admin@politeknik.ac.id', name: 'Admin Politeknik', passEnv: 'SEED_ADMIN_PASSWORD', role: 'Admin', nimEnv: null },
    { email: 'dosenwall@politeknik.ac.id', name: 'Dr. Bambang Supriyanto, M.T.', passEnv: 'SEED_DOSEN_PASSWORD', role: 'Dosen Wali', nimEnv: null },
    { email: 'prodi@politeknik.ac.id', name: 'Kaprodi Informatika', passEnv: 'SEED_PRODI_PASSWORD', role: 'Program Studi', nimEnv: null },
  ];
  // Akun mahasiswa demo (opsional): set SEED_MAHASISWA_PASSWORD + SEED_MAHASISWA_NIM
  if (process.env.SEED_MAHASISWA_PASSWORD && process.env.SEED_MAHASISWA_NIM) {
    users.push({
      email: process.env.SEED_MAHASISWA_EMAIL || 'mahasiswa@politeknik.ac.id',
      name: 'Mahasiswa Demo', passEnv: 'SEED_MAHASISWA_PASSWORD', role: 'Mahasiswa',
      nimEnv: 'SEED_MAHASISWA_NIM',
    });
  }
  return users.map(u => {
    const pass = process.env[u.passEnv];
    if (!pass) throw new Error(`${u.passEnv} belum di-set — tolak seed dengan password hardcode`);
    return { email: u.email, name: u.name, pass, role: u.role, nim: u.nimEnv ? process.env[u.nimEnv] : null };
  });
}

async function main() {
  const conn = await mysql.createConnection(DB);

  // 1. Users (password awal dari env + bcrypt, wajib ganti setelah login pertama)
  const users = requiredSeedUsers();
  for (const u of users) {
    const hash = await bcrypt.hash(u.pass, 10);
    await conn.execute(
      `INSERT INTO user_profiles (email, full_name, password_hash, role, student_nim) VALUES (?,?,?,?,?)
       ON DUPLICATE KEY UPDATE full_name=VALUES(full_name), password_hash=VALUES(password_hash), role=VALUES(role), student_nim=VALUES(student_nim)`,
      [u.email, u.name, hash, u.role, u.nim]
    );
  }
  console.log('users ok');

  // 2. Prodi
  const prodi = [[1,'Teknik Informatika'],[2,'Teknik Elektro'],[3,'Teknik Mesin'],[4,'Akuntansi'],[5,'Manajemen Bisnis'],[6,'Teknik Sipil'],[7,'Administrasi Niaga'],[8,'Teknik Komputer'],[9,'Sistem Informasi'],[10,'Desain Grafis'],[11,'Teknologi Rekayasa'],[12,'Logistik Terapan'],[13,'Manajemen Informatika'],[14,'Teknik Kimia Terapan'],[15,'Mekatronika'],[16,'Pemasaran Digital'],[17,'Perhotelan']];
  for (const [code, name] of prodi) {
    await conn.execute(
      'INSERT INTO ref_prodi (code, name) VALUES (?,?) ON DUPLICATE KEY UPDATE name=VALUES(name)',
      [code, name]
    );
  }
  console.log('prodi ok');

  // 3. Jenis intervensi
  const types = [
    ['Konseling Akademik', 'Sesi konseling dengan dosen wali terkait performa akademik'],
    ['Monitoring UKT & Keuangan', 'Evaluasi tunggakan UKT, pengajuan keringanan / beasiswa'],
    ['Pendampingan Psikologis', 'Pendampingan oleh konselor kampus untuk stres / motivasi'],
    ['Tutoring Akademik', 'Pendampingan belajar untuk mata kuliah bermasalah'],
    ['Monitoring Rutin Semester', 'Pemantauan berkala tiap semester oleh dosen wali'],
    ['Pembinaan Motivasi Belajar', 'Pembinaan motivasi dan manajemen waktu belajar'],
    ['Koordinasi Orang Tua / Wali', 'Komunikasi dengan orang tua terkait kondisi mahasiswa'],
    ['Lainnya', 'Tindak lanjut lain yang disesuaikan kebutuhan'],
  ];
  for (const [nama, deskripsi] of types) {
    await conn.execute(
      'INSERT INTO ref_intervention_types (nama, deskripsi) VALUES (?,?) ON DUPLICATE KEY UPDATE deskripsi=VALUES(deskripsi)',
      [nama, deskripsi]
    );
  }
  console.log('types ok');

  // 4. Rekomendasi
  const recs = [
    ['High Risk', 'Prioritas Tinggi — intervensi segera (≤ 7 hari)', ['Konseling akademik segera dengan dosen wali', 'Monitoring intensif dosen wali — minimal 2x per bulan', 'Koordinasi dengan bagian kemahasiswaan untuk evaluasi UKT / beasiswa', 'Pendampingan psikologis oleh konselor kampus', 'Review beban SKS dan pertimbangkan pengurangan semester ini']],
    ['Medium Risk', 'Prioritas Sedang — monitoring berkala (≤ 30 hari)', ['Konseling terjadwal dengan dosen wali 1x per bulan', 'Tutoring / pendampingan akademik untuk MK bermasalah', 'Evaluasi motivasi belajar dan manajemen waktu', 'Pantau pembayaran UKT dan kehadiran kuliah']],
    ['Low Risk', 'Pertahankan — monitoring rutin tiap semester', ['Monitoring rutin tiap semester oleh dosen wali', 'Dorong ikut MBKM / asisten lab / kompetisi', 'Pertahankan konsistensi akademik dan kehadiran']],
  ];
  for (const [risk, title, actions] of recs) {
    await conn.execute(
      'INSERT INTO ref_recommendations (risk_level, title, actions) VALUES (?,?,?) ON DUPLICATE KEY UPDATE title=VALUES(title), actions=VALUES(actions)',
      [risk, title, JSON.stringify(actions)]
    );
  }
  console.log('recommendations ok');

  // 5. Settings
  await conn.execute(
    `INSERT INTO app_settings (\`key\`, value, description) VALUES
     ('risk_thresholds', ?, 'Batas probabilitas (%) penentu High Risk dan Medium Risk'),
     ('institusi', ?, 'Identitas institusi yang tampil di aplikasi'),
     ('student_account_config', ?, 'Pengaturan akun & password default mahasiswa saat import (mode: nim_suffix | fixed)')
     ON DUPLICATE KEY UPDATE value=VALUES(value)`,
    [
      JSON.stringify({ high: 70, medium: 40 }),
      JSON.stringify({ nama: 'Politeknik Negeri', singkatan: 'AWEL-PSO' }),
      JSON.stringify({
        password_mode: 'nim_suffix',
        password_suffix: '@awelpso!2026',
        fixed_password: '',
        email_domain: 'student.politeknik.ac.id',
      }),
    ]
  );
  console.log('settings ok');

  await conn.end();
  console.log('SEED SELESAI');
}

main().catch(e => { console.error(e.message); process.exit(1); });
