# Ödeme Takibi

Net borcunu, altında kime borcun olduğunu ve ne zaman ne ödeyeceğini gösteren telefon uygulaması. Kredi kartı, avans hesap (KMH), kredi, yapılandırma, kişi borcu ve faturaları birlikte takip eder. Ekranda önce özet durur; ayrıntı, satırına dokununca açılır.

## Ekranlar

- **Borcum:** ortadaki halkada net borcun, hemen altında **sıradaki ödemen** (günü, adı, kaç gün kaldığı, tutarı) ve bu ay ödeyeceğin toplam, sonra **Kime borcun var?** listesi. Bir satıra dokununca o yere olan borçların açılır. Uyarılar (gecikmiş ödeme, son gününe 3 gün kalan ödeme, limiti aşacak avans hesap faizi, kesim günü geçtiği halde yazılmamış kart ekstresi) listenin altında tek satırda toplanır; gecikme varsa listenin üstüne çıkar. En altta düzenli ödemeler var. Ödenmiş ödemeler bu sayfada görünmez.
- **Ödemeler:** ay seç, o ay ne zaman ne ödeyeceğini gör. Yalnızca ödenmemişler listelenir; gecikenler ne kadar eski olursa olsun en üstte, kırmızı.
- **Ödenenler:** ödediklerin, ay ay açılan listede. Son 12 ay görünür, daha eskiler tek satırın arkasındadır. Yanlış işaretlenen ödeme buradan geri alınır.
- **Menü:**
  - *Param:* **Borç analizi** (bugün kapatsan ne tutar, her ay fazla yatırsan ne zaman biter, önümüzdeki 12 ay, en pahalı borç, bitiş tarihleri) ve **Gelir ve harcama** (maaş, geçen aydan kalan, harcamalar, bütçe, işyeri avansı; ay sonunda ne kalacağı).
  - *Ayarlar:* telefona ekleme, takvim hatırlatıcıları, yedek, görünüm (açık/koyu, büyük yazı).
  - *Yardım:* kısa anlatım ve kelimelerin anlamı.
- **+ düğmesi:** dört gruptan (banka borcu, kişi ya da alışveriş borcu, fatura, kira ve düzenli ödeme) ne ekleyeceğini seç.

Telefonun geri tuşu uygulamanın içinde çalışır: açık pencereyi kapatır, iç sayfadan Menü’ye, oradan Borcum’a döner.

## Türler

- **Kredi kartı:** limit ve kullanılabilir limit (borç bunlardan hesaplanır), hesap kesim ve son ödeme günü, ekstre (dönem borcu, asgari). Sonraki aylar son asgariye göre tahmini; borcun aşağı yukarı ne zaman biteceğini de gösterir. Yeni ekstrede borç kayıtlıdan fazlaysa net borç ekstreye uyar. Ödenmeyen bir asgari, yeni ekstre kesilince onun içinde sayılır, ikinci kez istenmez.
- **Avans hesap (KMH, ek hesap):** limit, kullanılabilir limit, aylık faiz. Her ay sonunda işleyecek faiz + vergi ödeme olarak görünür (bankada yazıyorsa gerçek tutar, yoksa tahmini). Faizden fazla yatırılan para borçtan düşer.
- **Kredi, yapılandırma, taksitli alışveriş, kişi borcu:** taksit tutarı, toplam ve ödenmiş taksit, sıradaki taksit tarihi. İsteğe bağlı: tutarın değiştiği taksit, farklı son taksit, tek tek taksit tarihleri, erken kapama tutarı, aylık faiz ve yıllık maliyet.
- **Fatura, kira, aidat, abonelik, her ay ödeme:** aylık tutar (tahmini olabilir), son ödeme günü, gelen faturanın gerçek tutarı. Borç sayılmaz, net borca girmez.
- **Tek seferlik ödeme.**

≈ işaretli tutarlar tahminidir.

