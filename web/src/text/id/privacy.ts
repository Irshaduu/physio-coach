import { COACH } from '../names';
import type { Privacy } from '../types';

export const privacy: Privacy = {
  parts: [
    [
      'Yang tidak pernah kami lakukan',
      'Tidak ada iklan, tidak ada pelacakan, dan data Anda tidak dijual. Kami tidak meminta email, nomor telepon, atau lokasi Anda. Lokasi dan waktu dihapus dari foto sebelum foto itu dikirim dari ponsel Anda.',
    ],
    [
      `Yang Anda ceritakan kepada ${COACH.en}`,
      `${COACH.en} akan melupakannya, dan kami tidak menyimpannya. Untuk menjawab, ia perlu pertanyaan, program, dan progres Anda, tanpa nama Anda. Layanan AI yang membantunya berpikir biasanya menghapusnya dalam 30 hari, dan tidak memakainya untuk melatih AI. Sebelum Anda menekan OK, pertanyaan Anda tetap di ponsel. Untuk orang dewasa.`,
      'ai',
    ],
    [
      'Yang kami simpan',
      'Program, sesi, latihan buatan Anda beserta fotonya, dan pengaturan: di ponsel ini dan di server kami di Singapura. Di aplikasi, hanya Anda yang bisa melihatnya. Untuk mencegah robot, server menghitung selama satu hari berapa kali satu alamat internet mengirim pertanyaan.',
    ],
    [
      'Jika Anda masuk ke akun',
      'Dari Google, kami hanya menyimpan nama depan dan ID akun Anda. Kata sandi Anda tidak bisa dibaca siapa pun, bahkan oleh kami.',
    ],
    [
      'Cara menghapus semuanya',
      'Cukup satu tombol di bagian bawah "Profil", untuk ponsel ini dan server kami. Tanpa akun, data Anda juga kami hapus setelah aplikasi tidak dibuka selama satu tahun.',
    ],
  ],
};
