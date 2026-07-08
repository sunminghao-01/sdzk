/* ============================================
   院校列表页逻辑
   ============================================ */

let allSchools = [];
let currentFilters = { cities: [], tags: [], categories: [], scoreMin: null, scoreMax: null, search: '' };
let currentSort = 'default';

// --- 初始化 ---
document.addEventListener('DOMContentLoaded', async () => {
  allSchools = await loadSchools();
  if (allSchools.length === 0) {
    document.getElementById('schoolList').innerHTML = '<div class="empty-state"><h3>数据加载失败</h3><p>请检查数据文件是否存在</p></div>';
    return;
  }
  initFilters();
  // 读取 URL 搜索参数
  const searchParam = getUrlParam('search');
  if (searchParam) {
    document.getElementById('searchInput').value = searchParam;
    currentFilters.search = searchParam;
  }
  applyFilters();

  // 排序按钮事件
  document.querySelectorAll('.sort-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentSort = btn.dataset.sort;
      renderSchools();
    });
  });

  // 搜索实时过滤
  document.getElementById('searchInput').addEventListener('input', function() {
    currentFilters.search = this.value.trim();
    applyFilters();
  });
});

// --- 初始化筛选标签 ---
function initFilters() {
  // 城市
  const cities = getAllCities(allSchools);
  document.getElementById('cityFilters').innerHTML = cities.map(c =>
    `<span class="filter-tag" data-type="city" data-value="${c}" onclick="toggleFilterTag(this)">${c}</span>`
  ).join('');

  // 等级标签
  const tags = getAllTags(allSchools);
  document.getElementById('tagFilters').innerHTML = tags.map(t =>
    `<span class="filter-tag" data-type="tag" data-value="${t}" onclick="toggleFilterTag(this)">${t}</span>`
  ).join('');

  // 专业类别
  const cats = getAllCategories(allSchools);
  document.getElementById('categoryFilters').innerHTML = cats.map(c =>
    `<span class="filter-tag" data-type="category" data-value="${c}" onclick="toggleFilterTag(this)">${c}</span>`
  ).join('');
}

// --- 切换筛选标签 ---
function toggleFilterTag(el) {
  el.classList.toggle('active');
}

// --- 收集当前选中的筛选条件 ---
function collectFilters() {
  const cities = [...document.querySelectorAll('#cityFilters .filter-tag.active')].map(e => e.dataset.value);
  const tags = [...document.querySelectorAll('#tagFilters .filter-tag.active')].map(e => e.dataset.value);
  const cats = [...document.querySelectorAll('#categoryFilters .filter-tag.active')].map(e => e.dataset.value);
  const smin = document.getElementById('scoreMin').value;
  const smax = document.getElementById('scoreMax').value;
  currentFilters = {
    cities,
    tags,
    categories: cats,
    scoreMin: smin ? parseInt(smin) : null,
    scoreMax: smax ? parseInt(smax) : null,
    search: document.getElementById('searchInput').value.trim()
  };
}

// --- 应用筛选 ---
function applyFilters() {
  collectFilters();
  renderSchools();
}

// --- 重置筛选 ---
function resetFilters() {
  document.querySelectorAll('.filter-tag.active').forEach(e => e.classList.remove('active'));
  document.getElementById('scoreMin').value = '';
  document.getElementById('scoreMax').value = '';
  document.getElementById('searchInput').value = '';
  currentFilters = { cities: [], tags: [], categories: [], scoreMin: null, scoreMax: null, search: '' };
  renderSchools();
}

// --- 移动端筛选面板 ---
function toggleFilter() {
  document.getElementById('filterPanel').classList.toggle('open');
  const btn = document.getElementById('filterToggle');
  btn.textContent = document.getElementById('filterPanel').classList.contains('open') ? '🔼 收起筛选' : '🔽 筛选条件';
}

// --- 筛选学校 ---
function filterSchools() {
  let filtered = [...allSchools];

  const f = currentFilters;

  // 搜索
  if (f.search) {
    const q = f.search.toLowerCase();
    filtered = filtered.filter(s => s.name.toLowerCase().includes(q));
  }

  // 城市
  if (f.cities.length > 0) {
    filtered = filtered.filter(s => f.cities.includes(s.city));
  }

  // 等级标签（学校至少包含一个选中标签）
  if (f.tags.length > 0) {
    filtered = filtered.filter(s => s.tags && s.tags.some(t => f.tags.includes(t)));
  }

  // 专业类别（学校至少有一个专业属于选中类别）
  if (f.categories.length > 0) {
    filtered = filtered.filter(s =>
      s.majors && s.majors.some(m => f.categories.includes(m.category))
    );
  }

  // 分数线区间（基于2025年各专业最低分中的最低分与最高分）
  if (f.scoreMin !== null || f.scoreMax !== null) {
    filtered = filtered.filter(s => {
      const summary = getSchoolScoreSummary2025(s);
      if (!summary) return f.scoreMin === null && f.scoreMax === null;
      if (f.scoreMin !== null && summary.max < f.scoreMin) return false;
      if (f.scoreMax !== null && summary.min > f.scoreMax) return false;
      return true;
    });
  }

  return filtered;
}

