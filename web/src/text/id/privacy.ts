import { AI_COMPANY, COACH } from '../names';
import type { Privacy } from '../types';

export const privacy: Privacy = {
  parts: [
    [
      'Yang kami simpan',
      'Program Anda, sesi, latihan buatan Anda beserta fotonya, dan pengaturan. Semuanya ada di ponsel ini dan di server kami di Singapura. Di aplikasi, hanya Anda yang bisa melihatnya.',
    ],
    [
      `Jika Anda bertanya kepada ${COACH.en}`,
      `Sebelum Anda menekan OK, pertanyaan Anda tetap di ponsel. Setelah itu, pertanyaan, program, dan progres Anda dikirim ke AI milik perusahaan ${AI_COMPANY}, tanpa nama Anda. Di sana data itu biasanya dihapus dalam 30 hari dan tidak dipakai untuk melatih AI. Kami sendiri tidak menyimpannya. AI ini untuk orang dewasa.`,
      'ai',
    ],
    [
      'Yang tidak kami lakukan',
      'Tidak ada iklan, tidak ada pelacakan, dan data Anda tidak dijual. Kami tidak meminta email, nomor telepon, atau lokasi Anda. Lokasi dan waktu dihapus dari foto sebelum foto itu dikirim dari ponsel Anda. Hanya untuk mencegah robot, server kami menghitung selama satu hari berapa kali satu alamat internet mengirim pertanyaan.',
    ],
    [
      'Jika Anda masuk ke akun',
      'Dari Google, kami hanya menyimpan nama depan dan ID akun Anda. Kata sandi Anda tidak bisa dibaca siapa pun, bahkan oleh kami.',
    ],
    [
      'Cara menghapus semuanya',
      'Tekan satu tombol di bagian bawah "Profil", lalu semuanya dihapus dari ponsel ini dan dari server kami. Jika Anda tidak punya akun, data Anda di server kami juga dihapus setelah aplikasi tidak dibuka selama satu tahun.',
    ],
  ],
};
