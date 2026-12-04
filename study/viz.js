/* sechan study — 인터랙티브 시각화
 * 각 시각화는 window.VIZ[key] = { init(el) } 형태. init은 정리(cleanup) 함수를 반환합니다.
 */
(function () {
  const TAU = Math.PI * 2;
  const color = (a) => `rgba(99,91,255,${a})`;
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  function mkCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.style.width = '100%';
    c.style.height = 'auto';
    return c;
  }
  function ctx2d(c) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const g = c.getContext('2d');
    c.width = c.clientWidth ? c.clientWidth * dpr : c.width * dpr;
    c.height = c.width * (c.dataset.ratio ? parseFloat(c.dataset.ratio) : 1);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return g;
  }
  function ink() { return css('--ink') || '#1b1d22'; }
  function muted() { return css('--muted') || '#71767f'; }
  function line() { return css('--line') || '#e3e3dd'; }
  function panelBg() { return css('--panel-2') || '#fbfbf9'; }

  function ctrl(labelText, attrs) {
    const wrap = document.createElement('div');
    wrap.className = 'ctrl';
    const label = document.createElement('label');
    const b = document.createElement('b');
    const input = document.createElement('input');
    input.type = 'range';
    Object.entries(attrs || {}).forEach(([k, v]) => input.setAttribute(k, v));
    label.innerHTML = `<span>${labelText}</span>`;
    b.textContent = fmtVal(input.value, attrs && attrs.step);
    label.appendChild(b);
    wrap.appendChild(label);
    wrap.appendChild(input);
    return { wrap, input, b };
  }
  function fmtVal(v, step) {
    const n = parseFloat(v);
    if (Math.abs(n) >= 1000) return n.toLocaleString('ko-KR');
    return String(Math.round(n * 100) / 100);
  }
  function chipRow(items, active, onPick) {
    const row = document.createElement('div');
    row.className = 'ctrl-row';
    const btns = [];
    items.forEach((it, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (i === active ? ' on' : '');
      b.textContent = it;
      b.addEventListener('click', () => {
        btns.forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        onPick(i);
      });
      btns.push(b);
      row.appendChild(b);
    });
    return row;
  }

  /* ══════════════════════════ 1. Attention 히트맵 ══════════════════════════ */
  const TOKENS = ['그', '로봇', '은', '상자', '를', '빠르게', '든다', '.'];
  const FEAT = [
    [0.90, 0.10, 0.00, 0.10, 0.20, 0.00], // 그
    [0.80, 0.05, 0.05, 0.10, 0.00, 0.00], // 로봇
    [0.20, 0.95, 0.00, 0.05, 0.05, 0.00], // 은
    [0.60, 0.00, 0.95, 0.05, 0.00, 0.00], // 상자
    [0.15, 0.95, 0.00, 0.10, 0.05, 0.00], // 를
    [0.00, 0.00, 0.10, 0.85, 0.60, 0.00], // 빠르게
    [0.55, 0.00, 0.10, 0.80, 0.00, 0.00], // 든다
    [0.00, 0.00, 0.00, 0.00, 0.00, 1.00]  // .
  ];
  function seededMatrix(seed, d, scale) {
    let s = seed;
    const rnd = () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
    const M = [];
    for (let i = 0; i < d; i++) {
      const row = [];
      for (let j = 0; j < d; j++) row.push((i === j ? 0.85 : 0) + (rnd() - 0.5) * scale);
      M.push(row);
    }
    return M;
  }
  function mv(M, v) {
    return M.map((row) => row.reduce((s, x, j) => s + x * v[j], 0));
  }
  function dot(a, b) { return a.reduce((s, x, i) => s + x * b[i], 0); }
  function toHeads(n) {
    const dim = FEAT[0].length;
    return [0, 1, 2].map((h) => {
      const Wq = seededMatrix(1234 + h * 77, dim, 0.45);
      const Wk = seededMatrix(9876 + h * 131, dim, 0.45);
      return FEAT.map((x) => mv(Wq, x)).map((q, i) => ({ q, k: mv(Wk, FEAT[i]) }));
    });
  }

  const VIZ = {};
  VIZ.attention = {
    init(el) {
      el.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'vz-grid';
      const canvasWrap = document.createElement('div');
      canvasWrap.className = 'vz-canvas-wrap';
      const canvas = mkCanvas(520, 520);
      canvas.dataset.ratio = '1';
      canvasWrap.appendChild(canvas);
      const right = document.createElement('div');
      right.className = 'vz-controls';
      grid.appendChild(canvasWrap);
      grid.appendChild(right);
      el.appendChild(grid);

      const state = { tau: 1, scaled: true, causal: false, head: 0, sel: [6, 3] };
      const heads = toHeads();

      const headChips = chipRow(['head 1', 'head 2', 'head 3'], 0, (i) => { state.head = i; draw(); });
      const scaleBtn = document.createElement('button');
      scaleBtn.type = 'button'; scaleBtn.className = 'chip on'; scaleBtn.textContent = '÷√d_k 켜짐';
      scaleBtn.addEventListener('click', () => {
        state.scaled = !state.scaled;
        scaleBtn.classList.toggle('on', state.scaled);
        scaleBtn.textContent = state.scaled ? '÷√d_k 켜짐' : '÷√d_k 꺼짐 (스케일 없음)';
        draw();
      });
      const maskBtn = document.createElement('button');
      maskBtn.type = 'button'; maskBtn.className = 'chip'; maskBtn.textContent = 'causal mask 꺼짐';
      maskBtn.addEventListener('click', () => {
        state.causal = !state.causal;
        maskBtn.classList.toggle('on', state.causal);
        maskBtn.textContent = state.causal ? 'causal mask 켜짐' : 'causal mask 꺼짐';
        draw();
      });
      const tau = ctrl('온도 τ (1 = 그대로)', { min: 0.2, max: 3, step: 0.05, value: 1 });
      tau.input.addEventListener('input', () => { state.tau = parseFloat(tau.input.value); tau.b.textContent = state.tau.toFixed(2); draw(); });

      const readout = document.createElement('div');
      readout.className = 'vz-readout';
      const note = document.createElement('p');
      note.className = 'vz-note';
      note.textContent = '칸을 누르면 그 (질의, 키) 쌍의 q·k, logit, 가중치를 볼 수 있습니다. 행이 질의(무엇을 보는가), 열이 키(무엇을 보이는가)입니다.';

      const lab = document.createElement('div');
      lab.className = 'ctrl';
      lab.innerHTML = '<label><span>헤드 (서로 다른 Q·K 투영)</span></label>';
      const lab2 = document.createElement('div');
      lab2.className = 'ctrl';
      lab2.innerHTML = '<label><span>마스크 · 스케일</span></label>';

      right.append(lab, headChips, lab2, ...[]);
      const row2 = document.createElement('div');
      row2.className = 'ctrl-row';
      row2.append(scaleBtn, maskBtn);
      right.append(row2, tau.wrap, readout, note);

      function compute() {
        const d = FEAT[0].length;
        const Hs = heads[state.head];
        const S = [];
        for (let i = 0; i < Hs.length; i++) {
          const row = [];
          for (let j = 0; j < Hs.length; j++) {
            const raw = dot(Hs[i].q, Hs[j].k);
            const scaled = state.scaled ? raw / Math.sqrt(d) : raw;
            row.push(scaled / state.tau);
          }
          S.push(row);
        }
        const A = S.map((row, i) => {
          const masked = row.map((v, j) => (state.causal && j > i ? -1e9 : v));
          const mx = Math.max(...masked);
          const ex = masked.map((v) => Math.exp(v - mx));
          const sum = ex.reduce((a, b) => a + b, 0);
          return ex.map((v) => v / sum);
        });
        return { S, A };
      }

      function draw() {
        const { S, A } = compute();
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);
        const padL = W * 0.135, padT = H * 0.10, padR = W * 0.04, padB = H * 0.10;
        const cw = (W - padL - padR) / TOKENS.length;
        const ch = (H - padT - padB) / TOKENS.length;
        g.font = `${Math.round(W * 0.028)}px -apple-system, sans-serif`;
        g.textBaseline = 'middle';

        // 열(키) 라벨
        g.fillStyle = muted();
        g.textAlign = 'center';
        TOKENS.forEach((t, j) => g.fillText(t, padL + cw * (j + 0.5), padT - H * 0.045));
        // 행(질의) 라벨
        g.textAlign = 'right';
        TOKENS.forEach((t, i) => g.fillText(t, padL - W * 0.015, padT + ch * (i + 0.5)));

        for (let i = 0; i < TOKENS.length; i++) {
          for (let j = 0; j < TOKENS.length; j++) {
            const w = A[i][j];
            const x = padL + cw * j, y = padT + ch * i;
            g.fillStyle = color(Math.pow(w, 0.75) * 0.95);
            g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
            const txt = (w * 100).toFixed(0);
            if (w > 0.14) {
              g.fillStyle = w > 0.5 ? '#fff' : ink();
              g.textAlign = 'center';
              g.fillText(txt, x + cw / 2, y + ch / 2);
            }
          }
        }
        // 선택 셀 테두리
        const [si, sj] = state.sel;
        g.strokeStyle = '#f59e0b';
        g.lineWidth = 2.5;
        g.strokeRect(padL + cw * sj + 1, padT + ch * si + 1, cw - 2, ch - 2);

        canvas._hit = { padL, padT, cw, ch };

        // readout
        const d = FEAT[0].length;
        const Hs = heads[state.head];
        const qk = dot(Hs[si].q, Hs[sj].k);
        const scaledLogit = S[si][sj];
        const top = A[si].map((v, j) => ({ v, j })).sort((a, b) => b.v - a.v).slice(0, 3)
          .map((o) => `  ${TOKENS[o.j]} ${(o.v * 100).toFixed(1)}%`).join('\n');
        readout.textContent =
          `질의 "${TOKENS[si]}"  →  키 "${TOKENS[sj]}"\n` +
          `q·k = ${qk.toFixed(3)}   d_k = ${d}   ${state.scaled ? `÷√d_k = ${(qk / Math.sqrt(d)).toFixed(3)}` : '스케일 없음'}\n` +
          `logit(/τ=${state.tau.toFixed(2)}) = ${scaledLogit.toFixed(3)}\n` +
          `가중치 = ${(A[si][sj] * 100).toFixed(1)}%\n` +
          `이 질의의 상위 참조:\n${top}`;
      }

      function onClick(e) {
        const r = canvas.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width * canvas.width;
        const y = (e.clientY - r.top) / r.height * canvas.height;
        const h = canvas._hit;
        if (!h) return;
        const j = Math.floor((x - h.padL) / h.cw);
        const i = Math.floor((y - h.padT) / h.ch);
        if (i >= 0 && i < TOKENS.length && j >= 0 && j < TOKENS.length) {
          state.sel = [i, j];
          draw();
        }
      }
      canvas.addEventListener('click', onClick);

      const onResize = () => draw();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(draw);
      return () => { window.removeEventListener('resize', onResize); canvas.removeEventListener('click', onClick); };
    }
  };

  /* ══════════════════════════ 2. Softmax 포화 ══════════════════════════ */
  VIZ.softmax = {
    init(el) {
      el.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'vz-grid';
      const wrap = document.createElement('div');
      wrap.className = 'vz-canvas-wrap';
      const canvas = mkCanvas(560, 340);
      canvas.dataset.ratio = '0.61';
      wrap.appendChild(canvas);
      const right = document.createElement('div');
      right.className = 'vz-controls';
      grid.append(wrap, right);
      el.appendChild(grid);

      const state = { gap: 4, dk: 64, scaled: true };
      const gap = ctrl('원래 logit 차이 g', { min: 0, max: 20, step: 0.5, value: 4 });
      const dk = ctrl('차원 d_k', { min: 2, max: 256, step: 2, value: 64 });
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'chip on'; btn.textContent = '÷√d_k 켜짐';
      const readout = document.createElement('div');
      readout.className = 'vz-readout';
      const note = document.createElement('p');
      note.className = 'vz-note';
      note.textContent = '두 logit의 차이가 벌어질수록 최대 확률은 1에 붙고, softmax의 기울기 p(1−p)는 0으로 사라집니다. 스케일을 끄면 d_k가 클수록 이 현상이 급격해집니다.';
      const row = document.createElement('div'); row.className = 'ctrl-row'; row.appendChild(btn);
      right.append(gap.wrap, dk.wrap, row, readout, note);

      const update = () => {
        state.gap = parseFloat(gap.input.value);
        state.dk = parseFloat(dk.input.value);
        gap.b.textContent = state.gap.toFixed(1);
        dk.b.textContent = state.dk.toFixed(0);
        draw();
      };
      gap.input.addEventListener('input', update);
      dk.input.addEventListener('input', update);
      btn.addEventListener('click', () => {
        state.scaled = !state.scaled;
        btn.classList.toggle('on', state.scaled);
        btn.textContent = state.scaled ? '÷√d_k 켜짐' : '÷√d_k 꺼짐 (스케일 없음)';
        draw();
      });

      function draw() {
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);
        const padL = 52, padR = 20, padT = 24, padB = 42;
        const plotW = W - padL - padR, plotH = H - padT - padB;
        const dkScale = state.scaled ? Math.sqrt(state.dk) : 1;
        const eff = state.gap / dkScale;
        const xMax = 12;
        const X = (v) => padL + Math.min(v, xMax) / xMax * plotW;
        const Y = (v) => padT + (1 - v) * plotH;

        g.strokeStyle = line();
        g.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
          const y = padT + plotH * i / 4;
          g.beginPath(); g.moveTo(padL, y); g.lineTo(W - padR, y); g.stroke();
          g.fillStyle = muted(); g.font = '11px -apple-system,sans-serif'; g.textAlign = 'right';
          g.fillText((1 - i / 4).toFixed(2), padL - 8, y + 4);
        }
        for (let i = 0; i <= 6; i++) {
          const x = padL + plotW * i / 6;
          g.beginPath(); g.moveTo(x, padT); g.lineTo(x, H - padB); g.strokeStyle = line(); g.stroke();
          g.fillStyle = muted(); g.textAlign = 'center';
          g.fillText((xMax * i / 6).toFixed(0), x, H - padB + 16);
        }
        g.fillStyle = muted(); g.textAlign = 'center';
        g.fillText('logit 차이 Δ (스케일 적용 후)', padL + plotW / 2, H - 10);

        // p_max curve
        const drawCurve = (fn, col, width, dash) => {
          g.beginPath();
          for (let px = 0; px <= plotW; px += 2) {
            const d = px / plotW * xMax;
            const v = fn(d);
            const x = padL + px, y = Y(v);
            if (px === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.strokeStyle = col; g.lineWidth = width;
          g.setLineDash(dash || []);
          g.stroke();
          g.setLineDash([]);
        };
        drawCurve((d) => 1 / (1 + Math.exp(-d)), '#4f46e5', 2.5);       // p_max
        drawCurve((d) => { const p = 1 / (1 + Math.exp(-d)); return p * (1 - p) * 4; }, '#0f9d72', 2.5, [5, 4]); // 기울기 ×4

        // marker
        const pm = 1 / (1 + Math.exp(-eff));
        const xm = X(eff), ym = Y(pm);
        g.strokeStyle = '#f59e0b'; g.lineWidth = 1.5; g.setLineDash([3, 3]);
        g.beginPath(); g.moveTo(xm, padT); g.lineTo(xm, H - padB); g.stroke();
        g.setLineDash([]);
        g.beginPath(); g.arc(xm, ym, 5, 0, TAU); g.fillStyle = '#f59e0b'; g.fill();
        g.beginPath(); g.arc(xm, Y(pm * (1 - pm) * 4), 4, 0, TAU); g.fillStyle = '#0f9d72'; g.fill();

        g.font = '11.5px -apple-system,sans-serif'; g.textAlign = 'left';
        g.fillStyle = '#4f46e5'; g.fillText('p_max (최대 확률)', padL + 8, padT + 14);
        g.fillStyle = '#0f9d72'; g.fillText('gradient ×4', padL + 140, padT + 14);

        readout.textContent =
          `g = ${state.gap.toFixed(1)}   d_k = ${state.dk}\n` +
          `Δ = g / ${state.scaled ? '√d_k = ' + Math.sqrt(state.dk).toFixed(1) : '1 (스케일 없음)'} = ${eff.toFixed(2)}\n` +
          `최대 확률 ≈ ${(pm * 100).toFixed(1)}%\n` +
          `softmax 기울기 p(1−p) ≈ ${(pm * (1 - pm)).toFixed(4)}` +
          (pm * (1 - pm) < 0.02 ? '   ← 포화: 학습 신호가 거의 0' : '');
      }
      const onResize = () => draw();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(draw);
      return () => window.removeEventListener('resize', onResize);
    }
  };

  /* ══════════════════════════ 3. 3D 투영 ══════════════════════════ */
  const CUBE = [];
  for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) CUBE.push([x, y, z]);
  const EDGES = [[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
  const rotX = (a) => [[1,0,0],[0,Math.cos(a),-Math.sin(a)],[0,Math.sin(a),Math.cos(a)]];
  const rotY = (a) => [[Math.cos(a),0,Math.sin(a)],[0,1,0],[-Math.sin(a),0,Math.cos(a)]];
  const rotZ = (a) => [[Math.cos(a),-Math.sin(a),0],[Math.sin(a),Math.cos(a),0],[0,0,1]];
  const mm = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
  const apply = (M, p) => M.map((r) => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]);

  VIZ.projection = {
    init(el) {
      el.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'vz-grid';
      const wrap = document.createElement('div');
      wrap.className = 'vz-canvas-wrap';
      const canvas = mkCanvas(760, 400);
      canvas.dataset.ratio = '0.526';
      wrap.appendChild(canvas);
      const right = document.createElement('div');
      right.className = 'vz-controls';
      grid.append(wrap, right);
      el.appendChild(grid);

      const st = { yaw: 25, pitch: -15, roll: 0, dist: 3.0, f: 600 };
      const yaw = ctrl('yaw (Z축)', { min: -180, max: 180, step: 1, value: 25 });
      const pitch = ctrl('pitch (Y축)', { min: -90, max: 90, step: 1, value: -15 });
      const roll = ctrl('roll (X축)', { min: -180, max: 180, step: 1, value: 0 });
      const dist = ctrl('카메라 거리 Z', { min: 1.2, max: 8, step: 0.1, value: 3 });
      const f = ctrl('초점거리 f (px)', { min: 200, max: 1400, step: 10, value: 600 });
      const readout = document.createElement('div');
      readout.className = 'vz-readout';
      const warn = document.createElement('p');
      warn.className = 'vz-note';
      right.append(yaw.wrap, pitch.wrap, roll.wrap, dist.wrap, f.wrap, warn, readout);

      const sync = () => {
        st.yaw = parseFloat(yaw.input.value); st.pitch = parseFloat(pitch.input.value);
        st.roll = parseFloat(roll.input.value); st.dist = parseFloat(dist.input.value);
        st.f = parseFloat(f.input.value);
        yaw.b.textContent = st.yaw + '°'; pitch.b.textContent = st.pitch + '°';
        roll.b.textContent = st.roll + '°'; dist.b.textContent = st.dist.toFixed(1);
        f.b.textContent = st.f;
        draw();
      };
      [yaw, pitch, roll, dist, f].forEach((c) => c.input.addEventListener('input', sync));

      function draw() {
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);
        const R = mm(mm(rotZ(st.yaw * Math.PI / 180), rotY(st.pitch * Math.PI / 180)), rotX(st.roll * Math.PI / 180));
        const cam = [W * 0.30, H * 0.52];     // 3D 뷰 중심
        const imgC = [W * 0.76, H * 0.52];    // 이미지 뷰 중심
        const imgW = W * 0.40, imgH = imgW * 0.6;

        // ── 3D 뷰 (등각 투영)
        const iso = (p) => [cam[0] + (p[0] - p[1]) * 62, cam[1] + (p[2] - (p[0] + p[1]) * 0.45) * 62];
        const ax = (v) => { const q = iso(v); return q; };
        // 바닥 격자
        g.strokeStyle = line(); g.lineWidth = 1;
        for (let i = -2; i <= 2; i++) {
          let a1 = ax([i * 0.5, -1, -0.5]), a2 = ax([i * 0.5, 1, -0.5]);
          g.beginPath(); g.moveTo(a1[0], a1[1]); g.lineTo(a2[0], a2[1]); g.stroke();
          let b1 = ax([-1, i * 0.5, -0.5]), b2 = ax([1, i * 0.5, -0.5]);
          g.beginPath(); g.moveTo(b1[0], b1[1]); g.lineTo(b2[0], b2[1]); g.stroke();
        }
        // 축
        const axes = [[[0.9,0,0],'#ef4444','x'], [[0,0.9,0],'#22c55e','y'], [[0,0,0.9],'#3b82f6','z']];
        axes.forEach(([v, c, n]) => {
          const o = ax([0,0,0]), e = ax(v);
          g.strokeStyle = c; g.lineWidth = 2;
          g.beginPath(); g.moveTo(o[0], o[1]); g.lineTo(e[0], e[1]); g.stroke();
          g.fillStyle = c; g.font = 'bold 11px -apple-system'; g.fillText(n, e[0] + 4, e[1] - 4);
        });
        // 회전된 큐브
        const rp = CUBE.map((p) => apply(R, p));
        g.strokeStyle = '#4f46e5'; g.lineWidth = 2;
        EDGES.forEach(([a, b]) => {
          const p1 = ax(rp[a]), p2 = ax(rp[b]);
          g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.stroke();
        });
        g.fillStyle = 'rgba(99,91,255,.16)';
        rp.forEach((p) => { const q = ax(p); g.beginPath(); g.arc(q[0], q[1], 2.5, 0, TAU); g.fill(); });
        g.fillStyle = muted(); g.font = '11px -apple-system'; g.textAlign = 'center';
        g.fillText('월드 뷰 (등각)', cam[0], H - 14);

        // ── 이미지 뷰
        g.strokeStyle = line(); g.lineWidth = 1.5;
        g.fillStyle = panelBg();
        g.fillRect(imgC[0] - imgW / 2, imgC[1] - imgH / 2, imgW, imgH);
        g.strokeRect(imgC[0] - imgW / 2, imgC[1] - imgH / 2, imgW, imgH);
        const cx = imgW / 2, cy = imgH / 2;
        // 주점
        g.strokeStyle = '#cbd5e1';
        g.beginPath(); g.moveTo(imgC[0] - 8, imgC[1]); g.lineTo(imgC[0] + 8, imgC[1]);
        g.moveTo(imgC[0], imgC[1] - 8); g.lineTo(imgC[0], imgC[1] + 8); g.stroke();

        const fpx = st.f * (imgW / 640);  // 640px 기준 초점거리를 표시 크기에 맞춤
        const project = (p) => {
          const pc = [p[0], p[1], p[2] + st.dist];
          if (pc[2] <= 0.05) return null;
          return [imgC[0] + fpx * pc[0] / pc[2], imgC[1] + fpx * pc[1] / pc[2]];
        };
        const imgPts = rp.map(project);
        g.strokeStyle = '#4f46e5'; g.lineWidth = 1.8;
        EDGES.forEach(([a, b]) => {
          if (!imgPts[a] || !imgPts[b]) return;
          g.beginPath(); g.moveTo(imgPts[a][0], imgPts[a][1]); g.lineTo(imgPts[b][0], imgPts[b][1]); g.stroke();
        });
        g.fillStyle = '#4f46e5';
        imgPts.forEach((p) => { if (p) { g.beginPath(); g.arc(p[0], p[1], 2, 0, TAU); g.fill(); } });
        g.fillStyle = muted(); g.textAlign = 'center';
        g.fillText('이미지 평면 (핀홀 투영)', imgC[0], H - 14);

        // 수치
        const p0 = rp[0], pc0 = [p0[0], p0[1], p0[2] + st.dist];
        const uv0 = pc0[2] > 0.05 ? [st.f * pc0[0] / pc0[2] + 320, st.f * pc0[1] / pc0[2] + 240] : null;
        const det = R[0][0] * (R[1][1] * R[2][2] - R[1][2] * R[2][1])
          - R[0][1] * (R[1][0] * R[2][2] - R[1][2] * R[2][0])
          + R[0][2] * (R[1][0] * R[2][1] - R[1][1] * R[2][0]);
        readout.textContent =
          `R (yaw·pitch·roll)\n` +
          R.map((r) => '  [' + r.map((v) => v.toFixed(2).padStart(6)).join(' ') + ' ]').join('\n') +
          `\n\ndet(R) = ${det.toFixed(3)}  (1이면 정상 회전)\n` +
          `꼭짓점0 카메라좌표 = (${pc0.map((v) => v.toFixed(2)).join(', ')})\n` +
          (uv0 ? `픽셀 = (${uv0.map((v) => v.toFixed(1)).join(', ')})` : `픽셀 = 정의되지 않음 (Z ≤ 0)`);
        const locked = Math.abs(st.pitch) >= 89;
        warn.textContent = locked
          ? '⚠️ pitch가 ±90°에 도달해 yaw축과 roll축이 겹칩니다 — 짐벌락. 세 축이 같은 방향으로 접히는 것을 3D 뷰에서 확인하세요.'
          : '카메라는 z축 앞(+z)을 보고, 큐브는 카메라에서 거리만큼 떨어져 있습니다. f를 키우면 망원처럼 확대됩니다.';
      }
      const onResize = () => draw();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(draw);
      return () => window.removeEventListener('resize', onResize);
    }
  };

  /* ══════════════════════════ 4. 좌표계 사슬 ══════════════════════════ */
  VIZ.frames = {
    init(el) {
      el.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'vz-grid';
      const wrap = document.createElement('div');
      wrap.className = 'vz-canvas-wrap';
      const canvas = mkCanvas(560, 400);
      canvas.dataset.ratio = '0.71';
      wrap.appendChild(canvas);
      const right = document.createElement('div');
      right.className = 'vz-controls';
      grid.append(wrap, right);
      el.appendChild(grid);

      const st = { cx: 0.2, cy: 0.4, yaw: 30, px: 1.1, py: 1.0, f: 500 };
      const cx = ctrl('카메라 x', { min: -1, max: 1, step: 0.05, value: 0.2 });
      const cy = ctrl('카메라 y', { min: 0, max: 2, step: 0.05, value: 0.4 });
      const yaw = ctrl('카메라 yaw', { min: -180, max: 180, step: 1, value: 30 });
      const px = ctrl('점 x', { min: -1.5, max: 2.5, step: 0.05, value: 1.1 });
      const py = ctrl('점 y', { min: -1.5, max: 2.5, step: 0.05, value: 1.0 });
      const f = ctrl('초점 f (px)', { min: 200, max: 1000, step: 10, value: 500 });
      const readout = document.createElement('div');
      readout.className = 'vz-readout';
      const note = document.createElement('p');
      note.className = 'vz-note';
      note.textContent = '위에서 본 평면입니다. 카메라는 yaw 방향을 바라보고, 그 방향이 카메라 좌표의 +z(깊이)입니다. 점이 카메라 뒤에 있으면 투영되지 않습니다.';
      right.append(cx.wrap, cy.wrap, yaw.wrap, px.wrap, py.wrap, f.wrap, readout, note);

      const sync = () => {
        st.cx = +cx.input.value; st.cy = +cy.input.value; st.yaw = +yaw.input.value;
        st.px = +px.input.value; st.py = +py.input.value; st.f = +f.input.value;
        cx.b.textContent = st.cx.toFixed(2); cy.b.textContent = st.cy.toFixed(2);
        yaw.b.textContent = st.yaw + '°'; px.b.textContent = st.px.toFixed(2); py.b.textContent = st.py.toFixed(2);
        draw();
      };
      [cx, cy, yaw, px, py, f].forEach((c) => c.input.addEventListener('input', sync));

      function draw() {
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);
        const pad = 44;
        const s = Math.min((W - pad * 2) / 4, (H - pad * 2) / 4);
        const ox = W / 2 - 0.5 * s, oy = H - pad;
        const toS = (x, y) => [ox + x * s, oy - y * s];

        // 격자
        g.strokeStyle = line(); g.lineWidth = 1;
        for (let i = -2; i <= 2; i++) {
          const a = toS(i * 0.5, -2), b = toS(i * 0.5, 2);
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
          const c2 = toS(-2, i * 0.5), d2 = toS(2, i * 0.5);
          g.beginPath(); g.moveTo(c2[0], c2[1]); g.lineTo(d2[0], d2[1]); g.stroke();
        }
        // 월드 축
        const O = toS(0, 0);
        g.lineWidth = 2.2;
        g.strokeStyle = '#ef4444'; g.beginPath(); g.moveTo(O[0], O[1]); g.lineTo(...toS(0.8, 0)); g.stroke();
        g.strokeStyle = '#22c55e'; g.beginPath(); g.moveTo(O[0], O[1]); g.lineTo(...toS(0, 0.8)); g.stroke();
        g.fillStyle = muted(); g.font = '11px -apple-system'; g.textAlign = 'left';
        g.fillText('x', ...toS(0.85, -0.1)); g.fillText('y', ...toS(-0.12, 0.9));

        // 카메라
        const C = toS(st.cx, st.cy);
        const a = st.yaw * Math.PI / 180;
        const fwd = [Math.cos(a), Math.sin(a)], rightv = [Math.sin(a), -Math.cos(a)];
        g.fillStyle = '#0f9d72';
        g.beginPath(); g.arc(C[0], C[1], 6, 0, TAU); g.fill();
        // 화각(약 60도)
        const fl = 1.4 * s;
        g.strokeStyle = 'rgba(15,157,114,.55)'; g.lineWidth = 1.4;
        [-30, 30].forEach((deg) => {
          const th = a + deg * Math.PI / 180;
          g.beginPath(); g.moveTo(C[0], C[1]);
          g.lineTo(C[0] + Math.cos(th) * fl, C[1] - Math.sin(th) * fl); g.stroke();
        });
        // 카메라 축
        g.strokeStyle = '#0f9d72'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(C[0], C[1]); g.lineTo(C[0] + fwd[0] * 0.7 * s, C[1] - fwd[1] * 0.7 * s); g.stroke();
        g.strokeStyle = '#94a3b8';
        g.beginPath(); g.moveTo(C[0], C[1]); g.lineTo(C[0] + rightv[0] * 0.5 * s, C[1] - rightv[1] * 0.5 * s); g.stroke();
        g.fillStyle = '#0f9d72'; g.fillText('+z(cam)', C[0] + fwd[0] * 0.75 * s + 3, C[1] - fwd[1] * 0.75 * s);

        // 점
        const P = toS(st.px, st.py);
        g.fillStyle = '#f59e0b';
        g.beginPath(); g.arc(P[0], P[1], 6, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(245,158,11,.5)'; g.setLineDash([4, 4]);
        g.beginPath(); g.moveTo(C[0], C[1]); g.lineTo(P[0], P[1]); g.stroke(); g.setLineDash([]);

        // 좌표 계산
        const dx = st.px - st.cx, dy = st.py - st.cy;
        const Xc = dx * rightv[0] + dy * rightv[1];
        const Zc = dx * fwd[0] + dy * fwd[1];
        const u = Zc > 1e-6 ? st.f * Xc / Zc + 320 : null;
        const v = 240;

        readout.textContent =
          `월드 P = (${st.px.toFixed(2)}, ${st.py.toFixed(2)}, 0)\n` +
          `카메라 C = (${st.cx.toFixed(2)}, ${st.cy.toFixed(2)})\n` +
          `P − C = (${dx.toFixed(2)}, ${dy.toFixed(2)})\n` +
          `카메라 좌표: X = ${Xc.toFixed(3)}  (오른쪽),  Z = ${Zc.toFixed(3)}  (앞)\n` +
          (u === null
            ? `→ Z ≤ 0: 카메라 뒤/평면 위. 투영되지 않습니다.`
            : `픽셀 u = ${u.toFixed(1)}, v = ${v}  (640×480, c=(320,240))`);
      }
      const onResize = () => draw();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(draw);
      return () => window.removeEventListener('resize', onResize);
    }
  };

  /* ══════════════════════════ 5. 입법 타임라인 ══════════════════════════ */
  VIZ.billflow = {
    init(el) {
      el.innerHTML = '';
      const stages = [
        { t: '발의', w: '국회의원 10인 이상 찬성 · 정부 제출 · 위원장 제안', d: '법률안은 의원 10인 이상의 찬성으로 발의합니다(국회법 제79조). 정부는 부처 입안 → 법제처 심사 → 국무회의를 거쳐 제출합니다. 발의되면 의장이 소관 상임위원회에 회부합니다.' },
        { t: '소관위원회 심사', w: '전문위원 검토 → 소위 → 전체회의 의결', d: '실질적인 내용 심사가 일어나는 곳입니다. 원안·수정안·대안으로 갈리며, 여기서 결론이 나지 않으면 계류됩니다. 임기 종료와 함께 자동 폐기됩니다.' },
        { t: '법제사법위원회', w: '체계·자구 심사, 본회의 부의 여부 결정', d: '다른 법과의 충돌, 용어의 일관성 등 형식적 심사(국회법 제86조). 본회의에 부의하지 않기로 결정할 수 있어 정치적 관문으로 불립니다.' },
        { t: '본회의 의결', w: '재적 과반수 출석 + 출석 과반수 찬성', d: '헌법 제49조. 정원 300명이면 151명 출석, 76명 찬성이면 통과입니다. 수정안이 있으면 수정안을 먼저 표결합니다. 여기서 "본회의 통과"가 됩니다 — 아직 법률은 아닙니다.' },
        { t: '정부 이송 · 국무회의', w: '의결 후 지체 없이 이송, 국무회의 심의', d: '국회가 의결한 법률안을 정부로 보냅니다. 국무회의에서 심의한 뒤 대통령에게 상정됩니다.' },
        { t: '공포 (또는 거부권)', w: '이송 후 15일 이내 공포', d: '대통령이 15일 안에 공포합니다. 공포하지도, 재의를 요구하지도 않으면 법률로 확정됩니다(헌법 제53조). 거부권을 쓰면 이의서를 붙여 국회로 환부하고, 국회는 재적 과반수 출석 + 출석 3분의 2 찬성으로 재의결해야 확정됩니다.' },
        { t: '시행', w: '부칙이 정한 날 (원칙: 공포 후 20일)', d: '공포와 효력은 다릅니다. 부칙에서 "공포 후 6개월"처럼 따로 정하면 그날부터 시행됩니다. "대통령령으로 정하는" 위임 조항이 있으면 시행령이 나와야 실제로 작동합니다.' }
      ];
      let idx = 3;
      const path = document.createElement('div');
      path.className = 'ctrl-row';
      path.style.marginBottom = '12px';
      const chips = ['의원 발의', '정부 제출'].map((label, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'chip' + (i === 0 ? ' on' : ''); b.textContent = label;
        b.addEventListener('click', () => {
          chips.forEach((c) => c.classList.remove('on')); b.classList.add('on');
          detail.innerHTML = i === 0
            ? '<b>의원 발의 경로</b> — 의원 10인 이상 찬성 → 의장 보고 → 소관위 회부. 여야 공동 발의가 많고, 통과율은 10% 내외입니다.'
            : '<b>정부 제출 경로</b> — 부처 입안 → 입법예고 → 법제처 심사 → 국무회의 의결 → 국회 제출. 사전 절차가 길지만 정부 입장이 반영되어 있습니다.';
        });
        path.appendChild(b);
        return b;
      });
      const timeline = document.createElement('div');
      timeline.style.cssText = 'display:flex;flex-direction:column;gap:2px;margin-bottom:12px';
      const detail = document.createElement('div');
      detail.className = 'vz-readout';
      detail.style.maxHeight = 'none';
      const nav = document.createElement('div');
      nav.className = 'ctrl-row';
      nav.style.marginTop = '10px';
      const prev = document.createElement('button');
      prev.type = 'button'; prev.className = 'btn btn-sm'; prev.textContent = '← 이전 단계';
      const next = document.createElement('button');
      next.type = 'button'; next.className = 'btn btn-sm btn-primary'; next.textContent = '다음 단계 →';
      nav.append(prev, next);
      el.append(path, timeline, detail, nav);

      const render = () => {
        timeline.innerHTML = '';
        stages.forEach((s, i) => {
          const row = document.createElement('button');
          row.type = 'button';
          row.style.cssText = `display:flex;align-items:flex-start;gap:10px;text-align:left;width:100%;border:1px solid ${i === idx ? 'var(--accent)' : 'var(--line)'};background:${i === idx ? 'var(--accent-soft)' : 'var(--panel)'};border-radius:10px;padding:8px 11px;cursor:pointer;font-family:inherit`;
          row.innerHTML = `<span style="flex:0 0 auto;width:20px;height:20px;border-radius:50%;background:${i === idx ? 'var(--accent)' : 'var(--bg-soft)'};color:${i === idx ? '#fff' : 'var(--muted)'};font-size:11px;font-weight:700;display:grid;place-items:center">${i + 1}</span>
            <span style="min-width:0"><b style="font-size:13px;color:var(--ink)">${s.t}</b><br><span style="font-size:11.5px;color:var(--muted)">${s.w}</span></span>`;
          row.addEventListener('click', () => { idx = i; render(); });
          timeline.appendChild(row);
        });
        detail.innerHTML = `<b style="color:var(--ink)">${idx + 1}. ${stages[idx].t}</b><br>${stages[idx].d}`;
        prev.disabled = idx === 0;
        next.disabled = idx === stages.length - 1;
      };
      prev.addEventListener('click', () => { if (idx > 0) { idx--; render(); } });
      next.addEventListener('click', () => { if (idx < stages.length - 1) { idx++; render(); } });
      render();
      return () => {};
    }
  };

  /* ══════════════════════════ 6. 건강보험료 계산기 ══════════════════════════ */
  VIZ.insurance = {
    init(el) {
      el.innerHTML = '';
      const RATE = 0.0719, LTC = 0.1314, HALF = 0.5;
      const state = { pay: 3000000, income: 1800, asset: 2 };
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr) minmax(240px,1fr);gap:16px;align-items:start';
      const left = document.createElement('div');
      left.className = 'vz-controls';
      const right = document.createElement('div');
      wrap.append(left, right);
      el.appendChild(wrap);

      const pay = ctrl('보수월액 (세전, 비과세 제외)', { min: 1500000, max: 10000000, step: 10000, value: 3000000 });
      pay.b.textContent = '3,000,000원';
      const barWrap = document.createElement('div');
      barWrap.className = 'vz-canvas-wrap';
      barWrap.style.padding = '14px';
      const out = document.createElement('div');
      out.className = 'vz-readout';
      out.style.maxHeight = 'none';
      const dep = document.createElement('div');
      dep.style.cssText = 'margin-top:14px;border-top:1px solid var(--line);padding-top:12px';
      dep.innerHTML = `<div style="font-size:11.5px;color:var(--muted);margin-bottom:6px;font-weight:700">피부양자 가능성 체크 (간이)</div>`;
      const inc = ctrl('연 소득 (만원)', { min: 0, max: 5000, step: 50, value: 1800 });
      const asset = ctrl('재산 과세표준 (억원)', { min: 0, max: 20, step: 0.5, value: 2 });
      const depOut = document.createElement('div');
      depOut.style.cssText = 'font-size:12px;line-height:1.6;margin-top:8px;color:var(--ink-2)';
      dep.append(inc.wrap, asset.wrap, depOut);
      left.append(pay.wrap, barWrap);
      right.append(out, dep);

      const update = () => {
        state.pay = +pay.input.value;
        state.income = +inc.input.value;
        state.asset = +asset.input.value;
        pay.b.textContent = state.pay.toLocaleString('ko-KR') + '원';
        inc.b.textContent = state.income.toLocaleString('ko-KR');
        asset.b.textContent = state.asset.toFixed(1);

        const healthTotal = state.pay * RATE;
        const ltcTotal = healthTotal * LTC;
        const emp = (healthTotal + ltcTotal) * HALF;
        const boss = emp;

        out.textContent =
          `건강보험료  전체 ${Math.round(healthTotal).toLocaleString('ko-KR')}원\n` +
          `             본인 ${Math.round(healthTotal * HALF).toLocaleString('ko-KR')}원 · 사업주 ${Math.round(healthTotal * (1 - HALF)).toLocaleString('ko-KR')}원\n` +
          `장기요양보험료 전체 ${Math.round(ltcTotal).toLocaleString('ko-KR')}원\n` +
          `             본인 ${Math.round(ltcTotal * HALF).toLocaleString('ko-KR')}원\n` +
          `────────────────────────────\n` +
          `본인 부담 합계  ${Math.round(emp).toLocaleString('ko-KR')}원\n` +
          `세전 대비 ${(emp / state.pay * 100).toFixed(2)}%`;

        // stacked bar
        barWrap.innerHTML = '';
        const canvas = mkCanvas(520, 120);
        canvas.dataset.ratio = '0.23';
        barWrap.appendChild(canvas);
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        const total = state.pay;
        const w1 = (healthTotal * HALF / total) * W * 6; // 표시 배율(보이도록)
        const seg = [
          { v: healthTotal * HALF, c: '#4f46e5', n: '건보 본인' },
          { v: healthTotal * (1 - HALF), c: '#818cf8', n: '건보 사업주' },
          { v: ltcTotal * HALF, c: '#0f9d72', n: '요양 본인' },
          { v: ltcTotal * (1 - HALF), c: '#34d399', n: '요양 사업주' }
        ];
        const sum = seg.reduce((s, x) => s + x.v, 0);
        let x = 0;
        seg.forEach((s) => {
          const w = (s.v / sum) * W;
          g.fillStyle = s.c;
          g.fillRect(x, 0, w, H * 0.55);
          x += w;
        });
        let lx = 8;
        g.font = '11px -apple-system,sans-serif';
        seg.forEach((s) => {
          g.fillStyle = s.c;
          g.fillRect(lx, H * 0.72, 9, 9);
          g.fillStyle = ink();
          const label = s.n + ' ' + Math.round(s.v).toLocaleString('ko-KR');
          g.fillText(label, lx + 13, H * 0.72 + 8.5);
          lx += g.measureText(label).width + 26;
        });

        // 피부양자 간이 판정
        const incomeOk = state.income <= 2000;
        const assetOk = state.asset <= 9;
        let msg;
        if (incomeOk && assetOk) msg = '✅ 소득·재산 요건을 모두 충족하는 것으로 보입니다 → 피부양자 등재 가능성이 있습니다.';
        else if (!incomeOk && !assetOk) msg = '❌ 소득과 재산 모두 기준을 넘습니다 → 지역가입자로 보험료가 부과됩니다.';
        else if (!incomeOk) msg = '⚠️ 연 소득이 2,000만 원을 넘습니다 → 원칙적으로 피부양자에서 제외됩니다.';
        else msg = '⚠️ 재산 과세표준이 9억 원을 넘습니다 → 소득 기준이 더 엄격해집니다.';
        depOut.innerHTML = `${msg}<br><span style="font-size:11px;color:var(--faint)">실제 판정은 소득 종류·재산 구간·연령에 따라 달라집니다. 국민건강보험공단에서 확인하세요.</span>`;
      };
      pay.input.addEventListener('input', update);
      inc.input.addEventListener('input', update);
      asset.input.addEventListener('input', update);
      const onResize = () => update();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(update);
      return () => window.removeEventListener('resize', onResize);
    }
  };

  window.VIZ = VIZ;
})();
