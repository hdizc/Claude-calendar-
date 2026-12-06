# Diari Aku

Tulis atau cakap apa yang ada, contohnya *“Esok 3 petang meeting dengan Ali, penting. Jumaat hantar assignment. Sabtu pagi futsal kalau sempat.”*, dan app ni terus masukkan ke **Google Calendar** awak, tersusun ikut **prioriti**.

- 📝 **Ayat jadi event.** Faham Bahasa Melayu, English atau campur. Tak guna AI, jadi tiada kos.
- 🎙 **Cakap je.** Butang mic guna pengecaman suara dalam browser (Chrome / Android).
- 🔴🟡🟢 **Senarai prioriti.** Tinggi, Sederhana atau Rendah. Ketik label untuk tukar.
- ✅ **Tanda siap.** Disimpan dalam Google Calendar, jadi sama di semua peranti.
- 📅 **Hari ini, esok dan 7 hari akan datang**, dengan “Fokus dulu” untuk perkara paling penting.
- ⏰ **Peringatan.** Event prioriti Tinggi dapat peringatan 1 jam dan 10 minit sebelum, melalui app Google Calendar.
- 📱 **Boleh dipasang** di home screen phone (PWA). Fail app boleh dibuka tanpa internet.

Tiada server. App ni hanya fail HTML/JS yang bercakap terus antara browser awak dan Google.

---

## Langkah 1 — Dapatkan Google Client ID

Ini supaya app boleh minta izin akses kalendar awak. Percuma, lebih kurang 10 minit.

1. Buka <https://console.cloud.google.com/> dan log masuk dengan akaun Gmail awak.
2. Di atas, klik pemilih projek, kemudian **New Project**. Namakan `Diari Aku`, klik **Create**, dan pastikan projek tu dipilih.
3. Pergi ke **APIs & Services → Library**. Cari **Google Calendar API** dan klik **Enable**.
4. Pergi ke **APIs & Services → OAuth consent screen** (atau **Google Auth Platform**) dan klik **Get started**:
   - App name: `Diari Aku`. User support email: email awak.
   - Audience: **External**.
   - Contact email: email awak. Setuju dengan polisi, kemudian **Create**.
5. Dalam **Audience**, bawah **Test users**, klik **Add users** dan masukkan email Gmail awak sendiri. Biarkan status app sebagai **Testing**.
6. Pergi ke **Clients** (atau **Credentials → Create credentials → OAuth client ID**):
   - Application type: **Web application**
   - Name: `Diari Aku web`
   - **Authorized JavaScript origins**, klik **Add URI**: `https://hdizc.github.io`
     (tambah juga `http://localhost:8080` kalau nak test di komputer)
   - Klik **Create**.
7. Salin **Client ID**. Bentuknya macam `123456789-abcdef.apps.googleusercontent.com`.
   *Client ID bukan rahsia, jadi selamat diletak dalam repo.*

## Langkah 2 — Hidupkan GitHub Pages

1. Dalam repo ni, pergi ke **Settings → Pages**.
2. Bawah **Build and deployment**, pilih **Source: Deploy from a branch**, kemudian **Branch: `main`**, folder **`/ (root)`**, dan klik **Save**.
3. Tunggu 1 hingga 2 minit. App akan ada di <https://hdizc.github.io/Claude-calendar-/>

## Langkah 3 — Masukkan Client ID

Pilih satu:

- **Cara mudah (semua peranti):** di GitHub, buka `config.js`, klik ✏️ dan tampal Client ID:
  ```js
  window.DIARI_CONFIG = {
    clientId: '123456789-abcdef.apps.googleusercontent.com',
  };
  ```
  Kemudian **Commit changes**.
- **Atau** biarkan `config.js` kosong dan tampal Client ID dalam app bila diminta. Ia disimpan dalam browser tu sahaja.

## Langkah 4 — Pasang di phone

