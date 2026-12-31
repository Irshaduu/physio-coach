import { COACH } from '../names.ts';
import type { CoachWords } from '../types';

const ones = 'satu, dua, tiga, empat, lima, enam, tujuh, delapan, sembilan'.split(', ');

/** Up to 50: "dua puluh satu". */
function words(n: number): string {
  if (n < 10) return ones[n - 1] ?? '';
  if (n < 12) return n === 10 ? 'sepuluh' : 'sebelas';
  if (n < 20) return `${ones[n - 11]} belas`;
  return `${ones[Math.floor(n / 10) - 1]} puluh ${n % 10 ? ones[(n % 10) - 1] : ''}`.trim();
}

/** Everything that the coach says besides the exercises, in Indonesian. */
export const coach: CoachWords = {
  voice: 'elevenlabs sarah',
  lines: {
    introduction: `Halo, saya ${COACH.en}, pelatih Anda. Hari ini saya akan menemani Anda berlatih, dari awal sampai akhir.`,
    hold: 'Tahan.',
    go: 'Terus bergerak.',
    slowly: 'Pelan-pelan.',
    relax: 'Rileks.',
    last_one: 'Yang terakhir.',
    last_on_side: 'Yang terakhir di sisi ini.',
    other_side: 'Sekarang ganti sisi. Tetap pelan-pelan.',
    next: 'Latihan berikutnya.',
    own: 'Ini salah satu latihan buatan Anda. Silakan lihat layar.',
    skipped: 'Tidak apa-apa. Kita lanjut.',
    again: 'Baik. Kita lanjutkan.',
    safety:
      'Berhentilah jika terasa nyeri tajam. Aplikasi ini tidak menggantikan dokter atau fisioterapis.',
  },
  packs: {
    start: [
      'Senang bertemu Anda lagi. Mari kita mulai.',
      'Tidak usah buru-buru. Saya menemani Anda.',
      'Kita mulai pelan-pelan.',
      `Halo, ini ${COACH.en}. Ayo kita mulai.`,
    ],
    half: [
      'Sudah setengah jalan.',
      'Tetap bernapas dengan tenang.',
      'Anda bergerak, saya yang menghitung.',
      'Pelan-pelan saja. Tidak perlu terburu-buru.',
      'Saya ada di sini bersama Anda.',
      'Lakukan hanya sejauh yang terasa nyaman.',
      'Setengahnya sudah selesai.',
      'Kalau perlu istirahat, tekan Jeda.',
      'Detik demi detik, pelan-pelan saja.',
      'Ini untuk diri Anda sendiri.',
      'Pelan dan lancar, itu sudah pas.',
      'Jangan menahan napas. Biarkan mengalir.',
      'Tinggal setengah lagi. Kita lakukan bersama.',
      'Waktunya cukup. Santai saja.',
      'Tarik napas dengan lembut, buang napas perlahan.',
      'Yang penting, lakukan secara teratur.',
    ],
    over: [
      'Bagus. Sekarang istirahat dulu.',
      'Satu latihan sudah selesai.',
      'Hebat. Tarik napas dulu.',
      'Anda berhasil. Istirahat sebentar.',
      'Yang ini sudah beres. Bagus sekali.',
      'Selesai. Lemaskan seluruh badan.',
      'Bagus. Latihan ini sudah tuntas.',
      'Satu lagi selesai. Bagus sekali.',
      'Yang itu juga sudah selesai.',
    ],
    end: [
      'Semuanya sudah selesai. Bagus sekali.',
      'Selesai. Anda boleh bangga hari ini.',
      'Semua selesai. Sekarang istirahat sebentar.',
      'Itu tadi yang terakhir. Sampai jumpa lagi.',
    ],
    early: ['Sisanya bisa dilanjutkan lain kali.', 'Yang sudah Anda lakukan tetap dihitung.'],
  },
  counts:
    'Satu, Dua, Tiga, Empat, Lima, Enam, Tujuh, Delapan, Sembilan, Sepuluh, Sebelas, Dua belas, Tiga belas, Empat belas, Lima belas, Enam belas, Tujuh belas, Delapan belas, Sembilan belas, Dua puluh, Tiga puluh, Empat puluh, Lima puluh, Enam puluh, Tujuh puluh, Delapan puluh, Sembilan puluh, Seratus, Seratus sepuluh, Seratus dua puluh',
  time: (n) => (n === 1 ? 'Yang pertama.' : `Yang ke${words(n)}.`),
  exercise: (n) => `Latihan ${n}.`,
};