// --- 获取学校2025年分数线汇总 ---
function getSchoolScoreSummary2025(school) {
  let minScore = Infinity;
  let maxScore = -Infinity;
  let hasScores = false;
  if (school.majors) {
    school.majors.forEach(m => {
      if (m.scores && m.scores['2025']) {
        const s = m.scores['2025'];
        if (s.minScore !== undefined) {
          minScore = Math.min(minScore, s.minScore);
          maxScore = Math.max(maxScore, s.minScore);
          hasScores = true;
        }
      }
    });
  }
  return hasScores ? { min: minScore, max: maxScore } : null;
}

// --- 排序学校 ---
function sortSchools(schools) {
  const sorted = [...schools];
  switch (currentSort) {
    case 'score-desc':
      sorted.sort((a, b) => {
        const sa = getSchoolScoreSummary2025(a);
        const sb = getSchoolScoreSummary2025(b);
        if (!sa && !sb) return 0;
        if (!sa) return 1;
        if (!sb) return -1;
        return sb.min - sa.min;
      });
      break;
    case 'score-asc':
      sorted.sort((a, b) => {
        const sa = getSchoolScoreSummary2025(a);
        const sb = getSchoolScoreSummary2025(b);
        if (!sa && !sb) return 0;
        if (!sa) return 1;
        if (!sb) return -1;
        return sa.min - sb.min;
      });
      break;
    case 'city':
      sorted.sort((a, b) => a.city.localeCompare(b.city, 'zh'));
      break;
    default:
      // 默认：按等级优先（标签数量）+ 分数线
      sorted.sort((a, b) => {
        const ta = (a.tags || []).length;
        const tb = (b.tags || []).length;
        if (ta !== tb) return tb - ta;
        const sa = getSchoolScoreSummary2025(a);
        const sb = getSchoolScoreSummary2025(b);
        if (!sa && !sb) return 0;
        if (!sa) return 1;
        if (!sb) return -1;
        return sb.min - sa.min;
      });
      break;
  }
  return sorted;
}

// --- 渲染学校列表 ---
function renderSchools() {
  const filtered = filterSchools();
  const sorted = sortSchools(filtered);
  const container = document.getElementById('schoolList');

  document.getElementById('resultCount').innerHTML = `共 <strong>${filtered.length}</strong> 所院校`;

  if (sorted.length === 0) {
    container.innerHTML = '<div class="empty-state"><h3>没有匹配的院校</h3><p>请调整筛选条件试试</p></div>';
    return;
  }

  container.innerHTML = sorted.map(s => {
    const summary = getSchoolScoreSummary2025(s);
    const scoreHtml = summary
      ? `<span class="school-score">2025年参考分：<strong>${summary.min}-${summary.max}</strong> 分</span>`
      : '<span class="school-score" style="color:var(--text-lighter)">暂无分数线数据</span>';

    const tagsHtml = (s.tags || []).map(t => {
      let cls = 'tag-gray';
      if (t.includes('双高')) cls = 'tag-orange';
      else if (t.includes('国家示范')) cls = 'tag-red';
      else if (t.includes('省级示范')) cls = 'tag-blue';
      else if (t.includes('优质校')) cls = 'tag-green';
      return `<span class="tag ${cls}">${t}</span>`;
    }).join('');

    const majorCount = s.majors ? s.majors.length : 0;

    return `
      <div class="card school-card card-clickable" onclick="location.href='school-detail.html?id=${s.id}'">
        <div class="school-avatar">${s.name.charAt(0)}</div>
        <div class="school-info">
          <div class="school-name">${s.name}</div>
          <div class="school-meta">📍 ${s.city} ｜ 📚 ${majorCount} 个专业 ｜ ${s.type}</div>
          <div class="school-tags mt-8">${tagsHtml}</div>
          <div class="mt-8">${scoreHtml}</div>
        </div>
        <div class="card-right">
          ${favIcon(s.id)}
          <button class="btn btn-outline btn-sm" style="margin-top:4px;" onclick="handleCompareClick(event, '${s.id}')">➕ 对比</button>
        </div>
      </div>`;
  }).join('');
}
