/**
 * 個人簡歷前端主程式（互動粒子星空 ＋ 3D 卡片 ＋ 打字機 ＋ 技能跑馬燈 ＋ Cmd+K 指令面板）
 * 資料完全由 Google Sheets + Google Apps Script 即時驅動
 */
const RESUME_API_URL = 'https://script.google.com/macros/s/AKfycbz411oqz1YWHjsz6zAvdxrIL2yXN-QQBgIZ1CWD9JSxqP6hJz8nXm3zW3-S6Mo59gb2/exec';

const LOCAL_CACHE_KEY = 'RESUME_SITE_CACHE_V1';
const ABOUT_ANCHORS = new Set(['about', 'experience', 'skills', 'credentials', 'projects']);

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
      highlights: ['主導核心平台重構，降低頁面載入時間 45%', '設計自動化資料串接流程，每月省下 60+ 小時'],
      tags: ['TypeScript', 'React', 'Node.js', 'Google Cloud'],
    },
  ],
  skills: [
    { category: '程式語言', items: ['JavaScript', 'TypeScript', 'Python', 'SQL'], level: '主力開發' },
    { category: '後端與自動化', items: ['Node.js', 'Google Apps Script', 'LINE Messaging API'], level: '核心專長' },
  ],
  credentials: [
    { type: '學歷', org: '國立範例大學', title: '資訊工程學系 學士', period: '2016 - 2020', note: '專題競賽優等' },
  ],
  projects: [],
};

let currentView = 'home';
let isDataReady = false;
let latestResumeData = DEMO_DATA;
let typewriterTimer = null;
let cmdSelectedIndex = 0;
let filteredCmds = [];

// ==================== 1. 互動粒子神經網格背景（Canvas 60fps） ====================

