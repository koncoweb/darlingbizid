import { createSkill } from '@mastra/core/skills'

export const gasAppscriptSkill = createSkill({
  name: 'gas-appscript',
  description:
    'Panduan lengkap membangun aplikasi Google Apps Script: runtime V8 + manifest, Web App (doGet/doPost + google.script.run), CRUD Workspace (Sheets/Docs/Drive), integrasi eksternal (UrlFetchApp/HttpClient), konkurensi & kredensial (Lock/Cache/PropertiesService), JDBC, dan deploy Clasp. Gunakan saat menulis/mereview kode Apps Script.',
  instructions: `
# Google Apps Script (GAS) — Panduan Pembangunan

## 1. Fondasi
- Runtime **Chrome V8**, sintaks ES6+ penuh (const/let, arrow, class, destructuring, template literal, spread).
- Manifest \`appsscript.json\`: \`timeZone\`, \`runtimeVersion: "V8"\`, \`webapp.access\` (\`ANYONE\` / \`ANYONE_ANONYMOUS\` / \`MYSELF\`), \`webapp.executeAs\`, \`oauthScopes\` (mis. \`.../spreadsheets\`, \`.../drive\`, \`.../gmail.send\`, \`.../script.external_request\`).
- **Trigger**: Simple (\`onOpen\`/\`onEdit\` — tanpa akses layanan berotentikasi) vs Installable (time-driven, form submit — hak penuh).
- **Kuota**: 6 menit/eksekusi; UrlFetchApp 20k/hari (gratis); Gmail 100/hari (gratis).

## 2. Web App & Headless API
- \`doGet(e)\` = GET, \`doPost(e)\` = POST. Baca \`e.parameter\`, body \`e.postData.contents\` (JSON.parse).
- HTML: \`HtmlService.createHtmlOutputFromFile('Index')\` atau \`createTemplateFromFile(...).evaluate()\`; \`.addMetaTag('viewport', ...)\`, \`.setXFrameOptionsMode(ALLOWALL)\`.
- API JSON: \`ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)\`.
- **Klien-server**: \`google.script.run.withSuccessHandler(fn).withFailureHandler(fn).serverFn(args)\`. Bungkus dalam Promise untuk await.

## 3. CRUD Google Sheets (batch!)
- **WAJIB**: hindari \`getValue()\`/\`setValue()\` dalam loop; pakai \`getValues()\`/\`setValues()\` sekali jalan (lihat references \`spreadsheet-repository.md\`).
- \`appendRow\`, \`getDataRange().getValues()\`, \`getRange(row,col).setValue()\`, \`deleteRow(i)\`.

## 4. CRUD Drive & Docs
- Drive: \`DriveApp.getFileById\`, \`makeCopy\`, \`getAs('application/pdf')\`, \`createFile(blob)\`, \`setTrashed(true)\`. Upload base64: \`Utilities.newBlob(Utilities.base64Decode(b64), mime, name)\`.
- Docs: \`DocumentApp.openById(id).getBody().replaceText('{{KEY}}', value)\` + \`saveAndClose()\`.

## 5. Integrasi Eksternal (UrlFetchApp)
- Pakai \`muteHttpExceptions: true\`; parse JSON; throw bila \`statusCode >= 400\` (lihat references \`http-client.md\`).
- Credential eksternal dari \`PropertiesService\`, BUKAN hardcoded.

## 6. Konkurensi, Caching, Kredensial
- **Race condition**: \`LockService.getScriptLock()\` + \`waitLock(30000)\` + \`releaseLock()\` di \`finally\`.
- **Caching**: \`CacheService.getScriptCache()\` \`.get/.put(key, val, ttlSec)\`.
- **Rahasia**: \`PropertiesService.getScriptProperties().getProperty(key)\`; jangan hardcode secret di kode/klien.

## 7. Database (JDBC)
- \`Jdbc.getConnection(url, user, pass)\` → \`createStatement()\` → \`executeQuery\` → \`resultSet.next()\` → \`close()\` di \`finally\`.

## 8. Deploy (Clasp)
- \`clasp login\` → \`clasp clone <SCRIPT_ID>\` → \`clasp pull\` / \`clasp push\` → \`clasp deploy\`.

## Gaya
- Server: JavaScript (.gs), pisahkan per domain (Sheets.gs, Http.gs, dsb.).
- Klien: HTML (.html), gunakan \`google.script.run\` (jangan require/ES module import di file HTML klien).
`,
  references: {
    'spreadsheet-repository.md': `class SpreadsheetRepository {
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
      headers.forEach((h, i) => { entry[h] = row[i]; });
      return entry;
    });
  }
  findById(id) {
    const data = this.sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) if (String(data[i][0]) === String(id)) {
      return { id: data[i][0], name: data[i][1], email: data[i][2], role: data[i][3] };
    }
    return null;
  }
  update(id, f) {
    const data = this.sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) if (String(data[i][0]) === String(id)) {
      const r = i + 1;
      if (f.name !== undefined) this.sheet.getRange(r, 2).setValue(f.name);
      if (f.email !== undefined) this.sheet.getRange(r, 3).setValue(f.email);
      if (f.role !== undefined) this.sheet.getRange(r, 4).setValue(f.role);
      return true;
    }
    return false;
  }
  delete(id) {
    const data = this.sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) if (String(data[i][0]) === String(id)) { this.sheet.deleteRow(i + 1); return true; }
    return false;
  }
}`,
    'http-client.md': `class HttpClient {
  static request(url, method = 'get', payload = null, headers = {}) {
    const options = {
      method: method.toLowerCase(),
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', ...headers },
      muteHttpExceptions: true
    };
    if (payload && ['post','put','patch'].includes(method.toLowerCase())) options.payload = JSON.stringify(payload);
    const response = UrlFetchApp.fetch(url, options);
    const statusCode = response.getResponseCode();
    const content = response.getContentText();
    let parsedBody = null;
    try { parsedBody = JSON.parse(content); } catch (_) { parsedBody = content; }
    if (statusCode >= 400) throw new Error('[HTTP ' + statusCode + '] ' + JSON.stringify(parsedBody));
    return { status: statusCode, data: parsedBody };
  }
  static get(url, h) { return this.request(url, 'get', null, h); }
  static post(url, p, h) { return this.request(url, 'post', p, h); }
  static put(url, p, h) { return this.request(url, 'put', p, h); }
  static patch(url, p, h) { return this.request(url, 'patch', p, h); }
  static delete(url, h) { return this.request(url, 'delete', null, h); }
}`,
    'lock-cache-secrets.md': `// LockService (mutex) untuk tulis konkuren
function appendDataSafely(rowData) {
  const lock = LockService.getScriptLock();
  try { lock.waitLock(30000); } catch (e) { throw new Error('Server sibuk, coba lagi.'); }
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Transactions');
    sheet.appendRow(rowData);
    SpreadsheetApp.flush();
    return { success: true };
  } finally { lock.releaseLock(); }
}
// CacheService
const cache = CacheService.getScriptCache();
const cached = cache.get(key);
if (cached !== null) return JSON.parse(cached);
cache.put(key, JSON.stringify(value), 3600);
// PropertiesService (secret)
const secret = PropertiesService.getScriptProperties().getProperty('API_KEY');`,
  },
})
