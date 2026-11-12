// 최근 10회 로또 당첨번호를 받아 results.json으로 저장한다.
// 1순위: 동행복권 공식 API, 2순위: smok95.github.io 미러.
import { writeFileSync } from 'node:fs';

const COUNT = 10;
const FIRST_DRAW = Date.UTC(2002, 11, 7); // 1회차: 2002-12-07 (토)
const WEEK = 7 * 24 * 3600 * 1000;

// 한국 시간 기준 토요일 21:00 이후면 그 주 회차까지 올라왔다고 본다.
function latestDrawNo() {
  const kst = Date.now() + 9 * 3600 * 1000;
  return Math.floor((kst - 21 * 3600 * 1000 - FIRST_DRAW) / WEEK) + 1;
}

const ymd = s => `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}`;

async function official(n) {
  const r = await fetch(`https://www.dhlottery.co.kr/lt645/selectPstLt645Info.do?srchLtEpsd=${n}`);
  if (!r.ok) throw new Error(`official HTTP ${r.status}`);
  const d = (await r.json()).data.list.find(x => x.ltEpsd === n);
  if (!d) throw new Error('official: draw not found');
  return {
    round: n,
    date: ymd(d.ltRflYmd),
    numbers: [1, 2, 3, 4, 5, 6].map(i => d[`tm${i}WnNo`]).sort((a, b) => a - b),
    bonus: d.bnsWnNo,
  };
}

async function mirror(n) {
  const r = await fetch(`https://smok95.github.io/lotto/results/${n}.json`);
  if (!r.ok) throw new Error(`mirror HTTP ${r.status}`);
  const d = await r.json();
  return {
    round: d.draw_no,
    date: d.date.slice(0, 10).replaceAll('-', '.'),
    numbers: [...d.numbers].sort((a, b) => a - b),
    bonus: d.bonus_no,
  };
}

async function get(n) {
  try { return await official(n); }
  catch (e) {
    console.warn(`#${n} 공식 API 실패 (${e.message}) → 미러 사용`);
    return await mirror(n);
  }
}

let latest = latestDrawNo();
// 아직 결과가 안 올라왔으면 한 회차 앞으로 물러난다.
let first;
try { first = await get(latest); } catch { latest -= 1; first = await get(latest); }

const draws = [first];
for (let n = latest - 1; n > latest - COUNT; n--) draws.push(await get(n));

for (const d of draws) {
  if (d.numbers.length !== 6 || new Set(d.numbers).size !== 6 ||
      [...d.numbers, d.bonus].some(x => !Number.isInteger(x) || x < 1 || x > 45)) {
    throw new Error(`잘못된 데이터: ${JSON.stringify(d)}`);
  }
}

writeFileSync(new URL('../results.json', import.meta.url), JSON.stringify({ draws }, null, 2) + '\n');
console.log(`저장 완료: ${draws[0].round}회 ~ ${draws.at(-1).round}회`);
