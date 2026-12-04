/* sechan study — 앱 본체
 *  - 9개 분야 트리 · 단원 화면(슬라이드/시각화/문제집/코딩)
 *  - Supabase(board_state, id='study') 양방향 동기화: 진도·오답·메모
 *  - PIN 잠금, 옵시디언(.md) 내보내기, AI 선생님 질문 복사
 */
(function () {
  'use strict';

  const CFG = window.SUPABASE_CONFIG || {};
  const SKEY = 'sechan-study-v1';
  const PKEY = 'sechan-study-pin';
  const TKEY = 'sechan-study-theme';
  const DEFAULT_PIN = '0823';

  /* ── 상태 ───────────────────────────────────────────── */
  function defaultData() {
    return { v: 1, progress: {}, answers: {}, wrong: [], memo: [], read: {}, notes: {}, last: null, savedAt: null };
  }
  const state = {
    data: defaultData(),
    unitId: null,
    tab: 'slides',
    slide: 0,
    unitMd: {},          // id → {slides, code}
    vizCleanup: [],
    sync: 'idle',
    dirty: false,
    railTab: 'memo',
    sidebarOpen: false,
    unlocked: false
  };

  /* ── 유틸 ───────────────────────────────────────────── */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nowISO = () => new Date().toISOString();
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { t.hidden = true; }, 2400);
  }
  function debounce(fn, ms) {
    let h;
    return function () { clearTimeout(h); h = setTimeout(() => fn.apply(this, arguments), ms); };
  }
  function fmtTime(iso) {
    const d = new Date(iso);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function fmtDay(iso) {
    const d = new Date(iso);
    const t = new Date();
    const same = d.toDateString() === t.toDateString();
    if (same) return '오늘';
    return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  }
  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  async function copyText(text, okMsg) {
    try {
      await navigator.clipboard.writeText(text);
      toast(okMsg || '복사했어요');
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); toast(okMsg || '복사했어요'); return true; }
      catch (e2) { toast('복사가 막혔어요. 직접 선택해 주세요.'); return false; }
      finally { ta.remove(); }
    }
  }

  /* ── 마크다운 → HTML (단원 슬라이드용 최소 파서) ────────── */
  function splitProtected(text) {
    const store = [];
    const put = (html, raw, kind) => {
      const i = store.length;
      store.push({ html, raw, kind });
      return '\u0000' + i + '\u0000';
    };
    let out = text.replace(/`([^`\n]+)`/g, (m, code) => put('<code>' + esc(code) + '</code>', code, 'code'));
    out = out.replace(/\$([^$\n]+?)\$/g, (m, tex) => put('<span class="math-inline">$' + tex + '$</span>', tex, 'math'));
    return { out, store };
  }
  function inline(text) {
    const { out, store } = splitProtected(text);
    let s = esc(out);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    s = s.replace(/\u0000(\d+)\u0000/g, (m, i) => store[+i].html);
    return s;
  }

  function codeBlock(lang, title, code) {
    return `<div class="code-wrap"><div class="code-head"><span class="ch-lang">${esc(lang || 'code')}</span>` +
      `<span class="ch-title">${esc(title || '')}</span>` +
      `<button type="button" data-copy-code="1">복사</button></div>` +
      `<pre class="code"><code data-lang="${esc(lang)}">${esc(code.replace(/\n$/, ''))}</code></pre></div>`;
  }

  function mdToHtml(md) {
    const lines = md.split('\n');
    const html = [];
    let i = 0;
    let para = [];
    const flushPara = () => {
      if (para.length) {
        html.push('<p>' + inline(para.join(' ')) + '</p>');
        para = [];
      }
    };
    while (i < lines.length) {
      let line = lines[i];
      // 코드 펜스
      if (/^\s*```/.test(line)) {
        flushPara();
        const m = line.match(/^\s*```\s*([A-Za-z0-9+#]*)\s*(.*)$/);
        const lang = (m && m[1]) || '';
        let title = (m && m[2]) || '';
        title = title.replace(/^title=/, '').replace(/^"|"$/g, '');
        const buf = [];
        i++;
        while (i < lines.length && !/^\s*```/.test(lines[i])) { buf.push(lines[i]); i++; }
        i++;
        html.push(codeBlock(lang, title, buf.join('\n')));
        continue;
      }
      // 표시용 수식 $$ … $$
      if (/^\s*\$\$/.test(line)) {
        flushPara();
        let buf = [line];
        i++;
        const closed = () => {
          const n = (buf.join('\n').match(/\$\$/g) || []).length;
          return n >= 2 && n % 2 === 0;
        };
        while (!closed() && i < lines.length) { buf.push(lines[i]); i++; }
        html.push('<div class="math-block">' + buf.join('\n') + '</div>');
        continue;
      }
      // 제목
      if (/^#{2,4}\s/.test(line)) {
        flushPara();
        const m = line.match(/^(#{2,4})\s+(.*)$/);
        const lv = m[1].length;
        html.push(`<h${lv}>${inline(m[2])}</h${lv}>`);
        i++; continue;
      }
      // 수평선
      if (/^\s*---\s*$/.test(line)) { flushPara(); html.push('<hr>'); i++; continue; }
      // 인용
      if (/^\s*>\s?/.test(line)) {
        flushPara();
        const buf = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          buf.push(lines[i].replace(/^\s*>\s?/, ''));
          i++;
        }
        const txt = buf.join(' ');
        const kind = /주의|경고|함정|실수/.test(txt) ? ' warn' : (/핵심|중요|한 줄|직관/.test(txt) ? ' key' : '');
        html.push(`<blockquote class="${kind.trim()}">${inline(txt)}</blockquote>`);
        continue;
      }
      // 표
      if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|?\s*$/.test(lines[i + 1])) {
        flushPara();
        const parseRow = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
        const head = parseRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(parseRow(lines[i])); i++; }
        html.push('<table><thead><tr>' + head.map((h) => `<th>${inline(h)}</th>`).join('') + '</tr></thead><tbody>' +
          rows.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') +
          '</tbody></table>');
        continue;
      }
      // 리스트
      if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
        flushPara();
        const items = [];
        while (i < lines.length && (/^\s*([-*]|\d+\.)\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && lines[i].trim()))) {
          const l = lines[i];
          const m = l.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
          if (m) items.push({ indent: m[1].length, ordered: /\d/.test(m[2]), text: m[3] });
          else if (items.length) items[items.length - 1].text += ' ' + l.trim();
          i++;
        }
        // 중첩: 들여쓰기 깊이별로 스택 구성
        let out = '';
        const stack = [];   // 열려 있는 ul/ol 태그
        let liOpen = false;
        for (const it of items) {
          const depth = Math.min(2, Math.floor(it.indent / 2));
          while (stack.length > depth + 1) {
            if (liOpen) { out += '</li>'; liOpen = false; }
            out += '</' + stack.pop() + '>';
            liOpen = stack.length > 0;
          }
          if (stack.length === depth + 1) {
            if (liOpen) out += '</li>';
            out += '<li>' + inline(it.text);
            liOpen = true;
          } else {
            const tag = it.ordered ? 'ol' : 'ul';
            out += '<' + tag + '><li>' + inline(it.text);
            stack.push(tag);
            liOpen = true;
          }
        }
        while (stack.length) {
          if (liOpen) { out += '</li>'; liOpen = false; }
          out += '</' + stack.pop() + '>';
          liOpen = stack.length > 0;
        }
        html.push(out);
        continue;
      }
      if (!line.trim()) { flushPara(); i++; continue; }
      para.push(line.trim());
      i++;
    }
    flushPara();
    return html.join('\n');
  }

  function parseUnitMd(md) {
    const parts = md.split('<!--slide-->');
    const slides = parts.map((p) => {
      const raw = p.trim();
      const m = raw.match(/^##\s+(.*)$/m);
      const title = m ? m[1] : '슬라이드';
      const body = raw.replace(/^##\s+.*$/m, '').trim();
      return { title, raw, body, html: mdToHtml(body) };
    }).filter((s) => s.body || s.html);
    const code = [];
    const re = /```([A-Za-z0-9+#]*)\s*(?:title=)?"?([^"\n]*)"?\s*\n([\s\S]*?)```/g;
    let m;
    while ((m = re.exec(md))) {
      const lang = m[1] || 'code';
      let title = (m[2] || '').trim();
      if (!title || title === lang) title = '';
      code.push({ lang, title, code: m[3].replace(/\n$/, '') });
    }
    return { slides, code };
  }

  function renderMath(root) {
    if (!window.renderMathInElement) return;
    try {
      window.renderMathInElement(root, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false }
        ],
        throwOnError: false,
        ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code']
      });
    } catch (e) { /* 수식 렌더 실패는 조용히 넘어감 */ }
  }

  /* ── 저장 · 동기화 ───────────────────────────────────── */
  function loadLocal() {
    try {
      const raw = localStorage.getItem(SKEY);
      if (raw) state.data = Object.assign(defaultData(), JSON.parse(raw));
    } catch (e) { /* ignore */ }
  }
  const saveLocal = debounce(() => {
    try { localStorage.setItem(SKEY, JSON.stringify(state.data)); } catch (e) { }
  }, 200);

  function setSync(s) {
    state.sync = s;
    const b = $('#sync-badge');
    if (!b) return;
    b.dataset.state = s;
    b.textContent = ({ idle: '○', saving: '↻ 저장 중', saved: '✓ 저장됨', error: '! 오프라인', offline: '· 로컬' })[s] || '○';
    b.title = '동기화: ' + s;
  }

  async function pull(force) {
    if (!CFG.url || !CFG.rowId) return;
    try {
      const res = await fetch(`${CFG.url}/rest/v1/${CFG.table}?id=eq.${encodeURIComponent(CFG.rowId)}&select=data,updated_at`, {
        headers: { apikey: CFG.anonKey, Authorization: `Bearer ${CFG.anonKey}` }
      });
      if (!res.ok) throw new Error('http ' + res.status);
      const rows = await res.json();
      if (!rows.length) { setSync('saved'); return; }
      const remote = rows[0].data || {};
      const remoteAt = new Date(remote.savedAt || rows[0].updated_at).getTime();
      const localAt = new Date(state.data.savedAt || 0).getTime();
      if (force || (!state.dirty && remoteAt > localAt)) {
        const editing = document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
        state.data = Object.assign(defaultData(), remote);
        saveLocal();
        if (!force && !editing) renderAll();
        setSync('saved');
      }
    } catch (e) {
      setSync('error');
    }
  }

  const push = debounce(async () => {
    if (!CFG.url) { setSync('offline'); return; }
    state.dirty = true;
    setSync('saving');
    const at = nowISO();
    const body = { id: CFG.rowId, data: Object.assign({}, state.data, { savedAt: at }), updated_at: at };
    try {
      const res = await fetch(`${CFG.url}/rest/v1/${CFG.table}`, {
        method: 'POST',
        headers: {
          apikey: CFG.anonKey,
          Authorization: `Bearer ${CFG.anonKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error('http ' + res.status);
      state.data.savedAt = at;
      state.dirty = false;
      saveLocal();
      setSync('saved');
    } catch (e) {
      setSync('error');
    }
  }, 900);

  function commit() {
    saveLocal();
    push();
  }

  /* ── 진도 계산 ──────────────────────────────────────── */
  function prog(unitId) {
    if (!state.data.progress[unitId]) state.data.progress[unitId] = { slides: [], best: 0, total: 0, attempts: 0, done: false };
    return state.data.progress[unitId];
  }
  function unitTotal(unitId) {
    const meta = window.STUDY_UNITS[unitId];
    return meta && meta.quiz ? meta.quiz.length : 0;
  }
  function subjectStat(subjectId) {
    const s = window.STUDY.subjects.find((x) => x.id === subjectId);
    let ready = 0, done = 0, all = 0;
    s.groups.forEach((g) => g.units.forEach((u) => {
      all++;
      if (u.ready) { ready++; if (prog(u.id).done) done++; }
    }));
    return { ready, done, all, pct: ready ? Math.round(done / ready * 100) : 0 };
  }
  function overallStat() {
    let ready = 0, done = 0;
    window.STUDY.subjects.forEach((s) => s.groups.forEach((g) => g.units.forEach((u) => {
      if (u.ready) { ready++; if (prog(u.id).done) done++; }
    })));
    return { ready, done, total: window.STUDY.total, pct: ready ? Math.round(done / ready * 100) : 0 };
  }
  function wrongFor(unitId) {
    return state.data.wrong.filter((w) => !unitId || w.unitId === unitId).sort((a, b) => (a.at < b.at ? 1 : -1));
  }

  /* ── 트리 · 레일 ────────────────────────────────────── */
  function renderTree() {
    const tree = $('#tree');
    const activeSubject = state.unitId && window.STUDY.index[state.unitId] ? window.STUDY.index[state.unitId].subject.id : null;
    tree.innerHTML = window.STUDY.subjects.map((s) => {
      const st = subjectStat(s.id);
      const open = s.id === activeSubject;
      return `<button type="button" class="tree-subj ${open ? 'on' : ''}" data-subject="${s.id}">
          <span class="ico">${s.icon}</span><span class="nm">${esc(s.name)}</span>
          <span class="cnt">${st.ready ? st.done + '/' + st.ready : st.all}</span>
        </button>
        <div class="tree-units ${open ? 'open' : ''}" data-units="${s.id}">
          ${s.groups.map((g) => `<div class="tree-group">${esc(g.name)}</div>` +
            g.units.map((u) => {
              const p = prog(u.id);
              const on = state.unitId === u.id;
              return `<button type="button" class="tree-unit ${u.ready ? '' : 'planned'} ${on ? 'on' : ''}" data-unit="${u.id}">
                  <span class="st">${u.ready ? (p.done ? '<span class="done">●</span>' : '○') : '·'}</span>
                  <span>${esc(u.title)}</span>
                </button>`;
            }).join('')).join('')}
        </div>`;
    }).join('');
  }

  function renderOverall() {
    const st = overallStat();
    $('#overall').innerHTML = `
      <div class="overall-top"><span>열린 단원 진도</span><b>${st.done} / ${st.ready}</b></div>
      <div class="bar"><i style="width:${st.pct}%"></i></div>
      <div class="overall-top" style="margin-top:9px"><span>전체 로드맵</span><span>${st.total}단원</span></div>`;
    $('#ready-count').textContent = st.ready;
    $('#unit-count').textContent = st.total;
  }

  function setRailTab(tab) {
    state.railTab = tab;
    if (tab === 'memo') {
      state.data.read.memo = nowISO();
      saveLocal(); push();
    }
    renderRail();
  }

  function renderRail() {
    const rail = $('#rail');
    const unread = (state.data.memo || []).some((m) => m.who === 'clpi' && (!state.data.read.memo || m.at > state.data.read.memo));
    const wcount = wrongFor().length;
    rail.innerHTML = `
      <div class="rail-tabs" role="tablist">
        <button type="button" class="${state.railTab === 'memo' ? 'on' : ''}" data-rail="memo">클피${unread ? '<span class="badge"></span>' : ''}</button>
        <button type="button" class="${state.railTab === 'wrong' ? 'on' : ''}" data-rail="wrong">오답 <span style="color:var(--faint)">${wcount}</span></button>
        <button type="button" class="${state.railTab === 'info' ? 'on' : ''}" data-rail="info">정보</button>
      </div>`;
    if (state.railTab === 'memo') rail.appendChild(memoPane());
    else if (state.railTab === 'wrong') rail.appendChild(wrongPane());
    else rail.appendChild(infoPane());
  }

  function memoPane() {
    const pane = document.createElement('div');
    pane.className = 'rail-pane';
    const list = (state.data.memo || []).slice(-80);
    let lastDay = '';
    const chatHtml = list.length ? list.map((m) => {
      const day = fmtDay(m.at);
      const sep = day !== lastDay ? `<div class="chat-day">${day}</div>` : '';
      lastDay = day;
      const isMe = m.who !== 'clpi';
      return `${sep}<div class="msg ${isMe ? 'me' : 'clpi'}">
        <span class="av">${isMe ? '나' : '클'}</span>
        <div><div class="bubble">${linkify(esc(m.text))}</div><div class="tm">${fmtTime(m.at)}</div></div>
      </div>`;
    }).join('') : `<div class="chat-empty">클피에게 질문·메모를 남겨 보세요.<br>클피가 읽고 답을 여기에 남깁니다.<br><span style="color:var(--faint)">앱과 서버가 자동으로 동기화됩니다.</span></div>`;

    pane.innerHTML = `
      <div class="rail-pane-head"><span>💬 클피에게</span><span style="font-weight:400;color:var(--faint);font-size:10px">선생님 채널</span></div>
      <div class="chat" id="chat">${chatHtml}</div>
      <form class="rail-form" id="memo-form">
        <textarea id="memo-input" placeholder="질문·막힌 부분·요청 (예: 이 부분 3번 더 설명해줘)"></textarea>
        <div class="rf-row">
          <span class="hint">전송하면 서버에 저장됩니다</span>
          <button type="button" class="btn btn-sm" id="btn-ask-copy">질문 복사</button>
          <button type="submit" class="btn btn-sm btn-primary">보내기</button>
        </div>
      </form>`;
    requestAnimationFrame(() => {
      const chat = $('#chat', pane);
      if (chat) chat.scrollTop = chat.scrollHeight;
    });
    return pane;
  }
  function linkify(s) {
    return s.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  }

  function wrongPane() {
    const pane = document.createElement('div');
    pane.className = 'rail-pane';
    const items = wrongFor(state.unitId && window.STUDY_UNITS[state.unitId] ? state.unitId : null);
    pane.innerHTML = `<div class="rail-pane-head"><span>✍️ 오답노트</span><span style="font-weight:400;color:var(--faint);font-size:10px">${items.length}건</span></div>` +
      (items.length ? `<div class="wrong-list">${items.map((w) => {
        const idx = window.STUDY.index[w.unitId];
        const title = idx ? idx.unit.title : w.unitId;
        return `<div class="wrong-item">
          <div class="wi-top"><span>${esc(title)}</span><span style="margin-left:auto">${fmtDay(w.at)}</span></div>
          <div class="wi-q">${esc(w.q)}</div>
          <div class="wi-a">내 답 <span class="wi-x">${esc(w.chosenText)}</span> · 정답 <b>${esc(w.answerText)}</b></div>
        </div>`;
      }).join('')}</div>` : `<div class="empty-note">아직 오답이 없습니다.<br>문제를 틀리면 자동으로 여기에 쌓이고,<br>클피가 다음에 함께 봅니다.</div>`);
    return pane;
  }

  function infoPane() {
    const pane = document.createElement('div');
    pane.className = 'rail-pane';
    const meta = state.unitId ? window.STUDY_UNITS[state.unitId] : null;
    const unit = state.unitId ? window.STUDY.index[state.unitId].unit : null;
    if (!meta) {
      pane.innerHTML = `<div class="rail-pane-head"><span>정보</span></div><div class="empty-note">단원을 열면 진도·참고자료가 표시됩니다.</div>`;
      return pane;
    }
    const p = prog(state.unitId);
    const score = p.total ? `${p.best} / ${p.total}` : '-';
    pane.innerHTML = `
      <div class="rail-pane-head"><span>📌 이 단원</span><span style="font-weight:400;color:var(--faint);font-size:10px">${esc(unit.level)}</span></div>
      <div class="rail-stat">
        <div class="rs-row"><span>개념 슬라이드</span><b>${(p.slides || []).length} / ${state.unitMd[state.unitId] ? state.unitMd[state.unitId].slides.length : '?'}</b></div>
        <div class="rs-row"><span>문제 최고 점수</span><b>${score}</b></div>
        <div class="rs-row"><span>완료 표시</span><b>${p.done ? '완료' : '학습 중'}</b></div>
        <div class="rs-sep"></div>
        <div class="rs-row"><span>오답</span><b>${wrongFor(state.unitId).length}건</b></div>
        <div class="rs-sep"></div>
        <div style="font-size:11px;color:var(--faint);line-height:1.6">참고자료</div>
        ${(meta.refs || []).map((r) => `<a href="${esc(r.url)}" target="_blank" rel="noopener" style="font-size:11.5px;line-height:1.5">· ${esc(r.title)}</a>`).join('')}
      </div>
      <div class="rail-foot">진도·오답·메모는 Supabase에 저장되어 폰·노트북이 함께 동기화됩니다.</div>`;
    return pane;
  }

  /* ── 홈 ─────────────────────────────────────────────── */
  function renderHome() {
    const st = overallStat();
    const last = state.data.last;
    const lastUnit = last && window.STUDY.index[last.unitId] ? window.STUDY.index[last.unitId] : null;
    const hour = new Date().getHours();
    const greet = hour < 5 ? '새벽 공부' : hour < 12 ? '아침 공부' : hour < 18 ? '오후 공부' : '저녁 공부';
    const recentWrong = wrongFor().slice(0, 3);

    return `
      <section class="hero">
        <div class="hero-eyebrow">${greet} · ${todayStr()}</div>
        <h1>9개 분야, ${st.total}단원.<br>논문이 읽히는 데까지.</h1>
        <p>AI 원론·비전3D·로봇·임베디드부터 법과 세금까지. 개념 슬라이드 → 인터랙티브 시각화 → 문제집 → 코딩 실습 순서로 쌓습니다. 막히면 클피에게 물어보세요.</p>
        <div class="hero-actions">
          ${lastUnit ? `<a class="btn btn-primary" href="#/u/${lastUnit.unit.id}/${last.tab || 'slides'}">이어서 공부 · ${esc(lastUnit.unit.title)}</a>` : ''}
          <a class="btn" href="#/u/ai-attention/slides">첫 단원 시작</a>
          <a class="btn" href="#/s/ai">AI 로드맵 보기</a>
        </div>
        <div class="hero-stats">
          <div><b>${st.ready}</b>열린 단원</div>
          <div><b>${st.done}</b>완료</div>
          <div><b>${wrongFor().length}</b>오답</div>
          <div><b>${(state.data.memo || []).length}</b>클피와 주고받은 메모</div>
        </div>
      </section>

      <div class="sec-title"><h2>분야별 로드맵</h2><span>전체 ${st.total}단원 · 열린 단원 ${st.ready}개</span></div>
      <div class="subjects">
        ${window.STUDY.subjects.map((s) => {
          const ss = subjectStat(s.id);
          return `<button type="button" class="subject-card" data-subject="${s.id}" style="--sub:${s.color}">
            <div class="sc-head"><span class="sc-ico">${s.icon}</span><span class="sc-name">${esc(s.name)}</span></div>
            <div class="sc-desc">${esc(s.desc)}</div>
            <div class="bar sub"><i style="width:${ss.pct}%;--sub:${s.color}"></i></div>
            <div class="sc-foot"><span>${ss.all}단원 · 열림 ${ss.ready}</span>${ss.ready ? `<span class="tag-ready">${ss.done}/${ss.ready} 완료</span>` : '<span class="tag soon">준비 중</span>'}</div>
          </button>`;
        }).join('')}
      </div>

      ${recentWrong.length ? `<div class="sec-title"><h2>최근 오답</h2><span>틀린 문제는 자동으로 쌓입니다</span></div>
      <div class="card pad">
        ${recentWrong.map((w) => `<div style="padding:6px 0;border-bottom:1px solid var(--line);font-size:12.5px;color:var(--ink-2)"><b style="color:var(--muted);font-weight:600">${esc(window.STUDY.index[w.unitId] ? window.STUDY.index[w.unitId].unit.title : '')}</b> — ${esc(w.q)}</div>`).join('')}
      </div>` : ''}`;
  }

  /* ── 과목 페이지 ─────────────────────────────────────── */
  function renderSubject(subjectId) {
    const s = window.STUDY.subjects.find((x) => x.id === subjectId);
    if (!s) return renderHome();
    const ss = subjectStat(s.id);
    return `
      <section class="subj-hero" style="--sub:${s.color}">
        <div class="sh-top"><span class="sh-ico">${s.icon}</span><h1>${esc(s.name)}</h1></div>
        <p>${esc(s.desc)}</p>
        <div style="display:flex;align-items:center;gap:12px;margin-top:14px">
          <div class="bar" style="flex:1;--sub:${s.color}"><i style="width:${ss.pct}%;background:${s.color}"></i></div>
          <span style="font-size:11.5px;color:var(--muted);white-space:nowrap">${ss.all}단원 · 완료 ${ss.done}/${ss.ready}</span>
        </div>
      </section>
      <div class="subj-groups">
        ${s.groups.map((g) => `
          <div>
            <h3 class="group-title">${esc(g.name)}</h3>
            <div class="unit-rows">
              ${g.units.map((u) => {
                const p = prog(u.id);
                return `<button type="button" class="unit-row ${u.ready ? '' : 'planned'}" data-unit="${u.id}" style="--sub:${s.color}">
                  <div class="ur-main">
                    <div class="ur-title">${esc(u.title)} <span class="tag lv-${esc(u.level)}">${esc(u.level)}</span>
                      ${u.ready ? '<span class="tag ready">열림</span>' : '<span class="tag soon">예정</span>'}</div>
                    <div class="ur-desc">${esc(u.desc)}</div>
                  </div>
                  <div class="ur-right">
                    ${u.ready ? `<div class="ring" style="--p:${p.done || (p.best && unitTotal(u.id) ? Math.round(p.best / unitTotal(u.id) * 100) : 0)}"><span>${p.done ? '✓' : (p.best || 0) + '/' + unitTotal(u.id)}</span></div>` : ''}
                    <span style="color:var(--faint)">›</span>
                  </div>
                </button>`;
              }).join('')}
            </div>
          </div>`).join('')}
      </div>`;
  }

  /* ── 단원 페이지 ─────────────────────────────────────── */
  async function ensureMd(unitId) {
    if (state.unitMd[unitId]) return state.unitMd[unitId];
    try {
      const res = await fetch(`content/units/${unitId}.md`, { cache: 'no-cache' });
      if (!res.ok) throw new Error('md ' + res.status);
      const text = await res.text();
      state.unitMd[unitId] = parseUnitMd(text);
    } catch (e) {
      state.unitMd[unitId] = { slides: [], code: [], error: true };
    }
    return state.unitMd[unitId];
  }

  function cleanupViz() {
    state.vizCleanup.forEach((fn) => { try { fn(); } catch (e) { } });
    state.vizCleanup = [];
  }

  async function renderUnit(unitId, tab) {
    const entry = window.STUDY.index[unitId];
    if (!entry) return renderHome();
    const unit = entry.unit;
    state.unitId = unitId;
    state.tab = tab || 'slides';
    cleanupViz();

    if (!unit.ready) {
      const s = entry.subject;
      $('#main').innerHTML = `
        <div class="crumb" style="margin-bottom:12px"><a href="#/s/${s.id}">${s.icon} ${esc(s.name)}</a> · ${esc(entry.group.name)}</div>
        <div class="soon-card">
          <div class="soon-ico">${s.icon}</div>
          <div style="display:flex;gap:6px;justify-content:center;margin-top:8px"><span class="tag lv-${esc(unit.level)}">${esc(unit.level)}</span><span class="tag soon">예정 단원</span></div>
          <h2>${esc(unit.title)}</h2>
          <p>${esc(unit.desc)}</p>
          <div class="soon-actions">
            <button type="button" class="btn btn-primary" id="btn-request">이 단원 개설 요청 (클피에게)</button>
            <button type="button" class="btn" id="btn-request-copy">요청 프롬프트 복사</button>
          </div>
        </div>`;
      $('#btn-request').addEventListener('click', () => {
        requestUnit(entry, unit);
      });
      $('#btn-request-copy').addEventListener('click', () => {
        copyText(reqPrompt(entry, unit), '개설 요청 프롬프트를 복사했어요');
      });
      renderRail();
      return;
    }

    const md = await ensureMd(unitId);
    const meta = window.STUDY_UNITS[unitId] || {};
    const p = prog(unitId);

    if (state.slide >= md.slides.length) state.slide = 0;
    if (!p.slides) p.slides = [];

    $('#main').innerHTML = `
      <div class="unit-head">
        <div class="uh-meta">
          <a href="#/s/${entry.subject.id}" class="tag" style="background:var(--bg-soft);color:var(--muted)">${entry.subject.icon} ${esc(entry.subject.name)}</a>
          <span class="tag lv-${esc(unit.level)}">${esc(unit.level)}</span>
          <span class="tag soon">${esc(entry.group.name)}</span>
          ${unit.mins ? `<span class="tag">약 ${unit.mins}분</span>` : ''}
          ${p.done ? '<span class="tag ready">완료</span>' : ''}
        </div>
        <h1>${esc(unit.title)}</h1>
        <p class="uh-sub">${esc(unit.desc)}</p>
        <div class="uh-foot">
          <button type="button" class="btn btn-sm" id="btn-ai">🤖 AI 선생님께 질문 복사</button>
          <button type="button" class="btn btn-sm" id="btn-export">⬇️ 옵시디언(.md) 내보내기</button>
          <button type="button" class="btn btn-sm" id="btn-done">${p.done ? '↩︎ 완료 취소' : '✅ 학습 완료 표시'}</button>
          <span class="uh-progress" id="uh-progress"></span>
        </div>
        ${meta.objectives ? `<div class="objectives"><h4>이 단원을 끝내면</h4><ul>${meta.objectives.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></div>` : ''}
      </div>

      <div class="tabs" role="tablist">
        ${[
          ['slides', '📖 개념 슬라이드'],
          ['viz', '🎛️ 시각화'],
          ['quiz', '✍️ 문제집'],
          ['code', '⌨️ 코딩 실습']
        ].map(([k, label]) => `<button type="button" class="tab ${state.tab === k ? 'on' : ''}" data-tab="${k}">${label}${k === 'quiz' && p.total ? ` <span style="color:var(--faint);font-weight:600">${p.best}/${p.total}</span>` : ''}</button>`).join('')}
      </div>
      <div id="tab-body"></div>`;

    const setProgressLine = () => {
      const el = $('#uh-progress');
      if (!el) return;
      const total = md.slides.length;
      el.textContent = `개념 ${p.slides.length}/${total} · 문제 ${p.best}/${unitTotal(unitId)}`;
    };
    setProgressLine();

    $('#btn-ai').addEventListener('click', () => copyText(aiPrompt(unit, entry, md), 'AI 질문을 복사했어요 — 클로드나 클피에게 붙여넣으세요'));
    $('#btn-export').addEventListener('click', () => exportUnit(unit, entry, md));
    $('#btn-done').addEventListener('click', () => {
      const pp = prog(unitId);
      pp.done = !pp.done;
      pp.at = nowISO();
      commit();
      renderUnit(unitId, state.tab);
      toast(pp.done ? '완료로 표시했어요' : '완료 표시를 취소했어요');
    });

    $$('.tab', $('#main')).forEach((b) => b.addEventListener('click', () => {
      location.hash = `#/u/${unitId}/${b.dataset.tab}`;
    }));

    // 현재 탭 내용
    const body = $('#tab-body');
    if (state.tab === 'slides') renderSlides(body, md, p, unitId);
    else if (state.tab === 'viz') renderViz(body, meta, unit);
    else if (state.tab === 'quiz') renderQuiz(body, unitId, unit, meta);
    else renderCode(body, md, unitId, unit);

    state.data.last = { unitId, tab: state.tab, at: nowISO() };
    saveLocal();
    renderTree(); renderOverall(); renderRail();
  }

  function renderSlides(body, md, p, unitId) {
    if (!md.slides.length) {
      body.innerHTML = `<div class="card pad">슬라이드를 불러오지 못했습니다. 새로고침해 주세요.</div>`;
      return;
    }
    const idx = Math.min(state.slide, md.slides.length - 1);
    state.slide = idx;
    const s = md.slides[idx];
    const read = p.slides || [];
    if (!read.includes(idx)) { read.push(idx); p.slides = read; p.at = nowISO(); saveLocal(); push(); }

    body.innerHTML = `
      <div class="slide-card">
        <div class="slide-top">
          <span class="st-no">${String(idx + 1).padStart(2, '0')}</span>
          <span class="st-title">${esc(s.title)}</span>
          <div class="slide-dots">
            ${md.slides.map((_, i) => `<button type="button" class="${i === idx ? 'on' : (read.includes(i) ? 'read' : '')}" data-slide="${i}" aria-label="${i + 1}번 슬라이드"></button>`).join('')}
          </div>
        </div>
        <div class="slide-body prose enter">${s.html}</div>
        <div class="slide-foot">
          <button type="button" class="btn btn-sm" id="slide-prev" ${idx === 0 ? 'disabled' : ''}>← 이전</button>
          <span class="sf-mid">${idx + 1} / ${md.slides.length}</span>
          <button type="button" class="btn btn-sm btn-primary" id="slide-next">${idx === md.slides.length - 1 ? '문제 풀기 →' : '다음 →'}</button>
        </div>
      </div>`;

    renderMath($('.slide-body', body));

    $('#slide-prev').addEventListener('click', () => { if (state.slide > 0) { state.slide--; renderUnit(unitId, 'slides'); } });
    $('#slide-next').addEventListener('click', () => {
      if (state.slide < md.slides.length - 1) { state.slide++; renderUnit(unitId, 'slides'); }
      else location.hash = `#/u/${unitId}/quiz`;
    });
    $$('.slide-dots button', body).forEach((b) => b.addEventListener('click', () => {
      state.slide = +b.dataset.slide; renderUnit(unitId, 'slides');
    }));
    $$('[data-copy-code]', body).forEach((b) => b.addEventListener('click', () => {
      const pre = b.closest('.code-wrap').querySelector('code');
      copyText(pre.textContent, '코드를 복사했어요');
    }));
  }

  function renderViz(body, meta, unit) {
    if (!meta.viz || !meta.viz.length) {
      body.innerHTML = `<div class="card pad">이 단원에는 아직 시각화가 없습니다.</div>`;
      return;
    }
    body.innerHTML = '';
    meta.viz.forEach((v) => {
      const card = document.createElement('div');
      card.className = 'viz-card';
      card.innerHTML = `<h3>${esc(v.title)}</h3><p class="vz-desc">${esc(v.desc)}</p><div class="vz-host"></div>`;
      body.appendChild(card);
      const host = card.querySelector('.vz-host');
      const impl = window.VIZ && window.VIZ[v.key];
      if (impl) {
        const cleanup = impl.init(host);
        if (typeof cleanup === 'function') state.vizCleanup.push(cleanup);
      } else {
        host.innerHTML = '<div class="empty-note">시각화를 불러오지 못했습니다.</div>';
      }
    });
  }

  function renderQuiz(body, unitId, unit, meta) {
    const quiz = (meta && meta.quiz) || [];
    const answers = state.data.answers[unitId] || {};
    const p = prog(unitId);
    const correct = quiz.reduce((n, q) => n + (answers[q.id] === q.answer ? 1 : 0), 0);
    const answered = quiz.filter((q) => answers[q.id] != null).length;

    body.innerHTML = `
      <div class="quiz-head">
        <h3>문제집 <span style="color:var(--faint);font-weight:500;font-size:12px">${quiz.length}문항 · 즉시 채점</span></h3>
        <span class="quiz-score">정답 <b>${correct}</b> / ${quiz.length} · 푼 문항 ${answered}</span>
      </div>
      <div id="quiz-list"></div>
      <div class="quiz-done">
        <b>${correct} / ${quiz.length}</b><br>
        ${correct === quiz.length ? '전부 맞았습니다. 이 단원은 졸업입니다 🎓' : correct / quiz.length >= 0.8 ? '80%를 넘었습니다. 완료로 표시해도 좋습니다.' : '틀린 문제는 오른쪽 오답노트에 쌓입니다. 클피에게 물어보세요.'}
        <div style="margin-top:12px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
          <button type="button" class="btn btn-sm" id="quiz-reset">처음부터 다시 풀기</button>
          <button type="button" class="btn btn-sm btn-primary" id="quiz-ask">틀린 문제로 AI 질문 복사</button>
        </div>
      </div>`;

    const list = $('#quiz-list', body);
    quiz.forEach((q, qi) => {
      const chosen = answers[q.id];
      const card = document.createElement('div');
      card.className = 'q-card';
      card.innerHTML = `
        <div class="q-top"><span class="q-no">Q${qi + 1}</span><span class="tag lv-${esc(q.level || '기초')}">${esc(q.level || '기초')}</span>${chosen != null ? (chosen === q.answer ? '<span style="color:var(--ok);font-weight:700">정답</span>' : '<span style="color:var(--bad);font-weight:700">오답</span>') : ''}</div>
        <div class="q-text">${esc(q.q)}</div>
        <div class="q-opts">${q.options.map((o, oi) => {
          const cls = chosen == null ? '' : (oi === q.answer ? 'correct' : (oi === chosen ? 'wrong' : ''));
          return `<button type="button" class="q-opt ${cls}" data-q="${qi}" data-o="${oi}" ${chosen != null ? 'disabled' : ''}>
            <span class="oi">${'①②③④⑤'[oi] || oi + 1}</span><span>${esc(o)}</span></button>`;
        }).join('')}</div>
        ${chosen != null ? `<div class="q-explain"><b>해설</b> — ${esc(q.explain)}</div>` : ''}`;
      list.appendChild(card);
    });

    $$('.q-opt', list).forEach((btn) => btn.addEventListener('click', () => {
      const qi = +btn.dataset.q, oi = +btn.dataset.o;
      const q = quiz[qi];
      if (state.data.answers[unitId] && state.data.answers[unitId][q.id] != null) return;
      state.data.answers[unitId] = state.data.answers[unitId] || {};
      state.data.answers[unitId][q.id] = oi;

      const pp = prog(unitId);
      pp.attempts = (pp.attempts || 0) + 1;
      pp.total = quiz.length;
      const correctCount = quiz.reduce((n, qq) => n + (state.data.answers[unitId][qq.id] === qq.answer ? 1 : 0), 0);
      if (correctCount > (pp.best || 0)) pp.best = correctCount;
      pp.at = nowISO();
      if (correctCount / quiz.length >= 0.8) pp.done = true;

      if (oi !== q.answer) {
        state.data.wrong = state.data.wrong.filter((w) => !(w.unitId === unitId && w.qid === q.id));
        state.data.wrong.push({
          id: uid(), unitId, qid: q.id, q: q.q,
          chosenText: q.options[oi], answerText: q.options[q.answer],
          at: nowISO()
        });
        state.data.wrong = state.data.wrong.slice(-300);
      }
      commit();
      renderQuiz(body, unitId, unit, meta);
      renderRail();
      const lp = $('#uh-progress');
      if (lp) lp.textContent = `개념 ${prog(unitId).slides.length}/${state.unitMd[unitId].slides.length} · 문제 ${prog(unitId).best}/${quiz.length}`;
    }));

    $('#quiz-reset', body).addEventListener('click', () => {
      state.data.answers[unitId] = {};
      commit();
      renderQuiz(body, unitId, unit, meta);
      toast('처음부터 다시 풀 수 있습니다');
    });
    $('#quiz-ask', body).addEventListener('click', () => copyText(aiPrompt(unit, window.STUDY.index[unitId], state.unitMd[unitId], true), '틀린 문제가 담긴 질문을 복사했어요'));
  }

  function renderCode(body, md, unitId, unit) {
    const code = md.code || [];
    if (!code.length) {
      body.innerHTML = `<div class="card pad">이 단원에는 실습 코드가 없습니다.</div>`;
      return;
    }
    const note = (state.data.notes[unitId] || '');
    body.innerHTML = `
      <p class="code-intro">각 언어 탭을 눌러 코드를 확인하고 <b>복사</b>해 노트북에서 실행해 보세요. 아래 메모는 단원 단위로 저장되고, 내보내기(.md)에도 함께 들어갑니다.</p>
      <div class="code-tabs" id="code-tabs">
        ${code.map((c, i) => `<button type="button" class="chip ${i === 0 ? 'on' : ''}" data-code="${i}">${esc(c.lang)}${c.title ? ' · ' + esc(c.title.split('—')[0].trim()) : ''}</button>`).join('')}
      </div>
      <div id="code-host"></div>
      <div class="code-note">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
          <b style="font-size:12.5px">✏️ 내 실습 메모</b>
          <span style="font-size:11px;color:var(--faint)">자동 저장</span>
          <span id="note-state" style="margin-left:auto;font-size:11px;color:var(--ok)"></span>
        </div>
        <textarea id="note-input" placeholder="예: causal mask에서 -inf 대신 -1e9 써야 nan이 안 난다. 다음엔 padding mask도 붙여보기.">${esc(note)}</textarea>
      </div>`;

    const host = $('#code-host', body);
    const show = (i) => {
      const c = code[i];
      host.innerHTML = codeBlock(c.lang, c.title, c.code);
      $('[data-copy-code]', host).addEventListener('click', () => copyText(c.code, '코드를 복사했어요'));
    };
    $$('#code-tabs .chip', body).forEach((b) => b.addEventListener('click', () => {
      $$('#code-tabs .chip', body).forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      show(+b.dataset.code);
    }));
    show(0);

    const saveNote = debounce(() => {
      state.data.notes[unitId] = $('#note-input', body).value;
      commit();
      const st = $('#note-state', body);
      if (st) { st.textContent = '저장됨'; setTimeout(() => { if (st) st.textContent = ''; }, 1200); }
    }, 600);
    $('#note-input', body).addEventListener('input', saveNote);
  }

  /* ── 질문 · 내보내기 ─────────────────────────────────── */
  function aiPrompt(unit, entry, md, wrongOnly) {
    const meta = window.STUDY_UNITS[unit.id] || {};
    const p = prog(unit.id);
    const wrongs = wrongFor(unit.id);
    const slide = state.tab === 'slides' && md && md.slides[state.slide] ? md.slides[state.slide].title : '';
    const lines = [];
    lines.push('선생님, sechan-study 공부 중에 막혔습니다.');
    lines.push(`분야: ${entry.subject.name} / 단원: ${unit.title} (${unit.level})`);
    if (slide) lines.push(`지금 보고 있는 슬라이드: ${slide}`);
    if (wrongs.length) {
      lines.push('내가 틀린 문제:');
      wrongs.slice(0, 6).forEach((w) => lines.push(`- ${w.q}\n  내 답: ${w.chosenText} / 정답: ${w.answerText}`));
    }
    if (meta.objectives) lines.push('이 단원의 목표: ' + meta.objectives.slice(0, 3).join(' / '));
    lines.push('');
    lines.push('질문: (여기에 질문을 적어 주세요)');
    lines.push('');
    lines.push('요청: ① 중학생도 이해할 비유로 한 번 ② 수식·정의로 한 번 ③ 내가 틀린 지점을 콕 집어서 ④ 확인 문제 2개. 한국어로.');
    return lines.join('\n');
  }

  function reqPrompt(entry, unit) {
    return [
      `sechan-study 단원 개설 요청`,
      `분야: ${entry.subject.name} (${entry.subject.id})`,
      `그룹: ${entry.group.name}`,
      `단원: ${unit.title} [${unit.level}]`,
      `설명: ${unit.desc}`,
      ``,
      `요청: 위 단원을 커리큘럼에 맞춰 집필해 주세요. 필요한 것:`,
      `1) 슬라이드 8~12장 (정의 → 직관 → 수식 → 실무 함정 → 논문 연결)`,
      `2) 인터랙티브 시각화 1~2개 (슬라이더로 조작 가능한 것)`,
      `3) 문제 8~10개 (객관식, 즉시 채점 + 해설, 계산 문제 포함)`,
      `4) C++/Python/Rust 중 해당 언어 코드 예제`,
      `5) 참고 논문·교재 링크`,
      `형식은 기존 content/units/*.md 와 data/units.js 구조를 따르고, 저장소는 zlaakfh/sechan-study 입니다.`
    ].join('\n');
  }

  function requestUnit(entry, unit) {
    const text = `[단원 개설 요청] ${entry.subject.name} · ${unit.title} (${unit.level}) — ${unit.desc}`;
    state.data.memo = state.data.memo || [];
    state.data.memo.push({ who: 'me', text, at: nowISO() });
    commit();
    setRailTab('memo');
    toast('개설 요청을 클피에게 남겼어요');
  }

  function stripMd(md) {
    return md
      .replace(/```[\s\S]*?```/g, '')
      .replace(/^>\s?/gm, '')
      .replace(/\$\$[\s\S]*?\$\$/g, (m) => '\n```\n' + m.replace(/\$\$/g, '').trim() + '\n```\n')
      .replace(/^#{2,4}\s+/gm, '### ');
  }

  function exportUnit(unit, entry, md) {
    const meta = window.STUDY_UNITS[unit.id] || {};
    const p = prog(unit.id);
    const quiz = meta.quiz || [];
    const answers = state.data.answers[unit.id] || {};
    const correct = quiz.reduce((n, q) => n + (answers[q.id] === q.answer ? 1 : 0), 0);
    const note = state.data.notes[unit.id] || '';
    const wrongs = wrongFor(unit.id);
    const email = 'chanykim98@gmail.com';
    const tags = ['sechan-study', entry.subject.id, unit.id, unit.level];

    const fm = [
      '---',
      `title: "${unit.title.replace(/"/g, "'")}"`,
      `subject: "${entry.subject.name}"`,
      `unit_id: ${unit.id}`,
      `group: "${entry.group.name}"`,
      `level: ${unit.level}`,
      `tags: [${tags.join(', ')}]`,
      `progress: "${correct} / ${quiz.length}"`,
      `status: ${p.done ? 'done' : 'studying'}`,
      `updated: ${todayStr()}`,
      `source: https://zlaakfh.github.io/sechan-study/#/u/${unit.id}`,
      `account: ${email}`,
      '---',
      ''
    ].join('\n');

    const body = [
      `# ${unit.title}`,
      '',
      `> ${unit.desc}`,
      '',
      '## 학습 목표',
      ...(meta.objectives || []).map((o) => `- ${o}`),
      '',
      '## 개념 정리',
      '',
      md.slides.map((s, i) => `### ${String(i + 1).padStart(2, '0')}. ${s.title}\n\n${stripMd(s.body)}\n`).join('\n'),
      '',
      '## 오답노트',
      wrongs.length ? wrongs.map((w) => `- **${w.q}**\n  - 내 답: ${w.chosenText}\n  - 정답: ${w.answerText}\n  - 시각: ${w.at.slice(0, 16).replace('T', ' ')}`).join('\n') : '- (아직 없음)',
      '',
      '## 실습 메모',
      note ? '```\n' + note + '\n```' : '- (아직 없음)',
      '',
      '## 참고자료',
      ...(meta.refs || []).map((r) => `- [${r.title}](${r.url}) — ${r.note}`),
      '',
      '## 클피에게 남긴 질문',
      (state.data.memo || []).slice(-5).map((m) => `- ${m.who === 'clpi' ? '클피' : '나'} (${m.at.slice(5, 16).replace('T', ' ')}): ${m.text}`).join('\n') || '- (없음)',
      ''
    ].join('\n');

    const text = fm + body;
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sechan-study_${unit.id}_${todayStr()}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('옵시디언 노트(.md)를 내려받았어요');
  }

  /* ── 라우팅 ─────────────────────────────────────────── */
  async function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const parts = h.split('/').filter(Boolean);
    cleanupViz();
    if (parts.length === 0) {
      state.unitId = null;
      $('#main').innerHTML = renderHome();
      $('#crumb').innerHTML = '<b>홈</b>';
      renderTree(); renderOverall(); renderRail();
      window.scrollTo({ top: 0 });
      return;
    }
    if (parts[0] === 's' && parts[1]) {
      const s = window.STUDY.subjects.find((x) => x.id === parts[1]);
      state.unitId = null;
      $('#main').innerHTML = renderSubject(parts[1]);
      $('#crumb').innerHTML = `<a href="#/">홈</a><span>›</span><b>${s ? s.icon + ' ' + esc(s.name) : ''}</b>`;
      renderTree(); renderOverall(); renderRail();
      window.scrollTo({ top: 0 });
      return;
    }
    if (parts[0] === 'u' && parts[1]) {
      const unitId = parts[1];
      const tab = parts[2] || 'slides';
      if (state.unitId !== unitId) { state.slide = 0; state.unitId = unitId; }
      const entry = window.STUDY.index[unitId];
      await renderUnit(unitId, tab);
      if (entry) {
        $('#crumb').innerHTML = `<a href="#/">홈</a><span>›</span><a href="#/s/${entry.subject.id}">${entry.subject.icon} ${esc(entry.subject.name)}</a><span>›</span><b>${esc(entry.unit.title)}</b>`;
      }
      window.scrollTo({ top: 0 });
      return;
    }
    location.hash = '#/';
  }

  function renderAll() {
    renderTree(); renderOverall(); renderRail();
    route();
  }

  /* ── PIN ───────────────────────────────────────────── */
  function pinValue() { return localStorage.getItem(PKEY) || DEFAULT_PIN; }

  function showLock() {
    state.unlocked = false;
    sessionStorage.removeItem('study-unlocked');
    $('#app').hidden = true;
    $('#lock-screen').hidden = false;
    lockBuf = '';
    drawDots();
  }
  let lockBuf = '';
  function drawDots() {
    $$('#pin-dots span').forEach((s, i) => s.classList.toggle('on', i < lockBuf.length));
  }
  function tryPin() {
    if (lockBuf.length < 4) return;
    if (lockBuf === pinValue()) {
      state.unlocked = true;
      sessionStorage.setItem('study-unlocked', '1');
      $('#lock-screen').hidden = true;
      $('#app').hidden = false;
      $('#lock-error').textContent = '';
      lockBuf = '';
      renderAll();
    } else {
      $('#lock-error').textContent = '비밀번호가 맞지 않습니다';
      lockBuf = '';
      drawDots();
    }
  }
  function initLock() {
    $('#keypad').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-key]');
      if (!b) return;
      const k = b.dataset.key;
      if (k === 'clear') lockBuf = '';
      else if (k === 'back') lockBuf = lockBuf.slice(0, -1);
      else if (lockBuf.length < 4) lockBuf += k;
      drawDots();
      if (lockBuf.length === 4) setTimeout(tryPin, 120);
    });
    document.addEventListener('keydown', (e) => {
      if (!$('#lock-screen').hidden) {
        if (/^\d$/.test(e.key) && lockBuf.length < 4) { lockBuf += e.key; drawDots(); if (lockBuf.length === 4) setTimeout(tryPin, 100); }
        else if (e.key === 'Backspace') { lockBuf = lockBuf.slice(0, -1); drawDots(); }
      }
    });
    if (sessionStorage.getItem('study-unlocked') === '1') {
      state.unlocked = true;
      $('#lock-screen').hidden = true;
      $('#app').hidden = false;
    } else {
      showLock();
    }
  }

  /* ── 초기화 ─────────────────────────────────────────── */
  function initTheme() {
    const saved = localStorage.getItem(TKEY) || 'light';
    document.documentElement.dataset.theme = saved;
    const btn = $('#btn-theme');
    btn.textContent = saved === 'dark' ? '☀️' : '🌙';
    btn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      localStorage.setItem(TKEY, next);
      btn.textContent = next === 'dark' ? '☀️' : '🌙';
      const tb = document.querySelector('meta[name=theme-color]');
      if (tb) tb.setAttribute('content', next === 'dark' ? '#0f1115' : '#f6f6f3');
      route();
    });
  }

  function initGlobalHandlers() {
    $('#btn-lock').addEventListener('click', showLock);
    $('#btn-menu').addEventListener('click', () => {
      $('#sidebar').classList.add('open');
      $('#scrim').hidden = false;
    });
    $('#btn-sidebar-close').addEventListener('click', closeSidebar);
    $('#scrim').addEventListener('click', closeSidebar);
    function closeSidebar() {
      $('#sidebar').classList.remove('open');
      $('#scrim').hidden = true;
    }
    document.addEventListener('click', (e) => {
      const subj = e.target.closest('[data-subject]');
      if (subj) {
        const id = subj.dataset.subject;
        // 트리: 이미 열려 있으면 단원 목록 토글
        if (subj.classList.contains('tree-subj')) {
          const box = $(`[data-units="${id}"]`);
          const wasOpen = box && box.classList.contains('open');
          $$('.tree-units').forEach((b) => b.classList.remove('open'));
          if (box && !wasOpen) box.classList.add('open');
          location.hash = `#/s/${id}`;
        } else {
          location.hash = `#/s/${id}`;
        }
        closeSidebar();
        return;
      }
      const unit = e.target.closest('[data-unit]');
      if (unit) {
        location.hash = `#/u/${unit.dataset.unit}/slides`;
        closeSidebar();
        return;
      }
      const railBtn = e.target.closest('[data-rail]');
      if (railBtn) { setRailTab(railBtn.dataset.rail); return; }
    });

    // 메모 전송 (위임)
    document.addEventListener('submit', (e) => {
      if (e.target.id !== 'memo-form') return;
      e.preventDefault();
      const input = $('#memo-input');
      const text = input.value.trim();
      if (!text) return;
      state.data.memo = state.data.memo || [];
      state.data.memo.push({ who: 'me', text, at: nowISO() });
      state.data.memo = state.data.memo.slice(-400);
      input.value = '';
      commit();
      renderRail();
      toast('클피에게 보냈어요');
    });
    document.addEventListener('click', (e) => {
      const ask = e.target.closest('#btn-ask-copy');
      if (ask) {
        const unitId = state.unitId;
        if (!unitId || !window.STUDY_UNITS[unitId]) { toast('단원을 먼저 열어 주세요'); return; }
        const entry = window.STUDY.index[unitId];
        const typed = ($('#memo-input') || {}).value || '';
        let prompt = aiPrompt(entry.unit, entry, state.unitMd[unitId], false);
        if (typed.trim()) prompt = prompt.replace('질문: (여기에 질문을 적어 주세요)', '질문: ' + typed.trim());
        copyText(prompt, '질문 프롬프트를 복사했어요');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (!$('#lock-screen').hidden) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (state.tab === 'slides' && state.unitId) {
        if (e.key === 'ArrowRight') { e.preventDefault(); if ($('#slide-next')) $('#slide-next').click(); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); if ($('#slide-prev') && !$('#slide-prev').disabled) $('#slide-prev').click(); }
      }
    });

    window.addEventListener('hashchange', route);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) pull(false);
    });
    setInterval(() => { if (!document.hidden) pull(false); }, 15000);
  }

  async function boot() {
    loadLocal();
    initTheme();
    initLock();
    initGlobalHandlers();
    renderTree(); renderOverall(); renderRail();
    if (state.unlocked) await route();
    await pull(false);
    if (!state.unlocked) { /* 잠금 화면 상태 유지 */ }
    renderTree(); renderOverall();
    if (state.unlocked) route();
    setSync('saved');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
