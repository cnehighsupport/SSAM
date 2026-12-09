/**
 * 강사카드 수집 API (Google Apps Script)
 * - 구글 스프레드시트에 붙여서(확장 프로그램 > Apps Script) 사용
 * - 스크립트 속성 ADMIN_KEY 에 관리자 비밀번호를 넣어 둘 것
 */
const SHEET = '응답';
const SIG_SHEET = '서명';
const SIG_CHUNK = 45000; // 셀 1칸 최대 50,000자 → 나눠 저장

const FIELDS = [
  ['id', '접수번호'], ['submittedAt', '제출일시'], ['course', '강좌명'],
  ['name', '성명'], ['position', '직위'], ['subject', '전공과목'], ['jobType', '직종구분'],
  ['career', '경력'], ['hobong', '호봉'], ['org', '근무기관명'], ['orgAddr', '근무기관 도로명주소'],
  ['telWork', '직장전화'], ['telHome', '자택전화'], ['email', 'E-mail'], ['mobile', '휴대전화'],
  ['birth', '생년월일'], ['bank', '은행'], ['account', '계좌번호'], ['holder', '예금주'],
  ['agree1', '동의_수집이용'], ['agree2', '동의_고유식별'], ['agree3', '동의_기타제공'],
  ['supplies', '준비물'], ['signDate', '서명일'],
];
const REQUIRED = ['course', 'name', 'position', 'org', 'mobile', 'birth', 'bank', 'account', 'holder'];

function doGet() {
  return out({ ok: true, msg: '강사카드 수집 API 작동 중' });
}

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents);
    switch (req.action) {
      case 'submit': return out(submit(req.data || {}));
      case 'list':   auth(req.key); return out(list());
      case 'detail': auth(req.key); return out(detail(req.ids || []));
      case 'delete': auth(req.key); return out(remove(req.id));
      default: throw new Error('알 수 없는 요청');
    }
  } catch (err) {
    return out({ ok: false, error: String(err && err.message || err) });
  }
}

/* ---------- 제출 ---------- */
function submit(d) {
  REQUIRED.forEach(k => { if (!String(d[k] || '').trim()) throw new Error('필수 항목 누락: ' + label(k)); });
  if (d.agree1 !== '동의' || d.agree2 !== '동의') throw new Error('개인정보 수집·이용 및 고유식별정보 처리 동의가 필요합니다.');
  if (!/^data:image\/png;base64,/.test(d.signature || '')) throw new Error('서명이 없습니다.');
  if (d.signature.length > SIG_CHUNK * 8) throw new Error('서명 이미지가 너무 큽니다. 다시 서명해 주세요.');

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const tz = Session.getScriptTimeZone() || 'Asia/Seoul';
    const now = new Date();
    d.id = Utilities.formatDate(now, tz, 'yyMMdd-HHmmss') + '-' + Utilities.getUuid().slice(0, 4);
    d.submittedAt = Utilities.formatDate(now, tz, 'yyyy-MM-dd HH:mm:ss');
    d.signDate = Utilities.formatDate(now, tz, 'yyyy년 M월 d일');

    const sh = sheet(SHEET, FIELDS.map(f => f[1]));
    const row = FIELDS.map(f => clean(d[f[0]]));
    const r = sh.getLastRow() + 1;
    sh.getRange(r, 1, 1, row.length).setNumberFormat('@').setValues([row]);

    const sig = sheet(SIG_SHEET, ['접수번호', '서명(PNG base64, 나눠 저장)']);
    const chunks = [d.id];
    for (let i = 0; i < d.signature.length; i += SIG_CHUNK) chunks.push(d.signature.slice(i, i + SIG_CHUNK));
    const sr = sig.getLastRow() + 1;
    sig.getRange(sr, 1, 1, chunks.length).setNumberFormat('@').setValues([chunks]);

    return { ok: true, id: d.id, signDate: d.signDate };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- 관리자 ---------- */
function list() {
  return { ok: true, rows: readRows() };
}

function detail(ids) {
  const want = new Set(ids);
  const rows = readRows().filter(r => want.has(r.id));
  const sigs = {};
  const sig = SpreadsheetApp.getActive().getSheetByName(SIG_SHEET);
  if (sig && sig.getLastRow() > 1) {
    sig.getRange(2, 1, sig.getLastRow() - 1, sig.getLastColumn()).getValues().forEach(v => {
      if (want.has(String(v[0]))) sigs[v[0]] = v.slice(1).join('');
    });
  }
  rows.forEach(r => r.signature = sigs[r.id] || '');
  return { ok: true, rows };
}

function remove(id) {
  if (!id) throw new Error('접수번호 없음');
  [SHEET, SIG_SHEET].forEach(name => {
    const sh = SpreadsheetApp.getActive().getSheetByName(name);
    if (!sh || sh.getLastRow() < 2) return;
    const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
    for (let i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === id) sh.deleteRow(i + 2);
  });
  return { ok: true };
}

/* ---------- 공통 ---------- */
function auth(key) {
  const k = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!k) throw new Error('스크립트 속성 ADMIN_KEY 가 설정되지 않았습니다.');
  if (key !== k) { Utilities.sleep(800); throw new Error('관리자 비밀번호가 틀렸습니다.'); }
}

function readRows() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEET);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, FIELDS.length).getDisplayValues().map(v => {
    const o = {};
    FIELDS.forEach((f, i) => o[f[0]] = String(v[i]).replace(/^'/, ''));
    return o;
  });
}

function sheet(name, headers) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#eef2f7');
    sh.setFrozenRows(1);
  }
  return sh;
}

// 수식 주입 방지 + 길이 제한
function clean(v) {
  let s = String(v == null ? '' : v).slice(0, 3000);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function label(k) { const f = FIELDS.find(x => x[0] === k); return f ? f[1] : k; }

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** 처음 한 번 실행: 시트 머리글 생성 + 권한 승인 */
function setup() {
  sheet(SHEET, FIELDS.map(f => f[1]));
  sheet(SIG_SHEET, ['접수번호', '서명(PNG base64, 나눠 저장)']);
  if (!PropertiesService.getScriptProperties().getProperty('ADMIN_KEY')) {
    Logger.log('⚠ 프로젝트 설정 > 스크립트 속성에 ADMIN_KEY 를 추가하세요.');
  }
}
