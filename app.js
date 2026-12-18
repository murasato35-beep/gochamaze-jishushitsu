/* ごちゃまぜベース 自習室システム 画面 */
(function () {
'use strict';

var LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
var API_URL = LOCAL ? '/api' : ((window.APP_CONFIG && window.APP_CONFIG.api) || '');
var WD = ['日', '月', '火', '水', '木', '金', '土'];
var $app = document.getElementById('app');

/* ───────── 共通 ───────── */

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function store(role, v) {
  var k = 'gb_' + role;
  if (v === undefined) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v));
}
function ymdParts(s) { var p = s.split('-'); return { y: +p[0], m: +p[1], d: +p[2] }; }
function wdOf(s) { var p = ymdParts(s); return new Date(p.y, p.m - 1, p.d).getDay(); }
function fmtD(s) { if (!s) return ''; var p = ymdParts(s); return p.m + '/' + p.d + '（' + WD[wdOf(s)] + '）'; }
function fmtDY(s) { if (!s) return ''; var p = ymdParts(s); return p.y + '年' + p.m + '月' + p.d + '日（' + WD[wdOf(s)] + '）'; }
function mins(hm) { if (!hm) return null; var p = hm.split(':'); return (+p[0]) * 60 + (+p[1]); }
function dur(a, b) { var x = mins(a), y = mins(b); if (x == null || y == null || y < x) return ''; var m = y - x; return (m >= 60 ? Math.floor(m / 60) + '時間' : '') + (m % 60 ? (m % 60) + '分' : (m >= 60 ? '' : '0分')); }
function durMin(a, b) { var x = mins(a), y = mins(b); return (x == null || y == null || y < x) ? 0 : y - x; }
function hmNow() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }

function toast(msg) {
  var t = document.getElementById('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2600);
}
function modal(html) {
  var m = document.getElementById('modal');
  if (html == null) { m.hidden = true; m.innerHTML = ''; return; }
  m.innerHTML = '<div class="mbox">' + html + '</div>'; m.hidden = false;
  return m;
}
document.getElementById('modal').addEventListener('click', function (e) { if (e.target.id === 'modal') modal(null); });

function qrSvg(text) {
  var q = qrcode(0, 'M'); q.addData(text); q.make();
  return q.createSvgTag(4, 4);
}

function api(a, data, role) {
  if (!API_URL) return Promise.reject(new Error('config.js にGASのURLが入っていません'));
  var body = Object.assign({ a: a }, data || {});
  if (role && body.t === undefined) { var s = store(role); if (s) body.t = s.t; }
  return fetch(API_URL, { method: 'POST', body: JSON.stringify(body), redirect: 'follow' })
    .then(function (r) { if (!r.ok) throw new Error('通信でエラーが起きました（' + r.status + '）'); return r.json(); })
    .then(function (j) {
      if (!j.ok) {
        var e = new Error(j.msg || 'エラーが起きました'); e.code = j.code;
        if (j.code === 'AUTH' && role) { store(role, null); setTimeout(route, 0); }
        throw e;
      }
      return j;
    }, function (e) {
      if (e && e.code) throw e;
      throw new Error(e && e.message && /config\.js|通信/.test(e.message) ? e.message : '通信できませんでした。電波のよい場所でもう一度お試しください');
    });
}

function busy(btn, on) { if (!btn) return; btn.disabled = on; if (on) { btn.dataset.t = btn.innerHTML; btn.innerHTML = '…'; } else if (btn.dataset.t) btn.innerHTML = btn.dataset.t; }

/* ───────── ルーティング ───────── */

var cur = { page: '' };
window.addEventListener('hashchange', route);

function route() {
  stopCamera();
  var h = location.hash.replace(/^#\/?/, '');
  var parts = h.split('/');
  var page = parts[0] || '';
  cur = { page: page, sub: parts[1] || '' };
  document.body.className = '';
  if (page === 'stu' || page === 'apply' || !page) document.body.className = 'theme-stu';
  if (page === 'apply') return applyView();
  if (page === 'consent') return consentView(cur.sub);
  if (page === 'stu') return store('stu') ? stuHome() : loginView('stu');
  if (page === 'gua') return store('gua') ? guaHome() : loginView('gua');
  if (page === 'staff') return store('staff') ? staffHome(cur.sub || 'today') : loginView('staff');
  if (page === 'kiosk') return store('kiosk') ? kioskHome() : kioskSetup();
  if (!page) {
    if (store('kiosk')) { location.hash = '#kiosk'; return; }
    if (store('stu')) { location.hash = '#stu'; return; }
    if (store('gua')) { location.hash = '#gua'; return; }
  }
  entry();
}

function entry() {
  $app.innerHTML = '<div class="wrap">' +
    '<div class="hero"><div class="logo">📚</div><h1>ごちゃまぜベース 自習室</h1><div class="muted">中学生・高校生のための自習室です</div></div>' +
    (API_URL ? '' : '<div class="err">config.js にGASのURLが入っていません（設定前の状態です）</div>') +
    '<div class="choice">' +
    '<button data-go="stu"><span class="ic">🎒</span><span><b>中学生・高校生</b><span class="muted">利用証・予約・自分の記録</span></span></button>' +
    '<button data-go="gua"><span class="ic">👪</span><span><b>保護者の方</b><span class="muted">お子さんのようす・予約・通知</span></span></button>' +
    '<button data-go="staff"><span class="ic">🧑‍💼</span><span><b>職員</b><span class="muted">運営・管理</span></span></button>' +
    '</div>' +
    '<button class="newbie" data-go="apply"><span class="ic">✍️</span><span><b>はじめての人の申込み</b><span class="muted">保護者の方の同意が必要です</span></span><span class="go">›</span></button>' +
    '<p class="muted small" style="margin-top:22px;text-align:center">受付用のiPadは、職員がログインして「この端末を受付にする」から設定します。</p>' +
    '</div>';
  $app.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { location.hash = '#' + b.dataset.go; }; });
}

var LOGIN_TXT = {
  stu: { t: '中学生・高校生のログイン', id: '利用者番号（例：12 または S0012）', pin: '暗証番号（4けた）', mode: 'numeric' },
  gua: { t: '保護者の方のログイン', id: '保護者ID（例：G0003）', pin: '暗証番号（6けた）', mode: 'numeric' },
  staff: { t: '職員のログイン', id: 'ログインID', pin: 'パスワード', mode: 'text' }
};

function loginView(kind) {
  var L = LOGIN_TXT[kind];
  $app.innerHTML = '<div class="top"><button data-back>‹ もどる</button><h1>' + esc(L.t) + '</h1></div><div class="wrap"><div class="card">' +
    '<form id="lf"><label class="f">' + esc(L.id) + '</label><input class="in" id="lid" autocomplete="username" autocapitalize="off" ' + (kind === 'stu' ? 'inputmode="text"' : '') + ' required>' +
    '<label class="f">' + esc(L.pin) + '</label><input class="in" id="lpin" type="password" autocomplete="current-password" ' + (L.mode === 'numeric' ? 'inputmode="numeric"' : '') + ' required>' +
    '<div id="lerr"></div><button class="btn block" style="margin-top:14px">ログイン</button></form>' +
    '<p class="muted small" style="margin-top:12px">' + (kind === 'staff' ? 'IDやパスワードがわからないときは、管理の職員に聞いてください。' : 'IDや暗証番号がわからないときは、自習室の職員に聞いてください。') + '</p>' +
    '</div></div>';
  $app.querySelector('[data-back]').onclick = function () { location.hash = ''; };
  document.getElementById('lf').onsubmit = function (e) {
    e.preventDefault();
    var b = e.target.querySelector('button'); busy(b, true);
    api('login', { kind: kind, id: document.getElementById('lid').value, pin: document.getElementById('lpin').value })
      .then(function (r) { store(kind, { t: r.t, id: r.id, name: r.name, role: r.role }); stuData = null; guaData = null; route(); })
      .catch(function (err) { busy(b, false); document.getElementById('lerr').innerHTML = '<div class="err">' + esc(err.message) + '</div>'; });
  };
}

function logout(role) {
  var s = store(role);
  if (s) api('logout', { t: s.t }).catch(function () {});
  store(role, null);
  location.hash = '';
  route();
}

/* ───────── 利用の申込み（中高生）・保護者の同意 ───────── */

var GRADES = ['中1', '中2', '中3', '高1', '高2', '高3'];

function applyView() {
  $app.innerHTML = '<header class="stop"><div><div class="brand">GOCHAMAZE BASE</div><h1>利用の申込み</h1></div><button class="ava" data-back aria-label="もどる">‹</button></header>' +
    '<div class="wrap sp"><div class="card">' +
    '<div class="steps"><div class="on"><b>1</b>あなたが申込み</div><div><b>2</b>保護者の方が同意</div><div><b>3</b>職員が確認して完了</div></div>' +
    '<form id="af" autocomplete="on">' +
    '<div class="sect">あなたのこと</div>' +
    '<label class="f">氏名</label><input class="in" id="an" maxlength="40" placeholder="例：宮 はなこ" required>' +
    '<label class="f">ふりがな</label><input class="in" id="ak" maxlength="40" placeholder="例：みや はなこ" required>' +
    '<label class="f">学校</label><input class="in" id="as" maxlength="40" placeholder="例：〇〇中学校" required>' +
    '<label class="f">学年</label><select class="in" id="ag" required><option value="">えらんでください</option>' + GRADES.map(function (g) { return '<option>' + g + '</option>'; }).join('') + '</select>' +
    '<div class="sect" style="margin-top:18px">申し込むこと（両方でもOK）</div>' +
    '<label class="ck"><input type="checkbox" id="awr" checked> 📖 自習室を使う</label>' +
    '<label class="ck"><input type="checkbox" id="awv"> 🤝 ボランティアとして参加する<span class="muted small">（子どもたちとの交流など）</span></label>' +
    '<div id="agrp" hidden><label class="f">学校の団体・グループ名（あれば）</label><input class="in" id="agr" maxlength="30" placeholder="例：サザンスパーク"></div>' +
    '<div class="sect" style="margin-top:18px">保護者の方のこと</div>' +
    '<label class="f">保護者の方の氏名</label><input class="in" id="agn" maxlength="40" required>' +
    '<label class="f">保護者の方のメールアドレス</label><input class="in" id="ae" type="email" inputmode="email" autocapitalize="off" maxlength="120" required>' +
    '<label class="f">もう一度（確認）</label><input class="in" id="ae2" type="email" inputmode="email" autocapitalize="off" maxlength="120" required>' +
    '<div class="hp" aria-hidden="true"><label>website</label><input id="aw" tabindex="-1" autocomplete="off"></div>' +
    '<label class="ck"><input type="checkbox" id="ac"> 申し込むことを、保護者の方に話しました</label>' +
    '<div id="aerr"></div><button class="btn block" style="margin-top:12px">申し込む</button></form>' +
    '<p class="muted small" style="margin-top:12px">送ると、保護者の方のメールに「同意のお願い」が届きます。保護者の方が同意し、職員が確かめたら、ログインの番号をメールでお知らせします。</p>' +
    '</div></div>';
  $app.querySelector('[data-back]').onclick = function () { location.hash = ''; };
  document.getElementById('awv').onchange = function (e) { document.getElementById('agrp').hidden = !e.target.checked; };
  document.getElementById('af').onsubmit = function (e) {
    e.preventDefault();
    var err = document.getElementById('aerr'), b = e.target.querySelector('button');
    var showErr = function (m) { err.innerHTML = '<div class="err">' + esc(m) + '</div>'; };
    if (val('ae').trim().toLowerCase() !== val('ae2').trim().toLowerCase()) return showErr('メールアドレスが2つで合っていません');
    var wr = document.getElementById('awr').checked, wv = document.getElementById('awv').checked;
    if (!wr && !wv) return showErr('「自習室を使う」か「ボランティアとして参加する」をえらんでください');
    if (!document.getElementById('ac').checked) return showErr('保護者の方に話してから申し込んでください（チェックを入れてください）');
    busy(b, true);
    api('apply', { name: val('an'), kana: val('ak'), school: val('as'), grade: val('ag'), gname: val('agn'), email: val('ae').trim(), website: val('aw'), wantRoom: wr, wantVol: wv, group: val('agr') })
      .then(function () {
        $app.querySelector('.wrap').innerHTML = '<div class="card soon"><div class="ic">📨</div><h2>申込みを受け付けました</h2>' +
          '<p>保護者の方のメール（' + esc(val('ae').trim()) + '）に、同意のお願いを送りました。</p>' +
          '<p class="muted">保護者の方が同意して、職員が確かめたら、ログインの番号がメールで届きます。<br>メールが届かないときは、迷惑メールのフォルダを見てもらうか、自習室の職員に声をかけてください。</p>' +
          '<button class="btn" data-home>はじめの画面へ</button></div>';
        $app.querySelector('[data-home]').onclick = function () { location.hash = ''; };
      })
      .catch(function (x) { busy(b, false); showErr(x.message); });
  };
}

function consentView(token) {
  $app.innerHTML = '<div class="top"><h1>👪 保護者の方の同意</h1></div><div class="wrap" id="cw"><div class="boot">読み込み中…</div></div>';
  var w = document.getElementById('cw');
  api('consentGet', { token: token }).then(function (r) {
    var c = r.child;
    var head = '<div class="card"><div class="muted small">' + esc(r.facility) + '</div><h2 style="margin:4px 0 8px">' + esc(c.name) + ' さんの利用申込み</h2>' +
      '<div class="muted">' + esc(c.kana) + '　' + esc(c.school) + ' ' + esc(c.grade) + '</div></div>';
    if (r.done) { w.innerHTML = head + '<div class="card"><div class="good">この申込みの同意はもう受け付けています（' + esc(r.status) + '）。職員が確かめたあと、ログインの番号をメールでお送りします。</div></div>'; return; }
    if (r.expired) { w.innerHTML = head + '<div class="card"><div class="err">同意の期限が過ぎました。お子さんにもう一度申し込んでもらうか、自習室の職員に声をかけてください。</div></div>'; return; }
    var toHtml = function (t) { return String(t || '').split('\n').map(function (l) {
      return /^■/.test(l) ? '<h4>' + esc(l.replace(/^■\s*/, '')) + '</h4>' : (l ? '<p>' + esc(l) + '</p>' : '');
    }).join(''); };
    var isVol = !!r.volConsentText;
    w.innerHTML = head +
      '<div class="card"><div class="muted small">申し込んだこと</div><b>' + esc(r.want) + '</b>' + (r.group ? '<span class="muted">（' + esc(r.group) + '）</span>' : '') + '</div>' +
      (r.consentText ? '<div class="card"><h2>自習室の同意書</h2><div class="consent">' + toHtml(r.consentText) + '</div></div>' : '') +
      (isVol ? '<div class="card"><h2>ボランティアの同意書</h2><div class="consent">' + toHtml(r.volConsentText) + '</div></div>' : '') +
      '<div class="card"><form id="cf">' +
      '<label class="f">保護者の方のお名前</label><input class="in" id="cn" maxlength="40" value="' + esc(r.gname) + '" required>' +
      '<label class="f">続柄</label><select class="in" id="cr" required><option value="">えらんでください</option>' + ['父', '母', '祖父', '祖母', 'その他'].map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select>' +
      '<label class="f">電話番号（緊急のときの連絡先）</label><input class="in" id="ct" type="tel" inputmode="tel" maxlength="20" placeholder="例：090-1234-5678" required>' +
      (r.notifyOn ? '<label class="f">入室・退室のお知らせメール</label><div class="radios"><label><input type="radio" name="cnt" value="する" checked> 受け取る</label><label><input type="radio" name="cnt" value="しない"> 受け取らない</label></div>' : '') +
      '<label class="f">活動の様子の写真を、法人の広報（ホームページ・広報誌・SNS）に載せること</label><div class="radios col">' +
      r.photoChoices.map(function (x, i) { return '<label><input type="radio" name="cph" value="' + esc(x) + '"' + (i === 2 ? ' checked' : '') + '> ' + esc(x) + '</label>'; }).join('') + '</div>' +
      '<label class="ck"><input type="checkbox" id="cg"> 私は ' + esc(c.name) + ' さんの保護者です</label>' +
      '<label class="ck"><input type="checkbox" id="ca"> 上の同意書を読み、内容に同意します</label>' +
      (isVol ? '<label class="ck"><input type="checkbox" id="cva"> ボランティアの同意書の内容を、本人と一緒に確かめました</label>' +
        '<label class="ck"><input type="checkbox" id="cia"> ボランティア保険に加入することに同意します</label>' : '') +
      '<div id="cerr"></div><button class="btn block" style="margin-top:12px">同意する</button></form>' +
      '<p class="muted small" style="margin-top:10px">同意した日時・お名前・同意書の版を記録します。あとから変えたいことがあれば、自習室の職員に伝えてください。</p></div>';
    document.getElementById('cf').onsubmit = function (e) {
      e.preventDefault();
      var b = e.target.querySelector('button'), nt = document.querySelector('input[name=cnt]:checked'), ph = document.querySelector('input[name=cph]:checked');
      busy(b, true);
      api('consentDo', { token: token, consentName: val('cn'), rel: val('cr'), tel: val('ct'), notify: nt ? nt.value : 'しない', photo: ph ? ph.value : '',
                         guardian: document.getElementById('cg').checked, agree: document.getElementById('ca').checked,
                         volAgree: isVol && document.getElementById('cva').checked, insAgree: isVol && document.getElementById('cia').checked })
        .then(function () {
          w.innerHTML = head + '<div class="card soon"><div class="ic">✅</div><h2>同意を受け付けました</h2><p>ありがとうございます。職員が内容を確かめたあと、ログインの番号をメールでお送りします。</p><p class="muted small">このページは閉じてかまいません。</p></div>';
          window.scrollTo(0, 0);
        })
        .catch(function (x) { busy(b, false); document.getElementById('cerr').innerHTML = '<div class="err">' + esc(x.message) + '</div>'; });
    };
  }).catch(function (e) { w.innerHTML = '<div class="card"><div class="err">' + esc(e.message) + '</div></div>'; });
}

