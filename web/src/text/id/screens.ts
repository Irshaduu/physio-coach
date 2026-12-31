import { COACH } from '../names';
import type { Texts } from '../types';
import { coach } from './coach';

/** Every text on the screen, in Indonesian. */
export const screens: Texts = {
  tab_home: 'Beranda',
  tab_exercises: 'Latihan',
  tab_progress: 'Progres',
  tab_me: 'Profil',

  title_new: 'Latihan buatan saya',
  title_change: 'Ubah latihan saya',
  title_progress: 'Progres saya',
  title_me: 'Profil',
  title_sign_in: 'Masuk',
  title_demo: 'Demo',

  problem_workout: (name) => `"${name}" gagal disimpan online.`,
  problem_photo: (name) => `Foto "${name}" gagal disimpan online.`,
  problem_list: 'Program Anda gagal disimpan online.',
  problem_me: 'Nama dan pilihan Anda gagal disimpan online.',
  problem_session: 'Satu sesi gagal disimpan online.',

  // Used in several places
  back: 'Kembali',
  cancel: 'Batal',
  close: 'OK',
  change: 'Ubah',
  language: 'Bahasa',
  optional: 'tidak wajib',
  undo: 'Urungkan',
  taken_out: (name) => `Dikeluarkan: "${name}"`,
  deleted: (name) => `Dihapus: "${name}"`,
  less: (what) => `${what}: kurangi`,
  more: (what) => `${what}: tambah`,
  to_home: 'Ke Beranda',
  seconds_short: 'dtk',
  exercises_count: (count) => `${count} latihan`,
  minutes: (minutes) => `sekitar ${minutes}\u00a0menit`,
  numbers: ({ reps, hold_seconds, both_sides, moves }) =>
    `${reps} kali${both_sides ? ' tiap sisi' : ''}, ${
      moves ? `${hold_seconds}\u00a0dtk per kali` : `tahan ${hold_seconds}\u00a0dtk`
    }`,

  // First page
  welcome_title: 'Latihan fisioterapi Anda, dengan suara yang menghitung',
  google_more: 'Progres Anda tetap aman, juga saat ganti ponsel.',
  no_account: 'Mulai tanpa akun',
  no_account_more: 'Akun bisa dibuat nanti. Tidak ada yang hilang.',
  privacy: 'Privasi',

  // Home without a plan
  empty_title: 'Pilih latihan pertama Anda',
  empty_more: 'Pilih bagian tubuh dan ambil paket siap pakai. Lalu tekan Mulai.',
  welcome_choose: 'Pilih latihan',
  welcome_own: 'Buat latihan sendiri',

  // Home. "Selamat siang" and "selamat sore" part at three in the afternoon, so it is one for all day.
  good_morning: (name) => (name ? `Halo, ${name}` : 'Halo'),
  good_afternoon: (name) => (name ? `Halo, ${name}` : 'Halo'),
  good_evening: (name) => (name ? `Halo, ${name}` : 'Halo'),
  start: 'Mulai',
  continue: 'Lanjutkan',
  add: 'Tambah',
  add_exercise: 'Tambah latihan',
  is_done: 'Selesai',
  nothing_left: 'Tidak ada latihan yang tersisa.',

  // My plan
  my_plan: 'Program saya',
  up: 'Naik',
  down: 'Turun',
  take_out: 'Keluarkan',
  delete: 'Hapus',
  delete_title: (name) => `Hapus "${name}"?`,
  delete_more: 'Teks dan fotonya akan dihapus selamanya.',

  // The days, on Home and in Progress
  days_in_a_row: () => 'hari berturut-turut',
  day_score: (day, score) => `${day}: ${score}%`,
  day_empty: (day) => `${day}: tidak ada sesi`,
  sessions_today: (done, goal) => `${done} dari ${goal} sesi hari ini`,

  // Exercises
  search: 'Cari',
  search_example: 'Lutut, peregangan, handuk …',
  search_none: 'Tidak ditemukan. Coba kata lain, atau buat latihan sendiri.',
  where: 'Bagian tubuh yang mana?',
  where_more: 'Ketuk gambar atau namanya.',
  all_parts: 'Semua',
  see_all: (count) => `Lihat semua (${count})`,
  ready_sets: 'Paket siap pakai',
  add_set: (count) => (count === 1 ? 'Ambil yang ini' : `Ambil ${count} latihan ini`),
  add_more: (count) => `Ambil ${count} lagi`,
  ok_exercises: (count) => `OK, ${count} latihan`,
  set_added: 'Sudah ada di program',
  add_name: (name) => `Tambah ke program: ${name}`,
  added_name: (name) => `Sudah ada di program: ${name}`,
  own_short: 'Buat',
  own_title: 'Tidak ada di sini?',
  own_more: 'Buat latihan Anda sendiri, dengan foto Anda sendiri.',

  // One exercise
  also: (name) => `Istilah fisioterapis: ${name}`,
  how_to: 'Cara melakukannya',
  feel: 'Yang Anda rasakan',
  careful: 'Hati-hati',
  needs: 'Yang Anda perlukan',
  need_nothing: 'Tidak ada',
  need: {
    ball: 'bola kecil',
    band: 'karet latihan (resistance band)',
    bed: 'tempat tidur atau meja',
    chair: 'kursi yang kokoh',
    cushion: 'bantal',
    door: 'pintu',
    mat: 'matras atau tempat tidur',
    step: 'anak tangga',
    stick: 'tongkat',
    table: 'meja',
    towel: 'handuk',
    wall: 'dinding',
    weight: 'beban ringan',
  },
  how_much: 'Porsi latihan',
  add_to_plan: 'Tambah ke program',
  in_plan: 'Sudah ada di program',
  take_off: 'Keluarkan dari program',
  turn_picture: 'Putar gambar pelatih',
  not_found: 'Latihan ini sudah tidak ada di sini.',
  ask_first:
    'Setelah operasi atau cedera, saat hamil, atau jika ada masalah jantung atau tulang keropos, tanyakan dulu kepada dokter atau fisioterapis Anda.',

  // Questions for the coach
  ask_title: `Tanya ${COACH.en}`,
  ask_more: 'Tentang aplikasi, latihan, atau nyeri',
  ask_question: 'Pertanyaan Anda',
  ask_example: 'Nyeri, tidak ada suara, plank …',
  ask_private: 'Yang Anda ketik di sini tetap di ponsel ini.',

  // My own exercise
  name: 'Nama',
  name_example: 'Latihan tangan',
  name_missing: 'Beri nama dulu.',
  how: 'Cara melakukannya',
  how_example: 'Letakkan lengan di atas meja. Angkat tangan perlahan.',
  photo: 'Foto',
  photo_mine: 'Foto saya',
  take_photo: 'Ambil foto',
  choose_photo: 'Pilih foto',
  remove_photo: 'Hapus foto',
  photo_busy: 'Foto sedang disiapkan',
  photo_failed: 'Foto ini tidak bisa dipakai. Silakan coba yang lain. Teks Anda masih ada di sini.',
  save_failed: 'Gagal disimpan. Mungkin memori ponsel Anda penuh.',
  body_part: 'Bagian tubuh',
  reps: 'Berapa kali',
  hold_seconds: 'Tahan',
  move_seconds: 'Bergerak',
  rest_seconds: 'Jeda di antaranya',
  both_sides: 'Kedua sisi',
  both_sides_more: 'Satu sisi dulu, lalu sisi yang lain. Pelatih memberi tahu kapan harus ganti.',
  create: 'Buat',
  save: 'Simpan',
  delete_workout: 'Hapus latihan ini',
  not_in_list: 'Latihan ini sudah tidak ada di program Anda.',

  // Session
  workout_of: (number, count) => `Latihan ${number} dari ${count}`,
  times_of: (done, count) => `${done} dari ${count}`,
  side_of: (side) => `sisi ${side}`,
  minutes_left: (minutes) => `sisa ${minutes} menit`,
  get_ready: 'Bersiap',
  hold: 'Tahan',
  keep_moving: 'Terus bergerak',
  slowly: 'Pelan-pelan',
  relax: 'Rileks',
  other_side: 'Ganti sisi',
  rest: 'Istirahat',
  next_workout: (name) => `Berikutnya: ${name}`,
  paused: 'Dijeda',
  paused_away: 'Dijeda saat Anda meninggalkan aplikasi',
  pause: 'Jeda',
  skip: 'Lewati',
  go_back: 'Batal lewati',
  stop: 'Berhenti',
  stop_title: 'Hentikan sesi ini?',
  stop_more: 'Yang sudah Anda lakukan akan disimpan.',
  end_and_save: 'Akhiri dan simpan',

  // Finished
  finished_all: 'Semua selesai. Bagus sekali!',
  finished_some: 'Sudah bagus',
  finished_part: (percent) => `Anda menyelesaikan ${percent}% dari program Anda.`,
  finished_nothing: 'Belum ada yang selesai, jadi tidak ada yang perlu disimpan.',
  finished_times: () => 'gerakan selesai',
  done: 'Selesai',

  // Home screen
  home_screen: 'Pasang aplikasi di layar utama',
  home_screen_iphone: 'Pasang aplikasi di layar utama',
  home_screen_iphone_how:
    'Di Safari, ketuk Bagikan, lalu "Tambah ke Layar Utama". Buka aplikasi dari sana dan masuk satu kali.',

  // Progress
  today: 'Hari ini',
  nothing_today: 'Belum ada sesi hari ini',
  at_night:
    'Sesi Anda sudah disimpan. Antara tengah malam dan pukul 4 pagi, sesi tidak dihitung untuk hari itu.',
  goal_1: 'Target Anda satu sesi sehari.',
  goal_2: 'Target Anda dua sesi sehari. Pilih dua waktu: pagi, siang/sore, atau malam.',
  goal_3: 'Target Anda tiga sesi sehari: pagi, siang/sore, dan malam.',
  no_history: 'Setelah sesi pertama, Anda bisa melihat progres Anda di sini, dari hari ke hari.',
  chart_title: 'Dari hari ke hari',
  chart_range: 'Tampilkan',
  last_30: '30 hari terakhir',
  all_days: 'Semua hari',
  chart_words: (count, from, first, to, last) =>
    count === 1
      ? `Skor pada ${from}: ${first}%`
      : `Skor ${count} hari, dari ${first}% pada ${from} sampai ${last}% pada ${to}`,
  active_days: () => 'hari aktif',
  average: 'Rata-rata',
  good_days: 'Hari yang baik',
  good_day: 'Hari yang baik berarti 70% atau lebih.',
  month_before: 'Bulan sebelumnya',
  month_after: 'Bulan berikutnya',
  history: 'Riwayat',
  session_line: (time, done, target) => `${time}: ${done} dari ${target} gerakan`,
  show_more: 'Tampilkan hari-hari sebelumnya',

  // Me
  update_ready: 'Versi baru sudah siap.',
  update_now: 'Perbarui sekarang',
  waiting: (count) =>
    `${count} perubahan hanya ada di ponsel ini. Begitu ada internet, semuanya otomatis tersimpan online.`,
  keep_safe: 'Amankan progres Anda',
  keep_safe_more: 'Agar bisa Anda lihat di ponsel mana pun.',
  you: 'Anda',
  my_name: 'Nama saya',
  my_name_more: 'Hanya untuk menyapa Anda.',
  sessions_a_day: 'Sesi per hari',
  break_seconds: 'Istirahat di antara dua latihan',
  the_app: 'Aplikasi',
  look: 'Tema',
  look_dark: 'Gelap',
  look_light: 'Terang',
  look_auto: 'Otomatis',
  about: 'Tentang aplikasi dan privasi',
  about_safety: coach.lines.safety, // the coach says the same
  about_more: 'Selengkapnya tentang privasi',
  account: 'Akun',
  signed_in_as: (name) => `Anda masuk sebagai ${name}`,
  signed_in_google: 'Anda sudah masuk dengan Google',
  add_google_more:
    'Tambahkan akun Google. Dengan begitu, Anda tetap bisa masuk walaupun lupa kata sandi.',
  sign_out: 'Keluar',
  sign_out_title: 'Tetap keluar?',
  sign_out_more:
    'Sebagian perubahan Anda gagal disimpan online. Jika Anda keluar sekarang, perubahan itu akan hilang.',
  sign_out_anyway: 'Tetap keluar',
  delete_everything: 'Hapus semuanya',
  delete_everything_title: 'Hapus semuanya?',
  delete_everything_more:
    'Semua latihan, foto, dan progres akan dihapus selamanya. Ini tidak bisa dibatalkan.',
  delete_account: 'Hapus akun saya',
  delete_account_title: 'Hapus akun Anda?',
  delete_account_more:
    'Akun Anda serta semua latihan, foto, dan progres akan dihapus selamanya. Ini tidak bisa dibatalkan.',
  keep: 'Jangan dihapus',
  yes_delete: 'Ya, hapus',
  is_demo: 'Ini demo, dengan contoh progres.',
  leave_demo: 'Keluar dari demo',

  // Make an account, Sign in
  save_intro: 'Program dan progres di semua ponsel.',
  title_account: 'Buat akun',
  have_account: 'Saya sudah punya akun',
  need_account: 'Saya belum punya akun',
  or_username: 'Atau dengan nama pengguna',
  username: 'Nama pengguna',
  password: 'Kata sandi',
  password_rule: 'Minimal 8 karakter. Catat kata sandinya: kami tidak bisa mengirim yang baru.',
  show_password: 'Tampilkan kata sandi',
  saved_title: 'Akun Anda sudah siap',
  saved_more: 'Program dan progres Anda aman. Sekarang Anda bisa masuk di ponsel mana pun.',
  your_username: (name) => `Nama pengguna Anda: ${name}`,
  please_wait: 'Tunggu sebentar',
  others_title: 'Perubahan milik orang lain',
  others_more:
    'Di ponsel ini masih ada perubahan dari akun lain yang belum tersimpan online. Jika Anda melanjutkan, perubahan itu akan hilang.',
  drop_and_go_on: 'Lanjutkan tanpa menyimpan',
  error_no_internet: 'Tidak ada internet, atau server kami tidak menjawab. Silakan coba lagi.',
  error_not_sent:
    'Sebagian perubahan Anda belum tersimpan online. Silakan coba lagi saat internet sudah lancar.',
  error_wrong_sign_in: 'Nama pengguna atau kata sandi salah. Silakan periksa keduanya.',
  error_username_taken: 'Nama pengguna ini sudah dipakai. Silakan pilih yang lain.',
  error_username: 'Nama pengguna harus terdiri dari 3 sampai 30 huruf atau angka.',
  password_short:
    'Kata sandi ini terlalu mudah ditebak. Gunakan minimal 8 karakter, jangan hanya angka, dan jangan yang dipakai banyak orang.',
  error_google_refused: 'Masuk dengan Google tidak berhasil. Silakan coba lagi.',
  error_other_google:
    'Akun Google ini tidak bisa ditambahkan. Mungkin sudah dipakai di akun lain, atau akun Anda sudah terhubung ke akun Google lain.',
  error_too_many: 'Terlalu banyak percobaan. Silakan tunggu beberapa menit.',
  error_other: 'Tidak berhasil. Silakan coba lagi.',
  username_missing: 'Masukkan nama pengguna Anda.',
  password_missing: 'Masukkan kata sandi Anda.',

  // Demo
  demo_busy: 'Membuka demo',
  demo_not_empty:
    'Aplikasi di ponsel ini sudah dipakai, jadi demo tidak dibuka. Tidak ada yang diubah.',
  try_again: 'Coba lagi',
  broken: 'Terjadi kesalahan',
  broken_more: 'Latihan dan progres Anda aman.',

  // Only on the page for trying out the app, which has no server
  review:
    'Hanya untuk dicoba. Semuanya tetap di ponsel ini. Di sini Anda tidak bisa masuk ke akun.',
  no_server: 'Ini tidak berfungsi di versi percobaan.',
};
