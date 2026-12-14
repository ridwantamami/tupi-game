# 🐿️ TUPI – The Great Forest Adventure

![TUPI](docs/cover.jpg)

Game petualangan 3D yang jalan langsung di browser, tanpa install. Bisa dimainkan di **PC** dan **HP**.

Mainkan sebagai **Tupi**, tupai oranye berbandana merah, dan jelajahi 5 dunia:

| | Dunia | Isi |
|---|---|---|
| 🌳 | **Green Forest** | Kumpulkan biji ek, lompati batang kayu, kalahkan kumbang |
| 🦇 | **Dark Cave** | Kristal bercahaya, ladang duri, kelelawar |
| 🌊 | **River Valley** | Berenang dan melompat di atas teratai |
| ❄️ | **Snow Mountain** | Salju, danau beku, api unggun |
| 🏛️ | **Ancient Temple** | Piramida Matahari dan boss **Penjaga Kuil** |

## 🎮 Kontrol

**PC**

| Tombol | Aksi |
|---|---|
| `W A S D` / panah | Bergerak |
| `Spasi` | Lompat (dua kali di udara setelah dapat Kenari Emas) |
| `Shift` | Lari |
| Klik kiri / `F` | Serang |
| `E` | Interaksi |
| Mouse | Putar kamera (klik layar dulu untuk mengunci mouse) |
| `P` / `Esc` | Jeda |

**HP:** analog di kiri, tombol Lompat / Serang / Pakai / Lari di kanan, geser layar untuk memutar kamera, cubit untuk zoom. Layar otomatis landscape dan tetap HD.

## 🛠️ Dibuat dengan

- **JavaScript**: logika game, karakter, musuh, dan boss
- **HTML + CSS**: menu, HUD, dan kontrol sentuh
- **[Three.js](https://threejs.org/) (WebGL)**: grafis 3D, cahaya, bayangan, efek salju dan air

Tanpa game engine dan tanpa aset 3D dari luar. Semua karakter dan dunia dibentuk langsung lewat kode. ✨ Hasil *vibe coding* bersama AI.

## ▶️ Menjalankan sendiri

Game ini butuh web server (tidak bisa dibuka langsung dengan klik dua kali file HTML). Contoh:

```bash
npx serve .
# atau
python -m http.server 8000
```

Lalu buka `http://localhost:8000` di browser.

## 📁 Struktur

```
index.html        Halaman pembuka (menjaga layar penuh & landscape di HP)
game.html         Halaman game, menu, dan HUD
js/engine.js      Mesin game: karakter, kamera, fisika, kontrol PC & HP
js/level-*.js     Lima dunia: forest, cave, river, snow, temple
```