/* ───────── カレンダー（中高生・保護者で共通） ───────── */

function calState(key) { calState[key] = calState[key] || { ym: null, sel: null }; return calState[key]; }

function calHtml(cal, who, sid) {
  cal.holdUntil = cal.holdUntil || (stuData && stuData.room && stuData.room.holdUntil) || (guaData && guaData.room && guaData.room.holdUntil) || '';
  var cs = calState(who);
  var map = {};
  cal.days.forEach(function (d) { map[d.date] = d; });
  var t = cal.today;
  if (!cs.ym) cs.ym = t.slice(0, 7);
  var minYm = cal.days.length ? cal.days[0].date.slice(0, 7) : t.slice(0, 7);
  if (minYm > t.slice(0, 7)) minYm = t.slice(0, 7);
  var maxYm = cal.to.slice(0, 7);
  var p = cs.ym.split('-'), y = +p[0], m = +p[1];
  var first = new Date(y, m - 1, 1).getDay(), last = new Date(y, m, 0).getDate();
  var h = '<div class="calhead"><button class="btn sm gray" data-cal="-1" ' + (cs.ym <= minYm ? 'disabled' : '') + '>‹</button><b>' + y + '年' + m + '月</b>' +
    '<button class="btn sm gray" data-cal="1" ' + (cs.ym >= maxYm ? 'disabled' : '') + '>›</button></div><div class="mcal">';
  WD.forEach(function (w, i) { h += '<div class="w' + (i === 0 ? ' su' : i === 6 ? ' sa' : '') + '">' + w + '</div>'; });
  for (var i = 0; i < first; i++) h += '<div></div>';
  for (var d = 1; d <= last; d++) {
    var k = cs.ym + '-' + ('0' + d).slice(-2), info = map[k], cls = 'md', mk = '';
    if (info && !info.closed) {
      cls += ' o';
      var mine = info.mine.indexOf(sid) >= 0, used = info.used.indexOf(sid) >= 0;
      if (k < t) { cls += ' p'; mk = used ? '<span class="mk us">済</span>' : ''; }
      else if (mine) mk = '<span class="mk me">✓予約</span>';
      else if (info.count >= info.cap) { cls += ' f'; mk = '<span class="mk fu">満</span>'; }
      else mk = '<span class="mk" style="color:#5b6773">' + (info.cap - info.count) + '席</span>';
    } else if (info && info.closed) { cls += ' x'; mk = '<span class="mk cl">休</span>'; }
    if (k === t) cls += ' t';
    if (cs.sel === k) cls += ' s';
    h += '<button class="' + cls + '" data-day="' + k + '" ' + (info ? '' : 'disabled') + '>' + d + mk + '</button>';
  }
  h += '</div><div class="legend"><span>水色＝開室日</span><span>✓予約＝予約ずみ</span><span>満＝予約でいっぱい</span><span>済＝使った日</span></div>';
  if (cs.sel && map[cs.sel]) {
    var di = map[cs.sel], mine2 = di.mine.indexOf(sid) >= 0;
    h += '<div class="mdet"><b>' + fmtDY(di.date) + '</b><br>';
    if (di.closed) h += '<span class="muted">この日は休室です' + (di.memo ? '（' + esc(di.memo) + '）' : '') + '</span>';
    else {
      h += '<span class="muted">' + esc(di.start) + '〜' + esc(di.end) + '　予約 ' + di.count + '/' + di.cap + '人</span>' + (di.memo ? '<br><span class="muted">' + esc(di.memo) + '</span>' : '') + '<div class="row" style="margin-top:8px">';
      if (di.date < cal.today) h += '<span class="muted">' + (di.used.indexOf(sid) >= 0 ? 'この日は自習室を使いました' : '過ぎた日です') + '</span>';
      else if (mine2) h += '<span class="pill ok">予約ずみ</span><button class="btn sm sub" data-unresv="' + di.date + '">予約を取り消す</button>';
      else if (di.count >= di.cap) h += '<span class="full">予約でいっぱいです</span><span class="muted small">予約しなくても、空いていれば使えます</span>';
      else h += '<button class="btn sm" data-resv="' + di.date + '">この日を予約する</button>';
      h += '</div>';
    }
    h += '</div>';
  }
  h += '<p class="muted small" style="margin:8px 0 0">予約はしなくても使えます。予約した日は、' + esc(cal.holdUntil || '') + 'までに来れば席が確保されています。</p>';
  return h;
}

function bindCal(root, who, onResv, onUnresv, rerender) {
  var cs = calState(who);
  root.querySelectorAll('[data-cal]').forEach(function (b) {
    b.onclick = function () {
      var p = cs.ym.split('-'), dt = new Date(+p[0], +p[1] - 1 + (+b.dataset.cal), 1);
      cs.ym = dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2); cs.sel = null; rerender();
    };
  });
  root.querySelectorAll('[data-day]').forEach(function (b) { b.onclick = function () { cs.sel = cs.sel === b.dataset.day ? null : b.dataset.day; rerender(); }; });
  root.querySelectorAll('[data-resv]').forEach(function (b) { b.onclick = function () { busy(b, true); onResv(b.dataset.resv).catch(function (e) { busy(b, false); toast(e.message); }); }; });
  root.querySelectorAll('[data-unresv]').forEach(function (b) {
    b.onclick = function () { if (!confirm(fmtD(b.dataset.unresv) + ' の予約を取り消しますか？')) return; busy(b, true); onUnresv(b.dataset.unresv).catch(function (e) { busy(b, false); toast(e.message); }); };
  });
}

function visitsHtml(visits) {
  if (!visits.length) return '<p class="muted">まだ記録はありません</p>';
  var ym = visits[0].date.slice(0, 7), mCount = {}, mMin = {};
  visits.forEach(function (v) { var k = v.date.slice(0, 7); mCount[k] = (mCount[k] || 0) + 1; mMin[k] = (mMin[k] || 0) + durMin(v.in, v.out); });
  var h = '<div class="muted small">' + (+ym.slice(5)) + '月：' + mCount[ym] + '回・' + Math.round(mMin[ym] / 6) / 10 + '時間</div><ul class="list">';
  visits.slice(0, 30).forEach(function (v) {
    h += '<li><span>' + fmtD(v.date) + '</span><span>' + esc(v.in) + '〜' + (v.out ? esc(v.out) : '<span class="pill ok">在室中</span>') + '</span><span class="muted">' + dur(v.in, v.out) + '</span></li>';
  });
  return h + '</ul>';
}

function roomHtml(room) {
  if (!room.open) return '<div class="status"><span class="dot">🌙</span><div><b>今日は開室日ではありません</b><div class="muted small">カレンダーで開室日を見てね</div></div></div>';
  var full = room.seats <= 0;
  return '<div class="row" style="justify-content:space-between"><div><div class="muted small">今日の自習室　' + esc(room.start) + '〜' + esc(room.end) + '</div>' +
    '<div class="seats">' + (full ? '<span class="n full">満席</span>' : '<span>空き</span><span class="n">' + room.seats + '</span><span>席</span>') + '</div></div>' +
    '<div class="muted small" style="text-align:right">在室 ' + room.inRoom + '/' + room.cap + '人' + (room.holdOn && room.held ? '<br>予約の席 ' + room.held + '（' + esc(room.holdUntil) + 'まで）' : '') + '</div></div>';
}

/* ───────── 中高生 ───────── */

var stuData = null;
var STU_TABS = [['home', '🏠', 'ホーム'], ['find', '🔍', '活動を探す'], ['room', '📖', '自習室'], ['rec', '🏅', '活動記録'], ['my', '👤', 'マイページ']];
var STU_TITLE = { home: 'ごちゃまぜベース', find: '活動を探す', room: '自習室', rec: '活動記録', my: 'マイページ' };

function stuTab() { var t = cur.sub || 'home'; return STU_TITLE[t] ? t : 'home'; }

function stuHome() {
  var tab = stuTab();
  var myName = (store('stu') || {}).name || '';
  $app.innerHTML = '<header class="stop"><div><div class="brand">GOCHAMAZE BASE</div><h1>' + esc(STU_TITLE[tab]) + '</h1></div><button class="ava" data-tab="my" aria-label="マイページ">' + esc((String(myName).split(/[\s　]+/).slice(-1)[0] || '・').charAt(0)) + '</button></header>' +
    '<div class="wrap sp" id="sw"><div class="boot">読み込み中…</div></div>' +
    '<nav class="bnav">' + STU_TABS.map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '"><span class="i">' + t[1] + '</span>' + t[2] + '</button>'; }).join('') + '</nav>';
  $app.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { location.hash = '#stu/' + b.dataset.tab; }; });
  if (tab === 'find') { stuRender(); return; }
  if (tab === 'rec') { stuVolLoad(); return; }
  var load = stuData && Date.now() - stuData._at < 20000 ? Promise.resolve(stuData) : api('stuMe', {}, 'stu').then(function (r) { r._at = Date.now(); stuData = r; return r; });
  load.then(stuRender).catch(function (e) { var w = document.getElementById('sw'); if (w) w.innerHTML = '<div class="err">' + esc(e.message) + '</div><button class="btn" onclick="location.reload()">もう一度</button>'; });
}

function stuReload() { return api('stuMe', {}, 'stu').then(function (x) { x._at = Date.now(); stuData = x; stuRender(); }); }

function myHold(r) {
  var st = r.status;
  if (st.reservedToday && !st.inRoom && !st.today.length && r.room.open && r.room.holdOn) return '<div class="good small" style="margin:8px 0 0">今日は予約しています。' + esc(r.room.holdUntil) + 'までに来れば、満席でもあなたの席は空いています。</div>';
  return '';
}

function soon(icon, title, lines) {
  return '<div class="card soon"><div class="ic">' + icon + '</div><div class="sect" style="margin:6px 0 2px">COMING SOON</div><h2>' + esc(title) + '</h2><div class="pill warn" style="font-size:14px">今後、作成予定</div>' +
    '<p class="muted">' + lines.map(esc).join('<br>') + '</p></div>';
}

function stuRender() {
  var w = document.getElementById('sw');
  if (!w) return;
  var tab = stuTab(), r = stuData, h = '';
  if (tab === 'find') {
    h = soon('🔍', '活動を探す', ['地域のボランティア・職業体験・イベントを探して、', 'このアプリから申し込めるようになります。', 'いまは準備中です。お楽しみに！']);
  } else if (tab === 'rec') {
    var V = stuVolData;
    if (V && V.vol) h = stuVolHtml(V);
    h += soon('🏅', V && V.vol ? 'ポイント・いろいろな活動の記録' : '活動記録', ['参加した活動やボランティアの記録、', 'がんばりのポイント、参加証明書を', 'ここで見られるようになります。いまは準備中です。']);
  } else if (tab === 'home') {
    var st = r.status, nm = String(r.me.name).split(/[\s　]+/).slice(-1)[0];
    var nextMine = r.cal.days.filter(function (d) { return d.date >= r.cal.today && !d.closed && d.mine.indexOf(r.me.id) >= 0; })[0];
    var nextOpen = r.cal.days.filter(function (d) { return d.date >= r.cal.today && !d.closed; })[0];
    var R = r.room, full = R.open && R.seats <= 0;
    h += '<section class="shero"><div class="hdate">' + fmtD(r.cal.today) + '</div><div class="hhi">Hi, ' + esc(nm) + '!</div>' +
      '<div class="hsub">' + (st.inRoom ? '自習室で集中中 ✍️ ' + esc(st.since) + '〜' : R.open ? (R.seats > 0 ? '今日は自習室あいてるよ' : '今日の自習室は満席みたい') : '今日は自習室おやすみ') + '</div>' +
      '<div class="hchip ' + (st.inRoom ? 'live' : '') + '"><span class="dotc"></span>' + (st.inRoom ? 'IN ROOM' : 'NOT IN ROOM') + '</div>' +
      '<button class="hcta" data-go="room">🪪 利用証を出す</button></section>';
    if (!r.consent) h += '<div class="note">保護者の同意書がまだ届いていません。届くと、受付と予約ができるようになります。</div>';
    h += '<div class="grid2"><div class="card stat"><div class="lab">今日の空き席</div>' + (R.open ? (full ? '<div class="big ng">満席</div>' : '<div class="big">' + R.seats + '<small>席</small></div>') : '<div class="big mute">—</div>') +
      '<div class="muted small">' + (R.open ? esc(R.start) + '〜' + esc(R.end) + '・在室 ' + R.inRoom + '/' + R.cap : '開室日ではありません') + '</div></div>' +
      '<div class="card stat"><div class="lab">次の予定</div>' + (nextMine ? '<div class="big sm">' + fmtD(nextMine.date) + '</div><div class="small"><span class="pill ok">予約ずみ</span></div>' :
        nextOpen ? '<div class="big sm">' + fmtD(nextOpen.date) + '</div><div class="muted small">' + esc(nextOpen.start) + '〜 開室</div>' : '<div class="big mute">—</div>') + '</div></div>';
    h += myHold(r);
    h += '<button class="card rowlink" data-go="room"><span class="ic">📅</span><span class="grow"><b>カレンダーで予約</b><span class="muted small">予約しなくても、空いていれば使えるよ</span></span><span class="arr">›</span></button>';
    if (r.vol) h += '<button class="card rowlink" data-go="rec"><span class="ic">🤝</span><span class="grow"><b>ボランティア</b><span class="muted small">「行きます」の予定・来所の記録</span></span><span class="arr">›</span></button>';
    h += '<div class="sect">COMING SOON</div><div class="grid2">' +
      '<button class="card tile" data-go="find"><span class="ic">🔍</span><b>活動を探す</b><span class="muted small">ボランティア・職業体験</span><span class="pill warn">今後、作成予定</span></button>' +
      '<button class="card tile" data-go="rec"><span class="ic">🏅</span><b>活動記録</b><span class="muted small">ポイント・証明書</span><span class="pill warn">今後、作成予定</span></button></div>';
  } else if (tab === 'room') {
    var s2 = r.status;
    if (!r.consent) h += '<div class="note">保護者の同意書がまだ届いていません。届くと、受付と予約ができるようになります。</div>';
    h += '<section class="mcard"><div class="mtop"><span>GOCHAMAZE BASE</span><span>STUDY ROOM PASS</span></div>' +
      '<div class="mbody"><div class="qr" id="myqr" title="タップで大きく">' + qrSvg('GB1:' + r.card) + '</div>' +
      '<div class="minfo"><div class="mname">' + esc(r.me.name) + '</div><div class="mid">' + esc(r.me.id) + '</div><div class="mtip">受付のiPadのカメラにQRを向けてね<br>タップで大きくなるよ</div></div></div></section>';
    h += '<div class="card"><div class="status" style="margin-bottom:8px"><span class="dot">' + (s2.inRoom ? '🟢' : '⚪') + '</span><div><b>' + (s2.inRoom ? '自習室にいます（' + esc(s2.since) + '〜）' : '自習室にいません') + '</b>' +
      (s2.today.length ? '<div class="muted small">今日：' + s2.today.map(function (v) { return esc(v.in) + '〜' + esc(v.out || ''); }).join('、') + '</div>' : '') + '</div></div>' + roomHtml(r.room) + myHold(r) + '</div>';
    h += '<div class="card"><h2>📅 開室日と予約</h2><div id="cal">' + calHtml(r.cal, 'stu', r.me.id) + '</div></div>';
    h += '<div class="card"><h2>📝 自習室の利用記録</h2>' + visitsHtml(r.visits) + '</div>';
  } else if (tab === 'my') {
    h += '<div class="card"><h2>わたしの情報</h2><ul class="list"><li><span class="muted">名前</span><span>' + esc(r.me.name) + '</span></li><li><span class="muted">利用者番号</span><span>' + esc(r.me.id) + '</span></li>' +
      '<li><span class="muted">学校・学年</span><span>' + esc(r.me.school) + ' ' + esc(r.me.grade) + '</span></li><li><span class="muted">保護者の同意書</span><span>' + (r.consent ? '<span class="pill ok">受け取りずみ</span>' : '<span class="pill ng">まだ</span>') + '</span></li></ul>' +
      '<p class="muted small" style="margin:8px 0 0">名前や学校がちがうときは、自習室の職員に伝えてね。</p></div>';
    h += '<div class="card"><h2>こまったときは</h2><ul class="list small"><li>暗証番号を忘れた → 職員に言うと新しい番号をもらえます</li><li>利用証をなくした → 職員に言うと作り直せます（前のQRは使えなくなります）</li><li>スマホを替えた → 新しいスマホでログインし直してね</li></ul></div>';
    h += '<div class="card"><h2>ホーム画面に追加</h2><p class="muted small" style="margin:0 0 8px">ホーム画面に追加すると、次から1タップで開けます。</p><ul class="list small">' +
      '<li><span><b>iPhone</b>（Safari）：下の共有ボタン（□↑）→「ホーム画面に追加」→「追加」</span></li>' +
      '<li><span><b>Android</b>（Chrome）：右上の「︙」→「ホーム画面に追加」（「アプリをインストール」と出ることもあります）→「追加」</span></li></ul></div>';
    h += '<button class="btn sub block" id="sout">ログアウト</button>';
  }
  w.innerHTML = h;
  w.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { location.hash = '#stu/' + b.dataset.go; }; });
  var so = document.getElementById('sout');
  if (so) so.onclick = function () { if (confirm('ログアウトしますか？')) { stuData = null; logout('stu'); } };
  var q = document.getElementById('myqr');
  if (q) q.onclick = function () {
    var ov = document.createElement('div'); ov.className = 'bigqr';
    ov.innerHTML = '<div class="qr">' + qrSvg('GB1:' + r.card) + '</div><b style="font-size:22px">' + esc(r.me.name) + '</b><div class="muted">画面を明るくして、受付のiPadに見せてね</div><button class="btn gray">とじる</button>';
    ov.onclick = function () { ov.remove(); };
    document.body.appendChild(ov);
  };
  bindVolForm(w);
  var c = document.getElementById('cal');
  if (c) bindCal(c, 'stu',
    function (d) { return api('stuResv', { date: d }, 'stu').then(function () { toast(fmtD(d) + ' を予約しました'); return stuReload(); }); },
    function (d) { return api('stuUnresv', { date: d }, 'stu').then(function () { toast('予約を取り消しました'); return stuReload(); }); }, stuRender);
}

