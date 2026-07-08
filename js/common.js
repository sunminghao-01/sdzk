/* ============================================
   山东省公办专科志愿参考网站 - 公共函数
   ============================================ */

// --- 学校数据加载（内联变量 + fetch双模式，确保本地分享可用） ---
let _schoolsData = null;

function loadSchools() {
  if (_schoolsData) return Promise.resolve(_schoolsData);
  // 方式1：内联JS变量（本地file://打开，无需服务器）
  if (typeof SCHOOLS_DATA !== 'undefined' && SCHOOLS_DATA.length > 0) {
    _schoolsData = SCHOOLS_DATA;
    return Promise.resolve(_schoolsData);
  }
  // 方式2：fetch加载（有服务器时）
  return fetch('../data/schools.json')
    .then(resp => {
      if (!resp.ok) throw new Error('数据加载失败');
      return resp.json();
    })
    .then(data => {
      _schoolsData = data;
      return _schoolsData;
    })
    .catch(err => {
      console.error('加载学校数据失败:', err);
      return [];
    });
}

// --- 收藏功能 (localStorage) ---
const FAV_KEY = 'sdzk_favorites';

function getFavorites() {
  try {
    return JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
  } catch { return []; }
}

function saveFavorites(ids) {
  localStorage.setItem(FAV_KEY, JSON.stringify(ids));
}

function addFavorite(schoolId) {
  const favs = getFavorites();
  if (!favs.includes(schoolId)) {
    favs.push(schoolId);
    saveFavorites(favs);
  }
}

function removeFavorite(schoolId) {
  const favs = getFavorites().filter(id => id !== schoolId);
  saveFavorites(favs);
}

function toggleFavorite(schoolId) {
  if (isFavorite(schoolId)) {
    removeFavorite(schoolId);
    return false;
  } else {
    addFavorite(schoolId);
    return true;
  }
}

function isFavorite(schoolId) {
  return getFavorites().includes(schoolId);
}

// --- 对比功能 (localStorage) ---
const COMPARE_KEY = 'sdzk_compare';

function getCompareList() {
  try {
    return JSON.parse(localStorage.getItem(COMPARE_KEY) || '[]');
  } catch { return []; }
}

function saveCompareList(ids) {
  localStorage.setItem(COMPARE_KEY, JSON.stringify(ids));
}

function addToCompare(schoolId) {
  const list = getCompareList();
  if (list.length >= 4) return false;
  if (!list.includes(schoolId)) {
    list.push(schoolId);
    saveCompareList(list);
  }
  return true;
}

function removeFromCompare(schoolId) {
  const list = getCompareList().filter(id => id !== schoolId);
  saveCompareList(list);
}

function clearCompare() {
  saveCompareList([]);
}

function isInCompare(schoolId) {
  return getCompareList().includes(schoolId);
}

// --- URL 参数 ---
function getUrlParam(name) {
  const params = new URLSearchParams(window.location.search);
  return params.get(name);
}

// --- Toast 提示 ---
function showToast(msg, duration = 2000) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), duration + 300);
}

// --- 收藏按钮 HTML ---
function favIcon(schoolId) {
  const active = isFavorite(schoolId);
  return `<button class="fav-btn ${active ? 'active' : ''}" onclick="handleFavClick(event, '${schoolId}')" title="${active ? '取消收藏' : '添加收藏'}">
    <svg viewBox="0 0 24 24" fill="${active ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
    </svg>
  </button>`;
}

function handleFavClick(event, schoolId) {
  event.stopPropagation();
  event.preventDefault();
  const isNowFav = toggleFavorite(schoolId);
  const btn = event.currentTarget;
  btn.classList.toggle('active', isNowFav);
  const svg = btn.querySelector('svg');
  if (isNowFav) {
    svg.setAttribute('fill', 'currentColor');
    btn.setAttribute('title', '取消收藏');
    showToast('已添加到收藏');
  } else {
    svg.setAttribute('fill', 'none');
    btn.setAttribute('title', '添加收藏');
    showToast('已取消收藏');
  }
  // 如果当前在收藏页，刷新列表
  if (window.location.pathname.includes('favorites.html')) {
    if (typeof renderFavorites === 'function') renderFavorites();
  }
}

// --- 对比按钮 ---
function handleCompareClick(event, schoolId) {
  event.stopPropagation();
  event.preventDefault();
  if (isInCompare(schoolId)) {
    showToast('该学校已在对比列表中');
    return;
  }
  const added = addToCompare(schoolId);
  if (added) {
    showToast('已添加到对比列表');
  } else {
    showToast('对比列表已满（最多4所），请先移除');
  }
}

