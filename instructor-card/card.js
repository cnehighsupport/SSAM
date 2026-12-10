// 강사카드 + 개인정보 동의 내용 (A4 2쪽) 렌더링 — 입력 화면·관리자 화면 공용
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nl = s => esc(s).replace(/\n/g, '<br>');
  const o = b => b ? '○' : '&nbsp;&nbsp;';
  const chk = (v, yes) => (v === (yes ? '동의' : '미동의')) ? '<span class="cbx on">✓</span>' : '<span class="cbx"></span>';

  const sp = t => `<span class="spread">${[...t].map(ch => `<i>${ch}</i>`).join('')}</span>`;

  function fmtDate(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    return m ? `${m[1]}년 ${+m[2]}월 ${+m[3]}일` : String(s || '');
  }

  function grade(h) {
    const n = parseInt(h, 10);
    if (!n) return 0;
    return n >= 24 ? 1 : n >= 16 ? 2 : 3;
  }

  window.renderCard = function (d) {
    const C = window.APP_CONFIG || {};
    const g = grade(d.hobong);
    const hb = /^\d+$/.test(d.hobong || '') ? d.hobong : '';
    const careers = String(d.career || '').split('\n').map(s => s.trim()).filter(Boolean);
    const careerHtml = careers.length ? careers.map(c => `<div class="dash">${esc(c.replace(/^[-–·•]\s*/, ''))}</div>`).join('') : '';
    const sig = d.signature ? `<img class="sig" src="${d.signature}" alt="서명">` : '';

    const page1 = `
<section class="cardpage">
  <h1>강사 카드<small>(원고본인확인서 및 개인정보수집이용동의서 포함)</small></h1>
  <table class="card">
    <colgroup><col style="width:16%"><col style="width:9%"><col style="width:14%"><col style="width:9%"><col style="width:13%"><col style="width:11%"><col style="width:8%"><col style="width:20%"></colgroup>
    <tr><th class="sp">${sp('강좌명')}</th><td colspan="7" class="center">${esc(d.course)}</td></tr>
    <tr><th>강사 성명<br>(직 위)</th><td colspan="2" class="center">${esc(d.name)}<br>(${esc(d.position)})</td>
        <th>전공<br>과목</th><td class="center">${esc(d.subject)}</td>
        <th>직종 구분<br>(O표)</th><td colspan="2" class="center">${esc(d.jobType)} ( ○ )</td></tr>
    <tr><th class="sp">${sp('경력')}</th><td colspan="7" class="career">${careerHtml}</td></tr>
    <tr><th class="sp">${sp('호봉')}</th><td colspan="7">
        <div class="dash"><b class="blue">해당란에 ○표기(교육공무원만 표시)</b></div>
        <div class="ind">1급: 24호봉 이상( ${o(g === 1)} ) &nbsp;2급: 16~23호봉( ${o(g === 2)} ) &nbsp;3급: 15호봉 이하( ${o(g === 3)} )</div>
        <div class="dash">( ${hb || '&nbsp;&nbsp;&nbsp;'} )호봉 <b class="blue">※ 강사료 산정에 필요하오니 호봉을 꼭 표기하여 주시기 바랍니다.</b></div></td></tr>
    <tr><th class="sp">${sp('근무기관')}</th><td colspan="7">
        <div class="dash">근무기관 명: &nbsp;${esc(d.org)}</div>
        <div class="dash">도로명 주소: &nbsp;${esc(d.orgAddr)}</div></td></tr>
    <tr><th rowspan="2">전화 번호<br>E-mail</th><td class="center">직 장</td><td colspan="3">${esc(d.telWork)}</td>
        <td class="center">자 택</td><td colspan="2">${esc(d.telHome)}</td></tr>
    <tr><td colspan="4">E-mail: &nbsp;${esc(d.email)}</td><td class="center">휴대전화</td><td colspan="2">${esc(d.mobile)}</td></tr>
    <tr><th class="sp">${sp('생년월일')}</th><td colspan="7"><b><span class="red">*필수</span>(생년월일: ${esc(d.birth)})</b><br>
        <span class="small">「소득세법」제145조 및 164조」에 의거 기타소득을 위한 자료로 이용함</span></td></tr>
    <tr><th>강 의 료<br>입금 계좌</th><td colspan="7"><span class="red">*필수</span>(${esc(d.bank)}, &nbsp;계좌번호: <b>${esc(d.account)}</b>, &nbsp;예금주 성명: <b>${esc(d.holder)}</b> )</td></tr>
    <tr><th>개인정보 수집이용 동의<br><span class="small">(동의 내용 뒷면 붙임)</span></th><td colspan="7" class="agree">
        <div class="dash">개인정보 수집∙이용에 대한 동의함 ${chk(d.agree1, true)} &nbsp;동의하지 않음 ${chk(d.agree1, false)}</div>
        <div class="dash">고유식별정보 처리에 대한 동의함 ${chk(d.agree2, true)} &nbsp;동의하지 않음 ${chk(d.agree2, false)}</div>
        <div class="dash">기타 개인 정보 제공에 동의함 ${chk(d.agree3, true)} &nbsp;동의하지 않음 ${chk(d.agree3, false)}</div></td></tr>
    <tr><th>강의에 필요한<br>준 비 물</th><td colspan="7">${nl(d.supplies || '없음')}</td></tr>
    <tr><th class="sp">${sp('기타사항')}</th><td colspan="7" class="small blue">
        ‘공무원 행동강령’ 외부강의 등의 신고 관련하여 월3회 또는 6시간 초과시 소속기관장의 승인을 받아야함(내부결재 등)<br>
        *5급이하 공무원의 경우 박사학위 증명을 하면 강사비 지급기준이 상향될 수 있습니다.</td></tr>
  </table>
  <div class="foot">
    <div class="who">강의 원고 본인 확인 및 개인정보 동의자</div>
    <div class="signline"><b>성 명:</b><span class="nm">${esc(d.name)}</span><span class="sigbox">${sig}<span class="sigtxt">(서명)</span></span></div>
    <div class="date">${esc(fmtDate(d.printDate || d.signDate))}</div>
    <div class="to">충청남도교육감 &nbsp;귀하</div>
  </div>
</section>`;

    const page2 = `
<section class="cardpage consent">
  <h2>개인정보 수집∙이용 동의 내용</h2>
  <p class="small">※ 아래의 내용에 대하여 동의를 거부할 수 있으며, 다만, 동의가 없을 경우 이와 관련된 업무 진행이 불가능할 수 있음을 알려드립니다.</p>
  <h3>[개인정보 수집∙이용에 대한 동의]</h3>
  <table class="card">
    <colgroup><col style="width:22%"><col></colgroup>
    <tr><th>수집하는<br>개인정보 항목</th><td>성명, 생년월일, 주소, 휴대전화 번호, 계좌번호, 전화번호(자택, 직장), E-mail, 학력사항, 경력사항, 저서 등</td></tr>
    <tr><th>개인정보의<br>수집 및<br>이용 목적</th><td>제공하신 정보는 본인확인, 강사 소개, 강사 수당 송금 등을 위해서 사용합니다.<br>
      ① 본인 확인, 강사 소개에 이용 : 성명, 학력사항, 경력사항 등<br>
      ② 의사소통 및 정보 전달 등에 이용 : 성명, 주소, 휴대전화 번호, 전화번호, E-mail주소<br>
      ③ 교통비, 수당 등 지급금의 입금에 이용 : 생년월일, 계좌번호<br>
      ④ 단, 이용자의 기본적 인권 침해의 우려가 있는 민감한 개인정보 (인종 및 민족, 사상 및 신조, 정치적 성향 및 범죄기록 등)는 수집하지 않습니다.</td></tr>
    <tr><th>개인정보의<br>보유 및 이용 기간</th><td>${esc(C.RETENTION || '')}</td></tr>
  </table>
  <h3>[고유식별정보 처리에 대한 동의]</h3>
  <table class="card">
    <colgroup><col style="width:22%"><col></colgroup>
    <tr><th>수집하는<br>고유식별정보 항목</th><td>생년월일, 계좌번호 등</td></tr>
    <tr><th>고유식별정보의<br>수집 및 이용목적</th><td>본인확인, 강사 수당 지급 등</td></tr>
    <tr><th>고유식별정보의<br>보유 및 이용기간</th><td>${esc(C.UNIQUE_RETENTION || '')}</td></tr>
  </table>
  <p class="small">※ 개인정보 제공자가 동의한 내용 이외의 다른 목적으로 활용하지 않으며, 이용 목적이 변경될 시에는 개인정보보호법 제18조에 따라 별도의 동의를 받는 등 필요한 조치를 이행할 예정입니다.</p>
  <div class="foot consent-sign">
    <div class="who">본인은 위 개인정보 수집∙이용 및 고유식별정보 처리 내용을 확인하고 동의합니다.</div>
    <div class="date">${esc(fmtDate(d.printDate || d.signDate))}</div>
    <div class="signline"><b>동의자 성 명:</b><span class="nm">${esc(d.name)}</span><span class="sigbox">${sig}<span class="sigtxt">(서명)</span></span></div>
    <div class="to">충청남도교육감 &nbsp;귀하</div>
  </div>
</section>`;
    return page1 + page2;
  };

  window.fmtCardDate = fmtDate;

  window.CONSENT_HTML = function () {
    const tmp = document.createElement('div');
    tmp.innerHTML = window.renderCard({});
    const c = tmp.querySelector('.consent');
    c.querySelector('h2').remove();
    c.querySelector('.consent-sign').remove();
    return c.innerHTML;
  };
})();
