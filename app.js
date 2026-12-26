/**
 * 個人簡歷前端主程式（串接 Google Apps Script + Google Sheets）
 *
 * 請把下方 RESUME_API_URL 換成你在 Google Apps Script 部署後的 /exec 網址！
 * 留空時會自動顯示內建範例資料方便預覽版面。
 */
const RESUME_API_URL = 'https://script.google.com/macros/s/AKfycbz411oqz1YWHjsz6zAvdxrIL2yXN-QQBgIZ1CWD9JSxqP6hJz8nXm3zW3-S6Mo59gb2/exec';

const LOCAL_CACHE_KEY = 'RESUME_SITE_CACHE_V1';

const DEMO_DATA = {
  ok: true,
  updatedAt: '範例預覽',
  profile: {
    name: '鍾小明',
    englishName: 'Bobo Jhong',
    title: '資深軟體工程師 / 自動化系統開發',
    location: '台灣・台北',
    avatarUrl: '',
    status: '開放合作與新機會',
    tagline: '專注於打造高效、直覺、零摩擦的自動化工具與產品體驗。',
    summary:
      '具備多年全端開發與系統自動化經驗，擅長將複雜流程拆解為簡潔易用的產品。熱衷於結合雲端服務、API 串接與現代前端設計，協助團隊大幅提升日常運作效率。',
    footer: '由 Google Sheets 即時驅動的個人簡歷',
  },
  contacts: [
    { label: 'Email', text: 'hello@example.com', url: 'mailto:hello@example.com', icon: 'mail' },
    { label: 'GitHub', text: 'github.com/yourname', url: 'https://github.com/yourname', icon: 'github' },
    { label: 'LinkedIn', text: 'linkedin.com/in/yourname', url: 'https://linkedin.com/in/yourname', icon: 'linkedin' },
  ],
  experiences: [
    {
      company: '範例科技有限公司',
      role: '資深全端工程師',
      period: '2023.04 - 至今',
      location: '台北',
      highlights: [
        '主導核心平台重構，將頁面平均載入時間降低 45%',
        '設計自動化資料串接流程，每月為營運團隊節省 60+ 小時人工作業',
        '帶領 3 位工程師建立元件規範與自動化測試流程',
      ],
      tags: ['TypeScript', 'React', 'Node.js', 'Google Cloud'],
    },
    {
      company: '創新數位工作室',
      role: '軟體工程師',
      period: '2020.07 - 2023.03',
      location: '台北',
      highlights: [
        '開發多套客戶端 Web App 與 LINE 官方帳號整合服務',
        '規劃 API 架構與資料庫效能優化，支援高峰期同時萬人線上操作',
      ],
      tags: ['JavaScript', 'Python', 'REST API', 'LINE Messaging API'],
    },
  ],
  skills: [
    { category: '程式語言', items: ['JavaScript', 'TypeScript', 'Python', 'SQL'], level: '主力開發' },
    { category: '前端開發', items: ['HTML5', 'CSS3', 'React', 'Next.js', 'Tailwind CSS'], level: '熟悉實戰' },
    { category: '後端與自動化', items: ['Node.js', 'Google Apps Script', 'LINE Messaging API', 'REST API'], level: '核心專長' },
    { category: '雲端與工具', items: ['Git', 'GitHub Pages', 'Vercel', 'Google Workspace', 'Docker'], level: '日常使用' },
  ],
  credentials: [
    { type: '學歷', org: '國立範例大學', title: '資訊工程學系 學士', period: '2016 - 2020', note: '專題競賽優等' },
    { type: '證照', org: 'Google Cloud', title: 'Associate Cloud Engineer', period: '2024', note: '' },
    { type: '證照', org: 'ETS', title: 'TOEIC 金色證書（895 分）', period: '2023', note: '' },
  ],
  projects: [
    {
      name: 'LINE 私人媒體收藏與 OCR 系統',
      meta: '獨立開發・2026',
      description: '打造模組化 LINE Bot，整合 X 媒體高清下載、圖片與 PDF 免費 OCR、Google 試算表索引、防重複與每日健康巡檢。',
      tags: ['LINE Messaging API', 'Google Apps Script', 'Flex Message', 'Drive OCR'],
      url: '',
    },
  ],
};

