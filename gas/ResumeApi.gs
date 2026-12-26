/**
 * ResumeApi.gs — 個人簡歷網頁的 Google Sheets 後台 API（Google Apps Script）
 *
 * 使用方式：
 * 1. 開啟一份新的 Google 試算表（https://sheets.new）
 * 2. 點上方選單「擴充功能 -> Apps Script」，將本檔案完整貼上並存檔
 * 3. 上方函式下拉選單選「initResumeTemplate」-> 按「▶ 執行」（會自動幫你建好所有分頁與範例資料！）
 * 4. 點右上角「部署 -> 新增部署作業 -> 網頁應用程式」：
 *    - 執行身分：我
 *    - 誰可以存取：所有人
 * 5. 複製產生的 /exec 網址，貼到前端 app.js 第 1 行的 RESUME_API_URL 即可！
 */

// 若你是「從試算表裡開 Apps Script（綁定型）」，這裡留空即可自動抓目前這份試算表；
// 若是獨立 GAS 專案，才需要填入試算表 ID。
const RESUME_SPREADSHEET_ID = '';

// 快取秒數（加快網頁讀取速度；在網址加 ?refresh=1 可強制即時重讀試算表）
const RESUME_CACHE_SECONDS = 60;

/**
 * 網頁前端讀取簡歷 JSON 的入口
 */
function doGet(e) {
  try {
    const forceRefresh = e && e.parameter && e.parameter.refresh === '1';
    const cache = CacheService.getScriptCache();
    const cacheKey = 'RESUME_JSON_V1';

    if (!forceRefresh) {
      const cached = cache.get(cacheKey);
      if (cached) {
        return jsonResponse_(cached);
      }
    }

    const data = buildResumePayload_();
    const jsonStr = JSON.stringify(data);

    // CacheService 單筆上限 100KB
    if (jsonStr.length < 95000) {
      cache.put(cacheKey, jsonStr, RESUME_CACHE_SECONDS);
    }

    return jsonResponse_(jsonStr);
  } catch (err) {
    return jsonResponse_(
      JSON.stringify({
        ok: false,
        error: err && err.message ? err.message : String(err),
      })
    );
  }
}

function jsonResponse_(jsonStr) {
  return ContentService.createTextOutput(jsonStr).setMimeType(ContentService.MimeType.JSON);
}

function getResumeSpreadsheet_() {
  if (RESUME_SPREADSHEET_ID && RESUME_SPREADSHEET_ID.trim()) {
    return SpreadsheetApp.openById(RESUME_SPREADSHEET_ID.trim());
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw new Error('找不到綁定的 Google 試算表，請從試算表的「擴充功能 -> Apps Script」開啟，或填入 RESUME_SPREADSHEET_ID。');
  }
  return active;
}

/**
 * 讀取試算表所有分頁並轉為結構化 JSON
 */
function buildResumePayload_() {
  const ss = getResumeSpreadsheet_();

  const profile = readKeyValueTab_(ss, '基本資料');
  const contacts = readTableTab_(ss, '聯絡方式')
    .filter((r) => isRowVisible_(r['顯示']))
    .map((r) => ({
      label: r['名稱'] || '',
      text: r['顯示文字'] || r['名稱'] || '',
      url: r['連結'] || '',
      icon: (r['圖示'] || 'link').toLowerCase(),
    }))
    .filter((c) => c.label || c.text);

  const experiences = readTableTab_(ss, '工作經歷')
    .filter((r) => isRowVisible_(r['顯示']))
    .map((r) => ({
      company: r['公司名稱'] || '',
      role: r['職稱'] || '',
      period: r['起訖時間'] || '',
      location: r['地點'] || '',
      highlights: splitLines_(r['重點成就（每行一點）']),
      tags: splitComma_(r['使用標籤（逗號分隔）']),
    }))
    .filter((x) => x.company || x.role);

  const skills = readTableTab_(ss, '技能專長')
    .filter((r) => isRowVisible_(r['顯示']))
    .map((r) => ({
      category: r['分類'] || '',
      items: splitComma_(r['技能清單（逗號分隔）']),
      level: r['熟練度說明'] || '',
    }))
    .filter((s) => s.category && s.items.length > 0);

  const credentials = readTableTab_(ss, '學歷與證照')
    .filter((r) => isRowVisible_(r['顯示']))
    .map((r) => ({
      type: r['類型'] || '學歷',
      org: r['學校或機構'] || '',
      title: r['科系或名稱'] || '',
      period: r['時間'] || '',
      note: r['備註'] || '',
    }))
    .filter((c) => c.org || c.title);

  const projects = readTableTab_(ss, '專案作品（選填）')
    .filter((r) => isRowVisible_(r['顯示']))
    .map((r) => ({
      name: r['專案名稱'] || '',
      meta: r['角色或時間'] || '',
      description: r['簡介'] || '',
      tags: splitComma_(r['技術標籤（逗號分隔）']),
      url: r['連結'] || '',
    }))
    .filter((p) => p.name);

  return {
    ok: true,
    updatedAt: Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm'),
    profile: {
      name: profile['姓名'] || '',
      englishName: profile['英文名'] || '',
      title: profile['職稱'] || '',
      location: profile['所在地'] || '',
      avatarUrl: profile['頭像網址'] || '',
      tagline: profile['一句話標語'] || '',
      summary: profile['自我介紹'] || '',
      status: profile['目前狀態'] || '',
      footer: profile['頁尾文字'] || '',
    },
    contacts: contacts,
    experiences: experiences,
    skills: skills,
    credentials: credentials,
    projects: projects,
  };
}

