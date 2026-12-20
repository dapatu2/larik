# Larik

Satu lagu, dua layar. Putar Spotify Desktop di Mac atau Windows dan lihat kata-kata meluncur dari layar komputer ke HP, tablet, atau monitor kedua.

[**Unduh Larik**](https://github.com/dapatu2/larik/archive/refs/heads/main.zip) · [Mulai](#mulai-dalam-lima-langkah) · [Perangkat](#perangkat) · [Sinkronisasi](#memilih-lirik-dan-mengatur-waktu) · [Bantuan](#jika-ada-kendala)

![Demo Orbit di Larik. Kata-kata bergerak dari monitor atas ke layar laptop mengikuti lirik.](docs/orbit.webp)

**Coba dulu tanpa Spotify.** Ekstrak ZIP, buka `index.html`, pilih **Orbit** dan tekan tombol putar. Kamu bisa mencoba enam gaya animasi dengan musik demo yang sudah disertakan.

**Untuk lagu dari Spotify**, jalankan Larik di komputer yang memutar musik. Pilih mode sesuai letak layar kedua.

| Perangkat | Peluncur atau pilihan |
| --- | --- |
| Mac | Buka [Mulai.command](Mulai.command) dari folder hasil ekstrak |
| Windows | Buka [Mulai-Windows.cmd](Mulai-Windows.cmd) dari folder hasil ekstrak |
| Komputer saja atau monitor berkabel | Pilih **1** saat Larik dimulai |
| HP atau tablet di Wi-Fi yang sama | Pilih **2** lalu pakai PIN dari komputer |

## Mulai dalam lima langkah

1. [Unduh ZIP](https://github.com/dapatu2/larik/archive/refs/heads/main.zip), ekstrak seluruh isinya lalu [pasang Python untuk perangkatmu](#perangkat).
2. Buka peluncur Mac atau Windows dan pilih mode **1** atau **2** sesuai tabel di atas.
3. Putar lagu di aplikasi **Spotify Desktop** pada komputer yang sama. Di Larik, klik **Atur lirik** dan centang **Cari otomatis saat lagu berganti**. Shuffle bisa tetap aktif.
4. Klik **Dua layar**. Sambungkan HP ke Wi-Fi pribadi yang sama. Ketik alamat lengkap yang ditampilkan Larik ke bilah alamat browser HP, termasuk `http://` dan nomor port. Masukkan PIN enam angka dari komputer.
5. Pilih **Di bawah** jika HP berada di bawah komputer. Klik **Tampilkan di komputer**, lalu tekan **6** untuk mencoba Orbit. Putar HP mendatar, dekatkan kedua tepi layar dan sejajarkan titik tengahnya.

Biarkan jendela Terminal atau Command Prompt terbuka. Tekan **Ctrl+C** di sana untuk menghentikan Larik. PIN berubah setiap kali Larik dimulai lagi.

## Perangkat

| Perangkat | Peran dan persiapan |
| --- | --- |
| MacBook atau Mac | Pakai [Python 3](https://www.python.org/downloads/macos/) dan buka `Mulai.command`. Izinkan akses Automasi ke Spotify saat diminta. |
| PC atau laptop Windows 10 versi 1809 ke atas dan Windows 11 | Gunakan [Python 3.11–3.14](https://www.python.org/downloads/windows/) dan buka `Mulai-Windows.cmd`. Saat pertama dibuka, peluncur membuat folder `.venv` dan memasang PyWinRT. Perlu internet untuk pemasangan awal. |
| Android, iPhone, iPad atau tablet | Buka alamat lokal dengan Chrome atau Safari terbaru. HP cukup menjalankan browser dan menampilkan lirik. Biarkan layar menyala. |
| Monitor dengan kabel HDMI atau USB-C | Pilih layar diperluas di pengaturan komputer. Klik **Dua layar → Buka jendela monitor** dan geser jendela kedua ke monitor di atas komputer. Tekan **F** di tiap jendela. |
| Satu layar saja | Biarkan halaman utama terbuka untuk melihat kedua bagian animasi sekaligus. |

Jika berkas Mac tidak bisa dibuka dengan klik ganda, buka Terminal di folder hasil ekstrak, lalu jalankan perintah berikut.

```sh
python3 larik.py --menu
```

Untuk menjalankan versi Windows secara manual, buka Command Prompt di folder hasil ekstrak.

```bat
py -3 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements-windows.txt
.venv\Scripts\python.exe larik.py --menu
```

## Cara kerja

Spotify tetap memutar suara di komputer. Di macOS, Larik memakai AppleScript untuk membaca judul, artis, durasi, status dan posisi putar. Di Windows, Larik membaca sesi media Spotify melalui Windows Media Control. Jika Spotify tidak menyediakan informasi waktu, Larik menampilkan pemberitahuan dan tidak menebak posisi lagu.

Komputer mencocokkan waktu lagu dengan lirik. Browser pada kedua layar menggambar bagian atas dan bawah dari lintasan yang sama. Pilihan **Di atas** atau **Di bawah** mengatur letak layar kedua. Ketika lagu dijeda atau digeser, animasi mengikuti waktu putar yang baru. HP tidak menerima audio Spotify.

Bila hanya ingin mencoba animasi, buka `index.html` di browser atau jalankan `python3 larik.py --demo`. Halaman statis termasuk GitHub Pages hanya memutar demo. Pembacaan Spotify dan sambungan HP memerlukan program Python di komputer.

## Memilih lirik dan mengatur waktu

Pencarian otomatis mengirim judul dan artis ke [LRCLIB](https://lrclib.net/). Tidak perlu menempelkan tautan Spotify setiap kali lagu berganti. Jika tidak ada kecocokan, tekan **L**, cari versi rekaman yang sesuai atau pilih **Buka LRC → Terapkan lirik**. Gunakan lirik yang boleh kamu tampilkan.

LRC biasa menyimpan waktu per baris sehingga posisi tiap kata masih berupa perkiraan. Enhanced LRC menyimpan waktu per kata. Contoh format ada di [contoh.lrc](contoh.lrc).

```text
[00:02.00] <00:02.00>Hold <00:02.65>on
[00:03.40] <00:03.40>to <00:03.80>that <00:04.20>glow
```

Kata *glow* ditargetkan tiba di layar bawah pada detik 4,20. Gerakannya dimulai lebih awal. Jika semua kata terlambat, tekan **+** untuk memajukan lirik 50 ms. Jika terlalu cepat, tekan **−**. Klik angka waktu untuk kembali ke nol. Kalau hanya beberapa kata yang meleset, gunakan penanda waktu per kata.

| Tombol | Fungsi |
| --- | --- |
| 0 | Ganti gaya otomatis mengikuti lirik |
| 1 / 2 / 3 | Pola, Huruf, Gema |
| 4 / 5 / 6 | Koran, Karaoke, Orbit |
| L | Atur lirik saat mengikuti Spotify |
| F / Esc | Masuk atau keluar dari tampilan layar penuh |
| Spasi | Putar atau jeda lagu demo |

## Jika ada kendala

- **HP tidak tersambung.** Pastikan kamu memilih mode 2. Pakai alamat layar kedua yang tampil di komputer. Alamat `127.0.0.1` hanya berlaku di komputer utama. Jika ada beberapa alamat, pilih alamat Wi-Fi aktif. Wi-Fi tamu bisa memisahkan perangkat.
- **Windows belum menampilkan posisi lagu.** Putar lagu di aplikasi desktop pada PC itu. Sebagian sesi hanya membagikan judul lagu. Coba jeda dan lanjutkan atau buka kembali Spotify. Untuk memasang komponen Windows, jalankan peluncur dari folder hasil ekstrak.
- **Mac belum menampilkan judul.** Periksa Pengaturan Sistem → Privasi & Keamanan → Automasi dan izin akses Spotify untuk aplikasi yang menjalankan Larik.
- **Layar penuh HP terbatas.** Putar HP mendatar dan sembunyikan bilah browser. Dukungan layar penuh bergantung pada browser.
- **Perangkat kedua menampilkan sisi yang salah.** Kembali ke **Dua layar**, pilih posisi yang cocok lalu tampilkan kembali di komputer.

## Jaringan dan data

Mode 1 hanya menerima koneksi lokal dari komputer itu sendiri. Mode 2 menggunakan HTTP lokal tanpa enkripsi. Gunakan Wi-Fi pribadi tepercaya. Jangan teruskan port ke internet atau membagikan PIN. Layar yang telah dipasangkan hanya dapat membaca tampilan. Lirik dan koreksi waktu disimpan di memori selama program berjalan. Browser mengingat pilihan pencarian otomatis. Jika ingin menghindari pencarian ke layanan luar, matikan opsi tersebut dan buka LRC sendiri.

Larik tidak meminta kata sandi Spotify dan tidak berafiliasi dengan Spotify. Ketentuan font Montserrat dan DM Sans tersedia di [fonts.txt](fonts.txt).

## Pengujian

Jalankan `python3 -m unittest -v` atau `py -3 -m unittest -v` dari folder proyek. Pengujian memakai contoh respons Mac, sesi media Windows simulasi dan dua klien HTTP lokal. Uji akhir perlu dilakukan dengan Spotify Desktop dan perangkat fisik yang dipakai.

Referensi teknis tersedia di [Windows Media Control](https://learn.microsoft.com/en-us/uwp/api/windows.media.control.globalsystemmediatransportcontrolssessionmanager), [PyWinRT](https://pypi.org/project/winrt-Windows.Media.Control/3.2.1/), dan [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site).