// ==================== 主題切換與初始化 ====================

function initTheme() {
  const saved = localStorage.getItem('resume_theme');
  if (saved === 'light' || saved === 'dark') {
    document.documentElement.setAttribute('data-theme', saved);
  } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
    document.documentElement.setAttribute('data-theme', 'light');
  }

  document.getElementById('theme-toggle').addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('resume_theme', next);
  });

  document.getElementById('print-btn').addEventListener('click', () => {
    window.print();
  });
}

// ==================== 資料讀取（含秒開快取＋背景即時更新） ====================

async function loadResume() {
  const apiUrl = (RESUME_API_URL || '').trim();
  const demoBanner = document.getElementById('demo-banner');
  const errorBanner = document.getElementById('error-banner');

  if (!apiUrl) {
    demoBanner.hidden = false;
    renderResume(DEMO_DATA);
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const forceRefresh = params.get('refresh') === '1';

  // 先讀 localStorage 快取讓回訪者 0ms 秒開，同時背景向試算表拉最新資料
  let renderedFromCache = false;
  if (!forceRefresh) {
    try {
      const cachedRaw = localStorage.getItem(LOCAL_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && cached.ok && cached.profile) {
          renderResume(cached);
          renderedFromCache = true;
        }
      }
    } catch (_) {
      // 忽略損壞快取
    }
  }

  try {
    const requestUrl = forceRefresh
      ? `${apiUrl}${apiUrl.includes('?') ? '&' : '?'}refresh=1`
      : apiUrl;

    // 注意：不帶自訂 HTTP Header，避免觸發瀏覽器 CORS preflight (OPTIONS)
    const response = await fetch(requestUrl);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    if (!data || data.ok === false) {
      throw new Error((data && data.error) || '回傳資料格式異常');
    }

    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(data));
    errorBanner.hidden = true;
    renderResume(data);
  } catch (err) {
    console.error('[Resume Load Error]', err);
    if (!renderedFromCache) {
      errorBanner.textContent = `⚠️ 無法讀取 Google 試算表資料（${err.message}），請確認 GAS 網頁應用程式權限已設為「所有人」。`;
      errorBanner.hidden = false;
      renderResume(DEMO_DATA);
    }
  }
}

// ==================== 畫面渲染（全程 DOM textContent 防 XSS） ====================

function renderResume(data) {
  const p = data.profile || {};
  const displayName = p.name || p.englishName || '個人簡歷';

  document.title = p.title ? `${displayName} — ${p.title}` : `${displayName} | 個人簡歷`;
  document.getElementById('nav-name').textContent = displayName;
  document.getElementById('profile-name').textContent = p.name || '';
  document.getElementById('profile-en').textContent = p.englishName || '';
  document.getElementById('profile-title').textContent = p.title || '';
  document.getElementById('profile-tagline').textContent = p.tagline || '';

  // 頭像（自動支援 Google Drive 分享連結轉換、一般圖片網址、或相對路徑如 ./avatar.jpg）
  const avatarImg = document.getElementById('avatar-img');
  const avatarFallback = document.getElementById('avatar-fallback');
  const resolvedAvatar = resolveAvatarUrl(p.avatarUrl);
  if (resolvedAvatar) {
    avatarImg.onerror = () => {
      // 若 Drive thumbnail 失敗，自動嘗試 lh3 備援；再失敗則優雅退回首字頭像
      const driveId = extractGoogleDriveFileId(p.avatarUrl);
      const fallbackDriveUrl = driveId ? `https://lh3.googleusercontent.com/d/${driveId}=w800` : '';
      if (fallbackDriveUrl && avatarImg.src !== fallbackDriveUrl) {
        avatarImg.src = fallbackDriveUrl;
        return;
      }
      avatarImg.hidden = true;
      avatarFallback.hidden = false;
    };
    avatarImg.src = resolvedAvatar;
    avatarImg.hidden = false;
    avatarFallback.hidden = true;
  } else {
    avatarImg.hidden = true;
    avatarFallback.hidden = false;
    avatarFallback.textContent = (p.englishName || p.name || 'R').slice(0, 1).toUpperCase();
  }

  // 狀態與地點
  const statusEl = document.getElementById('profile-status');
  if (p.status) {
    document.getElementById('profile-status-text').textContent = p.status;
    statusEl.hidden = false;
  } else {
    statusEl.hidden = true;
  }

  const locEl = document.getElementById('profile-location');
  if (p.location) {
    locEl.textContent = `📍 ${p.location}`;
    locEl.hidden = false;
  } else {
    locEl.hidden = true;
  }

  // 自我介紹
  const summaryEl = document.getElementById('profile-summary');
  if (p.summary) {
    summaryEl.textContent = p.summary;
    summaryEl.hidden = false;
  } else {
    summaryEl.hidden = true;
  }

  // 聯絡方式
  renderContacts(data.contacts || []);
  // 工作經歷
  renderExperiences(data.experiences || []);
  // 技能專長
  renderSkills(data.skills || []);
  // 學歷與證照
  renderCredentials(data.credentials || []);
  // 專案作品（選填）
  renderProjects(data.projects || []);

  // 頁尾
  document.getElementById('footer-text').textContent = p.footer || `© ${new Date().getFullYear()} ${displayName}`;
  document.getElementById('updated-at').textContent = data.updatedAt ? `更新時間：${data.updatedAt}` : '';

  document.getElementById('loading-skeleton').hidden = true;
  document.getElementById('resume-content').hidden = false;
}

