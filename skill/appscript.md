---
name: appscript
description: Panduan lengkap arsitektur & pengembangan Google Apps Script (GAS) berbasis V8: manifest appsscript.json, trigger, Web App doGet/doPost + google.script.run, CRUD Workspace (Sheets/Docs/Drive), UrlFetchApp + HttpClient eksternal, LockService/CacheService/PropertiesService, JDBC, dan Clasp. Gunakan saat membangun aplikasi GAS atau mengembangkan agent/tool GAS Builder.
version: 1.0.0
license: MIT
---

# Google Apps Script (GAS) — Skill

Panduan teknis komprehensif untuk merancang, membangun, dan mengintegrasikan aplikasi menggunakan **Google Apps Script** berbasis standar modern (Chrome V8, RESTful Architecture, Google Workspace APIs, dan ekosistem eksternal).

## Daftar Isi

1. Fondasi & Arsitektur Dasar Apps Script
2. Pembuatan Web App & Headless API
3. Integrasi & Autentikasi Google Workspace
4. CRUD Internal Workspace (Sheets, Docs, Drive)
5. CRUD Eksternal & Integrasi API Pihak Ketiga
6. Konkurensi, Caching, & Keamanan Kredensial
7. Koneksi Database Langsung (Google JDBC)
8. Tooling Modern & CI/CD (Google Clasp)

## 1. Fondasi & Arsitektur Dasar Apps Script

Google Apps Script adalah platform komputasi tanpa server (*serverless*) berbasis JavaScript di infrastruktur Google Cloud untuk mengotomatisasi alur kerja dan menghubungkan layanan Google Workspace.

### 1.1 Runtime V8 dan Sintaks Modern

Berjalan di atas runtime **Chrome V8**. Fitur ES6+ yang didukung penuh: `const`/`let`, arrow functions `() => {}`, destructuring `const { id } = data`, template literals, `class`/`constructor`/inheritance, spread/rest `...`.

### 1.2 Konfigurasi Manifest (appsscript.json)

Mengatur parameter inti proyek, otorisasi OAuth, dependensi library, dan konfigurasi deployment Web App.

```json
{
  "timeZone": "Asia/Jakarta",
  "dependencies": {
    "enabledAdvancedServices": [
      { "userSymbol": "Sheets", "serviceId": "sheets", "version": "v4" }
    ]
  },
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "webapp": {
    "executeAs": "USER_DEPLOYING",
    "access": "ANYONE"
  },
  "oauthScopes": [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/documents",
    "https://www.googleapis.com/auth/drive",
    "https://www.googleapis.com/auth/gmail.send",
    "https://www.googleapis.com/auth/script.external_request"
  ]
}
```

### 1.3 Jenis Trigger Eksekusi

| Kategori | Jenis Event | Hak Akses & Batasan |
|---|---|---|
| **Simple Triggers** | `onOpen(e)`, `onEdit(e)`, `onInstall(e)` | Otomatis tanpa izin eksplisit; **tidak bisa** akses layanan berotentikasi (UrlFetchApp, GmailApp). |
| **Installable Triggers** | Time-driven, On form submit, On change | Manual/programmatic; berjalan atas nama pemilik dengan hak penuh. |

```javascript
// Pasang trigger harian jam 07:00 (cegah duplikasi)
function setupDailyScheduleTrigger() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(t => {
    if (t.getHandlerFunction() === 'executeDailyJob') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('executeDailyJob')
    .timeBased().everyDays(1).atHour(7).nearMinute(0).create();
}
```

### 1.4 Batasan Eksekusi & Kuota

- **Waktu eksekusi tunggal:** maksimal 6 menit.
- **Total trigger:** 90 menit/hari (gratis) / 6 jam/hari (Workspace).
- **UrlFetchApp:** 20.000/hari (gratis) / 100.000/hari (Workspace).
- **GmailApp:** 100 penerima/hari (gratis) / 1.500/hari (Workspace).

## 2. Pembuatan Web App & Headless API

Apps Script bisa dipublikasikan sebagai **Web App** (GUI HTML/JS) atau **Headless REST API** (JSON).

### 2.1 Arsitektur Request HTTP (doGet & doPost)

`doGet(e)` menangani GET, `doPost(e)` menangani POST.