// --- 获取学校最新年份分数线汇总 ---
function getSchoolScoreSummary(school) {
  let minScore = Infinity;
  let maxScore = -Infinity;
  let hasScores = false;
  if (school.majors) {
    school.majors.forEach(m => {
      if (m.scores) {
        Object.values(m.scores).forEach(s => {
          if (s && s.minScore !== undefined) {
            minScore = Math.min(minScore, s.minScore);
            maxScore = Math.max(maxScore, s.minScore);
            hasScores = true;
          }
        });
      }
    });
  }
  return hasScores ? { min: minScore, max: maxScore } : null;
}

// --- 校园主题色生成（基于学校名hash） ---
const campusGradients = [
  'linear-gradient(135deg, #4A90D9, #2C6BB0)',
  'linear-gradient(135deg, #5B8C5A, #3D6B3C)',
  'linear-gradient(135deg, #E8845C, #D06840)',
  'linear-gradient(135deg, #7B5EA7, #5A3E85)',
  'linear-gradient(135deg, #3D9E8B, #267A68)',
  'linear-gradient(135deg, #D4788F, #B85A70)',
  'linear-gradient(135deg, #5A9EBA, #3E7D96)',
  'linear-gradient(135deg, #C4905A, #A07040)',
];
function campusColor(schoolId) {
  let hash = 0;
  for (let i = 0; i < schoolId.length; i++) {
    hash = schoolId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return campusGradients[Math.abs(hash) % campusGradients.length];
}
function campusBannerHtml(school) {
  return `<div class="campus-banner" style="background:${campusColor(school.id)};">
    <div class="banner-text">${school.name.charAt(0)}</div>
  </div>`;
}
function coloredAvatarHtml(school) {
  return `<div class="school-avatar-colored" style="background:${campusColor(school.id)};color:#fff;">${school.name.charAt(0)}</div>`;
}

// --- 格式化数字 ---
function fmtNum(n) {
  if (n === undefined || n === null) return '-';
  return Number(n).toLocaleString('zh-CN');
}

// --- 获取所有城市列表 ---
function getAllCities(schools) {
  return [...new Set(schools.map(s => s.city))].sort();
}

// --- 获取所有专业类别 ---
function getAllCategories(schools) {
  const cats = new Set();
  schools.forEach(s => {
    if (s.majors) {
      s.majors.forEach(m => {
        if (m.category) cats.add(m.category);
      });
    }
  });
  return [...cats].sort();
}

// --- 获取所有标签 ---
function getAllTags(schools) {
  const tags = new Set();
  schools.forEach(s => {
    if (s.tags) s.tags.forEach(t => tags.add(t));
  });
  return [...tags];
}

// --- 渲染导航栏 ---
function renderHeader(activePage) {
  const pages = [
    { name: '首页', href: 'index.html', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
    { name: '院校列表', href: 'school-list.html', icon: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10' },
    { name: '智能匹配', href: 'match.html', icon: 'M13 10V3L4 14h7v7l9-11h-7z' },
    { name: '院校对比', href: 'compare.html', icon: 'M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7' },
    { name: '我的收藏', href: 'favorites.html', icon: 'M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z' },
  ];

  const header = document.querySelector('.header');
  if (!header) return;

  // 判断当前页面
  const currentFile = window.location.pathname.split('/').pop() || 'index.html';

  const navLinks = pages.map(p => {
    const isActive = currentFile === p.href || (currentFile === '' && p.href === 'index.html');
    return `<a href="${p.href}" class="${isActive ? 'active' : ''}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="${p.icon}"/>
      </svg>
      ${p.name}
    </a>`;
  }).join('');

  header.innerHTML = `
    <div class="header-inner">
      <a href="index.html" class="header-logo">
        <svg class="logo-icon" viewBox="0 0 32 32" fill="none">
          <rect width="32" height="32" rx="8" fill="#4A90D9"/>
          <path d="M8 22V10l8 6-8 6zM14 22V10l4 3.5" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        山东专科志愿
      </a>
      <button class="menu-toggle" onclick="toggleMenu()" aria-label="菜单">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M4 6h16M4 12h16M4 18h16"/>
        </svg>
      </button>
      <nav class="header-nav" id="headerNav">
        ${navLinks}
      </nav>
    </div>
  `;
}

// 移动端菜单切换
function toggleMenu() {
  document.getElementById('headerNav').classList.toggle('open');
}

// --- 渲染页脚 ---
function renderFooter() {
  const footer = document.querySelector('.footer');
  if (!footer) return;
  footer.innerHTML = `
    <div class="container">
      <p>山东省公办专科院校高考志愿参考平台</p>
      <p class="mt-8" style="font-size:0.78rem;color:var(--text-lighter)">数据仅供参考，请以各院校官网及山东省教育招生考试院公布为准</p>
    </div>
  `;
}

// --- 初始化公共部分 ---
document.addEventListener('DOMContentLoaded', () => {
  renderHeader();
  renderFooter();
});
