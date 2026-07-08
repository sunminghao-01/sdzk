/* ============================================
   智能匹配页逻辑 v2 — 修复冲/稳/保分类
   ============================================ */

document.addEventListener('DOMContentLoaded', async () => {
  const schools = await loadSchools();
  const cities = getAllCities(schools);
  document.getElementById('matchCity').innerHTML = '<option value="">全部城市</option>' +
    cities.map(c => `<option value="${c}">${c}</option>`).join('');
  const cats = getAllCategories(schools);
  document.getElementById('matchCategory').innerHTML = '<option value="">全部类别</option>' +
    cats.map(c => `<option value="${c}">${c}</option>`).join('');
});

async function doMatch() {
  const score = parseInt(document.getElementById('matchScore').value);
  const rank = parseInt(document.getElementById('matchRank').value);
  const city = document.getElementById('matchCity').value;
  const category = document.getElementById('matchCategory').value;

  if (isNaN(score) && isNaN(rank)) {
    showToast('请至少输入分数或位次'); return;
  }

  const allSchools = await loadSchools();
  let items = [];
  allSchools.forEach(school => {
    if (city && school.city !== city) return;
    if (!school.majors) return;
    school.majors.forEach(major => {
      if (category && major.category !== category) return;
      if (!major.scores || Object.keys(major.scores).length === 0) return;
      const years = Object.keys(major.scores).sort().reverse();
      const scoreInfo = major.scores[years[0]];
      if (!scoreInfo || scoreInfo.minScore === undefined) return;
      items.push({ school, major, scoreInfo, year: years[0] });
    });
  });

  if (items.length === 0) {
    document.getElementById('matchResult').innerHTML =
      '<div class="empty-state"><h3>没有可匹配的数据</h3><p>请调整筛选条件试试</p></div>';
    return;
  }

  const chong = [], wen = [], bao = [];

  // 如果同时输入了位次，优先用位次匹配
  if (!isNaN(rank) && rank > 0) {
    items.forEach(item => {
      const cat = classifyByRank(rank, item.scoreInfo.minRank);
      if (cat === 'chong') chong.push(item);
      else if (cat === 'wen') wen.push(item);
      else if (cat === 'bao') bao.push(item);
    });
  } else if (!isNaN(score) && score > 0) {
    items.forEach(item => {
      const cat = classifyByScore(score, item.scoreInfo.minScore);
      if (cat === 'chong') chong.push(item);
      else if (cat === 'wen') wen.push(item);
      else if (cat === 'bao') bao.push(item);
    });
  }

  // 排序：冲刺从近到远（位次差从小到大），稳妥按匹配度，保底从高到低
  if (!isNaN(rank)) {
    chong.sort((a,b) => (a.scoreInfo.minRank - rank) - (b.scoreInfo.minRank - rank));
    wen.sort((a,b) => Math.abs(a.scoreInfo.minRank - rank) - Math.abs(b.scoreInfo.minRank - rank));
    bao.sort((a,b) => (b.scoreInfo.minRank - a.scoreInfo.minRank));
  } else {
    chong.sort((a,b) => (a.scoreInfo.minScore - score) - (b.scoreInfo.minScore - score));
    wen.sort((a,b) => Math.abs(a.scoreInfo.minScore - score) - Math.abs(b.scoreInfo.minScore - score));
    bao.sort((a,b) => b.scoreInfo.minScore - a.scoreInfo.minScore);
  }

  renderMatchResult(chong, wen, bao, !isNaN(rank) ? {type:'rank',val:rank} : {type:'score',val:score});
}

/**
 * 位次匹配算法（修复版）
 * 在高考中，位次数字越小越好（排名越靠前）
 *
 * 保底：用户位次明显优于专业最低位次（用户排名更靠前 ≥8%）— 录取把握大
 * 稳妥：用户位次与专业最低位次接近（±8%以内）— 录取概率高
 * 冲刺：用户位次略低于专业最低位次（差距在8%~20%）— 可以博一下
 * 超出20%：差距太大，不展示
 */