Ödemelerde sağdaki daireye dokunmak ödemeyi “ödendi” yapar ve Ödenenler’e taşır; alttaki “Geri al” geri çevirir. Ödemenin adına dokununca ne zaman ne kadar ödeneceği ve ne olduğu yazar; başka tutarla ödeme, tarih ve tutar düzeltmesi oradan yapılır.

## Her ay fazla yatırsan?

Borç analizi’ndeki bu hesap, şimdiki ödemelerine ek olarak gelecek aydan başlayıp her ay yatıracağın paranın borcu ne zaman bitireceğini gösterir. Fazla para önce faizi en yüksek borca gider, o bitince sıradakine geçer. Avans hesapta aylık faiz ve vergi, kartta bakiyeye göre akdi faiz, kredide erken kapama tutarı ya da yıllık maliyet kullanılır; oranı yazılmamış borçta faiz sayılmaz. Oranlar bugünkü gibi kalır ve kartla yeni alışveriş yapılmaz diye hesaplanır.

## Claude’dan kayıt ekleme

Claude bir bağlantı verir: `https://gokhankayanpro-crypto.github.io/odeme-takibi/#veri=…`. Bağlantıdaki bilgiler yalnızca telefondaki uygulamaya gider; `#` işaretinden sonrası hiçbir sunucuya gönderilmez. Uygulama önce eklenecekleri ve aynı bankadaki eski kayıtları gösterir; “Ekle”ye basmadan hiçbir şey değişmez. Eklemeden önceki hal saklanır: **Menü › Yedek › Önceki hali geri yükle**. Bağlantı sıkıştırılmış da olabilir; bir harfi bozuk ya da eksikse uygulama hiçbir şey eklemez. Eski `#ekle=` bağlantıları ve Menü › Yedek’e yapıştırılan ekleme metinleri de çalışır.

## Eski sürümden geçiş

Sürüm 14 ve sonrası aynı kayıt düzenini (`odeme-takibi-v2`) kullanır; güncellemede kayıtlar olduğu gibi kalır. Sürüm 13 ve öncesinin kayıtları (`odeme-takibi-v1`) ilk açılışta yeni düzene aktarılır; eski kayıt silinmez. Takibe başlamadan önceki aylar (ilk maaş ya da devreden yazılan ay) sürüm 13’teki gibi ödenmiş sayılır. Test, sürüm 13 kayıtlarında toplam borcun ve ayın rakamlarının iki sürümde aynı çıktığını kontrol eder.

## Telefona kurma

Uygulamanın adresini telefonda aç: **https://gokhankayanpro-crypto.github.io/odeme-takibi/**.

- **Android (Chrome):** Borcum sayfasındaki **Telefona ekle** düğmesine dokun, ya da sağ üstteki üç noktadan “Ana ekrana ekle / Uygulamayı yükle”yi seç.
- **iPhone (Safari):** Paylaş düğmesine, sonra “Ana Ekrana Ekle”ye dokun.
- **Link Claude, WhatsApp ya da Gmail içinde açıldıysa:** o uygulamaların kendi tarayıcısında ana ekrana ekleme seçeneği yoktur. Üç noktadan **Chrome’da aç**’ı seç, sonra ekle.

**Menü › Telefona ekle** bunu adım adım gösterir. Kurduktan sonra internet olmadan da açılır; yeni sürüm yayımlanınca kendiliğinden gelir.

## Veriler nerede?

Bilgiler sadece telefonunun içinde saklanır; hiçbir sunucuya gönderilmez. Telefon değiştirirken ya da tarayıcı verilerini silmeden önce **Menü › Yedek** bölümünden yedeğini al:

- **Yedeği gönder:** yedek dosyasını WhatsApp, e-posta ya da Drive ile kendine gönder.
- **Yedeği indir:** dosyayı telefona kaydet.
- **Dosyadan yükle:** yeni telefonda bu dosyayı seç, kayıtların geri gelir. Sürüm 13’ün yedek dosyaları da yüklenir.

Hiç yedek almadıysan ya da son yedeğin 30 günü geçtiyse uygulama hatırlatır.

## Aynı adresteki öbür uygulamalar

