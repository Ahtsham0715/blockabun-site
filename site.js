// A small playable version of the board. No data is stored or sent.
(() => {
  const root = document.getElementById('play');
  if (!root) return;
  const N = 8;
  const $ = (s) => root.querySelector(s);
  const boardEl = $('.board'), tray = $('.tray'), say = $('.say'), bobbin = $('.bobbin');
  const again = $('.again'), scoreEl = $('.score');
  const art = (n) => `assets/art/${n}.webp`;
  const block = (c) => `url(${art(`block-${c}`)})`;
  const names = ['heart', 'sun', 'star', 'leaf', 'drop', 'moon', 'flower'];
  const poses = ['idle', 'happy', 'amazed', 'thinking'];
  for (const p of poses) new Image().src = art(`bobbin-${p}`);

  const START = ['........', '........', '........', '........', '5.......', '55...444', '333..044', '6622.115'];
  const FIRST = [['x|x|x', 2], ['xx|.x', 5], ['xx|xx', 4]];
  const SHAPES = ['x', 'xx', 'x|x', 'xxx', 'x|x|x', 'xx|xx', 'xx|x.', 'xx|.x', 'x.|xx', '.x|xx', 'xxxx',
    'x|x|x|x', 'x..|xxx', '..x|xxx', '.x.|xxx', 'xx.|.xx', '.xx|xx.', 'x.|x.|xx', '.x|.x|xx', 'xxx|xxx'];

  let cells, hand, score, picked, at, timer;

  const shape = (text, color) => {
    const rows = text.split('|');
    const list = [];
    rows.forEach((row, r) => [...row].forEach((ch, c) => ch === 'x' && list.push([r, c])));
    return { cells: list, h: rows.length, w: rows[0].length, color, used: false };
  };
  const fits = (b, p, r, c) => p.cells.every(([y, x]) => {
    const i = r + y, j = c + x;
    return i >= 0 && j >= 0 && i < N && j < N && b[i * N + j] < 0;
  });
  const spots = (b, p) => {
    const out = [];
    for (let r = 0; r <= N - p.h; r++) for (let c = 0; c <= N - p.w; c++) if (fits(b, p, r, c)) out.push([r, c]);
    return out;
  };
  /** The board after a move, and the cells it cleared. */
  const put = (b, p, r, c) => {
    const next = b.slice();
    for (const [y, x] of p.cells) next[(r + y) * N + c + x] = p.color;
    const gone = new Set();
    let lines = 0;
    for (let i = 0; i < N; i++) {
      const row = [...Array(N).keys()].map((k) => i * N + k);
      const col = row.map((_, k) => k * N + i);
      for (const line of [row, col]) if (line.every((k) => next[k] >= 0)) { lines++; line.forEach((k) => gone.add(k)); }
    }
    const full = next.slice();
    gone.forEach((k) => { next[k] = -1; });
    return { full, next, gone, lines };
  };
  // Tries a limited number of moves, so a crowded board never stalls the page.
  const solvable = (b, list, left = { n: 3000 }) => !list.length || list.some((p, i) =>
    spots(b, p).some(([r, c]) => left.n-- > 0 && solvable(put(b, p, r, c).next, list.filter((_, k) => k !== i), left)));

  const deal = () => {
    const any = (n) => Math.floor(Math.random() * n);
    for (let t = 0; t < 40; t++) {
      const list = [0, 1, 2].map(() => shape(SHAPES[any(SHAPES.length)], any(7)));
      if (solvable(cells, list)) return list;
    }
    return [0, 1, 2].map(() => shape('x', any(7)));
  };

  const squares = Array.from({ length: N * N }, () => boardEl.appendChild(document.createElement('i')));
  const draw = (b = cells) => squares.forEach((el, i) => {
    el.className = '';
    el.style.backgroundImage = b[i] < 0 ? '' : block(b[i]);
  });
  const ghost = (p, r, c) => {
    draw();
    if (!p || !fits(cells, p, r, c)) return;
    for (const [y, x] of p.cells) {
      const el = squares[(r + y) * N + c + x];
      el.classList.add('ghost');
      el.style.backgroundImage = block(p.color);
    }
  };
  const picture = (p, size) => {
    const el = document.createElement('span');
    el.className = 'piece';
    el.style.setProperty('--s', `${size}px`);
    el.style.gridTemplateColumns = `repeat(${p.w}, auto)`;
    for (const [y, x] of p.cells) {
      const i = el.appendChild(document.createElement('i'));
      i.style.gridArea = `${y + 1} / ${x + 1}`;
      i.style.backgroundImage = block(p.color);
    }
    return el;
  };
  const mood = (pose, text) => {
    bobbin.src = art(`bobbin-${pose}`);
    if (text) say.textContent = text;
    bobbin.classList.remove('hop');
    if (pose === 'happy' || pose === 'amazed') { void bobbin.offsetWidth; bobbin.classList.add('hop'); }
  };
  const drawTray = () => {
    tray.replaceChildren(...hand.map((p, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = p.used ? 'used' : '';
      b.setAttribute('aria-pressed', String(picked === i));
      b.setAttribute('aria-label', `Piece ${i + 1}: ${p.cells.length} ${names[p.color]} blocks, ${p.w} wide, ${p.h} tall`);
      b.append(picture(p, 24));
      grab(b, i);
      return b;
    }));
  };
  const pick = (i) => {
    picked = i;
    [...tray.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    if (i === null) draw();
  };

  const place = (i, r, c) => {
    const p = hand[i];
    if (!p || p.used || !fits(cells, p, r, c)) return false;
    clearTimeout(timer);
    const { full, next, gone, lines } = put(cells, p, r, c);
    cells = next;
    p.used = true;
    score += p.cells.length + 10 * lines * lines;
    scoreEl.textContent = score;
    draw(full);
    for (const [y, x] of p.cells) squares[(r + y) * N + c + x].classList.add('set');
    gone.forEach((k) => { squares[k].className = 'pop'; });
    if (lines) timer = setTimeout(draw, 380);
    if (hand.every((q) => q.used)) hand = deal();
    picked = null;
    drawTray();
    again.classList.remove('call');
    if (!hand.some((q) => !q.used && spots(cells, q).length)) {
      mood('thinking', 'No room left. Shall we start a new board?');
      again.classList.add('call');
    } else if (lines > 1) mood('amazed', `${lines} lines at once!`);
    else if (lines) mood('happy', 'A full line! Lovely.');
    else mood('idle', 'Nice spot. Fill a row or column to clear it.');
    return true;
  };

  /** The way to cover square [r], [c] that keeps the piece closest to it. */
  const cover = (p, r, c) => p.cells.map(([y, x]) => [r - y, c - x])
    .filter(([a, b]) => fits(cells, p, a, b))
    .sort((a, b) => far(p, a, r, c) - far(p, b, r, c))[0];
  const far = (p, [a, b], r, c) => Math.hypot(a + (p.h - 1) / 2 - r, b + (p.w - 1) / 2 - c);
  const squareAt = (e) => {
    const k = squares.indexOf(document.elementFromPoint(e.clientX, e.clientY));
    return k < 0 ? null : [Math.floor(k / N), k % N];
  };

  function grab(button, i) {
    let start = null, float = null, dropped = false;
    const target = () => {
      const f = float.getBoundingClientRect();
      const a = squares[0].getBoundingClientRect(), b = squares[1].getBoundingClientRect();
      const step = b.left - a.left;
      return [Math.round((f.top - a.top) / step), Math.round((f.left - a.left) / step)];
    };
    const end = (e, drop) => {
      if (!start) return;
      start = null;
      if (!float) return;
      dropped = true;
      setTimeout(() => { dropped = false; });
      const spot = target();
      float.remove();
      float = null;
      button.classList.remove('out');
      draw();
      if (drop) place(i, ...spot);
    };
    button.addEventListener('pointerdown', (e) => {
      if (e.button || hand[i].used) return;
      start = { x: e.clientX, y: e.clientY };
      button.setPointerCapture(e.pointerId);
    });
    button.addEventListener('pointermove', (e) => {
      if (!start) return;
      if (!float) {
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return;
        clearTimeout(timer);
        pick(null);
        const size = squares[0].getBoundingClientRect().width;
        float = picture(hand[i], size);
        float.classList.add('float');
        document.body.append(float);
        button.classList.add('out');
      }
      const f = float.getBoundingClientRect();
      // Above the finger, so the hand does not hide the piece.
      const y = e.pointerType === 'mouse' ? e.clientY - f.height / 2 : e.clientY - f.height - 36;
      float.style.transform = `translate(${e.clientX - f.width / 2}px, ${y}px)`;
      ghost(hand[i], ...target());
    });
    button.addEventListener('pointerup', (e) => end(e, true));
    button.addEventListener('pointercancel', (e) => end(e, false));
    button.addEventListener('click', (e) => {
      if (dropped) return;
      const on = picked !== i;
      pick(on ? i : null);
      if (!on) return;
      say.textContent = 'Now choose a spot on the board.';
      if (e.detail === 0) { // from the keyboard
        at = spots(cells, hand[i])[0] ?? [0, 0];
        boardEl.focus();
        ghost(hand[i], ...at);
      }
    });
  }

  boardEl.addEventListener('pointermove', (e) => {
    if (picked === null || e.pointerType === 'touch') return;
    const s = squareAt(e);
    const spot = s && cover(hand[picked], ...s);
    ghost(spot ? hand[picked] : null, ...(spot ?? [0, 0]));
  });
  boardEl.addEventListener('pointerleave', () => { if (picked !== null) draw(); });
  boardEl.addEventListener('click', (e) => {
    const s = squareAt(e);
    if (!s) return;
    if (picked === null) { say.textContent = 'Pick a piece below first.'; return; }
    const spot = cover(hand[picked], ...s);
    if (spot) place(picked, ...spot);
    else say.textContent = 'It does not fit there. Try another spot.';
  });
  boardEl.addEventListener('keydown', (e) => {
    if (picked === null) return;
    const p = hand[picked];
    const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (step) {
      at = [Math.min(N - p.h, Math.max(0, at[0] + step[0])), Math.min(N - p.w, Math.max(0, at[1] + step[1]))];
      ghost(p, ...at);
      say.textContent = `Row ${at[0] + 1}, column ${at[1] + 1}: ${fits(cells, p, ...at) ? 'fits' : 'does not fit'}`;
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (place(picked, ...at)) tray.querySelector('button:not(.used)')?.focus();
    } else if (e.key === 'Escape') {
      const i = picked;
      pick(null);
      tray.children[i].focus();
    } else return;
    e.preventDefault();
  });

  const fresh = (first) => {
    clearTimeout(timer);
    cells = START.join('').split('').map((ch) => (ch === '.' ? -1 : +ch));
    hand = FIRST.map(([text, color]) => shape(text, color));
    score = 0;
    picked = null;
    at = [0, 0];
    scoreEl.textContent = '0';
    again.classList.remove('call');
    if (!first) mood('idle', 'Here we go again. Take your time.');
    draw();
    drawTray();
  };
  again.addEventListener('click', () => fresh(false));
  fresh(true);
  root.hidden = false;
})();
