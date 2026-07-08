/* ============================================
   智能匹配页逻辑
   ============================================ */

document.addEventListener('DOMContentLoaded', async () => {
  const schools = await loadSchools();

  // 填充城市下拉
  const cities = getAllCities(schools);
  document.getElementById('matchCity').innerHTML = '<option value="">全部城市</option>' +
    cities.map(c => `<option value="${c}">${c}</option>`).join('');

  // 填充专业类别下拉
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
    showToast('请至少输入分数或位次');
    return;
  }

  const allSchools = await loadSchools();

  // 收集所有 (school, major, scoreInfo) 组合
  let items = [];
  allSchools.forEach(school => {
    if (city && school.city !== city) return;
    if (!school.majors) return;
    school.majors.forEach(major => {
      if (category && major.category !== category) return;
      if (!major.scores || Object.keys(major.scores).length === 0) return;
      // 取最新年份数据
      const years = Object.keys(major.scores).sort().reverse();
      const latestYear = years[0];
      const scoreInfo = major.scores[latestYear];
      items.push({ school, major, scoreInfo, year: latestYear });
    });
  });

  if (items.length === 0) {
    document.getElementById('matchResult').innerHTML = '<div class="empty-state"><h3>没有可匹配的数据</h3><p>请调整筛选条件试试</p></div>';
    return;
  }

  // 分类：冲/稳/保
  const chong = [];
  const wen = [];
  const bao = [];

  items.forEach(item => {
    let category;
    if (!isNaN(rank)) {
      category = classifyByRank(rank, item.scoreInfo.minRank);
    } else {
      category = classifyByScore(score, item.scoreInfo.minScore);
    }
    if (category) {
      (category === 'chong' ? chong : category === 'wen' ? wen : bao).push(item);
    }
  });

  // 每栏排序：冲刺按从近到远，稳妥按匹配度，保底按从近到远
  chong.sort((a, b) => a.scoreInfo.minRank - b.scoreInfo.minRank);
  wen.sort((a, b) => Math.abs(a.scoreInfo.minRank - rank) - Math.abs(b.scoreInfo.minRank - rank));
  bao.sort((a, b) => b.scoreInfo.minRank - a.scoreInfo.minRank);

  renderMatchResult(chong, wen, bao, rank || score);
}

function classifyByRank(userRank, majorMinRank) {
  if (!majorMinRank) return null;
  // 保底：用户位次明显优于专业最低位次（用户排名更靠前）
  if (userRank <= majorMinRank * 0.95) return 'bao';
  // 稳妥：用户位次与专业最低位次接近（±5%）
  if (userRank >= majorMinRank * 0.95 && userRank <= majorMinRank * 1.05) return 'wen';
  // 冲刺：用户位次略低于专业最低位次（差距在10%以内）
  if (userRank > majorMinRank * 1.05 && userRank <= majorMinRank * 1.15) return 'chong';
  // 差距太大
  return null;
}

function classifyByScore(userScore, majorMinScore) {
  if (!majorMinScore) return null;
  if (userScore >= majorMinScore + 20) return 'bao';
  if (userScore >= majorMinScore - 5 && userScore < majorMinScore + 20) return 'wen';
  if (userScore >= majorMinScore - 25 && userScore < majorMinScore - 5) return 'chong';
  return null;
}

function renderMatchResult(chong, wen, bao, userValue) {
  const container = document.getElementById('matchResult');

  const renderCol = (items, label, cls, colorLabel) => {
    if (items.length === 0) {
      return `<div class="match-col">
        <div class="match-col-header ${cls}">${label}（0个）</div>
        <div class="match-col-body"><div class="match-empty">暂无匹配</div></div>
      </div>`;
    }
    const itemsHtml = items.slice(0, 15).map(item => `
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
  const label = !isNaN(parseInt(document.getElementById('matchRank').value))
    ? `位次 ${fmtNum(parseInt(document.getElementById('matchRank').value))}`
    : `分数 ${document.getElementById('matchScore').value} 分`;

  container.innerHTML = `
    <div class="section-title">🎯 匹配结果 — 基于${label}，共找到 <strong style="color:var(--primary);">${totalCount}</strong> 个专业方向</div>
    <div class="match-columns">
      ${renderCol(chong, '🔴 冲刺', 'chong')}
      ${renderCol(wen, '🟡 稳妥', 'wen')}
      ${renderCol(bao, '🟢 保底', 'bao')}
    </div>
    <div style="margin-top:16px;padding:12px 16px;background:var(--primary-light);border-radius:var(--radius);font-size:0.85rem;">
      <strong>💡 说明：</strong>冲刺 = 略高于你的位次，可以尝试填报；稳妥 = 与你的位次匹配度高，录取概率较大；保底 = 低于你的位次，录取把握很高。数据基于历年录取情况，仅供参考。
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