function initParticleCanvas() {
  const canvas = document.getElementById('particle-canvas');
  if (!canvas || !canvas.getContext) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let particles = [];
  const mouse = { x: -9999, y: -9999 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = width < 680 ? 28 : Math.min(68, Math.floor((width * height) / 22000));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.42,
      vy: (Math.random() - 0.5) * 0.42,
      r: Math.random() * 1.8 + 0.9,
    }));
  }

  window.addEventListener('resize', resize);
  document.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  document.addEventListener('mouseleave', () => {
    mouse.x = -9999;
    mouse.y = -9999;
  });

  resize();

  function frame() {
    ctx.clearRect(0, 0, width, height);
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const dotColor = isLight ? 'rgba(2, 132, 199, 0.35)' : 'rgba(56, 189, 248, 0.55)';
    const lineRgb = isLight ? '15, 23, 42' : '56, 189, 248';
    const mouseRgb = isLight ? '5, 150, 105' : '16, 185, 129';
    const maxDist = width < 680 ? 110 : 145;
    const mouseDist = 180;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > width) p.vx *= -1;
      if (p.y < 0 || p.y > height) p.vy *= -1;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = dotColor;
      ctx.fill();

      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j];
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        const dist = Math.hypot(dx, dy);
        if (dist < maxDist) {
          const alpha = (1 - dist / maxDist) * (isLight ? 0.14 : 0.22);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = `rgba(${lineRgb}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }

      const mdx = p.x - mouse.x;
      const mdy = p.y - mouse.y;
      const mDist = Math.hypot(mdx, mdy);
      if (mDist < mouseDist) {
        const alpha = (1 - mDist / mouseDist) * (isLight ? 0.3 : 0.45);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(mouse.x, mouse.y);
        ctx.strokeStyle = `rgba(${mouseRgb}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

// ==================== 2. 3D 卡片微傾斜 + 磁力按鈕 + 聚光燈 ====================

function initInteractiveEffects() {
  if (!window.matchMedia || !window.matchMedia('(pointer: fine)').matches) return;

  const cursorGlow = document.getElementById('cursor-glow');
  let glowVisible = false;
  let activeTiltEl = null;

  document.addEventListener('mousemove', (e) => {
    if (!glowVisible) {
      cursorGlow.style.opacity = '1';
      glowVisible = true;
    }
    cursorGlow.style.left = `${e.clientX}px`;
    cursorGlow.style.top = `${e.clientY}px`;

    // 聚光燈卡片座標
    const spotCard = e.target.closest && e.target.closest('.spotlight-card');
    if (spotCard) {
      const r = spotCard.getBoundingClientRect();
      spotCard.style.setProperty('--mx', `${e.clientX - r.left}px`);
      spotCard.style.setProperty('--my', `${e.clientY - r.top}px`);
    }

    // 3D 微傾斜效果
    const tiltEl = e.target.closest && e.target.closest('.tilt-card');
    if (activeTiltEl && activeTiltEl !== tiltEl) {
      activeTiltEl.style.transform = '';
      activeTiltEl = null;
    }
    if (tiltEl) {
      activeTiltEl = tiltEl;
      const r = tiltEl.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      const strength = tiltEl.classList.contains('home-avatar-ring') ? 14 : 4.5;
      tiltEl.style.transform = `perspective(900px) rotateX(${(-py * strength).toFixed(2)}deg) rotateY(${(px * strength).toFixed(2)}deg)`;
    }
  });

  // 磁力吸附按鈕
  document.querySelectorAll('.magnetic-btn').forEach((btn) => {
    btn.addEventListener('mousemove', (e) => {
      const r = btn.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) * 0.18;
      const y = (e.clientY - (r.top + r.height / 2)) * 0.22;
      btn.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.transform = '';
    });
  });
}

// ==================== 3. 打字機輪播 + 數字跳動動畫 ====================

function startRoleTypewriter(phrases) {
  const el = document.getElementById('home-role-text');
  if (!el) return;
  if (typewriterTimer) {
    clearTimeout(typewriterTimer);
    typewriterTimer = null;
  }

  const list = phrases.filter(Boolean);
  if (list.length === 0) {
    el.textContent = '';
    return;
  }
  if (list.length === 1) {
    el.textContent = list[0];
    return;
  }

  let phraseIdx = 0;
  let charIdx = 0;
  let deleting = false;

  function tick() {
    const current = list[phraseIdx];
    if (!deleting) {
      charIdx++;
      el.textContent = current.slice(0, charIdx);
      if (charIdx >= current.length) {
        deleting = true;
        typewriterTimer = setTimeout(tick, 2200);
        return;
      }
      typewriterTimer = setTimeout(tick, 75);
    } else {
      charIdx--;
      el.textContent = current.slice(0, charIdx);
      if (charIdx <= 0) {
        deleting = false;
        phraseIdx = (phraseIdx + 1) % list.length;
        typewriterTimer = setTimeout(tick, 320);
        return;
      }
      typewriterTimer = setTimeout(tick, 38);
    }
  }

  tick();
}

function animateCountUp(el, targetNum, suffix) {
  const duration = 700;
  const start = performance.now();
  function step(now) {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const val = Math.max(1, Math.round(targetNum * eased));
    el.textContent = `${val}${suffix}`;
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

// ==================== 4. Cmd+K 快捷指令面板 ====================

function getCommandItems() {
  const items = [
    { label: '🏠 回到首頁', hint: 'Home', run: () => navigateTo('home') },
    { label: '👤 查看「關於我」完整簡歷', hint: 'About', run: () => navigateTo('about') },
    { label: '💼 跳到「工作經歷」', hint: 'Experience', run: () => navigateTo('about', 'experience') },
    { label: '⚡ 跳到「技能專長」', hint: 'Skills', run: () => navigateTo('about', 'skills') },
    { label: '🎓 跳到「學歷與證照」', hint: 'Education', run: () => navigateTo('about', 'credentials') },
    { label: '📞 開啟「聯絡方式」', hint: 'Connect', run: () => { document.getElementById('contact-modal').hidden = false; } },
    { label: '🌗 切換深色 / 淺色主題', hint: 'Theme', run: toggleTheme },
    { label: '📄 列印 / 匯出 A4 PDF 履歷', hint: 'PDF', run: () => window.print() },
  ];

  const emailContact = (latestResumeData.contacts || []).find(
    (c) => (c.url && c.url.startsWith('mailto:')) || (c.icon && c.icon.includes('mail'))
  );
  if (emailContact) {
    const emailAddr = (emailContact.url || '').replace(/^mailto:/i, '') || emailContact.text;
    items.push({
      label: `📋 複製 Email（${emailAddr}）`,
      hint: 'Copy',
      run: () => copyTextWithToast(emailAddr, '✅ 已複製 Email！'),
    });
  }

  return items;
}

function initCommandPalette() {
  const modal = document.getElementById('cmd-modal');
  const input = document.getElementById('cmd-input');
  const listEl = document.getElementById('cmd-list');

  function renderList(query) {
    const q = (query || '').trim().toLowerCase();
    filteredCmds = getCommandItems().filter(
      (item) => !q || item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q)
    );
    cmdSelectedIndex = 0;
    listEl.textContent = '';

    filteredCmds.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cmd-item${idx === 0 ? ' is-selected' : ''}`;

      const left = document.createElement('span');
      left.textContent = item.label;
      const right = document.createElement('span');
      right.className = 'cmd-item-hint';
      right.textContent = item.hint;

      btn.append(left, right);
      btn.addEventListener('click', () => {
        closeCmd();
        item.run();
      });
      listEl.appendChild(btn);
    });
  }

  function openCmd() {
    modal.hidden = false;
    input.value = '';
    renderList('');
    setTimeout(() => input.focus(), 20);
  }

  function closeCmd() {
    modal.hidden = true;
  }

  document.getElementById('cmd-btn').addEventListener('click', openCmd);
  document.getElementById('close-cmd-btn').addEventListener('click', closeCmd);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeCmd();
  });

  input.addEventListener('input', () => renderList(input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredCmds.length === 0) return;
      cmdSelectedIndex = (cmdSelectedIndex + 1) % filteredCmds.length;
      updateCmdSelection();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredCmds.length === 0) return;
      cmdSelectedIndex = (cmdSelectedIndex - 1 + filteredCmds.length) % filteredCmds.length;
      updateCmdSelection();
    } else if (e.key === 'Enter' && filteredCmds[cmdSelectedIndex]) {
      e.preventDefault();
      const chosen = filteredCmds[cmdSelectedIndex];
      closeCmd();
      chosen.run();
    }
  });

  function updateCmdSelection() {
    listEl.querySelectorAll('.cmd-item').forEach((el, idx) => {
      el.classList.toggle('is-selected', idx === cmdSelectedIndex);
    });
  }

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (modal.hidden) openCmd();
      else closeCmd();
    } else if (e.key === 'Escape' && !modal.hidden) {
      closeCmd();
    }
  });
}

function copyTextWithToast(text, message) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast(message)).catch(() => showToast(text));
  } else {
    showToast(text);
  }
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.hidden = true;
  }, 2200);
}

// ==================== 5. 主題、路由與初始化 ====================

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('resume_theme', next);
}

function initUI() {
  const saved = localStorage.getItem('resume_theme');
  if (saved === 'light' || saved === 'dark') {
    document.documentElement.setAttribute('data-theme', saved);
  } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
    document.documentElement.setAttribute('data-theme', 'light');
  }

  document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
  document.getElementById('print-btn').addEventListener('click', () => window.print());

  document.getElementById('tab-home').addEventListener('click', () => navigateTo('home'));
  document.getElementById('tab-about').addEventListener('click', () => navigateTo('about'));
  document.getElementById('enter-about-btn').addEventListener('click', () => navigateTo('about'));
  document.getElementById('back-home-btn').addEventListener('click', () => navigateTo('home'));
  document.getElementById('nav-brand').addEventListener('click', (e) => {
    e.preventDefault();
    navigateTo('home');
  });

  const contactModal = document.getElementById('contact-modal');
  document.getElementById('open-contact-btn').addEventListener('click', () => { contactModal.hidden = false; });
  document.getElementById('close-modal-btn').addEventListener('click', () => { contactModal.hidden = true; });
  contactModal.addEventListener('click', (e) => {
    if (e.target === contactModal) contactModal.hidden = true;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !contactModal.hidden) contactModal.hidden = true;
  });

  window.addEventListener('hashchange', syncViewFromHash);

  initParticleCanvas();
  initInteractiveEffects();
  initCommandPalette();
}

function navigateTo(view, sectionId) {
  const targetHash = sectionId ? `#${sectionId}` : view === 'about' ? '#about' : '#home';
  if (window.location.hash !== targetHash) {
    window.location.hash = targetHash;
  } else {
    applyView(view, sectionId);
  }
}

function syncViewFromHash() {
  const hash = (window.location.hash || '').replace(/^#/, '');
  if (ABOUT_ANCHORS.has(hash)) {
    applyView('about', hash === 'about' ? '' : hash);
  } else {
    applyView('home', '');
  }
}

function applyView(view, sectionId) {
  currentView = view;
  document.getElementById('tab-home').classList.toggle('is-active', view === 'home');
  document.getElementById('tab-about').classList.toggle('is-active', view === 'about');

  if (!isDataReady) return;

  const homeEl = document.getElementById('home-view');
  const aboutEl = document.getElementById('about-view');

  if (view === 'about') {
    homeEl.hidden = true;
    aboutEl.hidden = false;
    triggerReveals();
    if (sectionId) {
      const target = document.getElementById(sectionId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    aboutEl.hidden = true;
    homeEl.hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function triggerReveals() {
  const els = document.querySelectorAll('#about-view .reveal');
  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08 }
  );

  els.forEach((el) => {
    if (!el.classList.contains('is-visible')) observer.observe(el);
  });
}

// ==================== 6. 資料讀取 ====================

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

    const response = await fetch(requestUrl);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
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

// ==================== 7. 畫面渲染 ====================

function renderResume(data) {
  latestResumeData = data;
  const p = data.profile || {};
  const displayName = p.name || p.englishName || '個人簡歷';
  const contacts = data.contacts || [];
  const experiences = data.experiences || [];
  const skills = data.skills || [];
  const credentials = data.credentials || [];
  const projects = data.projects || [];

  document.title = p.title ? `${displayName} — ${p.title}` : `${displayName} | 個人簡歷`;
  document.getElementById('nav-name').textContent = displayName;

  // 1. 首頁
  document.getElementById('home-en-label').textContent = p.englishName ? `HELLO, I'M ${p.englishName}` : 'WELCOME TO MY SPACE';
  document.getElementById('home-name').textContent = displayName;
  document.getElementById('home-tagline').textContent = p.tagline || p.summary || '';

  // 打字機輪播職稱（依「/」或「・」拆成多段輪播，只有一段則平穩顯示）
  const roleParts = String(p.title || '')
    .split(/[/｜|]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const typingPhrases = roleParts.length > 1 ? [p.title, ...roleParts] : [p.title || ''];
  startRoleTypewriter(typingPhrases);

  bindAvatar(document.getElementById('home-avatar-img'), document.getElementById('home-avatar-fallback'), p);

  const homeStatus = document.getElementById('home-status');
  if (p.status) {
    document.getElementById('home-status-text').textContent = p.status;
    homeStatus.hidden = false;
  } else {
    homeStatus.hidden = true;
  }

  const homeLoc = document.getElementById('home-location');
  if (p.location) {
    homeLoc.textContent = `📍 ${p.location}`;
    homeLoc.hidden = false;
  } else {
    homeLoc.hidden = true;
  }

  renderHomeStats(experiences, skills, credentials, projects);
  renderSkillMarquee(skills);
  renderContactsInto(document.getElementById('home-socials'), contacts);
  renderModalContacts(contacts);

  // 2. 關於我
  document.getElementById('profile-name').textContent = p.name || '';
  document.getElementById('profile-en').textContent = p.englishName || '';
  document.getElementById('profile-title').textContent = p.title || '';
  document.getElementById('profile-tagline').textContent = p.tagline || '';

  bindAvatar(document.getElementById('avatar-img'), document.getElementById('avatar-fallback'), p);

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

  const summaryEl = document.getElementById('profile-summary');
  if (p.summary) {
    summaryEl.textContent = p.summary;
    summaryEl.hidden = false;
  } else {
    summaryEl.hidden = true;
  }

  renderContactsInto(document.getElementById('contact-list'), contacts);
  renderExperiences(experiences);
  renderSkills(skills);
  renderCredentials(credentials);
  renderProjects(projects);

  document.getElementById('footer-text').textContent = p.footer || `© ${new Date().getFullYear()} ${displayName}`;
  document.getElementById('updated-at').textContent = data.updatedAt ? `更新時間：${data.updatedAt}` : '';

  document.getElementById('loading-skeleton').hidden = true;
  isDataReady = true;
  syncViewFromHash();
}

function bindAvatar(imgEl, fallbackEl, profile) {
  const initial = (profile.englishName || profile.name || 'B').slice(0, 1).toUpperCase();
  fallbackEl.textContent = initial;

  const resolvedAvatar = resolveAvatarUrl(profile.avatarUrl);
  if (resolvedAvatar) {
    imgEl.onerror = () => {
      const driveId = extractGoogleDriveFileId(profile.avatarUrl);
      const fallbackDriveUrl = driveId ? `https://lh3.googleusercontent.com/d/${driveId}=w800` : '';
      if (fallbackDriveUrl && imgEl.src !== fallbackDriveUrl) {
        imgEl.src = fallbackDriveUrl;
        return;
      }
      imgEl.hidden = true;
      fallbackEl.hidden = false;
    };
    imgEl.src = resolvedAvatar;
    imgEl.hidden = false;
    fallbackEl.hidden = true;
  } else {
    imgEl.hidden = true;
    fallbackEl.hidden = false;
  }
}

function renderHomeStats(experiences, skills, credentials, projects) {
  const container = document.getElementById('home-stats');
  container.textContent = '';

  const totalSkillCount = skills.reduce((sum, g) => sum + (Array.isArray(g.items) ? g.items.length : 0), 0);
  const stats = [];
  if (experiences.length > 0) stats.push({ num: experiences.length, suffix: '', label: '段工作經歷' });
  if (totalSkillCount > 0) stats.push({ num: totalSkillCount, suffix: '+', label: '項專業技能' });
  if (credentials.length > 0) stats.push({ num: credentials.length, suffix: '', label: '項學歷與證照' });
  if (projects.length > 0) stats.push({ num: projects.length, suffix: '', label: '項精選專案' });

  stats.forEach((s) => {
    const chip = document.createElement('div');
    chip.className = 'stat-chip';

    const num = document.createElement('span');
    num.className = 'stat-num';
    animateCountUp(num, s.num, s.suffix);

    const label = document.createElement('span');
    label.className = 'stat-label';
    label.textContent = s.label;

    chip.append(num, label);
    container.appendChild(chip);
  });
}

function renderSkillMarquee(skills) {
  const wrap = document.getElementById('home-marquee-wrap');
  const track = document.getElementById('home-marquee-track');
  track.textContent = '';

  const flat = [];
  skills.forEach((g) => {
    (g.items || []).forEach((item) => {
      if (item && !flat.includes(item)) flat.push(item);
    });
  });

  if (flat.length < 3) {
    wrap.hidden = true;
    return;
  }

  // 複製兩份串接達成無縫無限滾動
  const doubled = flat.concat(flat);
  doubled.forEach((name) => {
    const pill = document.createElement('span');
    pill.className = 'marquee-pill';
    pill.textContent = name;
    track.appendChild(pill);
  });
  wrap.hidden = false;
}

function renderContactsInto(container, contacts) {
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

function renderModalContacts(contacts) {
  const container = document.getElementById('modal-contacts');
  container.textContent = '';

  if (contacts.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'cred-note';
    empty.textContent = '目前尚未設定聯絡方式。';
    container.appendChild(empty);
    return;
  }

  contacts.forEach((c) => {
    const validHref = isSafeUrl(c.url, ['https:', 'http:', 'mailto:', 'tel:']);
    const item = document.createElement(validHref ? 'a' : 'div');
    item.className = 'modal-contact-item';
    if (validHref) {
      item.href = c.url;
      if (c.url.startsWith('http')) {
        item.target = '_blank';
        item.rel = 'noopener noreferrer';
      }
    }

    const left = document.createElement('div');
    left.className = 'modal-contact-left';

    const icon = document.createElement('span');
    icon.textContent = getContactEmoji(c.icon);

    const textBox = document.createElement('div');
    const label = document.createElement('div');
    label.className = 'modal-contact-label';
    label.textContent = c.label || c.text;

    const sub = document.createElement('div');
    sub.className = 'modal-contact-sub';
    sub.textContent = c.text || c.url;

    textBox.append(label, sub);
    left.append(icon, textBox);

    const arrow = document.createElement('span');
    arrow.textContent = validHref ? '↗' : '';

    item.append(left, arrow);
    container.appendChild(item);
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
    card.className = 'card spotlight-card tilt-card exp-card';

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
    card.className = 'card spotlight-card tilt-card skill-card';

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
    card.className = 'card spotlight-card tilt-card cred-card';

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
    card.className = 'card spotlight-card tilt-card project-card';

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

initUI();
loadResume();