- **Android (Chrome):** buka alamat app, tekan **⋮**, kemudian **Add to Home screen** atau **Install app**.
- **iPhone (Safari):** buka alamat app, tekan **Share**, kemudian **Add to Home Screen**.

Kali pertama log masuk, Google akan tunjuk amaran *“Google hasn’t verified this app”*. Ini normal untuk app peribadi yang masih dalam mod Testing. Klik **Continue**, kemudian benarkan akses kalendar.

---

## Contoh ayat yang difahami

| Awak tulis | Jadi |
|---|---|
| `Esok 3 petang meeting dengan Ali, penting` | Esok 3:00–4:00 PM · “Meeting dengan Ali” · Tinggi |
| `Jumaat hantar assignment` | Jumaat ni, sepanjang hari · Tinggi (sebab “hantar”) |
| `Sabtu pagi futsal kalau sempat` | Sabtu 9:00 AM · Rendah |
| `Rabu depan jumpa supervisor 2pm` | Rabu minggu depan 2:00 PM |
| `esok 3-5pm study group` | Esok 3:00–5:00 PM |
| `esok 9am gym selama 2 jam` | Esok 9:00–11:00 AM |
| `malam ni tengok wayang` | Hari ini 8:00 PM · Rendah |
| `25 dis cuti krismas` | 25 Disember, sepanjang hari |
| `12/1 bayar bil api` | 12 Januari · Tinggi |
| `esok 2 petang meeting di pejabat dengan bos` | Lokasi: pejabat |
| `dalam 3 hari hantar laporan` | 3 hari dari sekarang |

**Perkataan yang difahami:**

- **Tarikh:** hari ni, esok, lusa, tulat, Isnin–Ahad, “ni” / “depan”, minggu depan, bulan depan, dalam N hari, 25 dis, 12/1
- **Masa:** pagi, tengahari, petang, malam, pukul / jam, am / pm, 15:30, setengah, julat “3-5pm” atau “10 hingga 12”
- **Tempoh:** selama 2 jam, 30 minit, sejam setengah
- **Prioriti Tinggi:** penting, urgent, wajib, deadline, hantar, exam, temuduga, doktor, bayar…
- **Prioriti Rendah:** kalau sempat, tak penting, optional, mungkin, lepak…
- **Banyak event:** asingkan dengan titik, baris baru, “lepas tu”, atau koma bila setiap bahagian ada tarikh sendiri

Setiap event boleh disemak dan dibetulkan sebelum disimpan.

## Peringatan harian

- Pasang app **Google Calendar** di phone untuk dapat notifikasi setiap event.
- Untuk ringkasan setiap pagi melalui email: Google Calendar → **Settings → (kalendar awak) → Other notifications → Daily agenda → Email**.

## Had yang perlu tahu

- Login Google kekal sejam. Bila tamat, jadual terakhir tetap ditunjuk dengan jalur **Sambung semula**. Bila awak tekan Simpan, tanda siap atau tukar prioriti, app sambung semula sendiri (popup Google terbuka dan tutup sekejap, tanpa isi kata laluan).
- Butang mic hanya muncul di browser yang menyokong pengecaman suara (Chrome, Edge, Android). Kalau tiada, guna mic papan kekunci phone.
- Pemahaman ayat guna peraturan, bukan AI. Ayat yang pelik mungkin tersalah faham, sebab tu ada langkah semak sebelum simpan.

## Untuk developer

```
index.html            halaman utama
css/app.css           gaya
js/parser.js          ayat → event (boleh diuji dengan Node)
js/gcal.js            login Google + Calendar API
js/app.js             logik paparan
config.js             Client ID
sw.js                 service worker (offline)
manifest.webmanifest  maklumat PWA
test/parser.test.js   ujian parser
```

Jalankan di komputer: `python3 -m http.server 8080`, kemudian buka <http://localhost:8080>.
Ujian: `node test/parser.test.js`
