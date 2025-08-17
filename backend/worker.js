import { addDays, addMonths, addYears, format, differenceInCalendarDays, isValid, parseISO } from 'date-fns';

addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request));
});

async function handleRequest(request) {
  if (request.method === 'OPTIONS') {
    return new Response('', { headers: corsHeaders });
  }
  if (request.method === 'POST' && new URL(request.url).pathname === '/api/calculate') {
    try {
      const data = await request.json();
      const result = calculate(data);
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    } catch (e) {
      return new Response(JSON.stringify({ error: '请求或计算出错: ' + e.message }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400
      });
    }
  }
  return new Response('Not found', { status: 404 });
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function calculate(input) {
  // 校验基础数据
  if (!input.dateReceived) return { error: '请填写判决书接到日期' };
  let dateReceived = parseISO(input.dateReceived);
  if (!isValid(dateReceived)) return { error: '判决书接到日期格式错误' };

  // 上诉截止日 = 判决书接到日期次日起+10天
  let appealDeadline = addDays(dateReceived, 10);
  // 判决生效日 = 上诉截止日+1天
  let effectiveDate = addDays(appealDeadline, 1);
  // 移送执行截止日 = 判决生效日+9天
  let executionDeadline = addDays(effectiveDate, 9);

  let result = {
    appealDeadline: format(appealDeadline, 'yyyy年MM月dd日'),
    effectiveDate: format(effectiveDate, 'yyyy年MM月dd日'),
    executionDeadline: format(executionDeadline, 'yyyy年MM月dd日')
  };

  if (input.sentenceType === 'actual') {
    // 判决前羁押天数
    let detentionDays = 0;
    if (input.detention && input.detention.start) {
      let detStart = parseISO(input.detention.start);
      let detEnd = input.detention.end ? parseISO(input.detention.end) : addDays(effectiveDate, -1);
      if (isValid(detStart) && isValid(detEnd)) {
        detentionDays = differenceInCalendarDays(detEnd, detStart) + 1;
      }
    }
    result.detentionDays = detentionDays;
    // 总刑期天数
    let y = input.sentencedTerm?.years || 0;
    let m = input.sentencedTerm?.months || 0;
    let d = input.sentencedTerm?.days || 0;
    let totalTermDate = addDays(addMonths(addYears(dateReceived, y), m), d);
    let totalTermDays = differenceInCalendarDays(totalTermDate, dateReceived);
    // 剩余应服刑天数
    let remainingDays = totalTermDays - detentionDays;
    if (remainingDays < 0) remainingDays = 0;
    // 折抵后剩余刑期（格式化）
    let remainY = Math.floor(remainingDays / 365);
    let remainM = Math.floor((remainingDays % 365) / 30);
    let remainD = (remainingDays % 365) % 30;
    result.remainingTerm = `${remainY}年${remainM}月${remainD}日`;
    // 刑满释放日 = 判决生效日 + 剩余应服刑天数 - 1天
    let releaseDate = addDays(effectiveDate, remainingDays - 1);
    result.releaseDate = format(releaseDate, 'yyyy年MM月dd日');
  } else if (input.sentenceType === 'probation') {
    // 缓刑考验期起算日 = 判决生效日
    result.probationStart = format(effectiveDate, 'yyyy年MM月dd日');
    // 缓刑考验期结束日 = 起算日 + 缓刑考验期 - 1天
    let y = input.probationTerm?.years || 0;
    let m = input.probationTerm?.months || 0;
    let probationEnd = addDays(addMonths(addYears(effectiveDate, y), m), -1);
    result.probationEnd = format(probationEnd, 'yyyy年MM月dd日');
  }
  return result;
} 