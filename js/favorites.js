/* ============================================
   我的收藏页逻辑
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
  renderFavorites();
});

async function renderFavorites() {
  const favIds = getFavorites();
  const container = document.getElementById('favoritesContent');

  // 按钮显示/隐藏
  document.getElementById('btnAddAllToCompare').style.display = favIds.length > 0 ? '' : 'none';
  document.getElementById('btnClearFavs').style.display = favIds.length > 0 ? '' : 'none';

  if (favIds.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width:72px;height:72px;color:var(--text-lighter);margin-bottom:16px;">
          <path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
        </svg>
        <h3>还没有收藏</h3>
        <p>浏览院校时点击星标即可收藏喜欢的学校</p>
        <a href="school-list.html" class="btn btn-primary mt-16">去浏览院校</a>
      </div>`;
    return;
  }

  const allSchools = await loadSchools();
  const favSchools = favIds.map(id => allSchools.find(s => s.id === id)).filter(Boolean);

  container.innerHTML = favSchools.map(s => {
    const summary = getSchoolScoreSummary(s);
    const scoreHtml = summary
      ? `<span style="color:var(--text-light);">📊 参考分数线：<strong style="color:var(--primary-dark);">${summary.min}-${summary.max}</strong> 分</span>`
      : '';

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
      <div class="card school-card card-clickable" style="margin-bottom:12px;" onclick="location.href='school-detail.html?id=${s.id}'">
        <div class="school-avatar">${s.name.charAt(0)}</div>
        <div class="school-info">
          <div class="school-name">${s.name}</div>
          <div class="school-meta">📍 ${s.city} ｜ 📚 ${majorCount} 个专业 ｜ ${s.type}</div>
          <div class="school-tags mt-8">${tagsHtml}</div>
          <div class="mt-8">${scoreHtml}</div>
        </div>
        <div class="card-right">
          ${favIcon(s.id)}
          <button class="btn btn-outline btn-sm" onclick="handleCompareClick(event, '${s.id}')">➕ 对比</button>
        </div>
      </div>`;
  }).join('');

  // 收藏按钮事件由 common.js 的 handleFavClick 处理（通过内联 onclick）
  // handleFavClick 内部会自动判断是否在收藏页并调用 renderFavorites 刷新
}

async function addAllToCompare() {
  const favIds = getFavorites();
  const currentCompare = getCompareList();
  let added = 0;
  for (const id of favIds) {
    if (currentCompare.length + added >= 4) break;
    if (!currentCompare.includes(id)) {
      addToCompare(id);
      added++;
    }
  }
  showToast(`已将 ${added} 所学校加入对比`);
}

async function clearAllFavorites() {
  saveFavorites([]);
  showToast('已清空全部收藏');
  renderFavorites();
}
