/* ============================================
   院校对比页逻辑
   ============================================ */

let compareSchoolsData = [];

document.addEventListener('DOMContentLoaded', () => {
  renderComparePage();
  setupSearch();
});

async function renderComparePage() {
  const ids = getCompareList();
  const allSchools = await loadSchools();
  compareSchoolsData = ids.map(id => allSchools.find(s => s.id === id)).filter(Boolean);

  // 渲染顶部的学校标签
  const tagsContainer = document.getElementById('compareSchools');
  if (compareSchoolsData.length === 0) {
    tagsContainer.innerHTML = '<span style="color:var(--text-lighter);font-size:0.85rem;">还没有添加院校</span>';
  } else {
    tagsContainer.innerHTML = compareSchoolsData.map(s => `
      <span class="compare-school-tag">
        ${s.name}
        <button class="remove-btn" onclick="removeCompareSchool('${s.id}')" title="移除">✕</button>
      </span>
    `).join('');
    if (compareSchoolsData.length < 4) {
      tagsContainer.innerHTML += '<span style="color:var(--text-lighter);font-size:0.82rem;">（最多4所）</span>';
    }
  }

  // 渲染对比表格
  renderCompareTable();
}

function renderCompareTable() {
  const container = document.getElementById('compareContent');
  if (compareSchoolsData.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>📊 选择院校进行对比</h3>
        <p>在上方搜索框输入学校名称添加，最多可对比4所</p>
        <p style="font-size:0.82rem;color:var(--text-lighter);">💡 提示：在院校列表或详情页点击「加入对比」也可以添加</p>
      </div>`;
    return;
  }

  const schools = compareSchoolsData;

  // 构建对比行
  const rows = [
    { label: '📍 所在城市', key: 'city' },
    { label: '🏫 院校类型', key: 'type' },
    { label: '🏅 等级标签', key: 'tags', format: v => (v || []).join('、') || '-' },
    { label: '📚 专业数量', key: 'majors', format: v => v ? v.length + ' 个' : '-' },
    { label: '💰 学费区间', key: 'tuition', format: (_, s) => {
      if (!s.majors || s.majors.length === 0) return '-';
      const tuitions = s.majors.map(m => m.tuition).filter(Boolean);
      if (tuitions.length === 0) return '-';
      return Math.min(...tuitions).toLocaleString() + ' - ' + Math.max(...tuitions).toLocaleString() + ' 元/年';
    }},
    { label: '📊 2025最低分', key: 'score2025', format: (_, s) => {
      const summary = getSchoolScoreSummary2025(s);
      return summary ? summary.min + ' - ' + summary.max + ' 分' : '-';
    }},
    { label: '🎯 特色专业', key: 'featured', format: (_, s) => {
      if (!s.majors) return '-';
      const featured = s.majors.filter(m => m.isFeatured).map(m => m.name);
      return featured.length > 0 ? featured.join('、') : '无';
    }},
    { label: '📝 2026招生人数', key: 'plans', format: (_, s) => {
      if (!s.majors) return '-';
      let total = 0;
      s.majors.forEach(m => {
        if (m.admissionPlans && m.admissionPlans['2026']) total += m.admissionPlans['2026'];
      });
      return total > 0 ? total + ' 人' : '-';
    }},
    { label: '🛏️ 住宿条件', key: 'dormitory', format: (_, s) => s.campus?.dormitory || '-' },
  ];

  let html = '<div class="table-wrap"><table class="compare-table"><thead><tr><th>对比维度</th>';
  schools.forEach(s => {
    html += `<th style="text-align:center;">${s.name}</th>`;
  });
  html += '</tr></thead><tbody>';

  rows.forEach((row, ri) => {
    html += `<tr><td><strong>${row.label}</strong></td>`;
    // 收集该行所有值用于高亮
    const values = schools.map(s => {
      if (row.format) {
        if (row.format.length === 2) return row.format(row.key, s);
        if (row.key === 'tuition' || row.key === 'score2025' || row.key === 'featured' || row.key === 'plans' || row.key === 'dormitory') {
          return row.format(row.key, s);
        }
        const val = s[row.key];
        return row.format(val);
      }
      return s[row.key] !== undefined ? s[row.key] : '-';
    });

    // 判断是否全部相同
    const allSame = values.every(v => v === values[0]);

    schools.forEach((s, i) => {
      const cls = allSame ? 'highlight' : '';
      html += `<td class="${cls}" style="text-align:center;font-size:0.88rem;">${values[i]}</td>`;
    });
    html += '</tr>';
  });

  html += '</tbody></table></div>';
  container.innerHTML = html;
}

function getSchoolScoreSummary2025(school) {
  let minScore = Infinity, maxScore = -Infinity, hasScores = false;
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

function setupSearch() {
  const input = document.getElementById('compareSearch');
  const suggest = document.getElementById('compareSuggest');

  input.addEventListener('input', async function() {
    const q = this.value.trim();
    if (q.length < 1) { suggest.style.display = 'none'; return; }
    const allSchools = await loadSchools();
    const currentIds = getCompareList();
    const matched = allSchools.filter(s => s.name.includes(q) && !currentIds.includes(s.id));
    if (matched.length === 0) {
      suggest.innerHTML = '<div class="suggest-dropdown" style="position:relative;"><div class="suggest-item" style="color:var(--text-lighter);">无匹配院校或已在对比中</div></div>';
      suggest.style.display = 'block';
      return;
    }
    suggest.innerHTML = '<div class="suggest-dropdown" style="position:relative;">' +
      matched.slice(0, 6).map(s =>
        `<div class="suggest-item" onclick="addCompareSchool('${s.id}')">${s.name} <span class="text-light">— ${s.city}</span></div>`
      ).join('') + '</div>';
    suggest.style.display = 'block';
  });

  document.addEventListener('click', function(e) {
    if (!input.contains(e.target) && !suggest.contains(e.target)) {
      suggest.style.display = 'none';
    }
  });
}

async function addCompareSchool(schoolId) {
  document.getElementById('compareSuggest').style.display = 'none';
  document.getElementById('compareSearch').value = '';
  const added = addToCompare(schoolId);
  if (added) {
    showToast('已添加到对比列表');
  } else {
    showToast('对比列表已满（最多4所）');
  }
  await renderComparePage();
}

async function removeCompareSchool(schoolId) {
  removeFromCompare(schoolId);
  showToast('已移除');
  await renderComparePage();
}

async function clearAllCompare() {
  clearCompare();
  showToast('已清空对比列表');
  await renderComparePage();
}
