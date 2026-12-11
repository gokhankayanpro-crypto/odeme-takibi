# Ödeme Takibi

Aylık ödemeleri, maaşı (elden ve karta), avansları ve günlük harcamaları takip eden basit bir telefon uygulaması.

- Ödemeler: kart yapılandırmaları, faturalar, taksitler, abonelikler, aile borçları. Ödenenler yeşil, ödenmeyenler pembe.
- Kısmi ödeme ve ödeme tarihi kaydı.
- Maaş elden ve karta ayrı; iki cep için ayrı kalan hesabı.
- Avans: toplu ya da taksitli geri ödeme sonraki aylara kendiliğinden düşer.
- Günlük harcamalar ve aylık harcama bütçesi, günde ne kadar harcayabileceğin.
- Geçen aydan devreden para.
- Önümüzdeki 7 günün ödemeleri ve önümüzdeki 12 ayın ödeme yükü.
- Takvim hatırlatıcısı: ödemenin adına dokunup "Takvime ekle" ya da "Google Takvim" ile son günden bir gün önce ve son gün saat 10:00 hatırlatsın. Diğer › Hatırlatıcılar'daki "Tümünü takvime ekle" ile hepsi bir seferde eklenir.
- Ay bitince kutlama: ayın bütün ödemeleri yapılınca ekranda konfeti çıkar.
- İlk açılışta 5 adımlık "Nasıl kullanılır?" rehberi; sonra sağ üstteki **?** düğmesinden yeniden açılır.
- Doğalgaz faturası için kardeş uygulama **Gaz Takip**'e bağlantı.

## Görünüm

Uygulama 3B görünümle açılır: renkli üst kart, kabarık düğmeler, parlak simgeler. **Diğer › Görünüm** bölümünden:

- **3B / Sade:** göz yorulursa ya da telefon yavaşsa "Sade"yi seç.
- **Otomatik / Açık / Koyu:** renkler telefonun ayarına uyar ya da hep açık, hep koyu olur.
- **Normal / Büyük yazı.**

## Telefona kurma

Uygulamanın adresini telefonda aç: **https://gokhankayanpro-crypto.github.io/odeme-takibi/**.

- **Android (Chrome):** sayfada çıkan "Uygulamayı yükle" düğmesine dokun, ya da sağ üstteki üç noktadan "Uygulamayı yükle / Ana ekrana ekle"yi seç.
- **iPhone (Safari):** alttaki Paylaş düğmesine, sonra "Ana Ekrana Ekle"ye dokun.

Kurduktan sonra internet olmadan da açılır.

## Veriler nerede?

Bilgiler sadece telefonunun içinde saklanır; hiçbir sunucuya gönderilmez. Telefon değiştirirken ya da tarayıcı verilerini silmeden önce **Diğer › Yedek** bölümünden yedeğini al:

- **Yedeği gönder:** yedek dosyasını WhatsApp, e-posta ya da Drive ile kendine gönder.
- **Yedeği indir:** dosyayı telefona kaydet.
- **Dosyadan yükle:** yeni telefonda bu dosyayı seç, kayıtların geri gelir.

Uygulama 30 günde bir "Yedeğini al" diye hatırlatır.

## Test

```
NODE_PATH=$(npm root -g) node test/smoke.js . [eski-sürüm-klasörü|-] [ekran-görüntüsü-klasörü]
```

Playwright ile rehberi, 3B ve sade görünümü, yedeği, takvim dosyasını, 360 piksel genişlikte taşmayı ve eski sürümle aynı rakamları kontrol eder.

```
NODE_PATH=$(npm root -g) node test/claude.js .
```

Claude içinde açıldığında dosya düğmelerinin yalnızca indirme izni varken göründüğünü, vazgeçilen ya da kaydedilemeyen dosya için yanlış "indirildi" denmediğini kontrol eder.
