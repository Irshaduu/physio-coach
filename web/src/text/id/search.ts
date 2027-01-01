import type { SearchWords } from '../types';

const USUAL: [spoken: RegExp, written: string][] = [
  [/\b(?:ga|gak|gk|nggak|ngga|enggak|engga|tdk|tak|ndak)\b/g, 'tidak'],
  [/\b(?:udah|udh|sdh|dah)\b/g, 'sudah'],
  [/\b(?:abis|abs)\b/g, 'habis'],
  [/\b(?:hape|handphone|henpon)\b/g, 'hp'],
  [/\bbikin/g, 'buat'],
  [/\bpake/g, 'pakai'],
  [/\bsesek/g, 'sesak'],
  [/\bpegel/g, 'pegal'],
  [/\bsalah bantal/g, 'leher'], // a stiff neck after sleeping
  [/\b(?:jatoh|jth)\b/g, 'jatuh'],
  [/\bbrp\b/g, 'berapa'],
  [/\bbangun tidur\b/g, 'pagi'], // not to stand up, and no bed
  [/\b(?:kyk|kek)\b/g, 'kayak'],
  [/\bbs\b/g, 'bisa'],
  [/\bsy\b/g, 'saya'],
];

export const search: SearchWords = {
  // An English word on the right side works, too: every exercise is found by its English texts.
  same: {
    artritis: 'kaku',
    bangku: 'kursi',
    barbel: 'beban',
    berjalan: 'jalan',
    boyok: 'punggung bawah',
    ekor: 'punggung bawah',
    belikat: 'tulang belikat',
    bungkuk: 'punggung atas',
    cts: 'wrist',
    dengkul: 'lutut',
    dumbel: 'beban',
    encok: 'punggung bawah',
    engkel: 'ankle',
    hnp: 'punggung bawah',
    jatuh: 'keseimbangan',
    kasur: 'tempat tidur',
    kejepit: 'punggung bawah',
    kepala: 'leher',
    ...{
      kuduk: 'leher',
      gulu: 'leher',
      taktak: 'bahu',
      sikut: 'siku',
      tuur: 'lutut',
      tungkak: 'tumit',
    },
    ...{ geger: 'punggung', cangkeng: 'punggung bawah', kecetit: 'punggung bawah' },
    ...{ oleng: 'keseimbangan', sempoyongan: 'keseimbangan', goyah: 'keseimbangan' },
    ...{ komputer: 'sela kerja', laptop: 'sela kerja', kantor: 'sela kerja' },
    meniskus: 'lutut',
    osteoartritis: 'kaku',
    panggul: 'pinggul',
    pantat: 'bokong',
    pengapuran: 'kaku',
    pinggang: 'punggung bawah',
    postur: 'punggung atas',
    pundak: 'bahu',
    ranjang: 'tempat tidur',
    rematik: 'kaku',
    selangkangan: 'dalam paha',
    skiatika: 'punggung bawah',
    skuat: 'jongkok',
    stretching: 'peregangan',
    tembok: 'dinding',
    tengkuk: 'leher',
    tenis: 'tennis',
  },
  idle: `
    nyeri sakit pegal kaku ngilu cedera latihan olahraga senam terapi gerakan masalah apa anda ingin butuh
    boleh harus tunjukkan kasih gimana siapa kapan berapa untuk yang dan di ke dari dengan tanpa dalam
    kalau waktu setelah habis atau juga sudah belum sedang tidak bukan ini lebih paling banyak sedikit
    terasa sering ya baik cocok orang dr ak anak kok latian pakai seharian terus trus`,
  ends: 'nya|ku|mu',
  // People type as they speak, and "nafas" is written as often as "napas".
  plain: (text) =>
    USUAL.reduce(
      (all, [spoken, written]) => all.replace(spoken, written),
      text.replaceAll('nafas', 'napas'),
    ),
};
