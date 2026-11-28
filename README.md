# Abu Terakhir

**Abu Terakhir** adalah prototipe game aksi soulslike 2D dari atas. Hadapi para prajurit abu, pelajari ritme serangan mereka, dan gunakan api unggun untuk memulihkan diri.

> Proyek ini masih berupa prototipe dan dapat dimainkan di browser desktop modern.

## Memulai

Tidak perlu memasang dependensi atau menjalankan proses build.

1. Unduh atau clone repository ini.
2. Buka `index.html` di browser modern.

Game juga dapat dipublikasikan sebagai game HTML5 statis di layanan hosting yang mendukung HTML, termasuk itch.io. Font khusus dimuat dari Google Fonts; jika koneksi tidak tersedia, browser akan menggunakan font sistem.

## Kontrol

| Tombol | Aksi |
| --- | --- |
| `W A S D` atau tombol panah | Bergerak |
| `J` atau `Spasi` | Menyerang ke arah hadap |
| `Shift` | Dodge; jika diam, dodge ke arah hadap |
| `E` | Beristirahat di api unggun saat berada di dekatnya |
| `Enter` | Kembali setelah kalah |

Setiap serangan dan dodge menggunakan stamina. Musuh memberi tanda sebelum menyerang, jadi perhatikan waktu untuk menghindar atau membalas.

## Fitur

- Pertarungan dengan stamina, serangan, dodge, dan periode kebal singkat
- Musuh yang mengejar, memberi tanda serangan, dan memiliki masa pemulihan
- Beberapa tipe musuh, termasuk penjaga yang lebih kuat
- Api unggun untuk memulihkan karakter dan menghidupkan kembali musuh
- Arena yang mengikuti karakter, HUD vitalitas/stamina, dan hadiah jiwa

## Struktur proyek

- `index.html` — halaman game dan elemen antarmuka
- `styles.css` — tampilan, tata letak, dan HUD
- `game.js` — logika permainan, konfigurasi, dan gambar arena

Pengaturan gameplay utama ada di objek `CONFIG` pada awal `game.js`. Posisi musuh contoh diatur melalui `enemySpawns`.

## Publikasi ke itch.io

1. Buat ZIP yang berisi `index.html`, `styles.css`, dan `game.js`.
2. Pastikan ketiga file tersebut berada langsung di root ZIP, bukan di dalam folder tambahan.
3. Di itch.io, buat proyek bertipe **HTML**, unggah ZIP, lalu tandai file tersebut agar dimainkan di browser.
4. Simpan perubahan dan tes game dari halaman proyek.

File paket siap unggah yang disediakan bersama proyek: [`abu-terakhir-itchio.zip`](./abu-terakhir-itchio.zip).
