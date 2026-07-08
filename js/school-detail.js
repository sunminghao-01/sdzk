/* ============================================
   院校详情页逻辑
   ============================================ */

document.addEventListener('DOMContentLoaded', async () => {
  const schoolId = getUrlParam('id');
  if (!schoolId) {
    document.getElementById('detailContent').innerHTML = '<div class="empty-state"><h3>未指定院校</h3><p>请从院校列表中选择一所学校</p><a href="school-list.html" class="btn btn-primary mt-16">去院校列表</a></div>';
    return;
  }

  const schools = await loadSchools();
  const school = schools.find(s => s.id === schoolId);
  if (!school) {
    document.getElementById('detailContent').innerHTML = '<div class="empty-state"><h3>未找到该院校</h3><p>请检查链接是否正确</p><a href="school-list.html" class="btn btn-primary mt-16">去院校列表</a></div>';
    return;
  }

  renderDetail(school);
});

function renderDetail(school) {
  document.title = school.name + ' - 山东省公办专科志愿参考';
  document.getElementById('breadcrumbName').textContent = school.name;

  // 标签样式
  const tagsHtml = (school.tags || []).map(t => {
    let cls = 'tag-gray';
    if (t.includes('双高')) cls = 'tag-orange';
    else if (t.includes('国家示范')) cls = 'tag-red';
    else if (t.includes('省级示范')) cls = 'tag-blue';
    else if (t.includes('优质校')) cls = 'tag-green';
    return `<span class="tag ${cls}">${t}</span>`;
  }).join('');

  // 专业表格
  const majorsHtml = school.majors && school.majors.length > 0
    ? school.majors.map((m, i) => {
        const plan2026 = m.admissionPlans && m.admissionPlans['2026'] ? m.admissionPlans['2026'] : '-';
        const featuredBadge = m.isFeatured ? ' <span class="badge-featured">特色</span>' : '';
        const scoresExist = m.scores && Object.keys(m.scores).length > 0;
        return `
          <tr>
            <td><strong>${m.name}</strong>${featuredBadge}</td>
            <td>${m.category || '-'}</td>
            <td>${m.tuition ? m.tuition.toLocaleString() + ' 元/年' : '-'}</td>
            <td>${plan2026}</td>
            <td style="max-width:200px;font-size:0.82rem;">${m.employment || '-'}</td>
            <td>
              ${scoresExist
                ? `<span class="score-toggle" onclick="toggleScoreDetail(event, 'score-${i}')">查看分数线 ▼</span>`
                : '<span style="color:var(--text-lighter)">暂无</span>'}
            </td>
          </tr>
          ${scoresExist ? `
          <tr class="score-detail" id="score-${i}">
            <td colspan="6">
              <table style="font-size:0.82rem;">
                <thead>
                  <tr><th>年份</th><th>最低分</th><th>平均分</th><th>最低位次</th></tr>
                </thead>
                <tbody>
                  ${Object.entries(m.scores).sort((a,b) => b[0].localeCompare(a[0])).map(([year, s]) => `
                    <tr>
                      <td>${year}年</td>
                      <td><strong>${s.minScore}</strong></td>
                      <td>${s.avgScore}</td>
                      <td>${fmtNum(s.minRank)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </td>
          </tr>` : ''}
        `;
      }).join('')
    : '<tr><td colspan="6" style="text-align:center;color:var(--text-light);padding:20px;">暂无专业数据</td></tr>';

  // 分数线摘要
  const summary = getSchoolScoreSummary(school);

  const html = `
    <!-- 校园横幅 -->
    ${campusBannerHtml(school)}

    <!-- 头部信息 -->
    <div class="card" style="margin-bottom:20px;">
      <div class="card-body">
        <div class="flex-between" style="flex-wrap:wrap;gap:12px;">
          <div style="display:flex;align-items:flex-start;gap:16px;">
            ${coloredAvatarHtml(school)}
            <div>
              <h1 style="font-size:1.4rem;margin-bottom:6px;">${school.name}</h1>
              <div style="font-size:0.9rem;color:var(--text-light);margin-bottom:8px;">📍 ${school.city} ｜ 🏫 ${school.type} ｜ 🌐 <a href="${school.website}" target="_blank" rel="noopener">官网</a></div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">${tagsHtml}</div>
              ${summary ? `<div class="mt-8" style="font-size:0.9rem;">📊 2025年参考分数线区间：<strong style="color:var(--primary-dark);font-size:1.1rem;">${summary.min} - ${summary.max}</strong> 分</div>` : ''}
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start;">
            ${favIcon(school.id)}
            <button class="btn btn-outline btn-sm" onclick="handleCompareClick(event, '${school.id}')">➕ 加入对比</button>
            <a href="${school.website}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">🌐 访问官网</a>
          </div>
        </div>
      </div>
    </div>

    <!-- 学校简介 -->
    <div class="card" style="margin-bottom:20px;">
      <div class="card-body">
        <div class="section-title">📖 学校简介</div>
        <p style="line-height:1.8;font-size:0.95rem;">${school.intro || '暂无简介'}</p>
      </div>
    </div>

    <!-- 校园条件 -->
    <div class="card" style="margin-bottom:20px;">
      <div class="card-body">
        <div class="section-title">🏫 校园条件</div>
        <div class="campus-cards">
          <div class="campus-card"><span class="campus-icon">📍</span><span class="campus-text"><strong>地址</strong><br>${school.campus?.address || '-'}</span></div>
          <div class="campus-card"><span class="campus-icon">🛏️</span><span class="campus-text"><strong>住宿</strong><br>${school.campus?.dormitory || '-'}</span></div>
        </div>
        <div class="campus-cards" style="margin-top:8px;">
          <div class="campus-card" style="grid-column:1/-1;"><span class="campus-icon">🌳</span><span class="campus-text"><strong>校园环境</strong><br>${school.campus?.environment || '-'}</span></div>
        </div>
      </div>
    </div>

    <!-- 专业列表 -->
    <div class="card" style="margin-bottom:20px;">
      <div class="card-body">
        <div class="section-title">📚 开设专业（${school.majors ? school.majors.length : 0}个）</div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>专业名称</th>
                <th>类别</th>
                <th>学费</th>
                <th>2026招生</th>
                <th>就业方向</th>
                <th>历年分数</th>
              </tr>
            </thead>
            <tbody>${majorsHtml}</tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  document.getElementById('detailContent').innerHTML = html;
}

// 切换分数线显示
function toggleScoreDetail(event, id) {
  event.stopPropagation();
  const el = document.getElementById(id);
  if (el) {
    el.classList.toggle('open');
    const btn = event.currentTarget;
    btn.innerHTML = el.classList.contains('open') ? '收起分数线 ▲' : '查看分数线 ▼';
  }
}
