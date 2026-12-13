# Felines

CryptoMath şifre çözücü. Fotoğraftan yazıyı okur, seçtiğin yönteme göre çözer.

- `index.html` : karşılama sayfası (GitHub Pages burayı gösterir). iPhone kurulum anlatımı ve APK indirme düğmesi burada.
- `app/` : uygulamanın kendisi. iPhone'da "Ana Ekrana Ekle" ile, Android'de APK içinde çalışır.
- `.github/workflows/android-apk.yml` : APK'yı GitHub'ın kendi sunucusunda derleyen iş akışı.

## Siteyi yayınlama

Settings → Pages → Source: **Deploy from a branch** → Branch: `main` / `(root)` → Save.
Site `https://hazi998.github.io/FelinesApp/` adresinde açılır, uygulama `.../FelinesApp/app/` altındadır.

## APK çıkarma (Actions)

1. Repoda **Actions → Android APK → Run workflow** de.
2. Sürüm kutusuna `v1.0.0` gibi bir etiket yaz, "Release oluştur" açık kalsın, **Run workflow**'a bas.
3. 5-10 dakika sonra **Releases** bölümünde `Felines.apk` hazır olur. Sitedeki "APK indir" düğmesi en son release'e bağlıdır.

Her yeni APK için etiketi değiştir (`v1.0.1`, `v1.1.0` ...).

### İmzalı APK (güncelleme üstüne kurulsun diye)

Anahtar eklemezsen APK "debug" imzalı çıkar: kurulur ama her derleme farklı imzalandığı için yeni sürümü eskisinin üstüne kuramazsın, önce silmen gerekir. Tek seferlik anahtar oluşturursan bu sorun biter:

```
keytool -genkeypair -v -keystore felines.jks -alias felines -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 felines.jks
```

Çıkan yazıyı ve parolaları Settings → Secrets and variables → Actions → New repository secret ile şu adlarla kaydet:

| Ad | Değer |
| --- | --- |
| `KEYSTORE_BASE64` | `base64` komutunun çıktısı |
| `KEYSTORE_PASSWORD` | anahtar deposu parolası |
| `KEY_ALIAS` | `felines` |
| `KEY_PASSWORD` | anahtar parolası |

`felines.jks` dosyasını repoya **koyma** ve parolayı kaybetme.
