(() => {
  const viewport = document.getElementById('game-viewport');
  const stageIcon = document.getElementById('stage-icon');
  const stageTitle = document.getElementById('stage-title');
  const stageDesc = document.getElementById('stage-desc');
  const hudScore = document.getElementById('hud-score');
  const hudBest = document.getElementById('hud-best');
  const restartBtn = document.getElementById('restart-btn');
  const soundToggle = document.getElementById('sound-toggle');
  const resetScoresBtn = document.getElementById('reset-scores-btn');
  const gameCards = document.querySelectorAll('.game-card');

  document.getElementById('year').textContent = new Date().getFullYear();

  // Audio Synth
  let soundOn = true;
  let audioCtx = null;

  function beep(freq = 440, duration = 0.08, type = 'sine', vol = 0.08) {
    if (!soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {
      // Ignore audio errors on restricted browsers
    }
  }

  soundToggle.addEventListener('click', () => {
    soundOn = !soundOn;
    soundToggle.textContent = soundOn ? '🔊' : '🔇';
  });

  // High Score Persistence
  const STORAGE_KEY = 'emodimo9_best_scores_v1';
  let bestScores = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');

  function getBest(game) {
    return bestScores[game] ?? null;
  }

  function updateBest(game, value, lowerIsBetter = false) {
    const prev = getBest(game);
    const isNew = prev === null || (lowerIsBetter ? value < prev : value > prev);
    if (isNew) {
      bestScores[game] = value;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bestScores));
    }
    refreshBestBadges();
    hudBest.textContent = formatBest(game, bestScores[game]);
  }

  function formatBest(game, val) {
    if (val === null || val === undefined) return game === 'memory' || game === 'reaction' ? '--' : '0';
    if (game === 'reaction') return `${val}ms`;
    if (game === 'memory') return `${val}m`;
    return String(val);
  }

  function refreshBestBadges() {
    ['dash', 'snake', 'memory', 'reaction', '2048', 'whack'].forEach((g) => {
      const el = document.getElementById(`best-${g}`);
      if (el) el.textContent = `Best: ${formatBest(g, getBest(g))}`;
    });
  }

  resetScoresBtn.addEventListener('click', () => {
    bestScores = {};
    localStorage.removeItem(STORAGE_KEY);
    refreshBestBadges();
    hudBest.textContent = formatBest(currentGame, null);
    beep(260, 0.12, 'triangle');
  });

  // Active Game Lifecycle
  let currentGame = 'dash';
  let cleanupFn = null;

  function setHUD(score, gameKey) {
    hudScore.textContent = score;
    hudBest.textContent = formatBest(gameKey, getBest(gameKey));
  }

  const META = {
    dash: {
      icon: '🚀',
      title: 'Emoji Dash',
      desc: 'Move with ← → or mouse/touch. Catch ⭐ (+10) & 💎 (+25), avoid 💣!'
    },
    snake: {
      icon: '🐍',
      title: 'Neon Snake',
      desc: 'Use Arrow keys, WASD, or the D-pad to eat 🍎 and grow!'
    },
    memory: {
      icon: '🃏',
      title: 'Memory Flip',
      desc: 'Flip two cards at a time to match all 8 emoji pairs in fewest moves.'
    },
    reaction: {
      icon: '⚡',
      title: 'Reaction Blitz',
      desc: 'Wait for GREEN, then click or tap as fast as you can!'
    },
    '2048': {
      icon: '🔢',
      title: '2048 Mini',
      desc: 'Use Arrow keys, WASD, or D-pad to slide & merge matching numbers.'
    },
    whack: {
      icon: '🔨',
      title: 'Whack-a-Mood',
      desc: 'Click 😈 (+10) and 👑 (+25) before they vanish! Avoid 💣 (-15).'
    }
  };

  function launchGame(key) {
    if (cleanupFn) {
      cleanupFn();
      cleanupFn = null;
    }
    currentGame = key;
    gameCards.forEach((c) => c.classList.toggle('active', c.dataset.game === key));
    stageIcon.textContent = META[key].icon;
    stageTitle.textContent = META[key].title;
    stageDesc.textContent = META[key].desc;
    viewport.innerHTML = '';

    if (key === 'dash') cleanupFn = startEmojiDash();
    else if (key === 'snake') cleanupFn = startNeonSnake();
    else if (key === 'memory') cleanupFn = startMemoryFlip();
    else if (key === 'reaction') cleanupFn = startReactionBlitz();
    else if (key === '2048') cleanupFn = start2048();
    else if (key === 'whack') cleanupFn = startWhackAMood();
  }

  gameCards.forEach((card) => {
    card.addEventListener('click', () => launchGame(card.dataset.game));
  });

  restartBtn.addEventListener('click', () => launchGame(currentGame));

  // =========================================================
  // 1. EMOJI DASH
  // =========================================================
  function startEmojiDash() {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 360;
    canvas.className = 'game-canvas';
    viewport.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    let playerX = canvas.width / 2;
    const playerW = 44;
    let score = 0;
    let lives = 3;
    let gameOver = false;
    let items = [];
    let keys = { left: false, right: false };
    let rafId = null;
    let tick = 0;
    setHUD(0, 'dash');

    function spawnItem() {
      const r = Math.random();
      let type = 'star';
      let emoji = '⭐';
      let pts = 10;
      if (r < 0.28) {
        type = 'bomb';
        emoji = '💣';
        pts = 0;
      } else if (r > 0.88) {
        type = 'gem';
        emoji = '💎';
        pts = 25;
      }
      items.push({
        x: 24 + Math.random() * (canvas.width - 48),
        y: -20,
        speed: 2.3 + Math.min(3.5, score / 120) + Math.random() * 1.2,
        type,
        emoji,
        pts
      });
    }

    function onKeyDown(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
    }
    function onKeyUp(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
    }
    function onPointerMove(e) {
      const rect = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const relX = ((clientX - rect.left) / rect.width) * canvas.width;
      playerX = Math.max(playerW / 2, Math.min(canvas.width - playerW / 2, relX));
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousemove', onPointerMove);
    canvas.addEventListener('touchmove', onPointerMove, { passive: true });

    function loop() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Background grid
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }

      if (!gameOver) {
        if (keys.left) playerX -= 6;
        if (keys.right) playerX += 6;
        playerX = Math.max(playerW / 2, Math.min(canvas.width - playerW / 2, playerX));

        tick++;
        if (tick % Math.max(18, 36 - Math.floor(score / 40)) === 0) spawnItem();

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.y += it.speed;

          ctx.font = '26px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(it.emoji, it.x, it.y);

          if (it.y > canvas.height - 54 && it.y < canvas.height - 14 && Math.abs(it.x - playerX) < 30) {
            if (it.type === 'bomb') {
              lives--;
              beep(150, 0.2, 'sawtooth', 0.1);
              if (lives <= 0) {
                gameOver = true;
                updateBest('dash', score);
              }
            } else {
              score += it.pts;
              setHUD(score, 'dash');
              updateBest('dash', score);
              beep(it.type === 'gem' ? 780 : 560, 0.08, 'sine');
            }
            items.splice(i, 1);
          } else if (it.y > canvas.height + 24) {
            items.splice(i, 1);
          }
        }
      }

      // Draw Player
      ctx.font = '32px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🛸', playerX, canvas.height - 30);

      // Draw Lives
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f3f5ff';
      ctx.fillText('❤️'.repeat(Math.max(0, lives)), 12, 22);

      if (gameOver) {
        ctx.fillStyle = 'rgba(5, 7, 13, 0.78)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 28px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('GAME OVER!', canvas.width / 2, canvas.height / 2 - 16);
        ctx.fillStyle = '#00e5ff';
        ctx.font = '18px Outfit, sans-serif';
        ctx.fillText(`Final Score: ${score} · Click Restart`, canvas.width / 2, canvas.height / 2 + 20);
      }

      rafId = requestAnimationFrame(loop);
    }

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }

  // =========================================================
  // 2. NEON SNAKE
  // =========================================================
  function startNeonSnake() {
    const canvas = document.createElement('canvas');
    canvas.width = 360;
    canvas.height = 360;
    canvas.className = 'game-canvas';
    viewport.appendChild(canvas);

    const dpad = document.createElement('div');
    dpad.className = 'dpad';
    dpad.innerHTML = `
      <div></div><button data-dir="up">⬆️</button><div></div>
      <button data-dir="left">⬅️</button><button data-dir="down">⬇️</button><button data-dir="right">➡️</button>
    `;
    viewport.appendChild(dpad);

    const ctx = canvas.getContext('2d');
    const grid = 20;
    const cells = canvas.width / grid;
    let snake = [{ x: 9, y: 9 }, { x: 8, y: 9 }, { x: 7, y: 9 }];
    let dir = { x: 1, y: 0 };
    let nextDir = { x: 1, y: 0 };
    let food = spawnFood();
    let score = 0;
    let gameOver = false;
    setHUD(0, 'snake');

    function spawnFood() {
      let pos;
      do {
        pos = { x: Math.floor(Math.random() * cells), y: Math.floor(Math.random() * cells) };
      } while (snake.some((s) => s.x === pos.x && s.y === pos.y));
      return pos;
    }

    function setDirection(d) {
      if (d === 'up' && dir.y === 0) nextDir = { x: 0, y: -1 };
      if (d === 'down' && dir.y === 0) nextDir = { x: 0, y: 1 };
      if (d === 'left' && dir.x === 0) nextDir = { x: -1, y: 0 };
      if (d === 'right' && dir.x === 0) nextDir = { x: 1, y: 0 };
    }

    function onKey(e) {
      const map = {
        ArrowUp: 'up', w: 'up',
        ArrowDown: 'down', s: 'down',
        ArrowLeft: 'left', a: 'left',
        ArrowRight: 'right', d: 'right'
      };
      if (map[e.key]) {
        e.preventDefault();
        setDirection(map[e.key]);
      }
    }

    window.addEventListener('keydown', onKey);
    dpad.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => setDirection(btn.dataset.dir));
    });

    const interval = setInterval(() => {
      if (!gameOver) {
        dir = nextDir;
        const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
        if (
          head.x < 0 || head.y < 0 || head.x >= cells || head.y >= cells ||
          snake.some((s) => s.x === head.x && s.y === head.y)
        ) {
          gameOver = true;
          beep(160, 0.22, 'sawtooth');
          updateBest('snake', score);
        } else {
          snake.unshift(head);
          if (head.x === food.x && head.y === food.y) {
            score += 10;
            setHUD(score, 'snake');
            updateBest('snake', score);
            beep(620, 0.08, 'triangle');
            food = spawnFood();
          } else {
            snake.pop();
          }
        }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Food
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🍎', food.x * grid + grid / 2, food.y * grid + grid / 2);

      // Snake
      snake.forEach((seg, idx) => {
        ctx.fillStyle = idx === 0 ? '#00e5ff' : '#7c5cff';
        ctx.fillRect(seg.x * grid + 2, seg.y * grid + 2, grid - 4, grid - 4);
      });

      if (gameOver) {
        ctx.fillStyle = 'rgba(5,7,13,0.78)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 26px Outfit, sans-serif';
        ctx.fillText('CRASHED!', canvas.width / 2, canvas.height / 2 - 12);
        ctx.fillStyle = '#00e5ff';
        ctx.font = '16px Outfit, sans-serif';
        ctx.fillText(`Score: ${score} · Click Restart`, canvas.width / 2, canvas.height / 2 + 20);
      }
    }, 115);

    return () => {
      clearInterval(interval);
      window.removeEventListener('keydown', onKey);
    };
  }

  // =========================================================
  // 3. MEMORY FLIP
  // =========================================================
  function startMemoryFlip() {
    const emojis = ['🦊', '🐙', '🦄', '🐸', '🍕', '🚀', '🎸', '💎'];
    const deck = [...emojis, ...emojis].sort(() => Math.random() - 0.5);
    let flipped = [];
    let matchedCount = 0;
    let moves = 0;
    let lock = false;
    setHUD(0, 'memory');

    const grid = document.createElement('div');
    grid.className = 'memory-grid';
    viewport.appendChild(grid);

    const status = document.createElement('p');
    status.style.marginTop = '0.85rem';
    status.style.color = '#9aa5c4';
    status.textContent = 'Moves: 0 · Pairs: 0/8';
    viewport.appendChild(status);

    deck.forEach((em, idx) => {
      const tile = document.createElement('button');
      tile.className = 'memory-tile';
      tile.textContent = '❓';
      tile.addEventListener('click', () => {
        if (lock || tile.classList.contains('flipped') || tile.classList.contains('matched')) return;
        tile.classList.add('flipped');
        tile.textContent = em;
        beep(440, 0.05);
        flipped.push({ tile, em, idx });

        if (flipped.length === 2) {
          moves++;
          hudScore.textContent = moves;
          const [a, b] = flipped;
          if (a.em === b.em) {
            a.tile.classList.add('matched');
            b.tile.classList.add('matched');
            matchedCount++;
            flipped = [];
            beep(720, 0.1, 'triangle');
            status.textContent = `Moves: ${moves} · Pairs: ${matchedCount}/8`;
            if (matchedCount === 8) {
              updateBest('memory', moves, true);
              status.textContent = `🎉 Cleared in ${moves} moves!`;
            }
          } else {
            lock = true;
            status.textContent = `Moves: ${moves} · Pairs: ${matchedCount}/8`;
            setTimeout(() => {
              a.tile.classList.remove('flipped');
              b.tile.classList.remove('flipped');
              a.tile.textContent = '❓';
              b.tile.textContent = '❓';
              flipped = [];
              lock = false;
            }, 650);
          }
        }
      });
      grid.appendChild(tile);
    });

    return () => {};
  }

  // =========================================================
  // 4. REACTION BLITZ
  // =========================================================
  function startReactionBlitz() {
    let state = 'idle'; // idle | wait | go
    let timer = null;
    let startTime = 0;
    setHUD('--', 'reaction');

    const pad = document.createElement('div');
    pad.className = 'reaction-pad reaction-idle';
    pad.innerHTML = '⚡ Click anywhere here to start!<br><small style="opacity:.75;font-weight:500;margin-top:8px">Wait for GREEN, then click fast</small>';
    viewport.appendChild(pad);

    pad.addEventListener('click', () => {
      if (state === 'idle') {
        state = 'wait';
        pad.className = 'reaction-pad reaction-wait';
        pad.innerHTML = '✋ Wait for green...';
        const delay = 1400 + Math.random() * 2600;
        timer = setTimeout(() => {
          state = 'go';
          startTime = performance.now();
          pad.className = 'reaction-pad reaction-go';
          pad.innerHTML = '🟢 CLICK NOW!';
          beep(880, 0.06);
        }, delay);
      } else if (state === 'wait') {
        clearTimeout(timer);
        state = 'idle';
        pad.className = 'reaction-pad reaction-idle';
        pad.innerHTML = '😅 Too early!<br><small style="opacity:.75;font-weight:500;margin-top:8px">Click to try again</small>';
        beep(200, 0.15, 'sawtooth');
      } else if (state === 'go') {
        const ms = Math.round(performance.now() - startTime);
        state = 'idle';
        hudScore.textContent = `${ms}ms`;
        updateBest('reaction', ms, true);
        pad.className = 'reaction-pad reaction-idle';
        pad.innerHTML = `⚡ ${ms} ms!<br><small style="opacity:.75;font-weight:500;margin-top:8px">Click to play again</small>`;
        beep(660, 0.09, 'triangle');
      }
    });

    return () => clearTimeout(timer);
  }

  // =========================================================
  // 5. 2048 MINI
  // =========================================================
  function start2048() {
    let board = Array.from({ length: 4 }, () => Array(4).fill(0));
    let score = 0;
    setHUD(0, '2048');

    const gridEl = document.createElement('div');
    gridEl.className = 'grid-2048';
    viewport.appendChild(gridEl);

    const dpad = document.createElement('div');
    dpad.className = 'dpad';
    dpad.innerHTML = `
      <div></div><button data-dir="up">⬆️</button><div></div>
      <button data-dir="left">⬅️</button><button data-dir="down">⬇️</button><button data-dir="right">➡️</button>
    `;
    viewport.appendChild(dpad);

    const COLORS = {
      0: '#111626', 2: '#1e293b', 4: '#334155', 8: '#7c3aed',
      16: '#6d28d9', 32: '#db2777', 64: '#e11d48', 128: '#0284c7',
      256: '#0891b2', 512: '#0d9488', 1024: '#16a34a', 2048: '#eab308'
    };

    function addTile() {
      const empty = [];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          if (board[r][c] === 0) empty.push([r, c]);
        }
      }
      if (!empty.length) return;
      const [r, c] = empty[Math.floor(Math.random() * empty.length)];
      board[r][c] = Math.random() < 0.9 ? 2 : 4;
    }

    function render() {
      gridEl.innerHTML = '';
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const val = board[r][c];
          const cell = document.createElement('div');
          cell.className = 'tile-2048';
          cell.style.background = COLORS[val] || '#f59e0b';
          cell.textContent = val ? val : '';
          gridEl.appendChild(cell);
        }
      }
    }

    function slideRow(row) {
      const arr = row.filter((v) => v !== 0);
      for (let i = 0; i < arr.length - 1; i++) {
        if (arr[i] === arr[i + 1]) {
          arr[i] *= 2;
          score += arr[i];
          arr[i + 1] = 0;
        }
      }
      const merged = arr.filter((v) => v !== 0);
      while (merged.length < 4) merged.push(0);
      return merged;
    }

    function move(dir) {
      const prev = JSON.stringify(board);
      if (dir === 'left') {
        board = board.map(slideRow);
      } else if (dir === 'right') {
        board = board.map((r) => slideRow([...r].reverse()).reverse());
      } else if (dir === 'up') {
        for (let c = 0; c < 4; c++) {
          const col = slideRow([board[0][c], board[1][c], board[2][c], board[3][c]]);
          for (let r = 0; r < 4; r++) board[r][c] = col[r];
        }
      } else if (dir === 'down') {
        for (let c = 0; c < 4; c++) {
          const col = slideRow([board[3][c], board[2][c], board[1][c], board[0][c]]).reverse();
          for (let r = 0; r < 4; r++) board[r][c] = col[r];
        }
      }

      if (JSON.stringify(board) !== prev) {
        addTile();
        render();
        setHUD(score, '2048');
        updateBest('2048', score);
        beep(520, 0.04);
      }
    }

    function onKey(e) {
      const map = {
        ArrowUp: 'up', w: 'up',
        ArrowDown: 'down', s: 'down',
        ArrowLeft: 'left', a: 'left',
        ArrowRight: 'right', d: 'right'
      };
      if (map[e.key]) {
        e.preventDefault();
        move(map[e.key]);
      }
    }

    window.addEventListener('keydown', onKey);
    dpad.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => move(btn.dataset.dir));
    });

    addTile();
    addTile();
    render();

    return () => window.removeEventListener('keydown', onKey);
  }

  // =========================================================
  // 6. WHACK-A-MOOD
  // =========================================================
  function startWhackAMood() {
    let score = 0;
    let timeLeft = 30;
    let activeIdx = -1;
    let activeType = '😈';
    setHUD(0, 'whack');

    const info = document.createElement('p');
    info.style.marginBottom = '0.75rem';
    info.style.fontWeight = '700';
    info.style.color = '#00e5ff';
    info.textContent = '⏱️ 30s left';
    viewport.appendChild(info);

    const grid = document.createElement('div');
    grid.className = 'whack-grid';
    viewport.appendChild(grid);

    const holes = [];
    for (let i = 0; i < 9; i++) {
      const h = document.createElement('button');
      h.className = 'whack-hole';
      h.textContent = '';
      h.addEventListener('click', () => {
        if (timeLeft <= 0 || i !== activeIdx) return;
        if (activeType === '💣') {
          score = Math.max(0, score - 15);
          beep(160, 0.16, 'sawtooth');
        } else {
          score += activeType === '👑' ? 25 : 10;
          beep(activeType === '👑' ? 780 : 580, 0.07);
        }
        setHUD(score, 'whack');
        updateBest('whack', score);
        h.textContent = '';
        activeIdx = -1;
      });
      holes.push(h);
      grid.appendChild(h);
    }

    const popTimer = setInterval(() => {
      if (timeLeft <= 0) return;
      holes.forEach((h) => (h.textContent = ''));
      activeIdx = Math.floor(Math.random() * 9);
      const r = Math.random();
      activeType = r < 0.2 ? '💣' : r > 0.84 ? '👑' : '😈';
      holes[activeIdx].textContent = activeType;
    }, 680);

    const secTimer = setInterval(() => {
      timeLeft--;
      if (timeLeft <= 0) {
        clearInterval(secTimer);
        clearInterval(popTimer);
        holes.forEach((h) => (h.textContent = ''));
        info.textContent = `🏁 Time's up! Final Score: ${score}`;
        updateBest('whack', score);
      } else {
        info.textContent = `⏱️ ${timeLeft}s left`;
      }
    }, 1000);

    return () => {
      clearInterval(popTimer);
      clearInterval(secTimer);
    };
  }

  refreshBestBadges();
  launchGame('dash');
})();