function classifyByRank(userRank, majorMinRank) {
  if (!majorMinRank || majorMinRank <= 0) return null;

  const ratio = userRank / majorMinRank; // <1 表示用户更好

  if (ratio <= 0.88) return 'bao';        // 用户好12%以上 → 保底
  if (ratio > 0.88 && ratio <= 1.12) return 'wen';  // ±12%以内 → 稳妥
  if (ratio > 1.12 && ratio <= 1.25) return 'chong'; // 差12-25% → 冲刺
  return null; // 差25%以上不显示
}

/**
 * 分数匹配算法（修复版）
 * 仅在没有位次数据时使用
 */
function classifyByScore(userScore, majorMinScore) {
  if (!majorMinScore || majorMinScore <= 0) return null;

  const diff = userScore - majorMinScore;

  if (diff >= 18) return 'bao';           // 高出18分以上 → 保底
  if (diff > -15 && diff < 18) return 'wen';  // -15~+18分 → 稳妥
  if (diff >= -30 && diff <= -15) return 'chong'; // 低15-30分 → 冲刺
  return null;
}

function renderMatchResult(chong, wen, bao, userInfo) {
  const container = document.getElementById('matchResult');

  const renderCol = (items, label, cls) => {
    if (items.length === 0) {
      return `<div class="match-col">
        <div class="match-col-header ${cls}">${label}（0个）</div>
        <div class="match-col-body"><div class="match-empty">暂无匹配 — 尝试放宽筛选条件</div></div>
      </div>`;
    }
    const itemsHtml = items.slice(0, 20).map(item => `
      <div class="match-item" onclick="location.href='school-detail.html?id=${item.school.id}'">
        <div class="match-school">${item.school.name}</div>
        <div class="match-major">📚 ${item.major.name}（${item.major.category}）${item.major.isFeatured ? ' ⭐特色' : ''}</div>
        <div class="match-score">📊 ${item.year}年：最低 <span>${item.scoreInfo.minScore}分</span> / 位次 <span>${fmtNum(item.scoreInfo.minRank)}</span></div>
        <div style="font-size:0.78rem;color:var(--text-lighter);">💰 ${item.major.tuition} 元/年 ｜ 📝 2026招${item.major.admissionPlans?.['2026'] || '-'}人</div>
      </div>
    `).join('');
    return `<div class="match-col">
      <div class="match-col-header ${cls}">${label}（${items.length}个）</div>
      <div class="match-col-body">${itemsHtml}</div>
    </div>`;
  };

  const totalCount = chong.length + wen.length + bao.length;
  const label = userInfo.type === 'rank'
    ? `位次 ${fmtNum(userInfo.val)}`
    : `分数 ${userInfo.val} 分`;

  container.innerHTML = `
    <div class="section-title">🎯 匹配结果 — 基于${label}，共找到 <strong style="color:var(--primary);">${totalCount}</strong> 个专业方向</div>
    <div class="match-columns">
      ${renderCol(chong, '🔴 冲刺', 'chong')}
      ${renderCol(wen, '🟡 稳妥', 'wen')}
      ${renderCol(bao, '🟢 保底', 'bao')}
    </div>
    <div style="margin-top:16px;padding:12px 16px;background:var(--primary-light);border-radius:var(--radius);font-size:0.85rem;">
      <strong>💡 匹配规则：</strong>
      保底 = 你的位次比专业最低位次好8%以上（录取把握大）<br>
      稳妥 = 位次差距在±8%以内（录取概率高）<br>
      冲刺 = 位次差距在8%-20%（可以博一下）<br>
      <span style="color:var(--text-lighter);">数据基于最近年份录取情况，仅供参考</span>
    </div>
  `;
}

function resetMatch() {
  document.getElementById('matchScore').value = '';
  document.getElementById('matchRank').value = '';
  document.getElementById('matchCity').value = '';
  document.getElementById('matchCategory').value = '';
  document.getElementById('matchResult').innerHTML = '';
}