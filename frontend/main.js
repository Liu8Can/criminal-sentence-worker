// 动态切换输入区
const actualSection = document.getElementById('actual-section');
const probationSection = document.getElementById('probation-section');
const sentenceTypeRadios = document.getElementsByName('sentenceType');
sentenceTypeRadios.forEach(radio => {
  radio.addEventListener('change', () => {
    if (radio.value === 'actual' && radio.checked) {
      actualSection.style.display = '';
      probationSection.style.display = 'none';
    } else if (radio.value === 'probation' && radio.checked) {
      actualSection.style.display = 'none';
      probationSection.style.display = '';
    }
  });
});

// 表单提交
const form = document.getElementById('calc-form');
const resultList = document.getElementById('result-list');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  resultList.innerHTML = '<li>计算中...</li>';
  // 收集数据
  const dateReceived = document.getElementById('dateReceived').value;
  const sentenceType = Array.from(sentenceTypeRadios).find(r => r.checked).value;
  let payload = { dateReceived, sentenceType };
  if (sentenceType === 'actual') {
    payload.sentencedTerm = {
      years: parseInt(document.getElementById('actual-years').value) || 0,
      months: parseInt(document.getElementById('actual-months').value) || 0,
      days: parseInt(document.getElementById('actual-days').value) || 0
    };
    payload.detention = {
      start: document.getElementById('detention-start').value || null,
      end: document.getElementById('detention-end').value || null
    };
  } else {
    payload.sentencedTerm = {
      years: parseInt(document.getElementById('probation-years').value) || 0,
      months: parseInt(document.getElementById('probation-months').value) || 0,
      days: parseInt(document.getElementById('probation-days').value) || 0
    };
    payload.probationTerm = {
      years: parseInt(document.getElementById('probation-term-years').value) || 0,
      months: parseInt(document.getElementById('probation-term-months').value) || 0
    };
  }
  try {
    const resp = await fetch('/api/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await resp.json();
    if (data.error) {
      resultList.innerHTML = `<li style='color:red;'>${data.error}</li>`;
      return;
    }
    // 展示结果
    let html = '';
    if (data.appealDeadline) html += `<li>上诉截止日：<strong>${data.appealDeadline}</strong></li>`;
    if (data.effectiveDate) html += `<li>判决生效日：<strong>${data.effectiveDate}</strong></li>`;
    if (data.executionDeadline) html += `<li>移送执行截止日：<strong>${data.executionDeadline}</strong></li>`;
    if (sentenceType === 'actual') {
      if (data.detentionDays !== undefined) html += `<li>判决前先行羁押：${data.detentionDays} 天</li>`;
      if (data.remainingTerm) html += `<li>折抵刑期后剩余刑期：${data.remainingTerm}</li>`;
      if (data.releaseDate) html += `<li>预计刑满释放日：<strong>${data.releaseDate}</strong></li>`;
    } else {
      if (data.probationStart) html += `<li>缓刑考验期起算日：${data.probationStart}</li>`;
      if (data.probationEnd) html += `<li>缓刑考验期结束日：<strong>${data.probationEnd}</strong></li>`;
    }
    resultList.innerHTML = html;
  } catch (err) {
    resultList.innerHTML = `<li style='color:red;'>计算失败：${err.message}</li>`;
  }
}); 