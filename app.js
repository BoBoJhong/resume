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
let currentLang = 'zh';
let isDataReady = false;
let rawResumeData = DEMO_DATA;
let latestResumeData = DEMO_DATA;
let typewriterTimer = null;
let cmdSelectedIndex = 0;
let filteredCmds = [];

const UI_I18N = {
  zh: {
    tabHome: '首頁',
    tabAbout: '關於我',
    enterAbout: '關於我',
    contact: '聯絡方式',
    backHome: '回到首頁',
    subnavExp: '經歷',
    subnavSkills: '技能',
    subnavCreds: '學歷與獲獎',
    subnavProjects: '作品',
    headingExp: '工作與實習經歷',
    headingSkills: '技能專長',
    headingCreds: '學歷與獲獎紀錄',
    headingProjects: '精選專案',
    modalTitle: '聯絡方式',
    cmdPlaceholder: '輸入指令或章節（例如：關於我、技能、英文、PDF、深色）...',
    cmdHintHtml: '提示：按 <kbd>⌘K</kbd> 或 <kbd>Ctrl+K</kbd> 開啟快捷指令面板',
    statExp: '段實習經歷',
    statSkills: '項專業技能',
    statCreds: '項學歷與榮譽',
    statProjects: '項核心專案',
    viewProject: '查看專案 →',
    updatedPrefix: '更新時間：',
    emptyContact: '目前尚未設定聯絡方式。',
    langBtnLabel: 'EN',
    langSwitchToast: '已切換為繁體中文',
    cmdHome: '回到首頁',
    cmdAbout: '查看「關於我」完整簡歷',
    cmdExp: '跳到「工作與實習經歷」',
    cmdSkills: '跳到「技能專長」',
    cmdCreds: '跳到「學歷與獲獎紀錄」',
    cmdContact: '開啟「聯絡方式」',
    cmdLang: '切換為 English 英文版',
    cmdTheme: '切換深色 / 淺色主題',
    cmdPrint: '列印 / 匯出 A4 PDF 履歷',
    cmdCopyEmail: (addr) => `複製 Email（${addr}）`,
    copiedEmail: '已複製 Email',
  },
  en: {
    tabHome: 'Home',
    tabAbout: 'About',
    enterAbout: 'About Me',
    contact: 'Contact',
    backHome: 'Back Home',
    subnavExp: 'Experience',
    subnavSkills: 'Skills',
    subnavCreds: 'Education',
    subnavProjects: 'Projects',
    headingExp: 'Internship Experience',
    headingSkills: 'Skills',
    headingCreds: 'Education & Honors',
    headingProjects: 'Core Projects',
    modalTitle: 'Contact',
    cmdPlaceholder: 'Type a command or section (e.g. About, Skills, Chinese, PDF, Theme)...',
    cmdHintHtml: 'Tip: Press <kbd>⌘K</kbd> or <kbd>Ctrl+K</kbd> for Command Palette',
    statExp: 'Internships',
    statSkills: 'Technical Skills',
    statCreds: 'Education & Honors',
    statProjects: 'Core Projects',
    viewProject: 'View Project →',
    updatedPrefix: 'Updated: ',
    emptyContact: 'No contact methods configured yet.',
    langBtnLabel: '中文',
    langSwitchToast: 'Switched to English',
    cmdHome: 'Go to Home',
    cmdAbout: 'Open Full Resume (About)',
    cmdExp: 'Jump to Internship Experience',
    cmdSkills: 'Jump to Skills',
    cmdCreds: 'Jump to Education & Honors',
    cmdContact: 'Open Contact Modal',
    cmdLang: 'Switch to 繁體中文 (Chinese)',
    cmdTheme: 'Toggle Dark / Light Theme',
    cmdPrint: 'Print / Export A4 PDF Resume',
    cmdCopyEmail: (addr) => `Copy Email (${addr})`,
    copiedEmail: 'Email copied',
  },
};