```javascript
function doGet(e) {
  const route = (e && e.parameter && e.parameter.route) || 'home';
  if (route === 'api') return handleJsonGet(e.parameter);
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Sistem Manajemen Data')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const savedRecord = persistDataRecord(payload);
    return ContentService.createTextOutput(JSON.stringify({
      status: 'success', code: 201, data: savedRecord
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      status: 'error', message: error.message
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

function handleJsonGet(params) {
  return ContentService.createTextOutput(JSON.stringify({
    serverTime: new Date().toISOString(), query: params
  })).setMimeType(ContentService.MimeType.JSON);
}
```

### 2.2 Komunikasi Klien-Server (google.script.run)

Frontend memanggil fungsi server secara asinkron via RPC `google.script.run`.

```html
<!-- Index.html -->
<!DOCTYPE html>
<html>
  <head>
    <base target="_top">
  </head>
  <body>
    <input type="text" id="nameInput" placeholder="Nama Lengkap">
    <input type="email" id="emailInput" placeholder="Email">
    <button onclick="handleSubmit()">Kirim Data</button>
    <div id="feedback"></div>
    <script>
      function runServerFunction(functionName, ...args) {
        return new Promise((resolve, reject) => {
          google.script.run
            .withSuccessHandler(resolve)
            .withFailureHandler(reject)[functionName](...args);
        });
      }
      async function handleSubmit() {
        const name = document.getElementById('nameInput').value;
        const email = document.getElementById('emailInput').value;
        if (!name || !email) { /* validasi */ return; }
        try {
          const response = await runServerFunction('processUserData', { name, email });
          document.getElementById('feedback').innerText = 'Berhasil! ID: ' + response.id;
        } catch (err) {
          document.getElementById('feedback').innerText = 'Error: ' + err.message;
        }
      }
    </script>
  </body>
</html>
```

```javascript
// Backend.gs
function processUserData(payload) {
  if (!payload.name || !payload.email) {
    throw new Error('Validasi gagal: Nama dan email dibutuhkan.');
  }
  const generatedId = 'USR-' + Utilities.getUuid().substring(0, 8);
  return { id: generatedId, name: payload.name, email: payload.email, created: new Date().toISOString() };
}
```

## 3. Integrasi & Autentikasi Google Workspace

Apps Script terhubung langsung ke layanan Workspace tanpa konfigurasi manual API credentials/token.

### 3.1 Built-in vs Advanced Services

- **Built-in** (`SpreadsheetApp`, `GmailApp`, `DriveApp`, `DocumentApp`): abstraksi tinggi, mudah, aman, berorientasi objek.
- **Advanced** (`Sheets v4`, `Drive v3`, `Gmail v1`): pembungkus langsung REST API publik; untuk batch kompleks / metadata mendalam / manipulasi format skala besar.

### 3.2 Orkestrasi Alur Otomatisasi Terpadu

