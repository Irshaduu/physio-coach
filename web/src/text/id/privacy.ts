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
      `${COACH.en} akan melupakannya lagi. Untuk menjawab, ia perlu pertanyaan, program, dan progres Anda, tapi tidak pernah nama Anda. Layanan AI yang membantunya berpikir biasanya menghapus semua itu dalam 30 hari, dan tidak memakainya untuk melatih AI. Kami sendiri tidak menyimpannya. Sebelum Anda menekan OK, pertanyaan Anda tetap di ponsel. AI ini untuk orang dewasa.`,
      'ai',
    ],
    [
      'Yang kami simpan',
      'Program Anda, sesi, latihan buatan Anda beserta fotonya, dan pengaturan. Semuanya ada di ponsel ini dan di server kami di Singapura. Di aplikasi, hanya Anda yang bisa melihatnya. Hanya untuk mencegah robot, server kami menghitung selama satu hari berapa kali satu alamat internet mengirim pertanyaan.',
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