function renderContacts(contacts) {
  const container = document.getElementById('contact-list');
  container.textContent = '';

  contacts.forEach((c) => {
    const validHref = isSafeUrl(c.url, ['https:', 'http:', 'mailto:', 'tel:']);
    const el = document.createElement(validHref ? 'a' : 'span');
    el.className = 'contact-btn';
    if (validHref) {
      el.href = c.url;
      if (c.url.startsWith('http')) {
        el.target = '_blank';
        el.rel = 'noopener noreferrer';
      }
    }

    const iconSpan = document.createElement('span');
    iconSpan.textContent = getContactEmoji(c.icon);
    const textSpan = document.createElement('span');
    textSpan.textContent = c.text || c.label;

    el.append(iconSpan, textSpan);
    container.appendChild(el);
  });
}

function renderExperiences(experiences) {
  const section = document.getElementById('experience');
  const list = document.getElementById('experience-list');
  list.textContent = '';

  if (experiences.length === 0) {
    section.hidden = true;
    return;
  }
  section.hidden = false;

  experiences.forEach((exp) => {
    const card = document.createElement('article');
    card.className = 'card exp-card';

    const head = document.createElement('div');
    head.className = 'exp-head';

    const left = document.createElement('div');
    const role = document.createElement('h3');
    role.className = 'exp-role';
    role.textContent = exp.role || exp.company;

    const company = document.createElement('div');
    company.className = 'exp-company';
    company.textContent = [exp.company, exp.location].filter(Boolean).join(' · ');

    left.append(role, company);
    head.appendChild(left);

    if (exp.period) {
      const period = document.createElement('span');
      period.className = 'exp-period';
      period.textContent = exp.period;
      head.appendChild(period);
    }

    card.appendChild(head);

    if (Array.isArray(exp.highlights) && exp.highlights.length > 0) {
      const ul = document.createElement('ul');
      ul.className = 'exp-bullets';
      exp.highlights.forEach((line) => {
        const li = document.createElement('li');
        li.textContent = line;
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }

    if (Array.isArray(exp.tags) && exp.tags.length > 0) {
      card.appendChild(buildTagRow(exp.tags));
    }

    list.appendChild(card);
  });
}

function renderSkills(skills) {
  const section = document.getElementById('skills');
  const grid = document.getElementById('skills-grid');
  grid.textContent = '';

  if (skills.length === 0) {
    section.hidden = true;
    return;
  }
  section.hidden = false;

  skills.forEach((group) => {
    const card = document.createElement('article');
    card.className = 'card skill-card';

    const titleRow = document.createElement('div');
    titleRow.className = 'card-title-row';

    const h3 = document.createElement('h3');
    h3.textContent = group.category;
    titleRow.appendChild(h3);

    if (group.level) {
      const badge = document.createElement('span');
      badge.className = 'badge-subtle';
      badge.textContent = group.level;
      titleRow.appendChild(badge);
    }

    card.appendChild(titleRow);
    card.appendChild(buildTagRow(group.items || []));
    grid.appendChild(card);
  });
}

function renderCredentials(credentials) {
  const section = document.getElementById('credentials');
  const grid = document.getElementById('credentials-grid');
  grid.textContent = '';

  if (credentials.length === 0) {
    section.hidden = true;
    return;
  }
  section.hidden = false;

  credentials.forEach((item) => {
    const card = document.createElement('article');
    card.className = 'card cred-card';

    const top = document.createElement('div');
    top.className = 'card-title-row';

    const badge = document.createElement('span');
    badge.className = 'badge-subtle';
    badge.textContent = item.type || '學歷';
    top.appendChild(badge);

    if (item.period) {
      const period = document.createElement('span');
      period.className = 'exp-period';
      period.textContent = item.period;
      top.appendChild(period);
    }

    const org = document.createElement('p');
    org.className = 'cred-org';
    org.textContent = item.org;

    const title = document.createElement('p');
    title.className = 'cred-title';
    title.textContent = item.title;

    card.append(top, org, title);

    if (item.note) {
      const note = document.createElement('p');
      note.className = 'cred-note';
      note.textContent = item.note;
      card.appendChild(note);
    }

    grid.appendChild(card);
  });
}

function renderProjects(projects) {
  const section = document.getElementById('projects');
  const navItem = document.getElementById('nav-projects');
  const grid = document.getElementById('projects-grid');
  grid.textContent = '';

  if (!Array.isArray(projects) || projects.length === 0) {
    section.hidden = true;
    navItem.hidden = true;
    return;
  }
  section.hidden = false;
  navItem.hidden = false;

  projects.forEach((proj) => {
    const card = document.createElement('article');
    card.className = 'card project-card';

    const titleRow = document.createElement('div');
    titleRow.className = 'card-title-row';

    const h3 = document.createElement('h3');
    h3.textContent = proj.name;
    titleRow.appendChild(h3);

    if (proj.meta) {
      const badge = document.createElement('span');
      badge.className = 'badge-subtle';
      badge.textContent = proj.meta;
      titleRow.appendChild(badge);
    }

    card.appendChild(titleRow);

    if (proj.description) {
      const desc = document.createElement('p');
      desc.className = 'project-desc';
      desc.textContent = proj.description;
      card.appendChild(desc);
    }

    if (Array.isArray(proj.tags) && proj.tags.length > 0) {
      card.appendChild(buildTagRow(proj.tags));
    }

    if (isSafeUrl(proj.url, ['https:', 'http:'])) {
      const a = document.createElement('a');
      a.className = 'project-link';
      a.href = proj.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = '查看專案 →';
      card.appendChild(a);
    }

    grid.appendChild(card);
  });
}

function buildTagRow(tags) {
  const row = document.createElement('div');
  row.className = 'tag-row';
  tags.forEach((t) => {
    const span = document.createElement('span');
    span.className = 'tag';
    span.textContent = t;
    row.appendChild(span);
  });
  return row;
}

function getContactEmoji(icon) {
  const map = {
    mail: '✉️',
    email: '✉️',
    github: '💻',
    linkedin: '💼',
    line: '💬',
    message: '💬',
    phone: '📞',
    web: '🌐',
    website: '🌐',
  };
  return map[icon] || '🔗';
}

function extractGoogleDriveFileId(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  const byPath = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (byPath) return byPath[1];
  const byQuery = trimmed.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*[?&]?id=([a-zA-Z0-9_-]+)/);
  if (byQuery) return byQuery[1];
  return '';
}

function resolveAvatarUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  // 允許相對路徑（例如直接把 avatar.jpg 放進 GitHub 專案並填 ./avatar.jpg）
  if (/^\.?\/[^/].*/.test(trimmed)) {
    return trimmed;
  }

  const driveId = extractGoogleDriveFileId(trimmed);
  if (driveId) {
    return `https://drive.google.com/thumbnail?id=${driveId}&sz=w800`;
  }

  return isSafeUrl(trimmed, ['https:', 'http:']) ? trimmed : '';
}

function isSafeUrl(url, allowedProtocols) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return allowedProtocols.includes(parsed.protocol);
  } catch (_) {
    return false;
  }
}

initTheme();
loadResume();
