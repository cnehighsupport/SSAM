/* 중등 교무학사 도움자료 — data/data.json(구글 시트 동기화본)을 읽어 화면을 그린다. 빌드 도구 없음. */
(function () {
  'use strict';
  var D = null;
  var state = { q: '', area: '전체', level: '전체' };
  var main = document.getElementById('main');
  var AREAS = ['교무업무', '교육과정 운영', '학생평가', '담임 업무'];
  var CODE = { '교무업무': 'Ⅰ', '교육과정 운영': 'Ⅱ', '학생평가': 'Ⅲ', '담임 업무': '◇' };
  var MONTHS = ['3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '1', '2', '상시'];
  var KINDS = ['지침·계획', '서식·예시', '참고자료'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function byId(id) { for (var i = 0; i < D.items.length; i++) if (D.items[i].id === id) return D.items[i]; return null; }
  function resOf(id) { return D.resources.filter(function (r) { return r.item === id; }); }
  function timOf(id) { return D.timing.filter(function (t) { return t.item === id; }); }
  function monthLabel(m) { return m === '상시' ? '상시' : m + '월'; }
  function statusTag(s) {
    var cls = s === '반영 완료' ? 'done' : s === '작성 중' ? 'doing' : 'todo';
    var txt = s === '반영 완료' ? (D.settings.year || '') + ' 반영' : s;
    return '<span class="tag tag--' + cls + '">' + esc(txt) + '</span>';
  }
  function levelTag(l) { return l && l !== '공통' ? '<span class="tag tag--lv">' + esc(l === '중' ? '중학교' : '고등학교') + '</span>' : ''; }

  /* 절차 칸 표기: ## 소제목 / - 목록 / 들여쓴 - 하위 목록 / > 안내 / 그 밖은 문단 */
  function renderBody(src) {
    var out = [], depth = 0;
    function closeTo(n) { while (depth > n) { out.push('</ul>'); depth--; } }
    String(src || '').split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var m;
      if ((m = line.match(/^##\s*(.+)$/))) { closeTo(0); out.push('<h3>' + esc(m[1]) + '</h3>'); return; }
      if ((m = line.match(/^(\s*)-\s+(.+)$/))) {
        var lv = m[1].length >= 2 ? 2 : 1;
        while (depth < lv) { out.push('<ul>'); depth++; }
        closeTo(lv);
        out.push('<li>' + esc(m[2]) + '</li>'); return;
      }
      closeTo(0);
      if ((m = line.match(/^>\s*(.+)$/))) { out.push('<p class="note">' + esc(m[1]) + '</p>'); return; }
      out.push('<p>' + esc(line.trim()) + '</p>');
    });
    closeTo(0);
    return out.join('');
  }

  function setNav(key) {
    document.querySelectorAll('.top__nav a').forEach(function (a) {
      if (a.getAttribute('data-nav') === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  function title(t) { document.title = t + ' | 충청남도교육청'; }

  /* 첫 화면: 검색 + 이번 달 + 목록 */
  function viewHome() {
    setNav('home'); title(siteTitle());
    var m = String(new Date().getMonth() + 1);
    var nowList = D.timing.filter(function (t) { return t.month === m; });
    var html = '';
    if (D.settings.notice) html += '<div class="notice">' + esc(D.settings.notice) + '</div>';
    html += '<h1>' + esc(siteTitle()) + '</h1>';
    html += '<div class="tools" role="search">' +
      '<label class="sr" for="q" style="position:absolute;left:-999px">업무·자료 검색</label>' +
      '<input id="q" class="search" type="search" placeholder="업무 이름이나 자료 이름으로 찾기 (예: 출결, 졸업식, 체험학습)" value="' + esc(state.q) + '">' +
      chipRow('영역', ['전체'].concat(AREAS), 'area') +
      chipRow('학교급', ['전체', '중', '고'], 'level') +
      '</div>';
    if (nowList.length) {
      html += '<section class="now" aria-labelledby="nowh"><h2 id="nowh">' + m + '월에 할 일</h2><ul>' +
        nowList.map(function (t) { var it = byId(t.item); return it ? '<li><a href="#item-' + it.id + '">' + esc(it.title) + '</a> — ' + esc(t.todo) + '</li>' : ''; }).join('') +
        '</ul><p style="margin:8px 0 0"><a href="#month-' + m + '">월별 할 일 전체 보기 →</a></p></section>';
    }
    html += '<div id="list"></div>';
    main.innerHTML = html;
    var q = document.getElementById('q');
    q.addEventListener('input', function () { state.q = q.value; drawList(); });
    main.querySelectorAll('.chip').forEach(function (b) {
      b.addEventListener('click', function () {
        state[b.getAttribute('data-k')] = b.getAttribute('data-v');
        main.querySelectorAll('.chip[data-k="' + b.getAttribute('data-k') + '"]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        drawList();
      });
    });
    drawList();
  }
  function chipRow(label, vals, key) {
    return '<div class="chips"><span class="chips__label">' + label + '</span>' + vals.map(function (v) {
      var txt = key === 'level' && v !== '전체' ? (v === '중' ? '중학교' : '고등학교') : v;
      return '<button type="button" class="chip" data-k="' + key + '" data-v="' + esc(v) + '" aria-pressed="' + (state[key] === v) + '">' + esc(txt) + '</button>';
    }).join('') + '</div>';
  }
  function matches(it) {
    if (state.area !== '전체' && it.area !== state.area) return false;
    if (state.level !== '전체' && it.level !== '공통' && it.level !== state.level) return false;
    var q = state.q.trim().toLowerCase();
    if (!q) return true;
    var hay = [it.title, it.overview, it.body, it.basis].concat(resOf(it.id).map(function (r) { return r.name; })).join(' ').toLowerCase();
    return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function drawList() {
    var list = D.items.filter(matches);
    var html = '';
    AREAS.forEach(function (a) {
      var g = list.filter(function (it) { return it.area === a; });
      if (!g.length) return;
      html += '<h2>' + CODE[a] + ' ' + esc(a) + '</h2><div class="grid">' + g.map(card).join('') + '</div>';
    });
    html += '<p class="count">' + list.length + '개 업무</p>';
    if (!list.length) html = '<p class="empty">찾는 업무가 없습니다. 다른 낱말로 찾아보세요.</p>';
    document.getElementById('list').innerHTML = html;
  }
  function card(it) {
    var n = resOf(it.id).length;
    return '<a class="card" href="#item-' + it.id + '">' +
      '<div class="card__top"><span class="card__no">' + CODE[it.area] + '-' + it.no + '</span>' + statusTag(it.status) + '</div>' +
      '<div class="card__title">' + esc(it.title) + '</div>' +
      '<p class="card__desc">' + esc(it.overview) + '</p>' +
      '<div class="card__meta">' + levelTag(it.level) + (n ? '<span class="tag">자료 ' + n + '</span>' : '') +
      timOf(it.id).map(function (t) { return '<span class="tag">' + monthLabel(t.month) + '</span>'; }).join('') + '</div></a>';
  }

  /* 월별 할 일 */
  function viewMonth(m) {
    setNav('month'); title('월별 할 일');
    if (!m) m = String(new Date().getMonth() + 1);
    var html = '<h1>월별 할 일</h1><p style="margin:0;color:var(--color-text-subtle)">학년도 순서(3월~2월)입니다. 「상시」는 일이 생길 때마다 하는 업무입니다.</p><nav class="months" aria-label="달 고르기">' +
      MONTHS.map(function (x) {
        var n = D.timing.filter(function (t) { return t.month === x; }).length;
        return '<a href="#month-' + x + '" aria-current="' + (x === m) + '">' + monthLabel(x) + '<span class="n">' + n + '건</span></a>';
      }).join('') + '</nav>';
    var rows = D.timing.filter(function (t) { return t.month === m; });
    if (!rows.length) html += '<p class="empty">' + monthLabel(m) + '에 정해진 업무가 없습니다.</p>';
    else html += '<h2>' + monthLabel(m) + '</h2><ul class="todo">' + rows.map(function (t) {
      var it = byId(t.item); if (!it) return '';
      return '<li><a href="#item-' + it.id + '"><b>' + esc(it.title) + '</b></a><span>' + levelTag(it.level) + '</span><span class="what">' + esc(t.todo) + '</span></li>';
    }).join('') + '</ul>';
    main.innerHTML = html;
  }

  /* 항목 상세 */
  function docHtml(it, forPrint) {
    var res = resOf(it.id), tim = timOf(it.id);
    var h = '<article class="doc" aria-labelledby="t-' + it.id + '"><div class="doc__head"><div>' +
      '<div class="card__no">' + CODE[it.area] + '. ' + esc(it.area) + ' · ' + it.no + '</div>' +
      '<h1 id="t-' + it.id + '" style="margin:2px 0 0">' + esc(it.title) + '</h1>' +
      '<div class="doc__tags">' + levelTag(it.level) + (forPrint ? '' : statusTag(it.status)) + '</div></div>' +
      (forPrint ? '' : '<div class="doc__actions"><button class="btn" type="button" onclick="window.print()">인쇄·PDF</button></div>') + '</div>';
    if (it.overview) h += '<p class="lead">' + esc(it.overview) + '</p>';
    if (it.basis) h += '<p class="basis"><b>근거</b> ' + esc(it.basis) + '</p>';
    if (tim.length) h += '<div class="when">' + tim.map(function (t) { return '<span class="tag tag--lv">' + monthLabel(t.month) + ' · ' + esc(t.todo) + '</span>'; }).join('') + '</div>';
    if (it.body) h += '<h2>업무 내용과 방법</h2><div class="body">' + renderBody(it.body) + '</div>';
    if (res.length) {
      h += '<h2>관련 자료</h2><div class="res">';
      KINDS.forEach(function (k) {
        var g = res.filter(function (r) { return r.kind === k; });
        if (!g.length) return;
        h += '<div><h3>' + k + '</h3><ul>' + g.map(function (r) {
          if (!r.url) return '<li><span class="nolink">' + esc(r.name) + '</span></li>';
          var ext = /cne\.go\.kr\/boardCnts\/fileDown/.test(r.url) ? '' : ' data-ext';
          return '<li><a href="' + esc(r.url) + '" target="_blank" rel="noopener"' + ext + '>' + esc(r.name) + '</a></li>';
        }).join('') + '</ul></div>';
      });
      h += '</div>';
    }
    if (it.id === 'D01' && D.settings.qna && !forPrint) h += '<p style="margin-top:16px"><a class="btn" href="' + esc(D.settings.qna) + '" target="_blank" rel="noopener">담임 업무 Q&amp;A 게시판 (마주온 계정 필요) ↗</a></p>';
    var who = [it.dept, it.staff].filter(Boolean).join(' ');
    h += '<p class="who">' + (who ? '담당: ' + esc(who) : '') + (it.updated ? (who ? ' · ' : '') + '수정일 ' + esc(it.updated) : '') + '</p>';
    return h + '</article>';
  }
  function viewItem(id) {
    var it = byId(id);
    if (!it) { main.innerHTML = '<p class="empty">없는 항목입니다. <a href="#">전체 업무로</a></p>'; return; }
    setNav(id === 'D01' ? 'D01' : 'home'); title(it.title);
    var idx = D.items.indexOf(it), prev = D.items[idx - 1], next = D.items[idx + 1];
    main.innerHTML = '<div class="crumb no-print"><a href="#">전체 업무</a> › ' + esc(it.area) + '</div>' + docHtml(it) +
      '<nav class="no-print" style="display:flex;justify-content:space-between;margin-top:16px" aria-label="이전·다음 업무">' +
      (prev ? '<a href="#item-' + prev.id + '">← ' + esc(prev.title) + '</a>' : '<span></span>') +
      (next ? '<a href="#item-' + next.id + '">' + esc(next.title) + ' →</a>' : '<span></span>') + '</nav>';
  }

  /* 전체 인쇄 → PDF 보급용 */
  function viewPrint() {
    setNav('print'); title('전체 인쇄');
    main.innerHTML = '<div class="notice no-print">아래 내용 전체를 인쇄합니다. 인쇄 창에서 「PDF로 저장」을 고르면 PDF 책자가 됩니다. 업무마다 새 쪽에서 시작합니다. <button class="btn" type="button" onclick="window.print()">인쇄·PDF 저장</button></div>' +
      '<div class="print-cover"><p>' + esc(D.settings.contact || '') + '</p><h1 style="font-size:2rem">' + esc(siteTitle()) + '</h1><p>' + esc(D.generated || '') + ' 기준</p>' +
      '<ol style="text-align:left;display:inline-block;margin-top:24px">' + D.items.map(function (it) { return '<li>' + esc(it.title) + '</li>'; }).join('') + '</ol></div>' +
      D.items.map(function (it) { return docHtml(it, true); }).join('');
  }

  function siteTitle() { return ((D.settings.year ? D.settings.year + ' ' : '') + (D.settings.title || '중등 교무학사 도움자료')); }

  function route() {
    /* 주소 형식: #item-A06, #month-2, #month, #print (빈 값이면 첫 화면) */
    var h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    var m;
    if (h === 'main') return;
    if ((m = h.match(/^item-([A-Z]\d{2})$/))) viewItem(m[1]);
    else if ((m = h.match(/^month(?:-(\d{1,2}|상시))?$/))) viewMonth(m[1] || '');
    else if (h === 'print') viewPrint();
    else viewHome();
    if (h) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
  }

  function start(data) {
    D = data;
    document.getElementById('siteTitle').textContent = siteTitle();
    document.getElementById('footContact').textContent = D.settings.contact ? '문의: ' + D.settings.contact : '';
    document.getElementById('footUpdated').textContent = D.generated ? '자료 반영 시각: ' + D.generated : '';
    window.addEventListener('hashchange', route);
    route();
  }

  if (window.__DATA__) start(window.__DATA__);
  else fetch('data/data.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(start)
    .catch(function () { main.innerHTML = '<p class="empty">자료를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>'; });
})();
