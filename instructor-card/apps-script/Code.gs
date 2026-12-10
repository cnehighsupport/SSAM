/**
 * 강사카드 수집 API (Google Apps Script)
 * - 구글 스프레드시트에 붙여서(확장 프로그램 > Apps Script) 사용
 * - 스크립트 속성 ADMIN_KEY 에 관리자 비밀번호를 넣어 둘 것
 * - 코드를 고친 뒤에는 배포 > 배포 관리 > 연필 > 버전「새 버전」으로 다시 배포
 */
const SHEET = '응답';
const SIG_SHEET = '서명';
const COURSE_SHEET = '강좌';
const SIG_CHUNK = 45000; // 셀 1칸 최대 50,000자 → 나눠 저장

const FIELDS = [
  ['id', '접수번호'], ['submittedAt', '제출일시'], ['course', '강좌명'],
  ['name', '성명'], ['position', '직위'], ['subject', '전공과목'], ['jobType', '직종구분'],
  ['career', '경력'], ['hobong', '호봉'], ['org', '근무기관명'], ['orgAddr', '근무기관 도로명주소'],
  ['telWork', '직장전화'], ['telHome', '자택전화'], ['email', 'E-mail'], ['mobile', '휴대전화'],
  ['birth', '생년월일'], ['bank', '은행'], ['account', '계좌번호'], ['holder', '예금주'],
  ['agree1', '동의_수집이용'], ['agree2', '동의_고유식별'], ['agree3', '동의_기타제공'],
  ['supplies', '준비물'], ['signDate', '제출일'], ['courseId', '강좌ID'],
];
const C_FIELDS = [
  ['id', '강좌ID'], ['name', '강좌명'], ['cardDate', '카드 일자'], ['owner', '담당자'],
  ['active', '접수(Y/N)'], ['createdAt', '등록일시'],
];
const REQUIRED = ['courseId', 'name', 'position', 'hobong', 'org', 'mobile', 'birth', 'bank', 'account', 'holder'];

function doGet() {
  return out({ ok: true, msg: '강사카드 수집 API 작동 중' });
}

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents);
    switch (req.action) {
      case 'courses':      return out({ ok: true, courses: readCourses().filter(c => c.active === 'Y').map(c => ({ id: c.id, name: c.name, cardDate: c.cardDate })) });
      case 'submit':       return out(submit(req.data || {}));
      case 'list':         auth(req.key); return out({ ok: true, rows: readRows(), courses: readCourses() });
      case 'detail':       auth(req.key); return out(detail(req.ids || []));
      case 'delete':       auth(req.key); return out(removeById(SHEET, req.id, true));
      case 'courseSave':   auth(req.key); return out(courseSave(req.course || {}));
      case 'courseDelete': auth(req.key); return out(removeById(COURSE_SHEET, req.id, false));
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
  const course = readCourses().find(c => c.id === d.courseId);
  if (!course) throw new Error('강좌를 찾을 수 없습니다. 담당자에게 받은 주소로 다시 들어와 주세요.');
  if (course.active !== 'Y') throw new Error('접수가 마감된 강좌입니다.');
  d.course = course.name;

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const tz = Session.getScriptTimeZone() || 'Asia/Seoul';
    const now = new Date();
    d.id = Utilities.formatDate(now, tz, 'yyMMdd-HHmmss') + '-' + Utilities.getUuid().slice(0, 4);
    d.submittedAt = Utilities.formatDate(now, tz, 'yyyy-MM-dd HH:mm:ss');
    d.signDate = Utilities.formatDate(now, tz, 'yyyy-MM-dd');

    const sh = sheet(SHEET, FIELDS);
    const row = FIELDS.map(f => clean(d[f[0]]));
    sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setNumberFormat('@').setValues([row]);

    const sig = sheet(SIG_SHEET, [['', '접수번호'], ['', '서명(PNG base64, 나눠 저장)']]);
    const chunks = [d.id];
    for (let i = 0; i < d.signature.length; i += SIG_CHUNK) chunks.push(d.signature.slice(i, i + SIG_CHUNK));
    sig.getRange(sig.getLastRow() + 1, 1, 1, chunks.length).setNumberFormat('@').setValues([chunks]);

    return { ok: true, id: d.id, signDate: course.cardDate || d.signDate };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- 강좌 ---------- */
function courseSave(c) {
  const name = String(c.name || '').trim();
  if (!name) throw new Error('강좌명을 입력하세요.');
  if (c.cardDate && !/^\d{4}-\d{2}-\d{2}$/.test(c.cardDate)) throw new Error('카드 일자 형식 오류');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet(COURSE_SHEET, C_FIELDS);
    const list = readCourses();
    const i = c.id ? list.findIndex(x => x.id === c.id) : -1;
    const rec = i >= 0 ? list[i] : { id: Utilities.getUuid().replace(/-/g, '').slice(0, 6), createdAt: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm') };
    rec.name = name;
    rec.cardDate = c.cardDate || '';
    rec.owner = String(c.owner || '').trim();
    rec.active = c.active === 'N' ? 'N' : 'Y';
    const row = C_FIELDS.map(f => clean(rec[f[0]]));
    const r = i >= 0 ? i + 2 : sh.getLastRow() + 1;
    sh.getRange(r, 1, 1, row.length).setNumberFormat('@').setValues([row]);
    return { ok: true, course: rec };
  } finally {
    lock.releaseLock();
  }
}

function readCourses() {
  return readSheet(COURSE_SHEET, C_FIELDS);
}

/* ---------- 관리자 ---------- */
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

function removeById(name, id, withSig) {
  if (!id) throw new Error('ID 없음');
  const names = withSig ? [name, SIG_SHEET] : [name];
  names.forEach(n => {
    const sh = SpreadsheetApp.getActive().getSheetByName(n);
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
  return readSheet(SHEET, FIELDS);
}

function readSheet(name, fields) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, fields.length).getDisplayValues().map(v => {
    const o = {};
    fields.forEach((f, i) => o[f[0]] = String(v[i]).replace(/^'/, ''));
    return o;
  });
}

// 시트가 없으면 만들고, 머리글은 항상 최신 항목으로 맞춤
function sheet(name, fields) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  const headers = fields.map(f => f[1]);
  const cur = sh.getLastRow() ? sh.getRange(1, 1, 1, headers.length).getValues()[0] : [];
  if (headers.some((h, i) => cur[i] !== h)) {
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
  sheet(SHEET, FIELDS);
  sheet(SIG_SHEET, [['', '접수번호'], ['', '서명(PNG base64, 나눠 저장)']]);
  sheet(COURSE_SHEET, C_FIELDS);
  if (!PropertiesService.getScriptProperties().getProperty('ADMIN_KEY')) {
    Logger.log('⚠ 프로젝트 설정 > 스크립트 속성에 ADMIN_KEY 를 추가하세요.');
  }
}