/* 中高生：ボランティア（活動記録タブ） */
var stuVolData = null;
function stuVolLoad() {
  api('stuVol', {}, 'stu').then(function (r) { stuVolData = r; stuRender(); })
    .catch(function (e) { var w = document.getElementById('sw'); if (w) w.innerHTML = '<div class="err">' + esc(e.message) + '</div>'; });
}

function stuVolHtml(V) {
  var v = V.vol, c = v.check, T = V.totals, h = '';
  var item = function (ok, label) { return '<li><span>' + label + '</span>' + (ok ? '<span class="pill ok">OK</span>' : '<span class="pill ng">まだ</span>') + '</li>'; };
  h += '<section class="mcard vcard"><div class="mtop"><span>GOCHAMAZE BASE</span><span>VOLUNTEER</span></div>' +
    '<div class="vstat"><div><b>' + T.days + '</b><span>日</span></div><div><b>' + Math.round(T.minutes / 6) / 10 + '</b><span>時間</span></div><div><b>' + T.times + '</b><span>回</span></div></div>' +
    '<div class="mtip" style="text-align:center">' + (v.group ? esc(v.group) + '・' : '') + (c.ready ? (V.now ? 'いま活動中です 🟢' : '活動できます') : '手続きがすむと活動できます') + '</div></section>';
  if (!c.ready) h += '<div class="card"><h2>手続き</h2><ul class="list">' + item(c.selfOk, '本人の同意書') + item(c.guaOk, '保護者の同意') + item(c.ins, 'ボランティア保険' + (v.insUntil ? '（' + esc(v.insUntil) + 'まで）' : '')) + item(c.tel, '連絡先') +
    (c.active ? '' : '<li><span>状態</span><span class="pill">' + esc(v.status) + '</span></li>') + '</ul><p class="muted small" style="margin:6px 0 0">わからないことは職員に聞いてね。</p></div>';
  else if (c.insSoon) h += '<div class="note">ボランティア保険が ' + esc(v.insUntil) + ' で切れます。続けるときは職員に声をかけてね。</div>';
  var maxD = V.today ? V.today : '';
  h += '<div class="card"><h2>🗓 「行きます」の予定</h2><p class="muted small" style="margin:0 0 8px">来る日が決まったら入れてね。前の日でも、当日でもOK。職員の画面に出ます。</p>' +
    '<form id="vpf" class="vpf"><input class="in" type="date" id="vpd" min="' + esc(maxD) + '" value="' + esc(maxD) + '" required><input class="in" type="time" id="vpt" value="17:00"><input class="in" id="vpn" maxlength="60" placeholder="ひとこと（例：部活のあと）"><button class="btn">入れる</button></form>' +
    (V.plans.length ? '<ul class="list" style="margin-top:8px">' + V.plans.map(function (p) { return '<li><span>' + fmtD(p.date) + ' ' + esc(p.time) + '</span><span class="muted small">' + esc(p.note) + '</span><button class="btn sm gray" data-unplan="' + p.date + '">取消</button></li>'; }).join('') + '</ul>' : '<p class="muted small" style="margin:8px 0 0">予定はまだありません</p>') + '</div>';
  h += '<div class="card"><h2>📝 来所の記録</h2>' + visitsHtml(V.visits) + '<p class="muted small" style="margin:6px 0 0">活動証明書がほしいときは、職員に言ってね。</p></div>';
  return h;
}

function bindVolForm(w) {
  var f = w.querySelector('#vpf');
  if (f) f.onsubmit = function (e) {
    e.preventDefault(); var b = f.querySelector('button'); busy(b, true);
    api('stuPlan', { date: val('vpd'), time: val('vpt'), note: val('vpn') }, 'stu').then(function () { toast(fmtD(val('vpd')) + ' の予定を入れました'); stuVolLoad(); })
      .catch(function (x) { busy(b, false); toast(x.message); });
  };
  w.querySelectorAll('[data-unplan]').forEach(function (b) {
    b.onclick = function () { if (!confirm(fmtD(b.dataset.unplan) + ' の予定を取り消しますか？')) return; busy(b, true); api('stuUnplan', { date: b.dataset.unplan }, 'stu').then(stuVolLoad).catch(function (x) { busy(b, false); toast(x.message); }); };
  });
}

/* ───────── 保護者 ───────── */

var guaData = null, guaSel = null;
function guaHome() {
  $app.innerHTML = '<div class="top"><h1>👪 自習室（保護者）</h1><span class="who">' + esc((store('gua') || {}).name || '') + ' 様</span><button data-out>ログアウト</button></div><div class="wrap" id="gw"><div class="boot">読み込み中…</div></div>';
  $app.querySelector('[data-out]').onclick = function () { if (confirm('ログアウトしますか？')) logout('gua'); };
  guaLoad();
}
function guaLoad() {
  return api('guaMe', {}, 'gua').then(function (r) { guaData = r; if (!guaSel || !r.children.some(function (c) { return c.info.id === guaSel; })) guaSel = r.children[0] && r.children[0].info.id; guaRender(); })
    .catch(function (e) { var w = document.getElementById('gw'); if (w) w.innerHTML = '<div class="err">' + esc(e.message) + '</div><button class="btn" onclick="location.reload()">もう一度</button>'; });
}
function guaRender() {
  var r = guaData, w = document.getElementById('gw');
  if (!w) return;
  if (!r.children.length) { w.innerHTML = '<div class="card">お子さんがまだ登録されていません。自習室の職員にお問い合わせください。</div>'; return; }
  var c = r.children.filter(function (x) { return x.info.id === guaSel; })[0] || r.children[0];
  var h = '';
  if (r.children.length > 1) h += '<div class="tabs">' + r.children.map(function (x) { return '<button data-kid="' + x.info.id + '" class="' + (x.info.id === c.info.id ? 'on' : '') + '">' + esc(x.info.name) + '</button>'; }).join('') + '</div>';
  var st = c.status;
  h += '<div class="card"><div class="muted small">' + esc(c.info.name) + 'さん（' + esc(c.info.school) + ' ' + esc(c.info.grade) + '）</div>' +
    '<div class="status" style="margin-top:4px"><span class="dot">' + (st.inRoom ? '🟢' : '⚪') + '</span><div><b>' + (st.inRoom ? '自習室にいます（' + esc(st.since) + 'に入室）' : 'いまは自習室にいません') + '</b>' +
    '<div class="muted small">' + (st.today.length ? '今日：' + st.today.map(function (v) { return esc(v.in) + ' 入室' + (v.out ? '・' + esc(v.out) + ' 退室' : ''); }).join('／') : '今日はまだ来ていません') + (st.reservedToday ? '　<span class="pill ok">今日の予約あり</span>' : '') + '</div></div></div>' +
    '<button class="btn sm gray" id="grel" style="margin-top:8px">↻ 最新にする</button></div>';
  if (!c.consent) h += '<div class="note">同意書をまだ受け取っていません。自習室に提出いただくと、受付と予約ができるようになります。</div>';
  h += '<div class="card">' + roomHtml(r.room) + '</div>';
  h += '<div class="card"><h2>📅 開室日と予約（' + esc(c.info.name) + 'さん）</h2><div id="cal">' + calHtml(r.cal, 'gua', c.info.id) + '</div></div>';
  h += '<div class="card"><h2>📝 利用の記録</h2>' + visitsHtml(c.visits) + '</div>';
  h += '<div class="card"><h2>✉️ 入退室メール</h2>' + (r.notifyOn ? '<div class="switch"><div>入室・退室のたびにメールを受け取る<div class="muted small">送り先：' + esc(r.me.email || '（メール未登録）') + '</div></div><button class="tog ' + (r.me.notify ? 'on' : '') + '" id="gnt" aria-label="切りかえ"></button></div>' +
    (r.me.email ? '' : '<div class="note">メールアドレスが登録されていません。職員にお伝えください。</div>') : '<p class="muted">いまは入退室メールを送っていません。</p>') + '</div>';
  h += '<p class="muted small">ご不明な点は自習室の職員にお問い合わせください。</p>';
  w.innerHTML = h;
  w.querySelectorAll('[data-kid]').forEach(function (b) { b.onclick = function () { guaSel = b.dataset.kid; calState('gua').sel = null; guaRender(); }; });
  document.getElementById('grel').onclick = function () { guaLoad().then(function () { toast('最新にしました'); }); };
  var nt = document.getElementById('gnt');
  if (nt) nt.onclick = function () { nt.disabled = true; api('guaNotify', { on: !r.me.notify }, 'gua').then(function (x) { r.me.notify = x.notify; toast(x.notify ? 'メールを受け取ります' : 'メールを止めました'); guaRender(); }).catch(function (e) { nt.disabled = false; toast(e.message); }); };
  bindCal(document.getElementById('cal'), 'gua',
    function (d) { return api('guaResv', { sid: c.info.id, date: d }, 'gua').then(function () { toast(fmtD(d) + ' を予約しました'); return guaLoad(); }); },
    function (d) { return api('guaUnresv', { sid: c.info.id, date: d }, 'gua').then(function () { toast('予約を取り消しました'); return guaLoad(); }); }, guaRender);
}

/* ───────── 受付 iPad ───────── */

function kioskSetup() {
  var st = store('staff');
  $app.innerHTML = '<div class="top"><button data-back>‹ もどる</button><h1>受付iPadの設定</h1></div><div class="wrap"><div class="card">' +
    '<p>この端末を、自習室の受付として使えるようにします。職員のIDとパスワードを入れてください。</p>' +
    '<form id="kf">' + (st ? '<div class="good">' + esc(st.name) + ' さんとしてログイン中です</div>' :
      '<label class="f">職員のログインID</label><input class="in" id="kid" autocapitalize="off" required><label class="f">パスワード</label><input class="in" id="kpw" type="password" required>') +
    '<label class="f">端末の名前</label><input class="in" id="klabel" value="受付iPad" required>' +
    '<div id="kerr"></div><button class="btn block" style="margin-top:14px">この端末を受付にする</button></form>' +
    '<p class="muted small">設定のあとは、iPadの「アクセスガイド」でこの画面から出られないようにしておくと安心です。</p></div></div>';
  $app.querySelector('[data-back]').onclick = function () { location.hash = st ? '#staff/settings' : ''; };
  document.getElementById('kf').onsubmit = function (e) {
    e.preventDefault();
    var b = e.target.querySelector('button'); busy(b, true);
    var label = document.getElementById('klabel').value;
    var p = st ? Promise.resolve({ t: st.t, temp: false }) :
      api('login', { kind: 'staff', id: document.getElementById('kid').value, pin: document.getElementById('kpw').value }).then(function (r) { return { t: r.t, temp: true }; });
    p.then(function (s) {
      return api('sKioskMake', { t: s.t, label: label }).then(function (k) {
        if (s.temp) api('logout', { t: s.t }).catch(function () {});
        store('kiosk', { t: k.t, label: k.label });
        location.hash = '#kiosk'; route();
      });
    }).catch(function (err) { busy(b, false); document.getElementById('kerr').innerHTML = '<div class="err">' + esc(err.message) + '</div>'; });
  };
}

var K = { room: null, facility: '', appUrl: '', busy: false, lastCode: '', lastAt: 0, facing: localStorage.getItem('gb_facing') || 'user', resTimer: null };
var cam = { stream: null, timer: null, video: null, canvas: null };

function stopCamera() {
  if (cam.timer) { clearInterval(cam.timer); cam.timer = null; }
  if (cam.stream) { cam.stream.getTracks().forEach(function (t) { t.stop(); }); cam.stream = null; }
  if (K.clockTimer) { clearInterval(K.clockTimer); K.clockTimer = null; }
  if (K.pollTimer) { clearInterval(K.pollTimer); K.pollTimer = null; }
  if (K.resTimer) { clearTimeout(K.resTimer); K.resTimer = null; }
}

function kioskHome() {
  var ks = store('kiosk');
  $app.innerHTML = '<div class="kiosk">' +
    '<div class="khead"><h1>📚 <span id="kfac">自習室</span> 受付</h1><div class="kclock" id="kclock"></div></div>' +
    '<div class="kbody"><div class="kcam" id="kcam"><div class="msg">カメラを準備しています…</div></div>' +
    '<div class="kside"><div class="kbox kseat" id="kseat">…</div>' +
    '<button class="kbtn" id="kpinbtn">🔢 番号で受付する</button>' +
    '<div class="kbox small">利用証（カード）か、スマホのデジタル利用証のQRコードをカメラに向けてください。<br>入るときも、帰るときも同じです。</div>' +
    '</div></div>' +
    '<div class="kfoot"><div><button class="kbtn ghost" id="kcfg" style="font-size:13px;padding:6px 12px;width:auto">⚙</button> <span id="klabel">' + esc(ks.label || '') + '</span></div>' +
    '<div class="row" style="align-items:flex-end"><div style="text-align:right">スマホで<br>アプリを開く</div><div class="appqr" id="kappqr"></div></div></div>' +
    '</div>';
  var tick = function () { var d = new Date(); var c = document.getElementById('kclock'); if (c) c.textContent = (d.getMonth() + 1) + '/' + d.getDate() + '（' + WD[d.getDay()] + '） ' + hmNow(); };
  tick(); K.clockTimer = setInterval(tick, 10000);
  document.getElementById('kpinbtn').onclick = kioskPin;
  document.getElementById('kcfg').onclick = kioskConfig;
  kioskStatus();
  K.pollTimer = setInterval(kioskStatus, 60000);
  startCamera();
}