// 英文版完整履歷內容（與個人資料庫繁體中文版完全對應，保留即時頭像與聯絡方式）
const EN_RESUME_DATA = {
  profile: {
    name: 'Jhong Bo An',
    englishName: 'BoBo Jhong',
    title: 'M.S. in Information Management | DevOps · Full-Stack · AI Integration',
    location: 'Yilan County, Taiwan',
    status: 'Open to Opportunities',
    tagline:
      'M.S. student in Information Management at National Central University with hands-on experience in DevOps, full-stack development, and AI integration.',
    summary:
      'M.S. student in Information Management at National Central University researching Machine Learning and class imbalance. Experienced across DevOps at TSMC, AI full-stack development at ChainSea Information, and data analysis at ITRI ISTI Strategy Center. Skilled in building software solutions that connect data, systems, and business needs.',
    footer: 'Built with Google Sheets + Minimal Web UI',
  },
  experiences: [
    {
      company: 'TSMC (IT BSID SCPM)',
      role: 'DevOps Intern',
      period: 'Jul – Aug 2026',
      location: 'Hsinchu, Taiwan',
      highlights: [
        'Organized internal information into a knowledge graph.',
        'Integrated internal models with data-processing workflows.',
        'Built MCP services enabling AI agents to access internal data resources.',
      ],
      tags: ['DevOps', 'Knowledge Graph', 'MCP', 'AI Agents', 'Python'],
    },
    {
      company: 'ChainSea Information',
      role: 'Information Development Intern',
      period: 'Feb 2025 – Present',
      location: 'Taipei, Taiwan',
      highlights: [
        'Developed an AI customer-service training platform with Vue, Python and OpenAI API.',
        'Built an AI coach helping 300 temporary staff develop service knowledge and skills.',
        'Built Java IVR workflows; coordinated 3 developers via Redmine.',
      ],
      tags: ['Vue', 'Python', 'Java', 'OpenAI API', 'IVR', 'Redmine'],
    },
    {
      company: 'ITRI (ISTI Strategy Center)',
      role: 'Part-time Assistant',
      period: 'Aug 2025 – Present',
      location: 'Hsinchu, Taiwan',
      highlights: [
        'Used Python to scrape and analyze news on energy and decarbonization trends.',
        'Reduced manual research by approximately 4 hours per week.',
      ],
      tags: ['Python', 'Web Scraping', 'Data Analysis', 'Automation'],
    },
  ],
  skills: [
    { category: 'Programming & Databases', items: ['Python', 'Java', 'PostgreSQL', 'MySQL', 'MongoDB'], level: 'Primary' },
    { category: 'Frontend', items: ['Vue', 'React'], level: 'Production' },
    { category: 'AI & APIs', items: ['OpenAI API', 'Gemini API', 'Prompt Engineering', 'Agent Workflows', 'MCP'], level: 'Core Focus' },
    { category: 'Environments & Tools', items: ['Linux', 'Windows', 'Git', 'GitHub', 'GitLab', 'Docker', 'Redmine'], level: 'Daily Use' },
    { category: 'Analysis & Documentation', items: ['System Analysis & Design', 'PRD Writing'], level: 'Planning' },
  ],
  credentials: [
    {
      type: 'Education',
      org: 'National Central University',
      title: 'M.S., Information Management',
      period: '2025 – 2027',
      note: 'Graduate Academic Excellence Award, 1st Place (2026) · Advisor: Prof. Chih-Feng Tsai · Research: Machine Learning and class imbalance',
    },
    {
      type: 'Education',
      org: 'National Taipei University of Business',
      title: 'B.S., Information Management',
      period: '2021 – 2025',
      note: 'NTUB Xinchuan Award (top academic performance and conduct) · 1st Place, Department Senior Project Competition',
    },
    {
      type: 'Award',
      org: 'National Innovation and Entrepreneurship Competition',
      title: '3rd Place, AI Track',
      period: '2024',
      note: 'Selected Achievements',
    },
    {
      type: 'Award',
      org: 'Information Application Service Innovation Competition',
      title: 'Finalist',
      period: '2024',
      note: 'Selected Achievements',
    },
  ],
  projects: [
    {
      name: 'MediMate Smart Care System',
      meta: 'Team Leader',
      description:
        'Led a 4-member team developing a smart-care system for caregivers and older adults. Integrated React, Python, Raspberry Pi and OpenAI into an AI virtual companion.',
      tags: ['React', 'Python', 'Raspberry Pi', 'OpenAI API'],
      url: 'https://github.com/NtubImd-SeniorProject-113414',
    },
    {
      name: 'AuraTrade | AI Stock Forecasting & Sentiment Analysis',
      meta: 'Core Developer',
      description:
        'Applied document-driven software development practices. Combined financial APIs with Python, PostgreSQL and Gemini API for investment insights.',
      tags: ['Python', 'PostgreSQL', 'Gemini API', 'Financial APIs'],
      url: '',
    },
  ],
};

