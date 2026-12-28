# ClipBoardPrime kalite taraması

28 Aralık 2026 · Windows x64 · v1.0.7

## Sonuç

20 JavaScript dosyası sözdizimi kontrolünden geçti. 80 otomatik test başarılı oldu. Geçici profilde Electron testi geçti. Uygulamanın bağımlılık ağacında npm audit bilinen açık bildirmedi.

| Alan | Doğrulama ve kapsam |
| --- | --- |
| Pano ve notlar | Electron içinde tekli, aralıklı ve toplu seçim, iptal, klavyeden silme, onay, filtre değişimi ve sağ tık menüsü denendi. |
| Sayfalama | Aramayla eşleşen 55 kayıttan 54’ü silindi. Seçimden çıkarılan bir kayıt ile arama dışındaki iki kayıt kaldı. Yeni eklenen kaydın önceki seçime girmediği veritabanı testinde doğrulandı. |
| Kategoriler | GitHub ilk sırada ve filtresi açıkken yeni not Genel’e kaydedildi. Elle kategori seçimi, düzenleme, kategori silindiğinde taşıma, sabitleme ve favoriler veritabanında sınandı. |
| Pencere | Panel geçişi, geçici imleç konumu, gizleme, yeniden oluşturma, büyütme durumunun kaydı ve ekran dışından dönüş denendi. |
| İlk açılış ve ayarlar | Kurulum ekranı, canlı tema değişimi, açık iletişim kutusunda odak kaybı ve arayüzü yeniden yükleme Electron içinde denendi. Tercihlerin kalıcılığı veritabanı yeniden açılarak kontrol edildi. |
| Arama ve saklama | Tam metin araması, hassas verilerin dizin dışında kalması, gelişmiş filtreler, süre ve adet sınırları, görsel dosyaları ve eşzamanlı istatistik görevleri sınandı. |
| Yedekleme ve veri konumu | Şifreli yedek oluşturma, parola kontrolleri, geri yükleme alanları ve mevcut veritabanının üzerine taşımayı reddetme otomatik testlerden geçti. |
| Kısayollar ve içerik | Kısayol doğrulaması, metin dönüşümü, JSON tanıma ve Türkçe şifre etiketleri sınandı. |
| Arayüz ve uygulama sınırları | Dört dilin çeviri anahtarları, klavye ve önizleme işleyicileri, pencere izinleri ve süreçler arası çağrılar kaynak kodu kontrollerinden geçti. |
| Windows paketi | İmzasız kurulum ve taşınabilir paketleri oluşturuldu. Paket içindeki SQLite ile bellek sorgusu çalıştı ve Koffi yüklendi. |

## Tek tıkla güncelleme

- Dört dilde 18 güncelleme metni ve metin içindeki değişkenler eşleşti.
- GitHub’daki v1.0.6 Portable dosyası indirildi. Boyutu ve SHA-256 değeri doğrulandı. Dosya çalıştırılmadı.
- Geçici dizinde örnek v1.0.8 yanıtı ve test programıyla indirme, doğrulama, kapanış ve yeniden başlatma denendi. Portable dosyası değişti ve örnek veri korundu. Kurulum testi gerçek bir yükleyici yerine gelen parametreleri kaydeden bir program çalıştırdı.
- Canlı bir sonraki sürüme yükseltme, Windows izin pencereleri, SmartScreen ve farklı taşınabilir disk biçimleri elle denenmedi.

## Güncelleme ve web sitesi

GitHub bağlantısı gerçek sürüm bilgisiyle denendi. Elle kontrol, günlük kontrol izni, aynı sürüm için yinelenen bildirimlerin önlenmesi ve bağlantı hataları otomatik testlerle doğrulandı. Windows bildiriminin ekranda gösterimi elle denenmedi. Web sitesi dört farklı pencere genişliğinde örnek arama, sekme değiştirme, galeri ve indirme bağlantıları açısından kontrol edildi.

## Düzeltilen ek sorunlar

- Geçmiş sınırında metin silinirken başka bir kaydın görseli silinebiliyordu. Artık yalnızca gerçekten silinen satırların dosyaları temizleniyor.
- Arka plan görevleri arama dizinini yeniden oluştururken arama geçici olarak kesilebiliyordu. Görevler mevcut veritabanını şemayı değiştirmeden açıyor.
- Yeni pano kayıtları artık listeyle aynı filtreleme ve maskeleme yolunu kullanıyor. Geciken not sorguları güncel sonuçları değiştiremiyor.
- Türkçe şifre etiketlerinin algılanması ve kategorisiz yedek notlarının varsayılan kategoriye atanması düzeltildi.

## Elle doğrulanması gereken alanlar

Gerçek sistem panosunu izleme, başka uygulamaya yapıştırma, Windows genel kısayol kaydı, tepsi menüsü, oturum açılışında başlatma, farklı ölçekli çoklu monitörler ve Windows Snap elle denenmedi. Temiz kurulum, yükseltme, kaldırma ve gerçek kullanıcı verileriyle taşıma yapılmadı. Kod ve çeviri kontrolleri her ekranın görsel incelemesini kapsamıyor.