function kioskStatus() {
  return api('kStatus', {}, 'kiosk').then(function (r) {
    K.room = r.room; K.facility = r.facility; K.appUrl = r.appUrl || (location.origin + location.pathname);
    var f = document.getElementById('kfac'); if (f) f.textContent = r.facility;
    var q = document.getElementById('kappqr'); if (q && !q.dataset.u) { q.innerHTML = qrSvg(K.appUrl); q.dataset.u = 1; q.firstChild.style.width = '100%'; q.firstChild.style.height = '100%'; }
    kioskSeat();
  }).catch(function (e) { var s = document.getElementById('kseat'); if (s) s.innerHTML = '<b>つながりません</b><div class="small">' + esc(e.message) + '</div>'; });
}

function kioskSeat() {
  var s = document.getElementById('kseat'), r = K.room;
  if (!s || !r) return;
  if (!r.open) { s.className = 'kbox kseat'; s.innerHTML = '<b style="font-size:22px">今日は開室日ではありません</b>'; return; }
  var full = r.seats <= 0;
  s.className = 'kbox kseat' + (full ? ' fullbox' : '');
  s.innerHTML = '<div class="small">今日 ' + esc(r.start) + '〜' + esc(r.end) + '　在室 ' + r.inRoom + '/' + r.cap + '人</div>' +
    (full ? '<div class="n">満席</div><div class="small">' + (r.holdOn && r.held ? '予約した人の席を ' + esc(r.holdUntil) + ' まで空けています' : '空きが出るまで待ってね') + '</div>'
      : '<div><span class="n">' + r.seats + '</span> 席あいています</div>' + (r.holdOn && r.held ? '<div class="small">予約した人の席 ' + r.held + '（' + esc(r.holdUntil) + 'まで）</div>' : ''));
}

function startCamera() {
  var box = document.getElementById('kcam');
  if (!box) return;
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { box.innerHTML = '<div class="msg">この端末ではカメラが使えません。<br>「番号で受付する」を使ってください。</div>'; return; }
  navigator.mediaDevices.getUserMedia({ video: { facingMode: K.facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }).then(function (stream) {
    if (location.hash.indexOf('#kiosk') !== 0) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
    cam.stream = stream;
    box.innerHTML = '<video playsinline muted autoplay class="' + (K.facing === 'user' ? 'mirror' : '') + '"></video><div class="frame"></div><div class="hint">QRコードを四角の中に</div>';
    var v = box.querySelector('video'); v.srcObject = stream; v.play();
    cam.video = v; cam.canvas = cam.canvas || document.createElement('canvas');
    cam.timer = setInterval(scanFrame, 250);
  }).catch(function (e) {
    box.innerHTML = '<div class="msg">カメラを使えませんでした（' + esc(e.name) + '）。<br>iPadの設定でカメラを「許可」にするか、「番号で受付する」を使ってください。<br><button class="kbtn ghost" style="margin-top:12px;width:auto" onclick="location.reload()">もう一度</button></div>';
  });
}

function scanFrame() {
  var v = cam.video;
  if (!v || v.readyState < 2 || K.busy || document.querySelector('.kres') || !document.getElementById('modal').hidden) return;
  var w = v.videoWidth, h = v.videoHeight;
  if (!w) return;
  var size = Math.min(w, h), sx = (w - size) / 2, sy = (h - size) / 2, out = Math.min(size, 720);
  var c = cam.canvas; c.width = out; c.height = out;
  var cx = c.getContext('2d', { willReadFrequently: true });
  cx.drawImage(v, sx, sy, size, size, 0, 0, out, out);
  var img = cx.getImageData(0, 0, out, out);
  var code = jsQR(img.data, out, out, { inversionAttempts: 'dontInvert' });
  if (!code || !code.data) return;
  var now = Date.now();
  if (code.data === K.lastCode && now - K.lastAt < 8000) return;
  K.lastCode = code.data; K.lastAt = now;
  if (!/^GB1:/.test(code.data)) { kioskResult({ error: 'ごちゃまぜベースの利用証のQRコードではないようです' }); return; }
  K.busy = true;
  api('kScan', { code: code.data }, 'kiosk').then(kioskResult).catch(function (e) { kioskResult({ error: e.message }); }).then(function () { K.busy = false; });
}

function kioskResult(r) {
  var old = document.querySelector('.kres'); if (old) old.remove();
  if (r.room) { K.room = r.room; kioskSeat(); }
  var cls = 'ng', h = '';
  if (r.error) { h = '<div class="big">⚠️</div><div class="mid">' + esc(r.error) + '</div>'; }
  else {
    var a = r.result.action, nm = esc(r.first || r.name), vol = r.result.vol;
    if (a === 'choose') { cls = 'same'; h = '<div class="big">' + nm + 'さん、今日はどっち？</div><div class="kchoose"><button data-km="room">📖<br>自習室</button><button data-km="vol">🤝<br>ボランティア</button></div>'; }
    else if (vol && a === 'in') { cls = 'in'; h = '<div class="big">ようこそ、' + nm + 'さん</div><div class="mid">' + esc(r.result.time) + ' ボランティアで来所しました。今日もよろしくね</div>'; }
    else if (vol && a === 'out') { cls = 'out'; h = '<div class="big">ありがとう、' + nm + 'さん</div><div class="mid">' + esc(r.result.time) + ' ボランティアを終えました。気をつけて帰ってね</div>'; }
    else if (vol && a === 'same') { cls = 'same'; h = '<div class="big">' + nm + 'さん、受付ずみです</div><div class="mid">' + esc(r.result.time) + ' に受け付けました（ボランティア）</div>'; }
    else if (a === 'in') { cls = 'in'; h = '<div class="big">こんにちは、' + nm + 'さん</div><div class="mid">' + esc(r.result.time) + ' 入室しました</div>'; }
    else if (a === 'out') { cls = 'out'; h = '<div class="big">おつかれさま、' + nm + 'さん</div><div class="mid">' + esc(r.result.time) + ' 退室しました。気をつけて帰ってね</div>'; }
    else if (a === 'same') { cls = 'same'; h = '<div class="big">' + nm + 'さん、受付ずみです</div><div class="mid">' + esc(r.result.time) + ' に受け付けました</div>'; }
    else if (a === 'full') { cls = 'ng'; h = '<div class="big">ごめんね、' + nm + 'さん</div><div class="mid">いまは満席です（定員' + r.result.cap + '人）。見守りの人に声をかけてね</div>'; }
    else if (a === 'closed') { cls = 'ng'; h = '<div class="big">今日は開室日ではありません</div><div class="mid">カレンダーで開室日を見てね</div>'; }
    if (r.next && r.next.length && a !== 'closed') {
      h += '<div class="mid" style="margin-top:14px;font-size:20px">次も来る？ 予約できます（しなくても使えます）</div><div class="resv">' +
        r.next.map(function (d) { var left = d.cap - d.count; return '<button data-kr="' + d.date + '" class="' + (d.mine ? 'done' : '') + '" ' + (d.mine || left <= 0 ? 'disabled' : '') + '>' + fmtD(d.date) + '<br><span style="font-size:15px">' + (d.mine ? '✓ 予約ずみ' : left <= 0 ? '満席' : '予約する（あと' + left + '席）') + '</span></button>'; }).join('') + '</div>';
    }
  }
  h += '<button class="kbtn ghost" id="kback" style="width:auto;margin-top:18px;padding:12px 30px">もどる</button>';
  var el = document.createElement('div'); el.className = 'kres ' + cls; el.innerHTML = h;
  document.body.appendChild(el);
  var close = function () { if (K.resTimer) clearTimeout(K.resTimer); K.resTimer = null; el.remove(); };
  var arm = function (sec) { if (K.resTimer) clearTimeout(K.resTimer); K.resTimer = setTimeout(close, sec * 1000); };
  arm(r.next && r.next.length || (r.result && r.result.action === 'choose') ? 15 : 6);
  el.querySelector('#kback').onclick = close;
  el.querySelectorAll('[data-km]').forEach(function (b) {
    b.onclick = function () {
      el.querySelectorAll('[data-km]').forEach(function (x) { x.disabled = true; }); b.innerHTML = '…';
      api('kMode', { ticket: r.ticket, mode: b.dataset.km, by: r._by || 'QR' }, 'kiosk').then(function (x) { close(); kioskResult(x); }).catch(function (e) { close(); kioskResult({ error: e.message }); });
    };
  });
  el.querySelectorAll('[data-kr]').forEach(function (b) {
    b.onclick = function () {
      arm(15); b.disabled = true; b.innerHTML = '…';
      api('kResv', { ticket: r.ticket, date: b.dataset.kr }, 'kiosk').then(function (x) {
        b.className = 'done'; b.innerHTML = fmtD(b.dataset.kr) + '<br><span style="font-size:15px">✓ 予約しました</span>';
        arm(6);
      }).catch(function (e) { b.innerHTML = esc(e.message); });
    };
  });
}

function kioskPin() {
  var st = { step: 'id', id: '', pin: '' };
  var draw = function () {
    var m = modal('<h3>' + (st.step === 'id' ? '利用者番号を入れてね' : '暗証番号（4けた）を入れてね') + '</h3>' +
      '<div class="kdisp">' + (st.step === 'id' ? esc(st.id || ' ') : '●●●●'.slice(0, st.pin.length) || ' ') + '</div>' +
      '<div class="kpad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button data-k="' + n + '">' + n + '</button>'; }).join('') +
      '<button class="fn" data-k="c">けす</button><button data-k="0">0</button><button class="fn" data-k="ok">' + (st.step === 'id' ? 'つぎへ' : '受付') + '</button></div>' +
      '<div id="kperr"></div><button class="btn gray block" data-k="x" style="margin-top:12px">やめる</button>');
    m.querySelectorAll('[data-k]').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.k;
        if (k === 'x') { modal(null); return; }
        if (k === 'c') { if (st.step === 'id') st.id = st.id.slice(0, -1); else st.pin = st.pin.slice(0, -1); draw(); return; }
        if (k === 'ok') {
          if (st.step === 'id') { if (st.id) { st.step = 'pin'; draw(); } return; }
          if (st.pin.length < 4) return;
          b.disabled = true;
          api('kPin', { id: st.id, pin: st.pin }, 'kiosk').then(function (r) { modal(null); r._by = '番号'; kioskResult(r); })
            .catch(function (e) { st.pin = ''; draw(); document.getElementById('kperr').innerHTML = '<div class="err">' + esc(e.message) + '</div>'; });
          return;
        }
        if (st.step === 'id') { if (st.id.length < 4) st.id += k; } else if (st.pin.length < 4) st.pin += k;
        draw();
      };
    });
  };
  draw();
}

function kioskConfig() {
  var m = modal('<h3>受付の設定</h3><p class="muted">職員だけが使います。</p>' +
    '<button class="btn sub block" id="kcf">カメラを切りかえる（いま：' + (K.facing === 'user' ? '画面側' : '背面') + '）</button>' +
    '<button class="btn sub block" id="krl" style="margin-top:8px">画面を読みこみ直す</button>' +
    '<button class="btn ng block" id="kend" style="margin-top:8px">この端末の受付を終わる</button>' +
    '<button class="btn gray block" id="kx" style="margin-top:14px">とじる</button>');
  m.querySelector('#kx').onclick = function () { modal(null); };
  m.querySelector('#krl').onclick = function () { location.reload(); };
  m.querySelector('#kcf').onclick = function () { K.facing = K.facing === 'user' ? 'environment' : 'user'; localStorage.setItem('gb_facing', K.facing); modal(null); stopCamera(); kioskHome(); };
  m.querySelector('#kend').onclick = function () {
    if (!confirm('この端末を受付として使うのをやめますか？（もう一度使うには職員のログインが要ります）')) return;
    modal(null); store('kiosk', null); stopCamera(); location.hash = ''; route();
  };
}

/* ───────── 職員：申込み ───────── */

var AP_FILTER = 'open';
function apStatusPill(st) {
  var cls = { '保護者の同意待ち': 'warn', '職員の確認待ち': 'ng', '承認': 'ok', '見送り': '' }[st] || '';
  return '<span class="pill ' + cls + '">' + esc(st) + '</span>';
}

function sApply() {
  sapi('sApps').then(function (r) {
    var url = (r.appUrl || appUrl()).replace(/#.*$/, '') + '#apply';
    var waitS = r.list.filter(function (a) { return a.status === '職員の確認待ち'; }).length;
    var list = r.list.filter(function (a) { return AP_FILTER === 'all' || a.status === '保護者の同意待ち' || a.status === '職員の確認待ち'; });
    var h = '<h2>申込み</h2>';
    if (!r.applyOn) h += '<div class="note">いまはアプリからの申込みを止めています（「設定・職員」の「利用申込みを受け付けるか」）。</div>';
    if (!r.appUrl) h += '<div class="err">「設定・職員」で「アプリのURL」を入れるまで、申込みは受け付けられません（保護者へのメールに入れるアドレスのため）。</div>';
    h += '<div class="card"><h2>流れ</h2><ol class="small" style="margin:0;padding-left:20px;line-height:1.9">' +
      '<li>中高生がチラシやホームページのQRから申し込む →「保護者の同意待ち」</li>' +
      '<li>保護者のメールに同意のお願いが届き、保護者が同意する →「職員の確認待ち」</li>' +
      '<li>職員が内容を確かめて「承認」→ 利用者と保護者が登録され、番号が保護者にメールで届く</li></ol>' +
      '<p class="muted small" style="margin:8px 0 0">保護者がメールを使えないときは、紙の同意書を受け取ってから「紙の同意書を受け取った」で承認できます。</p></div>';
    h += '<div class="card"><h2>チラシ・ホームページ用のQR</h2><div class="row" style="align-items:flex-start;gap:16px"><div style="width:120px;height:120px">' + qrSvg(url) + '</div>' +
      '<div style="flex:1;min-width:200px"><div class="small" style="word-break:break-all">' + esc(url) + '</div>' +
      '<div class="row" style="margin-top:8px"><button class="btn sm" id="apfl">お知らせを印刷</button><button class="btn sm gray" id="apcp">アドレスをコピー</button></div>' +
      '<p class="muted small" style="margin:8px 0 0">このQRは申込みの入口です。読み取っても、保護者の同意と職員の承認がなければ何も使えません。</p></div></div></div>';
    h += '<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">申込みの一覧' + (waitS ? '　<span class="pill ng">確認待ち ' + waitS + '</span>' : '') + '</h2>' +
      '<select class="in" id="apf" style="max-width:200px"><option value="open"' + (AP_FILTER === 'open' ? ' selected' : '') + '>手続き中だけ</option><option value="all"' + (AP_FILTER === 'all' ? ' selected' : '') + '>すべて</option></select></div>' +
      (list.length ? '<div class="tblwrap" style="margin-top:10px"><table class="tbl"><tr><th>申込み</th><th>氏名</th><th>学校・学年</th><th>保護者</th><th>状態</th><th></th></tr>' +
        list.map(function (a) {
          return '<tr><td class="small">' + esc(a.id) + '<br>' + esc(String(a.at).slice(0, 16)) + '</td><td>' + esc(a.name) + '<div class="muted small">' + esc(a.kana) + '</div><div class="small">' + esc(a.want || '自習室') + '</div></td><td>' + esc(a.school + ' ' + a.grade) + '</td>' +
            '<td>' + esc(a.gname) + '<div class="muted small">' + esc(a.email) + '</div></td><td>' + apStatusPill(a.status) + (a.sid ? '<div class="small">' + esc(a.sid) + '・' + esc(a.gid) + '</div>' : '') + '</td>' +
            '<td><button class="btn sm ' + (a.status === '職員の確認待ち' ? '' : 'gray') + '" data-ap="' + esc(a.id) + '">' + (a.status === '職員の確認待ち' || a.status === '保護者の同意待ち' ? '確かめる' : '見る') + '</button></td></tr>';
        }).join('') + '</table></div>' : '<p class="muted">' + (AP_FILTER === 'all' ? 'まだ申込みはありません' : '手続き中の申込みはありません') + '</p>') + '</div>';
    sm().innerHTML = h;
    document.getElementById('apf').onchange = function (e) { AP_FILTER = e.target.value; sApply(); };
    document.getElementById('apcp').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast('コピーしました'); }, function () { prompt('このアドレスをコピーしてください', url); }); };
    document.getElementById('apfl').onclick = function () { printFlyer(url); };
    sm().querySelectorAll('[data-ap]').forEach(function (b) { b.onclick = function () { apDetail(r.list.filter(function (a) { return a.id === b.dataset.ap; })[0]); }; });
  }).catch(sErr);
}