function getT() {
  return UI_I18N[currentLang] || UI_I18N.zh;
}

function getLocalizedResumeData(baseData) {
  if (currentLang !== 'en') return baseData;
  const baseProfile = (baseData && baseData.profile) || {};
  return {
    ok: true,
    updatedAt: baseData && baseData.updatedAt ? baseData.updatedAt : '',
    profile: {
      ...EN_RESUME_DATA.profile,
      avatarUrl: baseProfile.avatarUrl || '',
    },
    contacts: (baseData && baseData.contacts) || [],
    experiences: EN_RESUME_DATA.experiences,
    skills: EN_RESUME_DATA.skills,
    credentials: EN_RESUME_DATA.credentials,
    projects: EN_RESUME_DATA.projects,
  };
}

function applyStaticTranslations() {
  const t = getT();
  document.documentElement.lang = currentLang === 'en' ? 'en' : 'zh-Hant';
  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  setText('lang-toggle-label', t.langBtnLabel);
  setText('tab-home', t.tabHome);
  setText('tab-about', t.tabAbout);
  setText('enter-about-label', t.enterAbout);
  setText('open-contact-label', t.contact);
  setText('back-home-label', t.backHome);
  setText('subnav-experience', t.subnavExp);
  setText('subnav-skills', t.subnavSkills);
  setText('subnav-credentials', t.subnavCreds);
  setText('nav-projects', t.subnavProjects);
  setText('heading-experience', t.headingExp);
  setText('heading-skills', t.headingSkills);
  setText('heading-credentials', t.headingCreds);
  setText('heading-projects', t.headingProjects);
  setText('modal-title', t.modalTitle);

  const cmdInput = document.getElementById('cmd-input');
  if (cmdInput) cmdInput.placeholder = t.cmdPlaceholder;
  const cmdHint = document.getElementById('cmd-hint');
  if (cmdHint) cmdHint.innerHTML = t.cmdHintHtml;
}

function toggleLanguage() {
  currentLang = currentLang === 'zh' ? 'en' : 'zh';
  localStorage.setItem('resume_lang', currentLang);
  applyStaticTranslations();
  renderResume(rawResumeData);
  showToast(getT().langSwitchToast);
}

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
  const t = getT();
  const items = [
    { icon: 'home', label: t.cmdHome, hint: 'Home', run: () => navigateTo('home') },
    { icon: 'user', label: t.cmdAbout, hint: 'About', run: () => navigateTo('about') },
    { icon: 'briefcase', label: t.cmdExp, hint: 'Experience', run: () => navigateTo('about', 'experience') },
    { icon: 'layers', label: t.cmdSkills, hint: 'Skills', run: () => navigateTo('about', 'skills') },
    { icon: 'award', label: t.cmdCreds, hint: 'Education', run: () => navigateTo('about', 'credentials') },
    { icon: 'mail', label: t.cmdContact, hint: 'Connect', run: () => { document.getElementById('contact-modal').hidden = false; } },
    { icon: 'web', label: t.cmdLang, hint: currentLang === 'zh' ? 'English' : '中文', run: toggleLanguage },
    { icon: 'contrast', label: t.cmdTheme, hint: 'Theme', run: toggleTheme },
    { icon: 'printer', label: t.cmdPrint, hint: 'PDF', run: () => window.print() },
  ];

  const emailContact = (latestResumeData.contacts || []).find(
    (c) => (c.url && c.url.startsWith('mailto:')) || (c.icon && c.icon.includes('mail'))
  );
  if (emailContact) {
    const emailAddr = (emailContact.url || '').replace(/^mailto:/i, '') || emailContact.text;
    items.push({
      icon: 'copy',
      label: t.cmdCopyEmail(emailAddr),
      hint: 'Copy',
      run: () => copyTextWithToast(emailAddr, t.copiedEmail),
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
      left.className = 'cmd-item-left';
      left.append(createUiIconEl(item.icon), document.createTextNode(item.label));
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

  const urlLang = new URLSearchParams(window.location.search).get('lang');
  const savedLang = localStorage.getItem('resume_lang');
  if (urlLang === 'en' || urlLang === 'zh') {
    currentLang = urlLang;
  } else if (savedLang === 'en' || savedLang === 'zh') {
    currentLang = savedLang;
  }
  applyStaticTranslations();

  const langBtn = document.getElementById('lang-toggle');
  if (langBtn) langBtn.addEventListener('click', toggleLanguage);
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
      errorBanner.textContent = `無法讀取履歷資料（${err.message}），請稍後重試。`;
      errorBanner.hidden = false;
      renderResume(DEMO_DATA);
    }
  }
}

