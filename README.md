# Ödeme Takibi

Kredi kartını, avans hesabını (KMH), kredilerini, yapılandırmalarını ve faturalarını tek yerde, **tarih sırasıyla** takip eden telefon uygulaması. Her rakamın yanında ne olduğu yazar; anlaşılmayan kelimenin yanındaki **?** işaretine dokununca açıklaması çıkar.

## Ekranlar

- **Özet:** bu ay kalan ödemen, sıradaki ödeme, dikkat edilecekler (gecikmiş ödeme, son güne 3 gün kalan ödeme, avans hesap faizinin limiti aşacağı, kesilen kart ekstresi) ve bu ayla gelecek ayın ödemeleri gün gün.
- **Takvim:** istediğin ayın bütün ödemeleri; önümüzdeki 12 ayın toplamı ve o ay biten borçlar.
- **Borçlar:** toplam borç, bankalara göre dağılım, her borcun kalan taksitleri ve bitiş tarihi, limit doluluğu, erken kapama farkı, faizi en yüksek borçlar, borçların bitiş takvimi ve her ay ödenen faturalar.
- **Cüzdan:** maaş (elden ve karta), geçen aydan devreden, günlük harcamalar ve bütçe, işyeri avansı; ay sonunda elinde ne kalacağı.
- **Diğer:** telefona ekleme, yedek, takvim hatırlatıcıları, görünüm (açık/koyu, büyük yazı) ve sözlük.

## Türler

- **Kredi kartı:** limit ve kullanılabilir limit (borç bunlardan hesaplanır), hesap kesim ve son ödeme günü, ekstre (dönem borcu, asgari). Sonraki aylar son asgariye göre tahmini; borcun aşağı yukarı ne zaman biteceğini de gösterir.
- **Avans hesap (KMH, ek hesap):** limit, kullanılabilir limit, aylık faiz. Her ay sonunda işleyecek faiz + vergi ödeme olarak görünür (bankada yazıyorsa gerçek tutar, yoksa tahmini). Faizden fazla yatırılan para borçtan düşer.
- **Kredi, yapılandırma, taksitli alışveriş, kişi borcu:** taksit tutarı, toplam ve ödenmiş taksit, sıradaki taksit tarihi. İsteğe bağlı: tutarın değiştiği taksit, farklı son taksit, tek tek taksit tarihleri, erken kapama tutarı, aylık faiz ve yıllık maliyet.
- **Fatura, kira, aidat, abonelik, her ay ödeme:** aylık tutar (tahmini olabilir), son ödeme günü, gelen faturanın gerçek tutarı.
- **Tek seferlik ödeme.**

Ödemenin adına dokununca ne olduğu, ne zaman ve ne kadar ödenmesi gerektiği, ödenmezse ne olacağı yazar; kısmi ödeme, tarih ve tutar düzeltmesi oradan yapılır. Sağdaki daireye dokunmak ödemeyi tek seferde “ödendi” yapar; alttaki “Geri al” geri çevirir.

## Claude’dan kayıt ekleme

Claude bir bağlantı verir: `https://gokhankayanpro-crypto.github.io/odeme-takibi/#veri=…`. Bağlantıdaki bilgiler yalnızca telefondaki uygulamaya gider; `#` işaretinden sonrası hiçbir sunucuya gönderilmez. Uygulama önce eklenecekleri ve aynı bankadaki eski kayıtları gösterir; “Ekle”ye basmadan hiçbir şey değişmez. Eklemeden önceki hal saklanır: **Diğer › Yedek › Önceki hali geri yükle**. Eski `#ekle=` bağlantıları ve Diğer › Yedek’e yapıştırılan ekleme metinleri de çalışır.

## Eski sürümden geçiş

Sürüm 14 ilk açıldığında eski kayıtları (`odeme-takibi-v1`) yeni düzene aktarır (`odeme-takibi-v2`); eski kayıt silinmez. Takibe başlamadan önceki aylar (ilk maaş ya da devreden yazılan ay) sürüm 13’teki gibi ödenmiş sayılır. Test, sürüm 13 kayıtlarında toplam borcun ve ayın rakamlarının iki sürümde aynı çıktığını kontrol eder.

## Telefona kurma

Uygulamanın adresini telefonda aç: **https://gokhankayanpro-crypto.github.io/odeme-takibi/**.

- **Android (Chrome):** sayfadaki **Telefona ekle** düğmesine dokun, ya da sağ üstteki üç noktadan “Ana ekrana ekle / Uygulamayı yükle”yi seç.
- **iPhone (Safari):** Paylaş düğmesine, sonra “Ana Ekrana Ekle”ye dokun.
- **Link Claude, WhatsApp ya da Gmail içinde açıldıysa:** o uygulamaların kendi tarayıcısında ana ekrana ekleme seçeneği yoktur. Üç noktadan **Chrome’da aç**’ı seç, sonra ekle.

**Diğer** sekmesinin en üstündeki **Telefona ekle** bölümü bunu adım adım gösterir. Kurduktan sonra internet olmadan da açılır; yeni sürüm yayımlanınca kendiliğinden gelir.

## Veriler nerede?

Bilgiler sadece telefonunun içinde saklanır; hiçbir sunucuya gönderilmez. Telefon değiştirirken ya da tarayıcı verilerini silmeden önce **Diğer › Yedek** bölümünden yedeğini al:

- **Yedeği gönder:** yedek dosyasını WhatsApp, e-posta ya da Drive ile kendine gönder.
- **Yedeği indir:** dosyayı telefona kaydet.
- **Dosyadan yükle:** yeni telefonda bu dosyayı seç, kayıtların geri gelir. Sürüm 13’ün yedek dosyaları da yüklenir.

Uygulama 30 günde bir “Yedeğini al” diye hatırlatır.

## Test

```
git show 35fd563:index.html > /tmp/v13/index.html    # isteğe bağlı: sürüm 13 ile karşılaştırmak için
NODE_PATH=$(npm root -g) node test/smoke.js . [/tmp/v13|-] [ekran-görüntüsü-klasörü]
```

Playwright ile ilk açılışı, sürüm 13 kayıtlarının aktarılmasını, bağlantıyla eklemeyi, ödemeleri (tek dokunuş, kısmi, kart asgarisi, avans hesap), tutar ve tarih düzeltmelerini, formları, yedeği, takvim dosyasını, görünümü ve 360 piksel genişlikte taşmayı kontrol eder. Testteki bütün kayıtlar uydurmadır.

```
NODE_PATH=$(npm root -g) node test/telefon.js . [ekran-görüntüsü-klasörü]
```

Telefona ekle bölümünü uygulamanın gerçek adresinde (bu klasörden sunularak) dener: Android, iPhone, ana ekrandan açılış, tarayıcının kurma teklifi, “Kapat” ve Claude içindeki kopya.

```
NODE_PATH=$(npm root -g) node test/claude.js .
```

Claude içinde açıldığında dosya düğmelerinin yalnızca indirme izni varken göründüğünü, vazgeçilen ya da kaydedilemeyen dosya için yanlış “indirildi” denmediğini kontrol eder.