function apDetail(a) {
  var row = function (k, v) { return '<tr><th>' + esc(k) + '</th><td>' + esc(v || '－') + '</td></tr>'; };
  var open = a.status === '保護者の同意待ち' || a.status === '職員の確認待ち';
  var h = '<h3>申込み ' + esc(a.id) + '　' + apStatusPill(a.status) + '</h3><div class="tblwrap"><table class="tbl kv">' +
    row('申込み日時', a.at) + row('申し込んだこと', (a.want || '自習室') + (a.group ? '（' + a.group + '）' : '')) + row('氏名', a.name) + row('ふりがな', a.kana) + row('学校・学年', a.school + ' ' + a.grade) +
    row('保護者（申込み時）', a.gname) + row('保護者のメール', a.email) +
    row('同意日時', a.consentAt) + row('同意した人', a.consentName ? a.consentName + '（' + a.rel + '）' : '') + row('電話', a.tel) +
    row('入退室メール', a.notify) + row('写真', a.photo) + row('同意書の版', a.consentVer) +
    (a.sid ? row('登録した番号', a.sid + '・' + a.gid) : '') + (a.by ? row('処理', a.by + ' ' + a.doneAt) : '') + (a.memo ? row('メモ', a.memo) : '') + '</table></div>';
  if (open) {
    h += (a.status === '保護者の同意待ち' ? '<div class="note small">まだ保護者が同意していません。メールが届いていないときは「同意のお願いを送り直す」、紙で受け取ったときは下のチェックを入れて承認します。</div>' +
      '<label class="ck"><input type="checkbox" id="adp"> 紙の同意書を受け取った</label>' : '<div class="good small">保護者の同意がそろっています。同じ人がすでに登録されていないか確かめてから承認してください。</div>') +
      '<label class="ck"><input type="checkbox" id="adm" checked> 承認したら、番号を保護者にメールで送る</label>' +
      '<label class="f">メモ（任意）</label><input class="in" id="admemo" maxlength="200">' +
      '<div id="aderr"></div><div class="row" style="margin-top:12px"><button class="btn" id="adok">承認する</button>' +
      (a.status === '保護者の同意待ち' ? '<button class="btn sub" id="adrs">同意のお願いを送り直す</button>' : '') +
      '<button class="btn ng" id="adng">見送る</button><button class="btn gray" id="adx">とじる</button></div>';
  } else h += '<div class="row" style="margin-top:12px"><button class="btn gray" id="adx">とじる</button></div>';
  var m = modal(h);
  var ferr = function (e) { document.getElementById('aderr').innerHTML = '<div class="err">' + esc(e.message) + '</div>'; };
  m.querySelector('#adx').onclick = function () { modal(null); };
  if (!open) return;
  m.querySelector('#adok').onclick = function (e) {
    var paper = document.getElementById('adp');
    if (paper && !paper.checked) return ferr(new Error('保護者の同意がまだです。紙の同意書を受け取ったときは、チェックを入れてください'));
    if (!confirm(a.name + ' さんを利用者として登録します。よろしいですか？')) return;
    busy(e.target, true);
    sapi('sAppDecide', { id: a.id, act: 'approve', paper: !!(paper && paper.checked), mail: document.getElementById('adm').checked, memo: val('admemo') })
      .then(apDone).catch(function (x) { busy(e.target, false); ferr(x); });
  };
  m.querySelector('#adng').onclick = function (e) {
    if (!confirm('この申込みを見送りますか？（登録はされません。必要なら保護者に連絡してください）')) return;
    busy(e.target, true);
    sapi('sAppDecide', { id: a.id, act: 'reject', memo: val('admemo') }).then(function () { modal(null); toast('見送りにしました'); sApply(); }).catch(function (x) { busy(e.target, false); ferr(x); });
  };
  var rs = m.querySelector('#adrs');
  if (rs) rs.onclick = function (e) {
    busy(e.target, true);
    sapi('sAppResend', { id: a.id }).then(function () { modal(null); toast('同意のお願いを送り直しました'); sApply(); }).catch(function (x) { busy(e.target, false); ferr(x); });
  };
}

function apDone(r) {
  var m = modal('<h3>登録しました</h3>' + (r.mailed ? '<div class="good small">番号を保護者にメールで送りました。</div>' : '<div class="note small">メールは送っていません。下の「お知らせの紙」を印刷して渡してください。</div>') +
    '<div class="tblwrap"><table class="tbl kv"><tr><th>' + esc(r.name) + ' さん</th><td>利用者番号 <b>' + esc(r.sid) + '</b>　暗証番号 <b>' + esc(r.stuPin) + '</b></td></tr>' +
    '<tr><th>' + esc(r.gname) + ' 様</th><td>保護者ID <b>' + esc(r.gid) + '</b>　' + (r.guaPin ? '暗証番号 <b>' + esc(r.guaPin) + '</b>' : '（前から登録ずみの保護者なので、暗証番号はそのまま）') + '</td></tr></table></div>' +
    '<p class="muted small">暗証番号はこの画面でしか見られません。利用証（カード）は「利用者」から印刷できます。</p>' +
    (r.vol ? '<div class="note small">ボランティアの登録もしました。保険の加入日・期限を入れると活動できるようになります（「ボランティア」）。</div>' : '') +
    '<div class="row"><button class="btn sm" id="ads">お知らせの紙（本人）</button>' + (r.guaPin ? '<button class="btn sm" id="adg">お知らせの紙（保護者）</button>' : '') + '<button class="btn gray" id="adc">とじる</button></div>');
  m.querySelector('#ads').onclick = function () { printSlip('stu', { id: r.sid, name: r.name }, r.stuPin); };
  var g = m.querySelector('#adg'); if (g) g.onclick = function () { printSlip('gua', { id: r.gid, name: r.gname }, r.guaPin); };
  m.querySelector('#adc').onclick = function () { modal(null); sApply(); };
}

function printFlyer(url) {
  doPrint('<div class="flyer"><div class="fl-sub">中学生・高校生のための</div><h1>ごちゃまぜベース 自習室</h1>' +
    '<p class="fl-lead">静かに勉強できる場所があります。<br>スマホでQRを読み取って、申し込んでください。</p>' +
    '<div class="fl-qr">' + qrSvg(url) + '</div><div class="fl-url">' + esc(url) + '</div>' +
    '<ol class="fl-steps"><li>QRを読み取って、あなたと保護者の方のことを入力</li><li>保護者の方のメールに届く「同意のお願い」から同意</li><li>職員が確かめたら、ログインの番号がメールで届きます</li></ol></div>');
}

/* ───────── 職員：ボランティア ───────── */

var VOL_FILTER = 'active';
function sVols() {
  sapi('sVols').then(function (r) {
    var list = r.list.filter(function (v) { return VOL_FILTER === 'all' || v.status === '活動中'; });
    var sd = function (d) { if (!d) return ''; var p = ymdParts(d); return (p.y !== +r.today.slice(0, 4) ? p.y + '/' : '') + p.m + '/' + p.d; };
    var ok = function (b, t) { return b ? '<span class="pill ok">' + (t || '✓') + '</span>' : '<span class="pill ng">' + (t ? esc(t) : 'まだ') + '</span>'; };
    var soon = r.list.filter(function (v) { return v.status === '活動中' && v.check.insSoon; });
    var notReady = r.list.filter(function (v) { return v.status === '活動中' && !v.check.ready; });
    var h = '<h2>ボランティア</h2>';
    if (soon.length) h += '<div class="note">保険が30日以内に切れる人：' + soon.map(function (v) { return esc(v.name) + '（' + esc(v.insUntil) + '）'; }).join('、') + '。4月からも続けるときは、更新の手続きをしてください。</div>';
    if (notReady.length) h += '<div class="note">手続きがそろっていない人が ' + notReady.length + ' 人います（そろうまで受付では来所にできません）。</div>';
    h += '<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">手続きのチェック表</h2><div class="row">' +
      '<select class="in" id="vf" style="max-width:160px"><option value="active"' + (VOL_FILTER === 'active' ? ' selected' : '') + '>活動中だけ</option><option value="all"' + (VOL_FILTER === 'all' ? ' selected' : '') + '>すべて</option></select>' +
      '<button class="btn sm" id="vadd">＋ 利用者をボランティアに</button></div></div>' +
      (list.length ? '<div class="tblwrap" style="margin-top:10px"><table class="tbl"><tr><th>氏名</th><th>団体</th><th>本人の同意書</th><th>保護者の同意</th><th>保険</th><th>連絡先</th><th>活動</th><th>実績</th><th></th></tr>' +
        list.map(function (v) {
          var c = v.check;
          var ins = v.insUntil ? (c.insOver ? ok(false, sd(v.insUntil) + 'で切れた') : c.insSoon ? '<span class="pill warn">' + esc(sd(v.insUntil)) + 'まで</span>' : ok(true, sd(v.insUntil) + 'まで')) : ok(false);
          return '<tr><td>' + esc(v.name) + '<div class="muted small">' + esc(v.sid) + '・' + esc(v.school + ' ' + v.grade) + '</div></td><td>' + esc(v.group || '－') + '</td>' +
            '<td>' + ok(c.selfOk, sd(v.selfOk)) + '</td><td>' + ok(c.guaOk, sd(v.guaOk)) + '</td><td>' + ins + '</td><td>' + ok(c.tel) + '</td>' +
            '<td>' + (v.status !== '活動中' ? '<span class="pill">' + esc(v.status) + '</span>' : c.ready ? '<span class="pill ok">できる</span>' : '<span class="pill ng">まだ</span>') + '</td>' +
            '<td class="small">' + v.totals.days + '日・' + Math.round(v.totals.minutes / 6) / 10 + '時間' + (v.last ? '<div class="muted">最後 ' + fmtD(v.last) + '</div>' : '') + '</td>' +
            '<td class="row" style="flex-wrap:nowrap"><button class="btn sm gray" data-ved="' + esc(v.sid) + '">手続き</button><button class="btn sm gray" data-vrec="' + esc(v.sid) + '">記録・証明書</button></td></tr>';
        }).join('') + '</table></div>' : '<p class="muted">まだいません。申込みで「ボランティア」をえらんだ人を承認するか、上のボタンで足します。</p>') + '</div>';
    h += '<div class="card"><h2>手続きの流れ</h2><ol class="small" style="margin:0;padding-left:20px;line-height:1.9"><li>アプリの申込みで「ボランティアとして参加」→ 保護者がボランティアの同意書と保険に同意 → 承認すると、本人・保護者の同意の日が入ります（紙で受け取ったときは「手続き」で日付を入れます）</li>' +
      '<li>社会福祉協議会のボランティア保険に加入したら、「手続き」で加入日と期限（年度末）を入れます</li><li>4つがそろうと「できる」になり、受付のiPadで来所・帰りを記録できます。保険が切れると自動で止まります</li></ol></div>';
    sm().innerHTML = h;
    document.getElementById('vf').onchange = function (e) { VOL_FILTER = e.target.value; sVols(); };
    document.getElementById('vadd').onclick = function () { volAdd(r); };
    sm().querySelectorAll('[data-ved]').forEach(function (b) { b.onclick = function () { volForm(r.list.filter(function (v) { return v.sid === b.dataset.ved; })[0], r); }; });
    sm().querySelectorAll('[data-vrec]').forEach(function (b) { b.onclick = function () { volRecords(b.dataset.vrec); }; });
  }).catch(sErr);
}

function volAdd(r) {
  var m = modal('<h3>利用者をボランティアにする</h3><p class="muted small">すでに利用者として登録されている人を、ボランティアにも登録します。</p>' +
    '<select class="in" id="vas"><option value="">（えらぶ）</option>' + r.others.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.id + ' ' + s.name + '（' + s.school + ' ' + s.grade + '）') + '</option>'; }).join('') + '</select>' +
    '<div id="ferr"></div><div class="row" style="margin-top:12px"><button class="btn" id="vaok">つぎへ</button><button class="btn gray" id="vax">やめる</button></div>');
  m.querySelector('#vax').onclick = function () { modal(null); };
  m.querySelector('#vaok').onclick = function () {
    var sid = val('vas'); if (!sid) return;
    var s = r.others.filter(function (x) { return x.id === sid; })[0];
    volForm({ sid: sid, name: s.name, school: s.school, grade: s.grade, group: '', status: '活動中', selfOk: '', guaOk: '', insFrom: '', insUntil: '', tel: '', memo: '' }, r);
  };
}