// ==================== 7. 畫面渲染 ====================

function renderResume(sourceData) {
  rawResumeData = sourceData;
  const data = getLocalizedResumeData(sourceData);
  latestResumeData = data;
  const t = getT();
  const p = data.profile || {};
  const displayName = p.name || p.englishName || (currentLang === 'en' ? 'Portfolio' : '個人簡歷');
  const contacts = data.contacts || [];
  const experiences = data.experiences || [];
  const skills = data.skills || [];
  const credentials = data.credentials || [];
  const projects = data.projects || [];

  document.title = p.title ? `${displayName} — ${p.title}` : `${displayName} | ${currentLang === 'en' ? 'Portfolio' : '個人簡歷'}`;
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
    setLocationPill(homeLoc, p.location);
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
    setLocationPill(locEl, p.location);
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
  document.getElementById('updated-at').textContent = data.updatedAt ? `${t.updatedPrefix}${data.updatedAt}` : '';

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
  const t = getT();

  const totalSkillCount = skills.reduce((sum, g) => sum + (Array.isArray(g.items) ? g.items.length : 0), 0);
  const stats = [];
  if (experiences.length > 0) stats.push({ num: experiences.length, suffix: '', label: t.statExp });
  if (totalSkillCount > 0) stats.push({ num: totalSkillCount, suffix: '+', label: t.statSkills });
  if (credentials.length > 0) stats.push({ num: credentials.length, suffix: '', label: t.statCreds });
  if (projects.length > 0) stats.push({ num: projects.length, suffix: '', label: t.statProjects });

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

    const iconSpan = createContactIconEl(c.icon, c.label, c.url);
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
    empty.textContent = getT().emptyContact;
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

    const icon = createContactIconEl(c.icon, c.label, c.url);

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
      a.textContent = getT().viewProject;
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

const CONTACT_SVG_ICONS = {
  github:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55 0-.27-.01-1-.02-1.96-3.2.7-3.87-1.54-3.87-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.76 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.39-5.26 5.67.42.36.79 1.07.79 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.66.79.55A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/></svg>',
  linkedin:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.48 2.48 0 1 1 0 4.96 2.48 2.48 0 0 1 0-4.96ZM3 9h3.96v12H3V9Zm7.24 0h3.8v1.64h.05c.53-1 1.82-2.06 3.75-2.06 4.01 0 4.75 2.64 4.75 6.07V21h-3.96v-5.63c0-1.34-.03-3.07-1.87-3.07-1.87 0-2.16 1.46-2.16 2.97V21h-3.96V9Z"/></svg>',
  mail:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
  line:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z"/></svg>',
  x:
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z"/></svg>',
  instagram:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>',
  phone:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
  web:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
  pin:
    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
  home:
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
  user:
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  briefcase:
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',
  layers:
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
  award:
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>',
  contrast:
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 18a6 6 0 0 0 0-12v12z"/></svg>',
  printer:
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
  copy:
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
};

function createUiIconEl(key) {
  const span = document.createElement('span');
  span.className = 'svg-icon';
  span.innerHTML = CONTACT_SVG_ICONS[key] || CONTACT_SVG_ICONS.web;
  return span;
}

function setLocationPill(el, text) {
  el.textContent = '';
  el.append(createUiIconEl('pin'), document.createTextNode(text));
}

function resolveContactIconKey(icon, label, url) {
  const combined = `${icon || ''} ${label || ''} ${url || ''}`.toLowerCase();
  if (combined.includes('github')) return 'github';
  if (combined.includes('linkedin')) return 'linkedin';
  if (combined.includes('mail') || combined.includes('@')) return 'mail';
  if (combined.includes('line') || combined.includes('message')) return 'line';
  if (combined.includes('twitter') || combined.includes('x.com') || icon === 'x') return 'x';
  if (combined.includes('instagram') || icon === 'ig') return 'instagram';
  if (combined.includes('phone') || combined.includes('tel:')) return 'phone';
  return 'web';
}

function createContactIconEl(icon, label, url) {
  const span = document.createElement('span');
  span.className = 'svg-icon';
  const key = resolveContactIconKey(icon, label, url);
  span.innerHTML = CONTACT_SVG_ICONS[key] || CONTACT_SVG_ICONS.web;
  return span;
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