```javascript
// Baca invoice -> isi template Docs -> konversi PDF -> kirim via Gmail
function generateAndSendInvoice(invoiceData) {
  const TEMPLATE_DOC_ID = 'YOUR_TEMPLATE_DOC_ID_HERE';
  const OUTPUT_FOLDER_ID = 'YOUR_OUTPUT_FOLDER_ID_HERE';

  const templateFile = DriveApp.getFileById(TEMPLATE_DOC_ID);
  const targetFolder = DriveApp.getFolderById(OUTPUT_FOLDER_ID);
  const newCopy = templateFile.makeCopy(`Invoice_${invoiceData.number}_${invoiceData.clientName}`, targetFolder);
  const docId = newCopy.getId();

  const doc = DocumentApp.openById(docId);
  const body = doc.getBody();
  body.replaceText('{{INVOICE_NUMBER}}', invoiceData.number);
  body.replaceText('{{CLIENT_NAME}}', invoiceData.clientName);
  body.replaceText('{{TOTAL_AMOUNT}}', 'Rp ' + Number(invoiceData.amount).toLocaleString('id-ID'));
  body.replaceText('{{DUE_DATE}}', invoiceData.dueDate);
  doc.saveAndClose();

  const pdfBlob = newCopy.getAs('application/pdf');
  pdfBlob.setName(`Invoice_${invoiceData.number}.pdf`);
  const pdfFile = targetFolder.createFile(pdfBlob);
  newCopy.setTrashed(true);

  GmailApp.sendEmail(invoiceData.clientEmail, `Invoice #${invoiceData.number}`,
    'Terlampir rincian tagihan resmi Anda.', { name: 'Finance Automation System', attachments: [pdfBlob] });

  return { success: true, pdfFileId: pdfFile.getId(), pdfUrl: pdfFile.getUrl() };
}
```

## 4. CRUD Internal Workspace (Sheets, Docs, Drive)

### 4.1 CRUD Google Sheets — Batch & Performa Tinggi

> **Prinsip:** hindari `getValue()`/`setValue()` dalam loop. Gunakan `getValues()`/`setValues()` sekali jalan.

```javascript
class SpreadsheetRepository {
  constructor(spreadsheetId, sheetName) {
    this.ss = spreadsheetId ? SpreadsheetApp.openById(spreadsheetId) : SpreadsheetApp.getActiveSpreadsheet();
    this.sheet = this.ss.getSheetByName(sheetName);
  }
  create(record) {
    const id = Utilities.getUuid().substring(0, 8);
    this.sheet.appendRow([id, record.name, record.email, record.role, new Date()]);
    return { id, ...record };
  }
  findAll() {
    const values = this.sheet.getDataRange().getValues();
    if (values.length <= 1) return [];
    const headers = values[0];
    return values.slice(1).map(row => {
      const entry = {};
      headers.forEach((header, i) => { entry[header] = row[i]; });
      return entry;
    });
  }
  findById(id) {
    const data = this.sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(id)) {
        return { id: data[i][0], name: data[i][1], email: data[i][2], role: data[i][3] };
      }
    }
    return null;
  }
  update(id, updatedFields) {
    const data = this.sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(id)) {
        const rowNumber = i + 1;
        if (updatedFields.name !== undefined) this.sheet.getRange(rowNumber, 2).setValue(updatedFields.name);
        if (updatedFields.email !== undefined) this.sheet.getRange(rowNumber, 3).setValue(updatedFields.email);
        if (updatedFields.role !== undefined) this.sheet.getRange(rowNumber, 4).setValue(updatedFields.role);
        return true;
      }
    }
    return false;
  }
  delete(id) {
    const data = this.sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(id)) { this.sheet.deleteRow(i + 1); return true; }
    }
    return false;
  }
}
```

### 4.2 CRUD Berkas di Google Drive

```javascript
const DriveManager = {
  uploadBase64(folderId, fileName, mimeType, base64Content) {
    const folder = DriveApp.getFolderById(folderId);
    const blob = Utilities.newBlob(Utilities.base64Decode(base64Content), mimeType, fileName);
    const file = folder.createFile(blob);
    return { id: file.getId(), name: file.getName(), url: file.getUrl(), size: file.getSize() };
  },
  readFileText(fileId) {
    return DriveApp.getFileById(fileId).getBlob().getDataAsString();
  },
  renameFile(fileId, newName) {
    DriveApp.getFileById(fileId).setName(newName);
    return true;
  },
  trashFile(fileId) {
    DriveApp.getFileById(fileId).setTrashed(true);
    return true;
  }
};
```

## 5. CRUD Eksternal & Integrasi API Pihak Ketiga

Komunikasi keluar (REST API, webhook, SaaS backend) via **UrlFetchApp**.

### 5.1 Abstraksi HTTP Client Modular

```javascript
class HttpClient {
  static request(url, method = 'get', payload = null, headers = {}) {
    const options = {
      method: method.toLowerCase(),
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', ...headers },
      muteHttpExceptions: true
    };
    if (payload && ['post', 'put', 'patch'].includes(method.toLowerCase())) {
      options.payload = JSON.stringify(payload);
    }
    const response = UrlFetchApp.fetch(url, options);
    const statusCode = response.getResponseCode();
    const content = response.getContentText();
    let parsedBody = null;
    try { parsedBody = JSON.parse(content); } catch (_) { parsedBody = content; }
    if (statusCode >= 400) {
      throw new Error(`[HTTP ${statusCode}] Request gagal: ${JSON.stringify(parsedBody)}`);
    }
    return { status: statusCode, data: parsedBody };
  }
  static get(url, headers) { return this.request(url, 'get', null, headers); }
  static post(url, payload, headers) { return this.request(url, 'post', payload, headers); }
  static put(url, payload, headers) { return this.request(url, 'put', payload, headers); }
  static patch(url, payload, headers) { return this.request(url, 'patch', payload, headers); }
  static delete(url, headers) { return this.request(url, 'delete', null, headers); }
}
```

### 5.2 CRUD ke REST API Eksternal (contoh)

```javascript
function performExternalDataOperations() {
  const BASE_URL = 'https://api.example.com/v1/products';
  const AUTH_HEADER = {
    'Authorization': `Bearer ${PropertiesService.getScriptProperties().getProperty('EXTERNAL_API_KEY')}`
  };
  const newProduct = HttpClient.post(BASE_URL, { title: 'Mechanical Keyboard RGB', sku: 'KB-MEC-01', price: 850000, stock: 25 }, AUTH_HEADER);
  const productId = newProduct.data.id;
  HttpClient.get(`${BASE_URL}/${productId}`, AUTH_HEADER);
  HttpClient.patch(`${BASE_URL}/${productId}`, { stock: 30 }, AUTH_HEADER);
  HttpClient.delete(`${BASE_URL}/${productId}`, AUTH_HEADER);
}
```

### 5.3 Notifikasi Webhook (Discord/Slack)

```javascript
function dispatchNotificationWebhook(targetUrl, title, message) {
  return HttpClient.post(targetUrl, {
    username: 'Google Apps Script Bot',
    embeds: [{ title, description: message, color: 3447003, timestamp: new Date().toISOString() }]
  });
}
```

## 6. Konkurensi, Caching, & Keamanan Kredensial

### 6.1 Mencegah Race Condition dengan LockService

```javascript
function appendDataSafely(rowData) {
  const lock = LockService.getScriptLock();
  try { lock.waitLock(30000); }
  catch (e) { throw new Error('Server sedang sibuk. Silakan coba kembali.'); }
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Transactions');
    sheet.appendRow(rowData);
    SpreadsheetApp.flush();
    return { success: true };
  } finally {
    lock.releaseLock();
  }
}
```

### 6.2 Optimasi Latensi dengan CacheService

```javascript
function getCachedConfiguration(configKey) {
  const cache = CacheService.getScriptCache();
  const cachedVal = cache.get(configKey);
  if (cachedVal !== null) return JSON.parse(cachedVal);
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Config');
  const data = sheet.getDataRange().getValues();
  const config = {};
  for (let i = 1; i < data.length; i++) config[data[i][0]] = data[i][1];
  cache.put(configKey, JSON.stringify(config), 3600); // 1 jam
  return config;
}
```

### 6.3 Rahasia dengan PropertiesService

Jangan **pernah** menulis kredensial (hardcoded) di kode.

```javascript
function setProjectSecrets() {
  PropertiesService.getScriptProperties().setProperties({
    'PAYMENT_GATEWAY_KEY': 'sk_live_...', 'DB_PASSWORD': '...'
  });
}
function getSecret(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}
```

## 7. Koneksi Database Langsung (Google JDBC)

Layanan bawaan `Jdbc` untuk koneksi langsung ke DB relasional (Cloud SQL, MySQL, PostgreSQL, MSSQL) tanpa perantara REST.

```javascript
function queryExternalDatabase() {
  const connectionUrl = `jdbc:mysql://${host}:${port}/${dbName}`;
  const user = PropertiesService.getScriptProperties().getProperty('DB_USER');
  const password = PropertiesService.getScriptProperties().getProperty('DB_PASS');
  const connection = Jdbc.getConnection(connectionUrl, user, password);
  try {
    const statement = connection.createStatement();
    const resultSet = statement.executeQuery('SELECT id, full_name, email FROM users LIMIT 10;');
    const results = [];
    while (resultSet.next()) {
      results.push({ id: resultSet.getInt('id'), fullName: resultSet.getString('full_name'), email: resultSet.getString('email') });
    }
    resultSet.close();
    statement.close();
    return results;
  } finally {
    connection.close();
  }
}
```

## 8. Tooling Modern & CI/CD (Google Clasp)

`@google/clasp` untuk development lokal (VS Code), linter, TypeScript, Git.

### 8.1 Setup & Alur Kerja

```bash
npm install -g @google/clasp
clasp login
clasp clone "<SCRIPT_ID>"
clasp pull     # ambil perubahan dari server
clasp push     # kirim kode lokal ke server
clasp deploy --description "Rilis v1.1.0 - Optimasi batch write"
```

### 8.2 Struktur Folder Rekomendasi

```
my-gas-project/
├── .clasp.json        # ID script & root folder
├── appsscript.json    # manifest izin & konfigurasi
├── package.json       # dependensi npm & skrip deploy
├── src/
│   ├── Index.html     # frontend UI
│   ├── Main.js        # entry points (doGet, doPost, triggers)
│   ├── Services/
│   │   ├── Sheets.js  # abstraksi CRUD spreadsheet
│   │   └── Http.js    # HttpClient
│   └── Utils/
│       └── Security.js # PropertiesService & LockService
└── dist/              # hasil kompilasi (opsional)
```