function readKeyValueTab_(ss, tabName) {
  const sheet = ss.getSheetByName(tabName);
  if (!sheet || sheet.getLastRow() < 2) return {};
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getDisplayValues();
  const map = {};
  values.forEach((row) => {
    const key = String(row[0] || '').trim();
    if (key) {
      map[key] = String(row[1] || '').trim();
    }
  });
  return map;
}

function readTableTab_(ss, tabName) {
  const sheet = ss.getSheetByName(tabName);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const lastCol = sheet.getLastColumn();
  if (lastCol < 1) return [];

  const values = sheet.getRange(1, 1, sheet.getLastRow(), lastCol).getDisplayValues();
  const headers = values[0].map((h) => String(h || '').trim());
  const rows = [];

  for (let i = 1; i < values.length; i++) {
    const obj = {};
    let hasAnyValue = false;
    for (let c = 0; c < headers.length; c++) {
      if (!headers[c]) continue;
      const val = String(values[i][c] || '').trim();
      obj[headers[c]] = val;
      if (val) hasAnyValue = true;
    }
    if (hasAnyValue) {
      rows.push(obj);
    }
  }
  return rows;
}

function isRowVisible_(val) {
  if (val === undefined || val === null || val === '') return true;
  const s = String(val).trim().toLowerCase();
  return s !== 'false' && s !== '0' && s !== 'no' && s !== '否' && s !== '隱藏';
}

