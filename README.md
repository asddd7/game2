# Abu Terakhir

**Abu Terakhir** adalah prototipe action RPG 2D dari atas dengan dunia terbuka. Jelajahi hutan, lembah sungai, rawa, dan reruntuhan kerajaan; lawan para prajurit abu; lalu temukan api unggun untuk memulihkan diri dan menetapkan titik kembali.

Game berjalan langsung di browser modern tanpa dependensi atau proses build.

## Memulai

1. Buka `index.html` di browser modern.
2. Jelajahi peta dengan `W A S D` atau tombol panah.
3. Ikuti jalur tanah, cari landmark, dan istirahat di api unggun yang tersebar di dunia.

## Kontrol

| Tombol | Aksi |
| --- | --- |
| `W A S D` atau tombol panah | Bergerak dan menjelajah |
| `J` atau `Spasi` | Menyerang ke arah hadap |
| `Q` | Mengunci atau melepas target terdekat; kamera membingkai pertarungan |
| Klik kanan + geser | Memutar kamera saat menjelajah |
| `Shift` | Dodge; jika diam, dodge ke arah hadap |
| `E` | Beristirahat di api unggun terdekat |
| `Enter` | Kembali setelah kalah |

Setiap serangan dan dodge menggunakan stamina. Musuh memberi tanda sebelum menyerang, jadi perhatikan waktu untuk menghindar atau membalas.

## Isi dunia

- Peta luas dengan kamera yang mengikuti karakter
- Kamera halus dengan look-ahead; kunci target memutar dan memperbesar bingkai pertarungan
- Hutan, jalur tanah, sungai dangkal, jembatan, rawa, dan reruntuhan yang digambar langsung di kanvas
- Wilayah yang berganti nama saat ditemukan dan minimap untuk membantu orientasi
- Enam api unggun sebagai tempat memulihkan diri dan titik kembali
- Kelompok musuh dan penjaga kuat yang tersebar di sepanjang jalur
- Pertarungan dengan stamina, serangan, dodge, periode kebal singkat, dan hadiah jiwa

## Struktur proyek

- `index.html` — halaman game dan elemen antarmuka
- `styles.css` — tampilan, tata letak, dan HUD
- `game.js` — logika permainan, peta dunia, dan gambar kanvas

Ukuran dunia, kecepatan, dan parameter pertarungan ada di objek `CONFIG` pada awal `game.js`. Posisi api unggun, musuh, jalur, dan sungai juga ditentukan di file itu.

## Publikasi ke itch.io

1. Buat ZIP yang berisi `index.html`, `styles.css`, dan `game.js`.
2. Pastikan ketiga file berada langsung di root ZIP.
3. Di itch.io, buat proyek bertipe **HTML**, unggah ZIP, lalu tandai agar dimainkan di browser.
4. Simpan perubahan dan buka halaman proyek untuk memainkan game.

File paket siap unggah yang disediakan bersama proyek: [`abu-terakhir-itchio.zip`](./abu-terakhir-itchio.zip).