function volForm(v, r) {
  var dt = function (id, label, value, extra) { return '<div style="grid-column:1/-1"><label class="f">' + label + '</label><div class="vdt"><input class="in" type="date" id="' + id + '" value="' + esc(value) + '"><button class="btn sm gray" type="button" data-today="' + id + '">今日</button>' + (extra || '') + '</div></div>'; };
  var m = modal('<h3>' + esc(v.name) + ' さん　ボランティアの手続き</h3><div class="fgrid">' +
    '<div><label class="f">団体</label><input class="in" id="vg" maxlength="30" value="' + esc(v.group) + '" placeholder="例：サザンスパーク"></div>' +
    '<div><label class="f">連絡先（電話）</label><input class="in" id="vt" maxlength="40" value="' + esc(v.tel) + '"></div>' +
    dt('vso', '本人の同意書を受け取った日', v.selfOk) + dt('vgo', '保護者の同意を受け取った日', v.guaOk) +
    dt('vif', '保険の加入日', v.insFrom) + dt('viu', '保険の期限', v.insUntil, '<button class="btn sm gray" type="button" id="vfy">年度末</button>') +
    '<div><label class="f">状態</label><select class="in" id="vst">' + ['活動中', '休止', '終了'].map(function (x) { return '<option' + (x === v.status ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' +
    '<div style="grid-column:1/-1"><label class="f">メモ</label><input class="in" id="vm" maxlength="200" value="' + esc(v.memo) + '"></div></div>' +
    '<div id="ferr"></div><div class="row" style="margin-top:12px"><button class="btn" id="vok">保存</button><button class="btn gray" id="vx">やめる</button></div>');
  var today = r.today;
  m.querySelectorAll('[data-today]').forEach(function (b) { b.onclick = function () { document.getElementById(b.dataset.today).value = today; }; });
  m.querySelector('#vfy').onclick = function () { document.getElementById('viu').value = r.fyEnd; };
  m.querySelector('#vx').onclick = function () { modal(null); };
  m.querySelector('#vok').onclick = function (e) {
    busy(e.target, true);
    sapi('sVolSave', { data: { sid: v.sid, group: val('vg'), tel: val('vt'), selfOk: val('vso'), guaOk: val('vgo'), insFrom: val('vif'), insUntil: val('viu'), status: val('vst'), memo: val('vm') } })
      .then(function () { modal(null); toast('保存しました'); sVols(); })
      .catch(function (x) { busy(e.target, false); document.getElementById('ferr').innerHTML = '<div class="err">' + esc(x.message) + '</div>'; });
  };
}

function volRecords(sid) {
  var from = '', to = '';
  var load = function () {
    sapi('sVolVisits', { sid: sid, from: from, to: to }).then(function (r) {
      var m = modal('<h3>' + esc(r.name) + ' さん　来所の記録</h3>' +
        '<div class="row"><label class="small">期間</label><input class="in" type="date" id="vrf" value="' + esc(from) + '" style="max-width:160px">〜<input class="in" type="date" id="vrt" value="' + esc(to) + '" style="max-width:160px"><button class="btn sm gray" id="vrg">しぼる</button></div>' +
        '<div class="kpis" style="margin-top:10px"><div class="kpi"><div class="l">日数</div><div class="v">' + r.totals.days + '</div></div><div class="kpi"><div class="l">時間</div><div class="v">' + Math.round(r.totals.minutes / 6) / 10 + '</div></div><div class="kpi"><div class="l">回数</div><div class="v">' + r.totals.times + '</div></div></div>' +
        (r.list.length ? '<div class="tblwrap" style="max-height:40vh"><table class="tbl"><tr><th>日付</th><th>来所</th><th>帰り</th><th>時間</th><th>方法</th><th></th></tr>' +
          r.list.map(function (v) { return '<tr><td>' + fmtD(v.date) + '</td><td>' + esc(v.in) + '</td><td>' + esc(v.out || '（未）') + '</td><td>' + dur(v.in, v.out) + '</td><td class="small">' + esc(v.inBy) + (v.outBy ? '／' + esc(v.outBy) : '') + '</td><td><button class="btn sm gray" data-vfx="' + v.row + '" data-in="' + esc(v.in) + '" data-out="' + esc(v.out) + '" data-d="' + esc(v.date) + '">直す</button></td></tr>'; }).join('') + '</table></div>' : '<p class="muted">この期間の記録はありません</p>') +
        '<div class="row" style="margin-top:12px"><button class="btn" id="vcert"' + (r.list.length ? '' : ' disabled') + '>活動証明書を印刷</button><button class="btn sub" id="vtog">いま手で来所／帰りにする</button><button class="btn gray" id="vrx">とじる</button></div>');
      m.querySelector('#vrx').onclick = function () { modal(null); sVols(); };
      m.querySelector('#vrg').onclick = function () { from = val('vrf'); to = val('vrt'); load(); };
      m.querySelector('#vcert').onclick = function () { printVolCert(r, from, to); };
      m.querySelector('#vtog').onclick = function (e) { busy(e.target, true); sapi('sVolToggle', { sid: sid }).then(function (x) { toast(x.result.action === 'in' ? '来所にしました' : '帰りにしました'); load(); }).catch(function (x) { busy(e.target, false); toast(x.message); }); };
      m.querySelectorAll('[data-vfx]').forEach(function (b) {
        b.onclick = function () {
          var mm = modal('<h3>' + fmtD(b.dataset.d) + ' の記録を直す</h3><div class="fgrid"><div><label class="f">来所</label><input class="in" type="time" id="vfi" value="' + esc(b.dataset.in) + '"></div><div><label class="f">帰り</label><input class="in" type="time" id="vfo" value="' + esc(b.dataset.out) + '"></div></div>' +
            '<div id="ferr"></div><div class="row" style="margin-top:12px"><button class="btn" id="vfok">保存</button><button class="btn ng" id="vfdel">この記録を消す</button><button class="btn gray" id="vfx">もどる</button></div>');
          var err = function (x) { document.getElementById('ferr').innerHTML = '<div class="err">' + esc(x.message) + '</div>'; };
          mm.querySelector('#vfx').onclick = load;
          mm.querySelector('#vfok').onclick = function () { sapi('sVolFix', { row: b.dataset.vfx, in: val('vfi'), out: val('vfo') }).then(function () { toast('直しました'); load(); }).catch(err); };
          mm.querySelector('#vfdel').onclick = function () { if (!confirm('この記録を消しますか？')) return; sapi('sVolFix', { row: b.dataset.vfx, del: true }).then(function () { toast('消しました'); load(); }).catch(err); };
        };
      });
    }).catch(function (e) { toast(e.message); });
  };
  load();
}

function printVolCert(r, from, to) {
  var dates = r.list.map(function (v) { return v.date; }).sort();
  var p1 = from || dates[0], p2 = to || dates[dates.length - 1];
  var rows = r.list.slice().sort(function (a, b) { return (a.date + a.in) < (b.date + b.in) ? -1 : 1; });
  var hrs = Math.round(r.totals.minutes / 6) / 10;
  doPrint('<div class="cert"><div class="c-date">' + fmtDY(r.today).replace(/（.）$/, '') + '</div><h1>ボランティア活動証明書</h1>' +
    '<div class="c-to">' + esc(r.school) + ' ' + esc(r.grade) + '<br><span class="c-name">' + esc(r.name) + '</span> 様</div>' +
    '<p>上記の方が、次のとおり当施設でボランティア活動を行ったことを証明します。</p>' +
    '<table class="c-tbl"><tr><th>活動の場所</th><td>' + esc(r.place) + '</td></tr>' + (r.group ? '<tr><th>所属</th><td>' + esc(r.group) + '</td></tr>' : '') +
    '<tr><th>活動の期間</th><td>' + fmtDY(p1).replace(/（.）$/, '') + ' 〜 ' + fmtDY(p2).replace(/（.）$/, '') + '</td></tr>' +
    '<tr><th>活動の日数・時間</th><td>' + r.totals.days + ' 日・合計 ' + hrs + ' 時間</td></tr>' +
    '<tr><th>活動の内容</th><td class="c-blank">地域の子どもたちとの交流<br>&nbsp;</td></tr></table>' +
    '<div class="c-list"><b>活動した日</b>' + rows.map(function (v) { return '<span>' + fmtD(v.date) + ' ' + esc(v.in) + '〜' + esc(v.out || '') + '</span>'; }).join('') + '</div>' +
    '<div class="c-issuer">' + esc(r.issuer) + '<div class="c-seal">印</div></div></div>');
}

/* ───────── 職員 ───────── */

var STAFF_MENU = [['today', '今日の自習室'], ['apply', '申込み'], ['vols', 'ボランティア'], ['students', '利用者'], ['guardians', '保護者'], ['days', '開室日・定員'], ['records', '利用の記録'], ['settings', '設定・職員'], ['audit', '操作の記録']];

function staffHome(sub) {
  var me = store('staff');
  $app.innerHTML = '<div class="top"><h1>🧑‍💼 自習室 職員画面</h1><span class="who">' + esc(me.name) + '</span><button data-out>ログアウト</button></div>' +
    '<div class="staff"><nav class="side">' + STAFF_MENU.map(function (m) { return '<button data-m="' + m[0] + '" class="' + (m[0] === sub ? 'on' : '') + '">' + m[1] + '</button>'; }).join('') + '</nav>' +
    '<main class="main" id="sm"><div class="boot">読み込み中…</div></main></div>';
  $app.querySelector('[data-out]').onclick = function () { if (confirm('ログアウトしますか？')) logout('staff'); };
  $app.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { location.hash = '#staff/' + b.dataset.m; }; });
  var fn = { today: sToday, apply: sApply, vols: sVols, students: sStudents, guardians: sGuardians, days: sDays, records: sRecords, settings: sSettings, audit: sAudit }[sub] || sToday;
  fn();
}
function sm() { return document.getElementById('sm'); }
function sErr(e) { var m = sm(); if (m) m.innerHTML = '<div class="err">' + esc(e.message) + '</div>'; }
function sapi(a, d) { return api(a, d, 'staff'); }

/* 今日 */
function sToday() {
  sapi('sDash').then(function (r) {
    var R = r.room, full = R.open && R.seats <= 0;
    var h = '<h2>今日の自習室　<span class="muted" style="font-size:15px">' + fmtDY(r.today) + '</span></h2>';
    if (!R.open) h += '<div class="note">今日は開室日ではありません（「開室日・定員」で足せます）</div>';
    var V = r.vol || { plans: [], visits: [] };
    if (V.insSoon) h += '<div class="note"><a href="#staff/vols">ボランティア保険が30日以内に切れる人が ' + V.insSoon + ' 人います ›</a></div>';
    if (r.appsWaiting) h += '<div class="note"><a href="#staff/apply"><b>確認を待っている申込みが ' + r.appsWaiting + ' 件あります</b>（保護者の同意ずみ）。「申込み」で確かめてください ›</a></div>';
    h += '<div class="kpis"><div class="kpi"><div class="l">在室</div><div class="v ' + (full ? 'full' : '') + '">' + R.inRoom + '<span style="font-size:16px"> / ' + R.cap + '人</span></div></div>' +
      '<div class="kpi"><div class="l">空き席</div><div class="v ' + (full ? 'full' : '') + '">' + (R.open ? (full ? '満席' : R.seats) : '－') + '</div></div>' +
      '<div class="kpi"><div class="l">今日の予約</div><div class="v">' + r.resv.length + '</div><div class="small muted">' + (R.holdOn && R.held ? 'まだ来ていない ' + R.held + '人の席を ' + esc(R.holdUntil) + ' まで確保' : '') + '</div></div>' +
      '<div class="kpi"><div class="l">今日の利用</div><div class="v">' + uniq(r.visits.map(function (v) { return v.sid; })).length + '<span style="font-size:16px">人</span></div></div></div>';
    if (full) h += '<div class="err">満席です。受付では「満席」と表示しています。</div>';
    h += '<div class="card"><h2>在室中</h2>' + (r.inRoom.length ? '<div class="tblwrap"><table class="tbl"><tr><th>利用者</th><th>入室</th><th>方法</th><th></th></tr>' +
      r.inRoom.map(function (v) { return '<tr><td>' + esc(v.name) + ' <span class="muted small">' + esc(v.sid) + '</span></td><td>' + esc(v.in) + '</td><td>' + esc(v.by) + '</td><td><button class="btn sm sub" data-mout="' + v.sid + '">退室にする</button></td></tr>'; }).join('') + '</table></div>' : '<p class="muted">いまはだれもいません</p>') +
      '<div class="row" style="margin-top:10px"><select class="in" id="min" style="max-width:260px"><option value="">（利用者をえらぶ）</option>' + r.students.map(function (s) { return '<option value="' + s.id + '">' + esc(s.id + ' ' + s.name) + '</option>'; }).join('') + '</select>' +
      '<button class="btn sm" id="minb">手で入室にする</button><span class="grow"></span><button class="btn sm gray" id="call">退室忘れをまとめて退室にする</button></div></div>';
    h += '<div class="card"><h2>今日の予約</h2>' + (r.resv.length ? '<ul class="list">' + r.resv.map(function (x) { return '<li><span>' + esc(x.name) + ' <span class="muted small">' + esc(x.sid) + '・' + esc(x.by) + '</span></span><span>' + (x.entered ? '<span class="pill ok">来ました</span>' : '<span class="pill warn">まだ</span>') + '</span></li>'; }).join('') + '</ul>' : '<p class="muted">予約はありません</p>') + '</div>';
    h += '<div class="card"><h2>今日の入退室</h2>' + (r.visits.length ? '<div class="tblwrap"><table class="tbl"><tr><th>利用者</th><th>入室</th><th>退室</th><th>時間</th><th>方法</th><th></th></tr>' +
      r.visits.map(function (v) { return '<tr><td>' + esc(v.name) + '</td><td>' + esc(v.in) + '</td><td>' + esc(v.out || '在室中') + '</td><td>' + dur(v.in, v.out) + '</td><td class="small">' + esc(v.inBy) + (v.outBy ? '／' + esc(v.outBy) : '') + '</td><td><button class="btn sm gray" data-fix="' + v.row + '" data-in="' + esc(v.in) + '" data-out="' + esc(v.out) + '" data-nm="' + esc(v.name) + '">時刻を直す</button></td></tr>'; }).join('') + '</table></div>' : '<p class="muted">まだありません</p>') + '</div>';
    if (V.plans.length || V.visits.length) {
      h += '<div class="card"><h2>🤝 今日のボランティア</h2>';
      if (V.plans.length) h += '<div class="muted small">来る予定</div><ul class="list">' + V.plans.map(function (p) { return '<li><span>' + esc(p.time || '時刻なし') + '　' + esc(p.name) + (p.note ? ' <span class="muted small">' + esc(p.note) + '</span>' : '') + '</span>' + (p.came ? '<span class="pill ok">来ました</span>' : '<span class="pill warn">まだ</span>') + '</li>'; }).join('') + '</ul>';
      if (V.visits.length) h += '<div class="muted small" style="margin-top:8px">来所</div><ul class="list">' + V.visits.map(function (v) { return '<li><span>' + esc(v.name) + '　' + esc(v.in) + '〜' + esc(v.out || '') + '</span>' + (v.out ? '<span class="muted small">' + dur(v.in, v.out) + '</span>' : '<button class="btn sm sub" data-vout="' + esc(v.sid) + '">帰りにする</button>') + '</li>'; }).join('') + '</ul>';
      h += '</div>';
    }
    h += '<button class="btn sm gray" id="rel">↻ 最新にする</button>';
    sm().innerHTML = h;
    document.getElementById('rel').onclick = sToday;
    sm().querySelectorAll('[data-vout]').forEach(function (b) { b.onclick = function () { busy(b, true); sapi('sVolToggle', { sid: b.dataset.vout }).then(function () { toast('帰りにしました'); sToday(); }).catch(function (e) { busy(b, false); toast(e.message); }); }; });
    sm().querySelectorAll('[data-mout]').forEach(function (b) { b.onclick = function () { busy(b, true); sapi('sManualOut', { sid: b.dataset.mout }).then(function () { toast('退室にしました'); sToday(); }).catch(function (e) { busy(b, false); toast(e.message); }); }; });
    document.getElementById('minb').onclick = function () {
      var sid = document.getElementById('min').value; if (!sid) return;
      sapi('sManualIn', { sid: sid }).then(function (x) {
        var a = x.result.action; toast(a === 'in' ? '入室にしました' : a === 'full' ? '満席のため入室にできません' : a === 'closed' ? '今日は開室日ではありません' : '受け付けました'); sToday();
      }).catch(function (e) { toast(e.message); });
    };
    document.getElementById('call').onclick = function () {
      if (!confirm('退室を押し忘れている人を、まとめて退室にしますか？（今日の分は今の時刻、前の日の分はその日の終了時刻で記録します）')) return;
      sapi('sCloseAll').then(function (x) { toast(x.n + '人を退室にしました'); sToday(); }).catch(function (e) { toast(e.message); });
    };
    sm().querySelectorAll('[data-fix]').forEach(function (b) { b.onclick = function () { fixVisit(b.dataset.fix, b.dataset.nm, b.dataset.in, b.dataset.out, sToday); }; });
  }).catch(sErr);
}
function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }

function fixVisit(row, name, tin, tout, after) {
  var m = modal('<h3>入退室の時刻を直す</h3><p>' + esc(name) + '</p><div class="fgrid"><div><label class="f">入室</label><input class="in" id="fin" type="time" value="' + esc(tin) + '"></div>' +
    '<div><label class="f">退室（空＝在室中）</label><input class="in" id="fout" type="time" value="' + esc(tout) + '"></div></div><div id="ferr"></div>' +
    '<div class="row" style="margin-top:14px"><button class="btn" id="fok">直す</button><button class="btn gray" id="fx">やめる</button></div>');
  m.querySelector('#fx').onclick = function () { modal(null); };
  m.querySelector('#fok').onclick = function () {
    sapi('sVisitFix', { row: row, in: document.getElementById('fin').value, out: document.getElementById('fout').value }).then(function () { modal(null); toast('直しました'); after(); })
      .catch(function (e) { document.getElementById('ferr').innerHTML = '<div class="err">' + esc(e.message) + '</div>'; });
  };
}

/* 利用者 */
var stuList = [];
function sStudents() {
  sapi('sStudents').then(function (r) {
    stuList = r.list;
    var h = '<div class="row" style="margin:8px 0"><h2 style="margin:0">利用者</h2><span class="grow"></span><input class="in" id="sq" placeholder="名前・学校で探す" style="max-width:220px">' +
      '<select class="in" id="sf" style="max-width:150px"><option value="act">有効だけ</option><option value="all">すべて</option></select>' +
      '<button class="btn sm" id="sadd">＋ 新しく登録</button><button class="btn sm sub" id="sprint">選んだ人の利用証を印刷</button></div>' +
      '<div class="note small">登録 → 同意書を受け取ったら日付を入れる → 暗証番号を発行 → 利用証を印刷、の順です。同意書の日付がない人は受付・予約ができません。</div>' +
      '<div class="tblwrap"><table class="tbl" id="stbl"></table></div>';
    sm().innerHTML = h;
    var draw = function () {
      var q = document.getElementById('sq').value.trim(), f = document.getElementById('sf').value;
      var list = stuList.filter(function (s) { return (f === 'all' || s.status === '有効') && (!q || (s.name + s.kana + s.school + s.id).indexOf(q) >= 0); });
      document.getElementById('stbl').innerHTML = '<tr><th><input type="checkbox" id="sall"></th><th>ID</th><th>氏名</th><th>学校・学年</th><th>同意書</th><th>暗証番号</th><th>状態</th><th></th></tr>' +
        list.map(function (s) {
          return '<tr><td><input type="checkbox" class="sck" value="' + s.id + '"></td><td>' + esc(s.id) + '</td><td>' + esc(s.name) + (s.kana ? '<div class="muted small">' + esc(s.kana) + '</div>' : '') + '</td><td>' + esc(s.school) + ' ' + esc(s.grade) + '</td>' +
            '<td>' + (s.consent ? '<span class="pill ok">' + esc(s.consent) + '</span>' : '<span class="pill ng">まだ</span>') + '</td><td>' + (s.hasPin ? 'あり' : '<span class="pill warn">未発行</span>') + '</td>' +
            '<td>' + (s.status === '有効' ? '<span class="pill main">有効</span>' : '<span class="pill">' + esc(s.status) + '</span>') + '</td>' +
            '<td class="row" style="flex-wrap:nowrap"><button class="btn sm gray" data-ed="' + s.id + '">直す</button><button class="btn sm gray" data-pin="' + s.id + '">暗証番号</button><button class="btn sm gray" data-card="' + s.id + '">利用証</button></td></tr>';
        }).join('') + (list.length ? '' : '<tr><td colspan="8" class="muted">いません</td></tr>');
      document.getElementById('sall').onchange = function (e) { document.querySelectorAll('.sck').forEach(function (c) { c.checked = e.target.checked; }); };
      sm().querySelectorAll('[data-ed]').forEach(function (b) { b.onclick = function () { stuForm(stuList.filter(function (s) { return s.id === b.dataset.ed; })[0]); }; });
      sm().querySelectorAll('[data-pin]').forEach(function (b) { b.onclick = function () { issuePin('stu', stuList.filter(function (s) { return s.id === b.dataset.pin; })[0]); }; });
      sm().querySelectorAll('[data-card]').forEach(function (b) { b.onclick = function () { cardMenu(stuList.filter(function (s) { return s.id === b.dataset.card; })[0]); }; });
    };
    document.getElementById('sq').oninput = draw; document.getElementById('sf').onchange = draw;
    document.getElementById('sadd').onclick = function () { stuForm(null); };
    document.getElementById('sprint').onclick = function () {
      var ids = Array.prototype.map.call(document.querySelectorAll('.sck:checked'), function (c) { return c.value; });
      if (!ids.length) { toast('印刷する人に✓を入れてください'); return; }
      printCards(stuList.filter(function (s) { return ids.indexOf(s.id) >= 0; }));
    };
    draw();
  }).catch(sErr);
}