function splitComma_(text) {
  return String(text || '')
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitLines_(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((s) => s.replace(/^[-•・*]\s*/, '').trim())
    .filter(Boolean);
}

// ==================== 一鍵建立簡歷試算表範本 ====================

/**
 * 【第一次必跑】在上方選單選「initResumeTemplate」按執行
 * 會自動建立 6 個分頁、標題列配色與可修改的範例資料（已存在的分頁不會被覆蓋）
 */
function initResumeTemplate() {
  const ss = getResumeSpreadsheet_();

  const specs = [
    {
      name: '基本資料',
      headers: ['欄位', '內容'],
      rows: [
        ['姓名', '鍾小明'],
        ['英文名', 'Bobo Jhong'],
        ['職稱', '資深軟體工程師 / 自動化系統開發'],
        ['所在地', '台灣・台北'],
        ['頭像網址', ''],
        ['目前狀態', '開放合作與新機會'],
        ['一句話標語', '專注於打造高效、直覺、零摩擦的自動化工具與產品體驗。'],
        [
          '自我介紹',
          '具備多年全端開發與系統自動化經驗，擅長將複雜流程拆解為簡潔易用的產品。熱衷於結合雲端服務、API 串接與現代前端設計，協助團隊大幅提升日常運作效率。',
        ],
        ['頁尾文字', 'Built with Google Sheets + Minimal Web UI'],
      ],
      widths: [160, 560],
    },
    {
      name: '聯絡方式',
      headers: ['名稱', '顯示文字', '連結', '圖示', '顯示'],
      rows: [
        ['Email', 'hello@example.com', 'mailto:hello@example.com', 'mail', 'TRUE'],
        ['GitHub', 'github.com/yourname', 'https://github.com/yourname', 'github', 'TRUE'],
        ['LinkedIn', 'linkedin.com/in/yourname', 'https://linkedin.com/in/yourname', 'linkedin', 'TRUE'],
        ['LINE', '加我 LINE 聊聊', 'https://line.me/ti/p/~yourid', 'message', 'TRUE'],
      ],
      widths: [110, 220, 300, 100, 70],
    },
    {
      name: '工作經歷',
      headers: ['公司名稱', '職稱', '起訖時間', '地點', '重點成就（每行一點）', '使用標籤（逗號分隔）', '顯示'],
      rows: [
        [
          '範例科技有限公司',
          '資深全端工程師',
          '2023.04 - 至今',
          '台北',
          '主導核心平台重構，將頁面平均載入時間降低 45%\n設計自動化資料串接流程，每月為營運團隊節省 60+ 小時人工作業\n帶領 3 位工程師建立元件規範與自動化測試流程',
          'TypeScript, React, Node.js, Google Cloud',
          'TRUE',
        ],
        [
          '創新數位工作室',
          '軟體工程師',
          '2020.07 - 2023.03',
          '台北',
          '開發多套客戶端 Web App 與 LINE 官方帳號整合服務\n規劃 API 架構與資料庫效能優化，支援高峰期同時萬人線上操作',
          'JavaScript, Python, REST API, LINE Messaging API',
          'TRUE',
        ],
      ],
      widths: [160, 150, 140, 80, 380, 240, 70],
    },
    {
      name: '技能專長',
      headers: ['分類', '技能清單（逗號分隔）', '熟練度說明', '顯示'],
      rows: [
        ['程式語言', 'JavaScript, TypeScript, Python, SQL', '主力開發', 'TRUE'],
        ['前端開發', 'HTML5, CSS3, React, Next.js, Tailwind CSS', '熟悉實戰', 'TRUE'],
        ['後端與自動化', 'Node.js, Google Apps Script, LINE Messaging API, REST API', '核心專長', 'TRUE'],
        ['雲端與工具', 'Git, GitHub Pages, Vercel, Google Workspace, Docker', '日常使用', 'TRUE'],
      ],
      widths: [140, 340, 120, 70],
    },
    {
      name: '學歷與證照',
      headers: ['類型', '學校或機構', '科系或名稱', '時間', '備註', '顯示'],
      rows: [
        ['學歷', '國立範例大學', '資訊工程學系 學士', '2016 - 2020', '專題競賽優等', 'TRUE'],
        ['證照', 'Google Cloud', 'Associate Cloud Engineer', '2024', '', 'TRUE'],
        ['證照', 'ETS', 'TOEIC 金色證書（895 分）', '2023', '', 'TRUE'],
      ],
      widths: [80, 180, 220, 110, 200, 70],
    },
    {
      name: '專案作品（選填）',
      headers: ['專案名稱', '角色或時間', '簡介', '技術標籤（逗號分隔）', '連結', '顯示'],
      rows: [
        [
          'LINE 私人媒體收藏與 OCR 系統',
          '獨立開發・2026',
          '打造模組化 LINE Bot，整合 X 媒體高清下載、圖片與 PDF 免費 OCR、Google 試算表索引、防重複與每日健康巡檢。',
          'LINE Messaging API, Google Apps Script, Flex Message, Drive OCR',
          '',
          'TRUE',
        ],
      ],
      widths: [200, 130, 340, 240, 200, 70],
    },
  ];

  specs.forEach((spec) => {
    let sheet = ss.getSheetByName(spec.name);
    if (sheet) {
      console.log(`⏭️ 分頁「${spec.name}」已存在，略過建立以免覆蓋你的資料。`);
      return;
    }

    sheet = ss.insertSheet(spec.name);
    sheet.getRange(1, 1, 1, spec.headers.length).setValues([spec.headers]);
    sheet
      .getRange(1, 1, 1, spec.headers.length)
      .setBackground('#0F172A')
      .setFontColor('#FFFFFF')
      .setFontWeight('bold');
    sheet.setFrozenRows(1);

    if (spec.rows.length > 0) {
      sheet.getRange(2, 1, spec.rows.length, spec.headers.length).setValues(spec.rows);
      sheet.getRange(2, 1, spec.rows.length, spec.headers.length).setWrap(true).setVerticalAlignment('top');
    }

    spec.widths.forEach((w, idx) => sheet.setColumnWidth(idx + 1, w));
    console.log(`✅ 已建立分頁「${spec.name}」`);
  });

  // 清除空白預設「工作表1」（若裡面沒有資料）
  const defaultSheet = ss.getSheetByName('工作表1') || ss.getSheetByName('Sheet1');
  if (defaultSheet && defaultSheet.getLastRow() === 0 && ss.getSheets().length > 1) {
    ss.deleteSheet(defaultSheet);
  }

  console.log('🎉 簡歷試算表範本建立完成！現在可以直接修改裡面的內容，並部署網頁應用程式取得 API 網址。');
}

/**
 * 測試目前試算表輸出結果（可在 GAS 執行看 JSON 預覽）
 */
function testResumeApi() {
  const payload = buildResumePayload_();
  console.log(JSON.stringify(payload, null, 2));
}
