# Türkiye Yaşam Simülatörü (Modüler 3D Proje Paketi)

Bu ZIP arşivi, yatay (landscape) 3D açık dünya yaşam simülasyonunun modüler proje dosyalarını içerir.

## Dosya Yapısı
- `index.html` — Ana sahne, HUD, etkileşim pencereleri ve ES modül giriş noktası
- `css/styles.css` — Yatay (landscape) düzen, cam efektli arayüz ve mobil/masaüstü stilleri
- `js/state.js` — Merkezi durum yönetimi (`CoreState`) ve çoklu `localStorage` kayıt yuvaları
- `js/world.js` — PBR dokular, ışık/gölge sistemi, hava/mevsim/saat döngüsü, trafik, NPC'ler ve etkileşim noktaları
- `js/player-vehicle.js` — Karakter hareketi/animasyonu, sinematik kamera modları ve araç sürüş fiziği
- `js/economy-shops.js` — Köy Bakkalı, Berber & Kuaför, Dönerci & Lokanta, Galeri/Modifiye ve Envanter mekanikleri
- `js/life-career.js` — Tarla ekim/sulama/hasat, hayvan bakımı/sahiplenme ve meslek/yaşam yardımcıları
- `js/ui.js` — HUD, minimap, banka/ATM, ikinci el/pazarlık, cami/vakit, ehliyet/ceza, AVM/otobüs, ev/mobilya ve ayarlar/kayıt arayüzü
- `js/main.js` — Three.js renderer, `requestAnimationFrame` oyun döngüsü ve modül başlatma

## Çalıştırma
ES modülleri (`type="module"`) tarayıcı güvenlik kuralları nedeniyle `file://` yerine yerel bir HTTP sunucusu üzerinden açılmalıdır:

```bash
cd turkiye-yasam-simulatoru-v12
python3 -m http.server 8080
```

Ardından tarayıcıda `http://localhost:8080` adresini açabilirsin.