function stuForm(s) {
  s = s || { name: '', kana: '', school: '', grade: '', consent: '', memo: '', status: '有効' };
  var grades = ['中1', '中2', '中3', '高1', '高2', '高3', 'その他'];
  var m = modal('<h3>' + (s.id ? '利用者を直す（' + esc(s.id) + '）' : '利用者を新しく登録') + '</h3>' +
    '<div class="fgrid"><div><label class="f">氏名</label><input class="in" id="fn" value="' + esc(s.name) + '"></div><div><label class="f">ふりがな</label><input class="in" id="fk" value="' + esc(s.kana) + '"></div>' +
    '<div><label class="f">学校</label><input class="in" id="fs" value="' + esc(s.school) + '"></div><div><label class="f">学年</label><select class="in" id="fg"><option></option>' + grades.map(function (g) { return '<option ' + (g === s.grade ? 'selected' : '') + '>' + g + '</option>'; }).join('') + '</select></div>' +
    '<div><label class="f">同意書を受け取った日</label><input class="in" id="fc" type="date" value="' + esc(s.consent) + '"></div>' +
    (s.id ? '<div><label class="f">状態</label><select class="in" id="fst">' + ['有効', '停止', '退会'].map(function (x) { return '<option ' + (x === s.status ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' : '') + '</div>' +
    '<label class="f">メモ（職員だけが見ます）</label><textarea class="in" id="fm" rows="2">' + esc(s.memo) + '</textarea><div id="ferr"></div>' +
    '<p class="muted small">個人情報は必要なものだけにしてください。住所・電話番号はここには入れません。</p>' +
    '<div class="row" style="margin-top:12px"><button class="btn" id="fok">保存</button><button class="btn gray" id="fx">やめる</button></div>');
  m.querySelector('#fx').onclick = function () { modal(null); };
  m.querySelector('#fok').onclick = function (e) {
    var b = e.target; busy(b, true);
    var d = { id: s.id, name: val('fn'), kana: val('fk'), school: val('fs'), grade: val('fg'), consent: val('fc'), memo: val('fm') };
    if (s.id) d.status = val('fst');
    sapi('sStudentSave', { data: d }).then(function (r) {
      modal(null); toast(s.id ? '直しました' : r.id + ' で登録しました');
      if (!s.id) { sStudents(); setTimeout(function () { issuePin('stu', { id: r.id, name: d.name }); }, 300); } else sStudents();
    }).catch(function (err) { busy(b, false); document.getElementById('ferr').innerHTML = '<div class="err">' + esc(err.message) + '</div>'; });
  };
}
function val(id) { var e = document.getElementById(id); return e ? e.value : ''; }

function issuePin(kind, s) {
  var label = kind === 'stu' ? '利用者' : '保護者';
  var m = modal('<h3>' + esc(s.name) + ' さんの暗証番号</h3><p>新しい暗証番号を発行します。前の暗証番号は使えなくなります。<br>暗証番号はこの画面でしか見られません。お知らせの紙を印刷して渡してください。</p>' +
    '<div class="row"><button class="btn" id="pok">発行する</button><button class="btn gray" id="px">やめる</button></div>');
  m.querySelector('#px').onclick = function () { modal(null); };
  m.querySelector('#pok').onclick = function (e) {
    busy(e.target, true);
    sapi(kind === 'stu' ? 'sStudentPin' : 'sGuardianPin', { id: s.id }).then(function (r) {
      var mm = modal('<h3>' + esc(s.name) + ' さん（' + esc(s.id) + '）</h3><div class="pinshow">' + esc(r.pin) + '</div>' +
        '<p class="muted small">この画面を閉じると、もう表示できません。忘れたときは発行し直してください。</p>' +
        '<div class="row"><button class="btn" id="pp">お知らせの紙を印刷</button><button class="btn gray" id="pc">とじる</button></div>');
      mm.querySelector('#pc').onclick = function () { modal(null); kind === 'stu' ? sStudents() : sGuardians(); };
      mm.querySelector('#pp').onclick = function () { printSlip(kind, s, r.pin); };
    }).catch(function (err) { busy(e.target, false); toast(err.message); });
  };
  return label;
}

function appUrl() { return location.origin + location.pathname; }

function printSlip(kind, s, pin) {
  var url = appUrl();
  var h = '<div class="slip"><h4>ごちゃまぜベース 自習室　' + (kind === 'stu' ? 'ログインのお知らせ' : '保護者の方へ　ログインのお知らせ') + '</h4>' +
    '<div class="row" style="align-items:flex-start;gap:8mm"><div style="flex:1">' + esc(s.name) + ' ' + (kind === 'stu' ? 'さん' : '様') + '<br>' +
    (kind === 'stu' ? '利用者番号' : '保護者ID') + '：<span class="k">' + esc(s.id) + '</span><br>暗証番号：<span class="k">' + esc(pin) + '</span><br>' +
    '<span style="font-size:9.5pt">右のQRコードか、次のアドレスから開いて「' + (kind === 'stu' ? '中学生・高校生' : '保護者の方') + '」を選び、上の番号でログインしてください。<br>' + esc(url) + '</span><br>' +
    '<span style="font-size:9.5pt">' + (kind === 'stu' ? 'スマホがない人は、受付のiPadで「番号で受付する」を押して、番号と暗証番号で受付できます。' : 'お子さんの入退室のようす・予約・入退室メールの設定ができます。') + '暗証番号は人に教えないでください。</span></div>' +
    '<div style="width:30mm;height:30mm">' + qrSvg(url) + '</div></div></div>';
  doPrint(h);
}

function cardMenu(s) {
  var m = modal('<h3>' + esc(s.name) + ' さんの利用証</h3><div style="width:160px;height:160px;margin:0 auto" class="qr">' + qrSvg('GB1:' + s.card) + '</div>' +
    '<div class="row" style="margin-top:12px"><button class="btn" id="cp">この人の利用証を印刷</button><button class="btn ng" id="cr">作り直す（なくしたとき）</button><button class="btn gray" id="cx">とじる</button></div>' +
    '<p class="muted small">作り直すと、前の利用証（カード・スマホの画面）は使えなくなります。スマホの利用証は、本人が画面を開き直すと新しくなります。</p>');
  m.querySelector('#cx').onclick = function () { modal(null); };
  m.querySelector('#cp').onclick = function () { printCards([s]); };
  m.querySelector('#cr').onclick = function () {
    if (!confirm('利用証を作り直しますか？前の利用証は使えなくなります。')) return;
    sapi('sStudentCard', { id: s.id }).then(function (r) { s.card = r.card; toast('作り直しました'); modal(null); cardMenu(s); }).catch(function (e) { toast(e.message); });
  };
}

function printCards(list) {
  var bad = list.filter(function (s) { return !s.consent || s.status !== '有効'; });
  if (bad.length && !confirm('同意書がまだ、または有効でない人が ' + bad.length + '人 入っています。そのまま印刷しますか？')) return;
  var h = '<div class="cards">' + list.map(function (s) {
    return '<div class="pcard"><div class="qr">' + qrSvg('GB1:' + s.card) + '</div><div><div class="t">ごちゃまぜベース 自習室 利用証</div><div class="n">' + esc(s.name) + '</div><div class="i">番号 ' + esc(s.id) + '</div>' +
      '<div class="s">受付のiPadのカメラにQRコードを向けてね。入るときも帰るときも同じです。<br>なくしたら職員に知らせてください。</div></div></div>';
  }).join('') + '</div>';
  doPrint(h);
}

function doPrint(html) {
  var p = document.getElementById('print');
  p.innerHTML = html;
  document.body.classList.add('printing');
  setTimeout(function () { window.print(); }, 200);
}
window.addEventListener('afterprint', function () { document.body.classList.remove('printing'); });

/* 保護者 */
var guaList = [];
function sGuardians() {
  Promise.all([sapi('sGuardians'), sapi('sStudents')]).then(function (rs) {
    guaList = rs[0].list; stuList = rs[1].list;
    var nm = {}; stuList.forEach(function (s) { nm[s.id] = s.name; });
    var h = '<div class="row" style="margin:8px 0"><h2 style="margin:0">保護者</h2><span class="grow"></span><button class="btn sm" id="gadd">＋ 新しく登録</button></div>' +
      '<div class="note small">保護者は、お子さんの入退室・予約・記録だけを見られます。きょうだいは1人の保護者に何人でもつなげられます。</div>' +
      '<div class="tblwrap"><table class="tbl"><tr><th>ID</th><th>氏名</th><th>メール</th><th>お子さん</th><th>入退室メール</th><th>暗証番号</th><th>状態</th><th></th></tr>' +
      guaList.map(function (g) {
        return '<tr><td>' + esc(g.id) + '</td><td>' + esc(g.name) + '</td><td class="small">' + esc(g.email) + '</td><td>' + String(g.children || '').split(',').filter(Boolean).map(function (id) { return esc(nm[id] || id); }).join('、') + '</td>' +
          '<td>' + esc(g.notify) + '</td><td>' + (g.hasPin ? 'あり' : '<span class="pill warn">未発行</span>') + '</td><td>' + esc(g.status) + '</td>' +
          '<td class="row" style="flex-wrap:nowrap"><button class="btn sm gray" data-ged="' + g.id + '">直す</button><button class="btn sm gray" data-gpin="' + g.id + '">暗証番号</button></td></tr>';
      }).join('') + (guaList.length ? '' : '<tr><td colspan="8" class="muted">まだいません</td></tr>') + '</table></div>';
    sm().innerHTML = h;
    document.getElementById('gadd').onclick = function () { guaForm(null); };
    sm().querySelectorAll('[data-ged]').forEach(function (b) { b.onclick = function () { guaForm(guaList.filter(function (g) { return g.id === b.dataset.ged; })[0]); }; });
    sm().querySelectorAll('[data-gpin]').forEach(function (b) { b.onclick = function () { issuePin('gua', guaList.filter(function (g) { return g.id === b.dataset.gpin; })[0]); }; });
  }).catch(sErr);
}

function guaForm(g) {
  g = g || { name: '', email: '', children: '', notify: 'する', status: '有効', memo: '' };
  var kids = String(g.children || '').split(',');
  var m = modal('<h3>' + (g.id ? '保護者を直す（' + esc(g.id) + '）' : '保護者を新しく登録') + '</h3>' +
    '<div class="fgrid"><div><label class="f">氏名</label><input class="in" id="gn" value="' + esc(g.name) + '"></div><div><label class="f">メール（入退室メールの送り先）</label><input class="in" id="ge" type="email" value="' + esc(g.email) + '"></div>' +
    '<div><label class="f">入退室メール</label><select class="in" id="gt"><option ' + (g.notify === 'する' ? 'selected' : '') + '>する</option><option ' + (g.notify !== 'する' ? 'selected' : '') + '>しない</option></select></div>' +
    (g.id ? '<div><label class="f">状態</label><select class="in" id="gst">' + ['有効', '停止', '退会'].map(function (x) { return '<option ' + (x === g.status ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' : '') + '</div>' +
    '<label class="f">お子さん</label><input class="in" id="gq" placeholder="名前で探す" style="margin-bottom:6px"><div id="gkids" style="max-height:180px;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:6px 10px"></div>' +
    '<label class="f">メモ（職員だけ）</label><textarea class="in" id="gm" rows="2">' + esc(g.memo) + '</textarea><div id="ferr"></div>' +
    '<div class="row" style="margin-top:12px"><button class="btn" id="gok">保存</button><button class="btn gray" id="gx">やめる</button></div>');
  var drawKids = function () {
    var q = val('gq');
    document.getElementById('gkids').innerHTML = stuList.filter(function (s) { return s.status !== '退会' && (!q || s.name.indexOf(q) >= 0 || kids.indexOf(s.id) >= 0); })
      .map(function (s) { return '<label style="display:block"><input type="checkbox" class="gk" value="' + s.id + '" ' + (kids.indexOf(s.id) >= 0 ? 'checked' : '') + '> ' + esc(s.id + ' ' + s.name) + ' <span class="muted small">' + esc(s.school + ' ' + s.grade) + '</span></label>'; }).join('');
    document.querySelectorAll('.gk').forEach(function (c) { c.onchange = function () { if (c.checked) { if (kids.indexOf(c.value) < 0) kids.push(c.value); } else kids = kids.filter(function (x) { return x !== c.value; }); }; });
  };
  drawKids();
  m.querySelector('#gq').oninput = drawKids;
  m.querySelector('#gx').onclick = function () { modal(null); };
  m.querySelector('#gok').onclick = function (e) {
    busy(e.target, true);
    var d = { id: g.id, name: val('gn'), email: val('ge'), notify: val('gt'), children: kids.filter(Boolean).join(','), memo: val('gm') };
    if (g.id) d.status = val('gst');
    sapi('sGuardianSave', { data: d }).then(function (r) {
      modal(null); toast(g.id ? '直しました' : r.id + ' で登録しました');
      sGuardians();
      if (!g.id) setTimeout(function () { issuePin('gua', { id: r.id, name: d.name }); }, 300);
    }).catch(function (err) { busy(e.target, false); document.getElementById('ferr').innerHTML = '<div class="err">' + esc(err.message) + '</div>'; });
  };
}

/* 開室日 */
function sDays() {
  sapi('sDays').then(function (r) {
    var D = r.defaults;
    var h = '<h2>開室日・定員</h2><div class="card"><h2>開室日をまとめて足す</h2><div class="fgrid">' +
      '<div><label class="f">はじめ</label><input class="in" id="dfrom" type="date"></div><div><label class="f">おわり</label><input class="in" id="dto" type="date"></div>' +
      '<div><label class="f">開始</label><input class="in" id="dst" type="time" value="' + esc(D.start) + '"></div><div><label class="f">終了</label><input class="in" id="den" type="time" value="' + esc(D.end) + '"></div>' +
      '<div><label class="f">定員</label><input class="in" id="dcap" type="number" min="1" value="' + esc(D.cap) + '"></div><div><label class="f">メモ（任意）</label><input class="in" id="dmemo"></div></div>' +
      '<label class="f">曜日</label><div class="wdays">' + WD.map(function (w, i) { return '<label><input type="checkbox" class="dwd" value="' + i + '"> ' + w + '</label>'; }).join('') + '</div>' +
      '<div class="row" style="margin-top:10px"><button class="btn" id="dadd">足す</button><span class="muted small">すでにある日は変わりません</span></div></div>';
    h += '<div class="card"><h2>開室日の一覧 <span class="muted small">（' + fmtD(r.from) + '〜' + fmtD(r.to) + '）</span></h2>' + (r.list.length ? '<div class="tblwrap"><table class="tbl"><tr><th>日付</th><th>時間</th><th>定員</th><th>予約</th><th>利用</th><th>状態</th><th>メモ</th><th></th></tr>' +
      r.list.map(function (d) {
        var full = d.resv >= d.cap;
        return '<tr><td>' + fmtD(d.date) + '</td><td>' + esc(d.start) + '〜' + esc(d.end) + '</td><td>' + d.cap + '</td><td>' + d.resv + (full ? ' <span class="pill ng">満</span>' : '') + '</td><td>' + d.used + '</td>' +
          '<td>' + (d.status === '休室' ? '<span class="pill">休室</span>' : '<span class="pill main">開室</span>') + '</td><td class="small">' + esc(d.memo) + '</td>' +
          '<td class="row" style="flex-wrap:nowrap"><button class="btn sm gray" data-ded="' + d.date + '">直す</button></td></tr>';
      }).join('') + '</table></div>' : '<p class="muted">開室日がありません。上で足してください。</p>') + '</div>';
    sm().innerHTML = h;
    document.getElementById('dadd').onclick = function (e) {
      var wds = Array.prototype.map.call(document.querySelectorAll('.dwd:checked'), function (c) { return +c.value; });
      if (!val('dfrom') || !val('dto')) { toast('はじめとおわりの日を入れてください'); return; }
      if (!wds.length && !confirm('曜日が選ばれていません。期間中の毎日を足しますか？')) return;
      busy(e.target, true);
      sapi('sDaysAdd', { from: val('dfrom'), to: val('dto'), weekdays: wds, start: val('dst'), end: val('den'), cap: val('dcap'), memo: val('dmemo') })
        .then(function (x) { toast(x.added + '日を足しました'); sDays(); }).catch(function (err) { busy(e.target, false); toast(err.message); });
    };
    sm().querySelectorAll('[data-ded]').forEach(function (b) { b.onclick = function () { dayForm(r.list.filter(function (d) { return d.date === b.dataset.ded; })[0]); }; });
  }).catch(sErr);
}

function dayForm(d) {
  var m = modal('<h3>' + fmtDY(d.date) + '</h3><div class="fgrid"><div><label class="f">開始</label><input class="in" id="ys" type="time" value="' + esc(d.start) + '"></div>' +
    '<div><label class="f">終了</label><input class="in" id="ye" type="time" value="' + esc(d.end) + '"></div><div><label class="f">定員</label><input class="in" id="yc" type="number" min="1" value="' + d.cap + '"></div>' +
    '<div><label class="f">状態</label><select class="in" id="yst"><option ' + (d.status !== '休室' ? 'selected' : '') + '>開室</option><option ' + (d.status === '休室' ? 'selected' : '') + '>休室</option></select></div></div>' +
    '<label class="f">メモ（利用者にも見えます）</label><input class="in" id="ym" value="' + esc(d.memo) + '"><p class="muted small">予約 ' + d.resv + '人。定員を予約の数より少なくしても、入っている予約は消えません。</p><div id="ferr"></div>' +
    '<div class="row" style="margin-top:12px"><button class="btn" id="yok">保存</button><button class="btn ng" id="ydel">消す</button><button class="btn gray" id="yx">やめる</button></div>');
  m.querySelector('#yx').onclick = function () { modal(null); };
  m.querySelector('#yok').onclick = function () {
    sapi('sDaySave', { data: { date: d.date, start: val('ys'), end: val('ye'), cap: val('yc'), status: val('yst'), memo: val('ym') } })
      .then(function () { modal(null); toast('保存しました'); sDays(); }).catch(function (e) { document.getElementById('ferr').innerHTML = '<div class="err">' + esc(e.message) + '</div>'; });
  };
  m.querySelector('#ydel').onclick = function () {
    if (!confirm(fmtD(d.date) + ' を開室日から消しますか？')) return;
    sapi('sDayDelete', { date: d.date }).then(function () { modal(null); toast('消しました'); sDays(); }).catch(function (e) { document.getElementById('ferr').innerHTML = '<div class="err">' + esc(e.message) + '</div>'; });
  };
}

/* 記録 */
var recYm = null;
function sRecords() {
  if (!recYm) { var d = new Date(); recYm = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
  sapi('sRecords', { ym: recYm }).then(function (r) {
    var by = {};
    r.visits.forEach(function (v) { by[v.sid] = by[v.sid] || { name: v.name, school: v.school, grade: v.grade, n: 0, min: 0, days: {} }; by[v.sid].days[v.date] = 1; by[v.sid].min += durMin(v.in, v.out); by[v.sid].n++; });
    var days = uniq(r.visits.map(function (v) { return v.date; }));
    var h = '<div class="row" style="margin:8px 0"><h2 style="margin:0">利用の記録</h2><input class="in" type="month" id="rym" value="' + recYm + '" style="max-width:180px"><span class="grow"></span><button class="btn sm sub" id="rcsv">CSVで保存</button></div>' +
      '<div class="kpis"><div class="kpi"><div class="l">開室して使われた日</div><div class="v">' + days.length + '</div></div><div class="kpi"><div class="l">のべ利用</div><div class="v">' + r.visits.length + '</div></div>' +
      '<div class="kpi"><div class="l">使った人</div><div class="v">' + Object.keys(by).length + '</div></div><div class="kpi"><div class="l">予約（取消をのぞく）</div><div class="v">' + r.resv.filter(function (x) { return x.status === '予約'; }).length + '</div></div></div>';
    h += '<div class="card"><h2>人ごと</h2><div class="tblwrap"><table class="tbl"><tr><th>ID</th><th>氏名</th><th>学校・学年</th><th>日数</th><th>回数</th><th>合計時間</th></tr>' +
      Object.keys(by).sort().map(function (k) { var x = by[k]; return '<tr><td>' + esc(k) + '</td><td>' + esc(x.name) + '</td><td>' + esc(x.school + ' ' + x.grade) + '</td><td>' + Object.keys(x.days).length + '</td><td>' + x.n + '</td><td>' + Math.round(x.min / 6) / 10 + '時間</td></tr>'; }).join('') +
      (Object.keys(by).length ? '' : '<tr><td colspan="6" class="muted">この月の記録はありません</td></tr>') + '</table></div></div>';
    h += '<div class="card"><h2>入退室の一覧</h2><div class="tblwrap" style="max-height:480px"><table class="tbl"><tr><th>日付</th><th>氏名</th><th>入室</th><th>退室</th><th>時間</th><th>方法</th><th></th></tr>' +
      r.visits.map(function (v) { return '<tr><td>' + fmtD(v.date) + '</td><td>' + esc(v.name) + '</td><td>' + esc(v.in) + '</td><td>' + esc(v.out || '（未）') + '</td><td>' + dur(v.in, v.out) + '</td><td class="small">' + esc(v.inBy) + (v.outBy ? '／' + esc(v.outBy) : '') + '</td><td><button class="btn sm gray" data-fix="' + v.row + '" data-in="' + esc(v.in) + '" data-out="' + esc(v.out) + '" data-nm="' + esc(v.name + ' ' + fmtD(v.date)) + '">直す</button></td></tr>'; }).join('') + '</table></div></div>';
    sm().innerHTML = h;
    document.getElementById('rym').onchange = function (e) { recYm = e.target.value; sRecords(); };
    sm().querySelectorAll('[data-fix]').forEach(function (b) { b.onclick = function () { fixVisit(b.dataset.fix, b.dataset.nm, b.dataset.in, b.dataset.out, sRecords); }; });
    document.getElementById('rcsv').onclick = function () {
      var rows = [['日付', '利用者ID', '氏名', '学校', '学年', '入室', '退室', '分', '入室の方法', '退室の方法']].concat(r.visits.map(function (v) { return [v.date, v.sid, v.name, v.school, v.grade, v.in, v.out, durMin(v.in, v.out), v.inBy, v.outBy]; }));
      var csv = '﻿' + rows.map(function (row) { return row.map(function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = '自習室_利用記録_' + recYm + '.csv'; a.click();
    };
  }).catch(sErr);
}

/* 設定 */
function sSettings() {
  Promise.all([sapi('sSettings'), sapi('sStaffList'), sapi('sKioskList')]).then(function (rs) {
    var S = rs[0], ST = rs[1], KL = rs[2], ed = S.canEdit;
    var h = '<h2>設定・職員</h2><div class="card"><h2>自習室の設定</h2>' + (ed ? '' : '<div class="note small">設定を変えられるのは「管理」の職員だけです。</div>') + '<div class="fgrid">' +
      S.list.map(function (x) {
        var type = /Start|End|holdUntil/.test(x.key) ? 'time' : /Cap|Days/.test(x.key) ? 'number' : 'text';
        if (x.key === 'consentText' || x.key === 'volConsentText') return '<div style="grid-column:1/-1"><label class="f">' + esc(x.note) + '</label><textarea class="in" data-set="' + x.key + '" rows="12" ' + (ed ? '' : 'disabled') + '>' + esc(x.value) + '</textarea>' +
          '<div class="muted small">ここを変えると、これから同意する保護者に新しい文が出ます（同意した人には、どの版に同意したかを記録しています）。</div></div>';
        var input = (x.key === 'notify' || x.key === 'apply') ? '<select class="in" data-set="' + x.key + '" ' + (ed ? '' : 'disabled') + '><option ' + (x.value === 'する' ? 'selected' : '') + '>する</option><option ' + (x.value !== 'する' ? 'selected' : '') + '>しない</option></select>'
          : '<input class="in" data-set="' + x.key + '" type="' + (x.key === 'applyNotifyTo' ? 'email' : type) + '" value="' + esc(x.value) + '" ' + (ed ? '' : 'disabled') + '>';
        return '<div><label class="f">' + esc(x.note) + '</label>' + input + '</div>';
      }).join('') + '</div>' + (ed ? '<button class="btn" id="setok" style="margin-top:12px">設定を保存</button>' : '') + '</div>';
    h += '<div class="card"><h2>受付のiPad</h2><p class="muted small">受付にしたい端末でこの職員画面にログインし、下のボタンを押します。</p><button class="btn sub" id="kmake">この端末を受付にする</button>' +
      (KL.list.length ? '<div class="tblwrap" style="margin-top:10px"><table class="tbl"><tr><th>端末の名前</th><th>設定した職員</th><th>設定した日時</th><th></th></tr>' + KL.list.map(function (k) { return '<tr><td>' + esc(k.label) + '</td><td>' + esc(k.by) + '</td><td>' + esc(k.created) + '</td><td><button class="btn sm ng" data-krv="' + k.row + '">解除</button></td></tr>'; }).join('') + '</table></div>' : '<p class="muted">受付の端末はまだありません</p>') +
      '<p class="muted small">iPadをなくしたときは「解除」を押すと、その端末では受付できなくなります。</p></div>';
    h += '<div class="card"><h2>職員</h2><div class="tblwrap"><table class="tbl"><tr><th>ログインID</th><th>氏名</th><th>権限</th><th>状態</th><th></th></tr>' +
      ST.list.map(function (s) { return '<tr><td>' + esc(s.id) + '</td><td>' + esc(s.name) + '</td><td>' + esc(s.role) + '</td><td>' + esc(s.status) + '</td><td class="row" style="flex-wrap:nowrap">' + (ST.canEdit ? '<button class="btn sm gray" data-sed="' + esc(s.id) + '">直す</button>' + (s.id !== ST.me ? '<button class="btn sm gray" data-spw="' + esc(s.id) + '">仮パスワード</button>' : '') : '') + '</td></tr>'; }).join('') + '</table></div>' +
      (ST.canEdit ? '<button class="btn sm" id="sadd" style="margin-top:10px">＋ 職員を足す</button>' : '') + '</div>';
    h += '<div class="card"><h2>自分のパスワードを変える</h2><div class="fgrid"><div><label class="f">今のパスワード</label><input class="in" id="pwo" type="password"></div><div><label class="f">新しいパスワード（8文字以上）</label><input class="in" id="pwn" type="password"></div></div><button class="btn sub" id="pwok" style="margin-top:10px">変える</button></div>';
    sm().innerHTML = h;
    var so = document.getElementById('setok');
    if (so) so.onclick = function () {
      var v = {}; sm().querySelectorAll('[data-set]').forEach(function (i) { v[i.dataset.set] = i.value; });
      busy(so, true); sapi('sSettingsSave', { values: v }).then(function () { toast('保存しました'); sSettings(); }).catch(function (e) { busy(so, false); toast(e.message); });
    };
    document.getElementById('kmake').onclick = function () { location.hash = '#kiosk'; };
    sm().querySelectorAll('[data-krv]').forEach(function (b) { b.onclick = function () { if (!confirm('この受付端末を解除しますか？')) return; sapi('sKioskRevoke', { row: b.dataset.krv }).then(function () { toast('解除しました'); sSettings(); }).catch(function (e) { toast(e.message); }); }; });
    sm().querySelectorAll('[data-sed]').forEach(function (b) { b.onclick = function () { staffForm(ST.list.filter(function (s) { return s.id === b.dataset.sed; })[0]); }; });
    sm().querySelectorAll('[data-spw]').forEach(function (b) {
      b.onclick = function () {
        if (!confirm(b.dataset.spw + ' さんの仮パスワードを発行しますか？今のパスワードは使えなくなります。')) return;
        sapi('sStaffPw', { id: b.dataset.spw }).then(function (r) { showPw(b.dataset.spw, r.pw); }).catch(function (e) { toast(e.message); });
      };
    });
    var sa = document.getElementById('sadd'); if (sa) sa.onclick = function () { staffForm(null); };
    document.getElementById('pwok').onclick = function () {
      sapi('sMyPw', { old: val('pwo'), pw: val('pwn') }).then(function () { toast('パスワードを変えました'); document.getElementById('pwo').value = ''; document.getElementById('pwn').value = ''; }).catch(function (e) { toast(e.message); });
    };
  }).catch(sErr);
}

function showPw(id, pw) {
  var m = modal('<h3>' + esc(id) + ' さんの仮パスワード</h3><div class="pinshow" style="font-size:30px;letter-spacing:3px">' + esc(pw) + '</div><p class="muted small">この画面を閉じると、もう表示できません。本人に伝え、ログイン後に「設定・職員」で変えてもらってください。</p><button class="btn gray" id="spc">とじる</button>');
  m.querySelector('#spc').onclick = function () { modal(null); sSettings(); };
}

function staffForm(s) {
  s = s || { id: '', name: '', role: '一般', status: '有効' };
  var m = modal('<h3>' + (s.id ? '職員を直す' : '職員を足す') + '</h3><div class="fgrid"><div><label class="f">ログインID（半角英数字）</label><input class="in" id="tid" value="' + esc(s.id) + '" ' + (s.id ? 'disabled' : '') + '></div>' +
    '<div><label class="f">氏名</label><input class="in" id="tn" value="' + esc(s.name) + '"></div><div><label class="f">権限</label><select class="in" id="tr"><option ' + (s.role !== '管理' ? 'selected' : '') + '>一般</option><option ' + (s.role === '管理' ? 'selected' : '') + '>管理</option></select></div>' +
    '<div><label class="f">状態</label><select class="in" id="ts"><option ' + (s.status !== '停止' ? 'selected' : '') + '>有効</option><option ' + (s.status === '停止' ? 'selected' : '') + '>停止</option></select></div></div>' +
    '<p class="muted small">「管理」は設定と職員の管理ができます。</p><div id="ferr"></div><div class="row" style="margin-top:12px"><button class="btn" id="tok">保存</button><button class="btn gray" id="tx">やめる</button></div>');
  m.querySelector('#tx').onclick = function () { modal(null); };
  m.querySelector('#tok').onclick = function () {
    sapi('sStaffSave', { data: { id: s.id || val('tid'), name: val('tn'), role: val('tr'), status: val('ts') } }).then(function (r) {
      if (r.pw) showPw(s.id || val('tid'), r.pw); else { modal(null); toast('保存しました'); sSettings(); }
    }).catch(function (e) { document.getElementById('ferr').innerHTML = '<div class="err">' + esc(e.message) + '</div>'; });
  };
}

/* 操作の記録 */
function sAudit() {
  sapi('sAudit').then(function (r) {
    sm().innerHTML = '<h2>操作の記録 <span class="muted small">（新しい順・300件まで）</span></h2><div class="tblwrap"><table class="tbl"><tr><th>日時</th><th>誰</th><th>操作</th><th>内容</th></tr>' +
      r.list.map(function (a) { return '<tr><td class="small">' + esc(a.at) + '</td><td>' + esc(a.who) + '</td><td>' + esc(a.action) + '</td><td class="small">' + esc(a.detail) + '</td></tr>'; }).join('') + '</table></div>';
  }).catch(sErr);
}

route();
})();
