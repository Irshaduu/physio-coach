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
      `Sebelum Anda menekan OK, pertanyaan Anda tetap di ponsel. Setelah itu, pertanyaan, program, dan progres Anda dikirim ke AI milik perusahaan ${AI_COMPANY}, tetapi tidak nama Anda. Biasanya semuanya dihapus di sana dalam 30 hari, dan AI tidak dilatih dengannya. Kami tidak menyimpannya. AI ini untuk orang dewasa.`,
      'ai',
    ],
    [
      'Yang tidak kami lakukan',
      'Tidak ada iklan, tidak ada pelacakan, dan tidak ada yang dijual. Kami tidak meminta email, nomor telepon, atau lokasi Anda. Lokasi dan waktu dihapus dari foto sebelum foto itu dikirim dari ponsel Anda. Hanya untuk menahan robot, server kami menghitung selama satu hari seberapa sering satu alamat internet bertanya.',
    ],
    [
      'Jika Anda masuk ke akun',
      'Dari Google, kami hanya menyimpan nama depan dan ID akun Anda. Kata sandi Anda tidak bisa dibaca siapa pun, bahkan oleh kami.',
    ],
    [
      'Cara menghapus semuanya',
      'Dengan satu tombol, di bagian bawah "Profil": di ponsel ini dan di server kami. Jika Anda tidak punya akun, data Anda di server kami juga dihapus setelah aplikasi tidak dibuka selama satu tahun.',
    ],
  ],
};
