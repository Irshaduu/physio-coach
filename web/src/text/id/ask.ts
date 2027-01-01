import { COACH } from '../names';

export { privacy } from './privacy'; // comes together with the answers

import type { AskWords } from '../types';

/** What people ask the coach, and what she answers, in Indonesian. */
export const ask: AskWords = {
  page: {
    help: 'Ada yang bisa saya bantu?',
    question: 'Pertanyaan Anda',
    ask: 'Tanya',
    more: 'Selengkapnya',
    note: 'Saya aplikasi, bukan dokter atau fisioterapis.',
    body: 'Tubuh Anda',
    found: 'Ada, silakan lihat:',
    none: 'Saya belum tahu jawabannya.\nCoba kata lain. Jika latihannya tidak ada, Anda bisa membuatnya sendiri. Jika Anda khawatir dengan kondisi tubuh Anda, tanyakan kepada fisioterapis atau dokter.',
  },
  ai: {
    note: 'Saya AI, bukan dokter atau fisioterapis. Saya bisa salah.',
    first:
      'Satu hal dulu: saya AI, bukan dokter. Supaya bisa menjawab, saya mengirim pertanyaan, program, dan progres Anda ke layanan AI, tanpa nama Anda.',
    yes: 'OK, usia saya 18 tahun ke atas',
    no: 'Jawab tanpa AI',
    other: 'Maksud saya bukan itu',
    offline: 'Tanpa internet, saya hanya bisa menjawab beberapa hal yang sudah saya hafal.',
    enough:
      'Hari ini saya sudah banyak mengobrol dan perlu istirahat. Sampai besok, saya hanya bisa menjawab beberapa hal yang sudah saya hafal.',
    resting:
      'Saya sedang tidak bisa berpikir. Untuk sementara, saya hanya bisa menjawab beberapa hal yang sudah saya hafal.',
    use: 'Izinkan AI menjawab',
    stop: 'Jangan pakai AI lagi',
  },
  short: {
    pain: 'Terasa nyeri',
    which: 'Latihan mana?',
    begin: 'Cara memulai',
    often: 'Seberapa sering?',
    change: 'Ubah program',
    sound: 'Tidak ada suara',
  },
  apple: {
    title: 'Ajak saya ikut!',
    plan: 'Nanti saya bisa dibuka dengan satu ketukan, dan program Anda ikut terbawa.',
    sign_in: 'Nanti saya bisa dibuka dengan satu ketukan. Masuk ke akun Anda satu kali di sana.',
    share: 'Ketuk "Bagikan" di bilah browser.',
    share_behind: 'Ketuk tiga titik, lalu "Bagikan".',
    add: 'Gulir ke bawah, lalu ketuk "Tambah ke Layar Utama".',
    done: 'Ketuk "Tambah". Selesai!',
  },
  body: {
    pain: {
      question: 'Terasa nyeri. Apa yang harus saya lakukan?',
      answer:
        'Berhentilah jika nyerinya tajam, hebat, atau makin parah, atau jika Anda pusing atau mati rasa.\nTarikan ringan tidak apa-apa.\nJika besoknya lebih nyeri, kurangi latihannya.\nJika nyerinya membuat susah tidur, atau belum membaik setelah beberapa hari, tanyakan kepada dokter atau fisioterapis.',
      words:
        'nyeri sakit pegal linu ngilu perih pusing pening kliyengan oleng cenut nyut kram kaku+sakit menyakitkan kesakitan tidak+nyaman aduh bunyi+krek krek cekit ketarik tambah+parah remek senut ngambek puyeng keliyengan kepala+muter kepala+enteng nggliyer njarem remuk kemeng kejang klek kretek kletak panas+kebakar gemeteran',
    },
    urgent: {
      question: 'Nyeri dada atau sesak napas',
      answer:
        'Berhenti, duduk, dan segera panggil ambulans. Lakukan hal yang sama jika wajah mencong sebelah, jika satu sisi tubuh tiba-tiba lemah atau mati rasa, jika bicara mendadak tidak jelas, atau jika ada yang pingsan.',
      words:
        'nyeri+dada sakit+dada dada+panas dada+berat dada+ketekan dada+tertekan dada+kiri ngap. susah+napas sulit+napas napas+berat napas+pendek tidak_bisa+napas serangan+jantung jantung+berdebar deg+degan angin+duduk mencong perot lemah+sebelah lemas+sebelah lemes+sebelah lemah+separuh pelo bicara+tidak+jelas ngomong+tidak+jelas pingsan semaput pandangan+gelap mata+gelap darurat ambulans ambulan engap. dada+ampek dada+ampeg nyesek dada+batu dada+diiket dada+diikat dada+ditindih dada+ditekan dada+nyut jantung+diremas jantung+diremes jantung+copot jantung+sakit+tiba jantung+nyeri pegang+dada megang+dada megangin+dada megap ngos+ngosan bibir+biru dicekik tercekik tenggorokan+nutup ambegan kunang+parah pandangan+hitam pandangan+item sadarkan+diri hilang+kesadaran tidak+sadar klenger kolaps senyum+miring pipi+turun bibir+miring wajah+miring muka+miring mulut+miring separuh+badan separo+badan setengah+badan+lemas cadel lidah+kelu tidak_bisa+bicara tidak_bisa+ngomong tidak_bisa+berbicara ngaco bicara+kacau kanan+lumpuh kiri+lumpuh kiri+lemes kanan+lemes kiri+lemas kanan+lemas kiri+lemah kanan+lemah takut+struk takut+stroke stroke+kayaknya gejala+stroke muka+baal wajah+baal muka+mati+rasa wajah+mati+rasa berdebar nadi detak+loncat dag+dig palpitasi batuk+darah dahak+darah ludah+merah ludah+darah muntah+darah kena+stroke+!pernah tidak_kuat+napas tidak_dapat+napas tidak_mampu+napas napas+tidak_lega napas+tidak_plong napas+tidak_enak napas+tidak_sampai napas+tidak_lancar kehabisan+napas kesulitan+napas narik+napas+susah napas+satu dado+sakit pacak+napas sesak+!penuh ulu+hati+nyeri riak+darah dada+saki dipanggil+nyaut dipanggil+respon dipanggil+jawab tangan+kiri+turun tangan+kanan+turun bengek. dada+rasa|kayak|seperti|nindih|tindih|ketat|kencang|kenceng|nusuk|ditusuk|diremas+!regang+!peregangan keringat_dingin|keringet_dingin rahang+lengan|tangan|dada|kiri',
    },
    doctor: {
      question: 'Mati rasa, bengkak, atau setelah jatuh',
      answer:
        'Jangan berlatih dulu.\nSatu sisi tubuh tiba-tiba lemah atau mati rasa: panggil ambulans.\nSelangkangan mati rasa, kedua kaki lemah, tiba-tiba tidak bisa kencing atau menahannya, nyeri hebat setelah jatuh: segera ke IGD.\nSendi atau kaki panas atau bengkak, mati rasa di tempat lain, demam: ke dokter hari ini juga.',
      words:
        'kebas baal kesemutan meriang badan+panas habis+jatuh setelah+jatuh jatuh+dari jatuh+tadi jatuh+kemarin terjatuh kepleset kepeleset terpeleset kesandung kecelakaan tabrakan nabrak menahan+kencing nahan+kencing ngompol kencing+keluar ambruk lemas+tiba lemes+tiba tiba+lemah tiba+lemas tiba+lemes mendadak+lemah mendadak+lemas mendadak+lemes tidak_bisa+jalan tidak_bisa+berdiri tidak_bisa+digerak tidak_bisa_gerak merah+panas sendi+panas sendi+merah tidak+kerasa tidak_bisa+kencing susah+kencing sulit+kencing baru+jatuh gringgingen semutan dibius kesetrum tidak+peka nginjek+kapas injak+kapas tidak+berasa tidak+rasa tebal+rasa tebel+kaki tebel+tangan abuh segede betis+gede betis+besar betis+anget betis+hangat betis+merah lutut+airnya cairan+lutut melembung biru+biru benjolan balon menggigil nggreges panas+dingin sumeng keringat+malam basah+keringat bunyi+pletak bunyi+pop keserempet kecengklak bahu+copot sendi+copot lepas+sendi patah+kayaknya ketiban tergelincir jatuh+duduk kebentur terbentur keplintir nyungsep retak letoy lungkrah nyeret jatuh+mulu loyo megang+lepas nekuk+sendiri lemes+bawah lemas+bawah kaki+tidak+tenaga tangan+tidak+tenaga tidak+bertenaga tidak_bisa+nahan tidak_bisa+menahan cepirit bab+keluar bab+sendiri susah+bak kemaluan cebok tidak+ketahan mengontrol ngunci terkunci tidak_bisa+naik tidak_bisa+dilurus tidak_bisa+ditekuk tidak_bisa+ngangkat tidak_bisa+mengangkat tidak_dapat+digerak tidak_dapat+menggerak tidak_bisa+ngacung tidak_bisa+digoyang kurusan+sebab kurusan+terus keseleo+tidak_bisa keseleo+tidak_kuat terkilir+tidak keseleo+jalan berat+badan+turun+!mau+!ingin+!pengen+!pingin+!cara+!latihan+!biar+!supaya+!olahraga bb+turun+!mau+!ingin+!pengen+!pingin+!cara+!latihan+!biar+!supaya+!olahraga bengkak+!jantung+!tagihan+!listrik demam+!panggung mati+rasa+!mantan lumpuh+!macet singsireumeun rasa+kebal kebal+tangan kebal+kaki kebal+lengan kebal+jari trada+rasa basah+keringet keringet+malem kedinginan+gemeter kedengeran+krek nonjol+tulang kebanting terkilir+nginjek terkilir+injak buka+botol+tidak_kuat weak+kaki weak+tangan sonde+bisa+gerak kada+kawa kedodoran+diet tidak_bisa+napak|injak|pijak|tapak|nginjak|nginjek|nopang seret keseret',
    },
    first: {
      question: 'Setelah operasi, atau punya penyakit',
      answer:
        'Begitu juga jika Anda punya penyakit lain. Tunjukkan program Anda, supaya mereka bisa menilai mana yang cocok untuk Anda.',
      words:
        'operasi dioperasi hamil kehamilan melahirkan lahiran sesar caesar jantung+lemah sakit+jantung penyakit+jantung ring+jantung keropos osteoporosis patah cedera diabetes gula. kencing+manis tensi darah+tinggi hipertensi darting kolesterol asam+urat stroke hnp saraf+kejepit hernia asma kanker penyakit implan pen. gips jahitan lutut+palsu diganti+palsu titanium sekrup bumil nifas mengandung telat+haid pasang+ring jantung+bocor pacu+jantung jantung+bengkak+dokter darah+rendah plat. kemo pengencer aspilet renta sepuh ringkih umur+80 umur+82 bantalan+geser syaraf+kejepit terkilir keseleo kesleo pernah+stroke bekas+stroke',
    },
    often: {
      question: 'Seberapa sering saya harus berlatih?',
      answer:
        'Untuk permulaan, sekali sehari sudah bagus. Untuk paket yang namanya diawali "Kuatkan", cukup dua hari sekali. Jika fisioterapis Anda menganjurkan yang lain, ikuti anjurannya.',
      more: 'Ketuk satu latihan untuk mengubah jumlahnya.',
      words:
        'seberapa+sering berapa+kali brp+kali berapa+sering setiap+hari tiap+hari sehari. berapa+menit brp+menit berapa+lama+latihan berapa+lama+tahan berapa+hari pagi+sore durasi seminggu+berapa seminggu+3x 3x rutin+sampe rutin+sampai tahan+detik berapa+detik berapa+set repetisi kebanyakan+latihan menit+cukup saban+hari weekend selang+seling jarak+latihan berapa+jam jam_berapa puasa',
    },
    which: {
      question: 'Latihan mana yang cocok untuk saya?',
      answer:
        'Jika fisioterapis sudah memberi Anda latihan, lakukan latihan itu. Jika belum, pilih bagian tubuh yang bermasalah, lalu mulailah dengan paket yang ringan, bukan yang bernama "Kuatkan".',
      words:
        'mana. cocok sebaiknya rekomendasi saran terbaik latihan+apa gerakan+apa aman+untuk aman+buat aman+lansia pemula pilih+latihan bingung+latihan bingung+pilih orang+tua+boleh umur+senam paling+gampang paling+mudah ringan+ringan semuanya+dicoba pas+buat buat+lansia enaknya+senam enaknya+ngapain salah+pilih',
    },
    better: {
      question: 'Berapa lama sampai membaik?',
      answer:
        'Setiap orang berbeda, jadi saya tidak bisa menjanjikan apa pun. Banyak orang perlu berlatih pelan-pelan dan teratur selama beberapa minggu. Jika makin parah, atau jika tidak ada perubahan setelah dua minggu, tanyakan kepada dokter atau fisioterapis.',
      words:
        'membaik sembuh pulih berapa+lama+sampai kapan+hilang hasil minggu bulan efek ngaruh tidak+ada+perubahan masih+sakit+rajin ngefek percuma normal+lagi jalan+di+tempat waras pemulihan mentok manjur nyerah',
    },
  },
  app: {
    begin: {
      question: 'Bagaimana cara memulai?',
      answer: 'Pilih bagian tubuh dan ambil paket siap pakai. Lalu tekan Mulai.',
      more: 'Saya akan menunjukkan setiap latihan, menghitung untuk Anda, dan memberi tahu kapan harus istirahat.',
      words:
        'mulai memulai cara+pakai cara+menggunakan cara+kerja gimana+pakai pertama+kali pertama+buka harus+ngapain harus+apa ini+apa aplikasi+apa panduan petunjuk bantuan bantu. tidak+ngerti tidak+mengerti gaptek ajarin tombol+play cara+main langkah+pertama pencet+apa menu+fungsi alurnya klik+mana caranya',
    },
    change: {
      question: 'Bagaimana cara mengubah program saya?',
      answer:
        'Di "Program saya", Anda bisa menambah latihan, mengubah urutannya, atau mengeluarkan yang tidak perlu.',
      more: 'Ketuk satu latihan untuk mengubah berapa kali, berapa lama, dan istirahatnya. Saat sesi dijeda pun bisa.',
      words:
        'ubah+program mengubah+program ganti+program atur+program ubah+latihan ganti+latihan ganti+gerakan urutan mengeluarkan keluarkan hapus+latihan hapus+gerakan hapus+program ubah+jumlah kurangi+jumlah ubah+waktu kebanyakan terlalu+banyak tukar tambahin+set buang kecapekan+pengen geser dilamain rombak salah+masukin kegampangan naikin+porsi copot+nomor copot+yang mau+diilangin bisa+disetel nambahin+latihan+program tambah+latihan+program menambah+latihan nambah+latihan menghapus',
    },
    own: {
      question: 'Latihan saya tidak ada di sini',
      answer:
        'Anda bisa membuatnya sendiri, dengan foto jika mau. Saya akan menghitungnya seperti latihan yang lain.',
      more: 'Sebaiknya pilih latihan yang pernah dicontohkan fisioterapis Anda.',
      words:
        'buat+sendiri buat+latihan buat+gerakan membuat tambah+latihan tambah+gerakan tambahin menambah tidak+ada+latihan latihan+tidak+ada+di gerakan+tidak+ada+di dari+terapis dari+fisio tidak+ketemu foto gambar nambah+gerakan kok+tidak+ada racikan jepret tidak+tercantum diajarin nambahin nama+sendiri resep+gerakan video+sendiri belum+ada kegel',
    },
    sound: {
      question: 'Suaranya tidak terdengar',
      answer: 'Besarkan volume saat saya menghitung, dan matikan mode senyap.',
      more: 'Mungkin suaranya keluar lewat headphone atau speaker lain. Hitungannya juga ada di layar, jadi Anda tetap bisa berlatih tanpa suara.',
      words:
        'suara bunyi terdengar dengar kedengaran kedengeran volume senyap bisu blutut bluetooth speaker headset lirih budeg kurang+kenceng didiemin cerewet sunyi diem+ngitung diem+aja diam+saja tidak+ngitung tidak+menghitung tidak+hitung',
    },
    pause: {
      question: 'Boleh berhenti di tengah-tengah?',
      answer: 'Boleh, kapan saja. Tekan Jeda, dan saya akan menunggu Anda sampai satu jam.',
      more: 'Setelah itu, atau jika Anda menekan Berhenti, yang sudah Anda lakukan akan disimpan. Tekan Lewati untuk lanjut ke latihan berikutnya.',
      words:
        'jeda berhenti+tengah berhenti+dulu berhenti+sebentar stop+dulu stop+sebentar stop+bentar bentar lanjut+nanti nanti+lanjut lanjut+lagi melanjutkan terusin toilet setop. nerusin harus+pergi udahan menghentikan disambung ditunda keluar+latihan tombol+berhenti sisanya sholat balik+lagi lewat skip',
    },
    offline: {
      question: 'Apakah perlu internet?',
      answer: 'Ya, saat pertama kali dibuka. Setelah itu program Anda berfungsi tanpa internet.',
      more: 'Hanya akun, dan suara saya untuk latihan baru, yang memerlukan internet. Yang Anda lakukan disimpan di ponsel ini, lalu otomatis tersimpan online begitu ada internet.',
      words:
        'internet kuota paket+data jaringan sinyal offline wifi boros+data mode+pesawat pulsa connect data+seluler disimpen edge. modem',
    },
    safe: {
      question: 'Apakah progres saya tetap ada di ponsel baru?',
      answer:
        'Ada, jika Anda punya akun: cukup masuk di ponsel baru. Tanpa akun, program dan progres hanya ada di ponsel ini.',
      more: 'Buat akun di sini dulu, maka tidak ada yang hilang.',
      words:
        'ponsel+baru hp+baru ganti+hp ganti+ponsel ponsel+lain hp+lain hp+rusak hp+hilang pindah+hp hilang+data hilang+semua hilang+progres akun. daftar pindah cadangan balik+nol dicopet reset+pabrik laptop+juga lenyap perangkat sinkron gadget ilang.',
    },
    password: {
      question: 'Saya lupa kata sandi',
      answer:
        'Kami tidak bisa mengirim kata sandi baru, karena kami tidak meminta email Anda. Jika akun Google sudah ditambahkan, masuklah dengan Google.',
      more: 'Jika akun Anda masih terbuka di salah satu ponsel, tambahkan Google di sana, di Profil. Jika tidak, silakan buat akun baru.',
      words:
        'sandi password pasword lupa masuk+akun tidak_bisa+masuk tidak_bisa+login login nama+pengguna kekunci verifikasi email+reset email+terdaftar ditolak mengakses+akun logout pin+salah',
    },
    settings: {
      question: 'Bagaimana cara mengganti bahasa?',
      answer: 'Buka Profil, lalu tekan gambar bola dunia.',
      more: 'Tema, sesi per hari, dan istirahat di antara dua latihan juga ada di sana. Untuk huruf yang lebih besar, buka pengaturan ponsel atau browser Anda.',
      words:
        'bahasa inggris tema gelap terang silau target pengaturan istirahat+lama istirahat+kelamaan jeda+istirahat istirahat+antara huruf tulisan+kecil kekecilan antar+gerakan jeda+detik background ukuran+teks kebaca kacamata',
    },
    home_screen: {
      question: 'Bisakah aplikasi ini dipasang di layar utama?',
      answer:
        'Bisa, dan program Anda ikut terbawa. Ketuk tombol kecil di bagian atas Profil. Jika tombolnya tidak ada, buka aplikasi di Chrome, atau di Safari jika Anda memakai iPhone.',
      words:
        'layar+utama pasang unduh instal donlot download donwload playstore play+store app+store aplikasi+store layar+depan ikon iphone+bisa lewat+chrome memori+penuh memasang+aplikasi tablet',
    },
    free: {
      question: 'Berapa biayanya?',
      answer: 'Gratis dan tanpa iklan.',
      words:
        'biaya bayar gratis harga iklan berlangganan langganan duit kartu+kredit cuma+cuma kepotong mahal gretongan bpjs untungnya',
    },
    private: {
      question: 'Siapa yang bisa melihat latihan saya?',
      answer:
        'Aplikasi hanya menampilkannya kepada Anda. Tidak ada pelacakan, dan data Anda tidak dijual.',
      more: 'Yang Anda tanyakan kepada saya tidak kami simpan. AI hanya membacanya setelah Anda setuju. Di Profil, Anda bisa menghapus semuanya dengan satu tombol.',
      words:
        'privasi data+saya+aman data+aman siapa+melihat siapa+lihat dilihat+orang diliat hapus+akun hapus+semua hapus+data rahasia kamera dijual liat+catatan aman+info jejak kesebar bocor ngintip server bersihin+riwayat tau+latihan lain+baca dipakai+buat+apa lokasi dilacak admin foto+disimpen foto+disimpan foto+aman',
    },
    who: {
      question: `Siapa ${COACH.en}?`,
      answer:
        'Saya adalah suara di aplikasi ini, bukan manusia. Saya menunjukkan latihan, menghitung, dan menjawab pertanyaan seperti ini. Saya tidak bisa melihat Anda, dan saya bukan dokter atau fisioterapis.',
      words:
        'siapa+kamu siapa+anda siapa+jessie kamu+dokter anda+dokter kamu+manusia manusia robot orang+asli halo hai. hi. selamat+pagi selamat+siang selamat+sore selamat+malam assalamualaikum dokter+beneran namanya+siapa permisi situ+fisioterapis punten horas kulonuwun terima+kasih makasih',
    },
  },
  other: {
    despair: {
      question: 'Anda tidak sendirian',
      answer:
        'Saya ikut sedih Anda merasa seberat ini. Jangan hadapi sendirian. Hubungi orang yang Anda percaya sekarang juga. Atau hubungi Healing119, gratis: telepon 119, lalu tekan 8.',
      words:
        'mau_mati+!palpitasi+!jantung+!dada+!napas ingin_mati pengen_mati+!palpitasi+!jantung+!dada+!napas pingin_mati mending_mati lebih_baik_mati bunuh+diri akhiri+hidup mengakhiri+hidup tidak+mau+hidup capek+hidup bosan+hidup menyakiti+diri',
    },
  },
};
