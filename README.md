# Abu Terakhir

**Abu Terakhir** adalah prototipe action RPG 3D bergaya low-poly dengan dunia terbuka. Jelajahi hutan, lembah sungai, rawa, dan reruntuhan kerajaan; lawan para prajurit abu; lalu temukan api unggun untuk memulihkan diri dan menetapkan titik kembali.

Game memakai WebGL langsung di browser tanpa pustaka 3D atau proses build. Bentuk dunia dibuat dari geometri dan warna prosedural. Renderer menggunakan pencahayaan hemisfer, koreksi warna yang lebih redup, variasi permukaan halus, dan kabut dingin untuk memberi suasana dark fantasy yang lebih sinematik.

## Memulai

1. Buka `index.html` di browser modern dengan WebGL aktif.
2. Dari halaman awal, pilih **Mulai Baru** atau **Lanjutkan** jika sudah memiliki data simpan.
3. Jelajahi peta dengan `W A S D` atau tombol panah.
4. Ikuti jalur tanah, cari landmark, dan istirahat di api unggun yang tersebar di dunia.

## Kontrol

| Tombol | Aksi |
| --- | --- |
| `W A S D` atau tombol panah | Bergerak relatif terhadap arah kamera |
| `J` atau `Spasi` | Menyerang ke arah hadap |
| `Q` | Mengunci atau melepas target terdekat; kamera membingkai pertarungan |
| Klik kanan + geser | Memutar kamera saat menjelajah |
| `Shift` | Dodge; jika diam, dodge ke arah hadap |
| `E` | Beristirahat di api unggun terdekat |
| `Enter` | Kembali setelah kalah |
| `Escape` atau tombol **Menu** | Membuka menu permainan |
| Menu permainan | Simpan atau muat progres |
| Layar sentuh | Joystick kiri untuk bergerak; geser area kanan untuk memutar kamera |
| Tombol layar | Serang, dodge, kunci target, dan beristirahat saat dekat api unggun |

Setiap serangan dan dodge menggunakan stamina. Musuh memberi tanda sebelum menyerang, jadi perhatikan waktu untuk menghindar atau membalas.

## Placeholder cerita dan cutscene

[`story-placeholder.json`](./story-placeholder.json) berisi contoh naskah untuk event yang sudah ada di game (mulai/lanjut, penemuan wilayah, api unggun, pertemuan dan kekalahan musuh, kematian/respawn, serta simpan/muat) dan ide event masa depan seperti kesehatan rendah, quest, dan perpindahan bab. Ubah dialog, trigger, dan arahan panggung sesuai cerita yang diinginkan. Nilai seperti `{region}`, `{enemy}`, dan `{bonfire}` adalah placeholder untuk diganti dengan data game saat diintegrasikan.

Contoh struktur JSON yang dipisah per bab dan pemicu tersedia di folder [`story/`](./story/):

- [`chapter-1.json`](./story/chapter-1.json) dan [`chapter-2.json`](./story/chapter-2.json) menyimpan metadata bab dan adegan/dialog.
- [`events.json`](./story/events.json) memetakan trigger game beserta syaratnya ke `chapterId` dan `sceneId`.

File-file tersebut hanya contoh konten: game belum memuat atau memutar cutscene dari JSON. `existing_hook` di katalog placeholder menunjukkan event game yang sudah memiliki alur pemicu terkait; `future_hook` adalah contoh untuk fitur yang belum tersedia.

## Simpan dan muat

Menu awal menampilkan **Lanjutkan** jika data simpan tersedia. Saat bermain, buka menu dengan `Escape` atau tombol **Menu**, lalu pilih **Simpan** atau **Muat Simpanan**. Data disimpan dalam satu slot `localStorage` pada browser dan perangkat yang digunakan; data tidak tersinkron ke perangkat lain.

## Isi dunia

- Dunia luas dengan kamera 3D orang ketiga yang mengikuti karakter
- Kamera lock-on untuk membingkai pemain dan lawan
- Hutan low-poly, jalur tanah, sungai dangkal, jembatan, rawa, dan reruntuhan
- Wilayah yang berganti nama saat ditemukan dan minimap untuk orientasi
- Enam api unggun sebagai tempat memulihkan diri dan titik kembali
- Kelompok musuh dan penjaga kuat yang tersebar di sepanjang jalur
- Pertarungan dengan stamina, serangan, dodge, periode kebal singkat, dan hadiah jiwa

## Struktur proyek

- `index.html` — halaman game dan elemen antarmuka
- `styles.css` — tampilan, tata letak, dan HUD
- `game3d.js` — renderer WebGL, dunia, kamera, dan logika permainan
- `story-placeholder.json` — contoh konten event cerita/cutscene untuk referensi integrasi
- `story/` — contoh JSON bab dan pemetaan event; belum dimuat oleh game

Ukuran dunia, kecepatan, dan parameter pertarungan ada di objek `CONFIG` pada awal `game3d.js`. Posisi api unggun, musuh, jalur, dan sungai juga ditentukan di file itu.

## Publikasi ke itch.io

1. Buat ZIP yang berisi `index.html`, `styles.css`, dan `game3d.js`.
2. Pastikan ketiga file berada langsung di root ZIP.
3. Di itch.io, buat proyek bertipe **HTML**, unggah ZIP, lalu tandai agar dimainkan di browser.
4. Simpan perubahan dan buka halaman proyek untuk memainkan game.

Jika sistem cerita nanti diintegrasikan, sertakan folder `story/` beserta file JSON-nya di ZIP dan muat dengan jalur relatif dari halaman game.

File paket siap unggah yang disediakan bersama proyek: [`abu-terakhir-itchio.zip`](./abu-terakhir-itchio.zip).
