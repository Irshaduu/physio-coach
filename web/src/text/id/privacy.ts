import { AI_COMPANY, COACH } from '../names';
import type { Privacy } from '../types';

export const privacy: Privacy = {
  parts: [
    [
      'Yang kami simpan',
      'Apa yang Anda ketik dan lakukan di aplikasi: program, latihan buatan Anda beserta fotonya, sesi, bahasa, target harian, dan nama Anda jika diisi. Semuanya ada di ponsel ini dan, begitu ada internet, di server kami. Dengan akun, semuanya bisa dibuka di ponsel mana pun.',
    ],
    [
      'Tempat penyimpanannya',
      'Server kami berjalan di Vercel, dan datanya disimpan di Neon. Keduanya adalah perusahaan yang menyewakan komputer. Komputer yang kami pakai ada di Singapura.',
    ],
    [
      'Yang tidak kami minta',
      'Kami tidak meminta email, nomor telepon, atau lokasi Anda. Tidak ada iklan dan tidak ada pelacakan. Tidak ada yang dijual. Hanya yang Anda tanyakan kepada AI yang dikirim ke perusahaan lain, seperti dijelaskan di bawah ini.',
    ],
    [
      `Yang Anda tanyakan kepada ${COACH.en}`,
      `Jika Anda mengetuk pertanyaan yang sudah tersedia, tidak ada yang keluar dari ponsel Anda. Jika Anda mengetik pertanyaan, AI dari perusahaan ${AI_COMPANY} bisa menjawab, tetapi hanya setelah Anda menekan OK. Saat itu pertanyaan Anda, pertanyaan sebelumnya dalam obrolan yang sama, program Anda beserta nama latihan buatan Anda, dan angka-angka sesi Anda dikirim ke server kami, lalu melalui Vercel ke ${AI_COMPANY}, atau ke perusahaan besar lain yang menjalankan AI yang sama. Nama Anda tidak ikut dikirim, jadi sebaiknya jangan mengetiknya juga. Semua perusahaan itu berjanji tidak menyimpannya dan tidak melatih AI dengannya. Kami juga tidak menyimpannya, kami hanya menghitung jumlah pertanyaannya. AI ini untuk orang dewasa.`,
      'ai',
    ],
    [
      'Siapa yang bisa melihatnya',
      'Aplikasi menampilkan foto dan progres Anda hanya kepada Anda sendiri. Lokasi dan waktu dihapus dari foto sebelum foto itu dikirim dari ponsel Anda.',
    ],
    [
      'Dengan nama pengguna',
      'Kami menyimpan kata sandi Anda dalam bentuk yang tidak bisa dibaca siapa pun, bahkan oleh kami.',
    ],
    [
      'Dengan Google',
      'Google mengirimkan nama dan foto profil Anda kepada kami. Kami hanya menyimpan nama depan Anda, untuk menyapa Anda, dan ID akun Google Anda, untuk mengenali Anda lagi. Kami tidak meminta email Anda.',
    ],
    [
      'Perlindungan dari robot',
      'Server kami menghitung seberapa sering seseorang mencoba masuk, memulai dari awal, atau bertanya kepada AI dari satu alamat internet. Tidak lama kemudian, catatan itu dihapus.',
    ],
    [
      'Cara menghapus semuanya',
      'Dengan satu tombol, di bagian bawah "Profil". Setelah itu, semuanya hilang, di ponsel ini dan di server kami, dan tidak bisa dikembalikan. Jika Anda tidak punya akun, data Anda di server kami juga dihapus setelah aplikasi tidak dibuka selama satu tahun.',
    ],
  ],
};