Gaz Takip, Maaş ve Mesai ile bu uygulama aynı adreste durur ve tarayıcı deposunu paylaşır. Ödeme Takibi onların bıraktığı özetleri de okur, onlara hiçbir şey yazmaz:

- **Maaş:** Gelir ve harcama’da o ay için maaş yazılmadıysa Maaş ve Mesai’nin hesabı kullanılır (elden ve banka ayrı). Ay Sonu’nda maaş günü ertesi ayın 1-20’si seçildiyse bir önceki ayın maaşı alınır. Elle yazılan tutar her zaman önce gelir.
- **Doğalgaz faturası:** Türü doğalgaz olan bir faturanın o ay gerçek tutarı yazılmadıysa tutar Gaz Takip’ten gelir: son ödeme gününden en çok 40 gün önceki okumanın faturası (girilmiş fatura kesin, bu dönemin tahmini ≈). Gaz Takip’te birden çok sayaç varsa kullanılmaz.

 Bu yüzden `sw.js` yalnız adı `odeme-takibi` ile başlayan eski dosyaları siler. Uygulama, ortak ekran **Ay Sonu** için telefona küçük bir özet de yazar (`ozet/odeme-takibi`: yaklaşan ödemeler, net borç, gelir); özet telefondan çıkmaz.

## Oranlar değişince

- **Kart faizi üst sınırı (TCMB):** `index.html` içindeki `KFAIZ` listesinin başına yeni satır ekle: geçerli olduğu ilk ay, iki borç basamağı, üç oran. Eski satırlar kalsın; o aylar onlarla hesaplanır. Kelimeler bölümündeki “Kart faizi” yazısını da güncelle. Resmî tablo: [TCMB azami faiz oranları](https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Istatistikler/Bankacilik+Verileri/Kredi_Karti_Islemlerinde_Uygulanacak_Azami_Faiz_Oranlari).
- **Asgari ödeme oranı (BDDK):** `asgP` ve “Asgari ödeme” yazısı.
- Her yayında `index.html` içindeki `VER` ile `sw.js` içindeki `CACHE` aynı sayıya çıkar; test ikisinin tuttuğunu kontrol eder.

## Test

```
git show 35fd563:index.html > /tmp/v13/index.html    # isteğe bağlı: sürüm 13 ile karşılaştırmak için
NODE_PATH=$(npm root -g) node test/smoke.js . [/tmp/v13|-] [ekran-görüntüsü-klasörü]
```

Playwright ile ilk açılışı, sürüm 13 kayıtlarının aktarılmasını, bağlantıyla eklemeyi, ödemeleri (tek dokunuş, kısmi, kart asgarisi, avans hesap), tutar ve tarih düzeltmelerini, formları, yedeği, takvim dosyasını, görünümü, gecikmeyi, çok borçluyu, boş uygulamayı ve 360 piksel genişlikte taşmayı kontrol eder. Testteki bütün kayıtlar uydurmadır. Yalnızca bazı bölümleri çalıştırmak için başına `ONLY=A,B` yaz.

```
NODE_PATH=$(npm root -g) node test/telefon.js . [ekran-görüntüsü-klasörü]
```

Uygulamanın gerçek adresinde (bu klasörden sunularak) şunları dener. Telefona ekle: Android, iPhone, ana ekrandan açılış, tarayıcının kurma teklifi, “Kapat” ve Claude içindeki kopya. Telefonun geri tuşu: iç sayfa, Menü, Borcum, açık pencere ve uygulamadan çıkış. Ayrıca gece yarısını açık geçiren uygulama, aynı anda iki pencere, dolu telefon, yeni sürümün yazılan formu silmemesi, zayıf bağlantıda ve internetsiz açılış.

```
NODE_PATH=$(npm root -g) node test/claude.js .
```

Claude içinde açıldığında dosya düğmelerinin yalnızca indirme izni varken göründüğünü, vazgeçilen ya da kaydedilemeyen dosya için yanlış “indirildi” denmediğini, Claude hesabındaki kayıtların doğru açılıp yalnızca bir şey değişince yazıldığını kontrol eder.
