/**
 * Tank Battle - 坦克大战
 * A simple HTML5 Canvas tank battle game: player vs AI.
 */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const livesEl = document.getElementById('lives');
const scoreEl = document.getElementById('score');
const enemiesEl = document.getElementById('enemies');
const messageEl = document.getElementById('message');
const messageTitleEl = document.getElementById('message-title');
const messageTextEl = document.getElementById('message-text');

const TILE_SIZE = 40;
const COLS = 20;
const ROWS = 15;
const PLAYER_SPEED = 3;
const ENEMY_SPEED = 1.8;
const BULLET_SPEED = 6;
const SHOOT_COOLDOWN = 30;
const ENEMY_SHOOT_COOLDOWN = 70;

const TILE = {
  EMPTY: 0,
  BRICK: 1,
  STEEL: 2,
  BASE: 3,
  PLAYER: 4,
  ENEMY: 5
};

const DIRECTIONS = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 }
};

// Simple level: 20 columns x 15 rows
const LEVEL = [
  '####################',
  '#P.................#',
  '#...@@......@@.....#',
  '#...@@......@@.....#',
  '#......####........#',
  '#......#..#........#',
  '#......#..#........#',
  '#..................#',
  '#..###......###....#',
  '#..#.#......#.#....#',
  '#..###......###....#',
  '#..................#',
  '#.....E....E.......#',
  '#.......B..........#',
  '####################'
];

let state = 'playing'; // playing | gameover | win
let score = 0;
let lives = 3;
let enemies = [];
let bullets = [];
let explosions = [];
let particles = [];
let player = null;
let base = null;
let map = [];

const keys = {};

// --- Utilities ---

function rectIntersect(a, b) {
  return a.x < b.x + b.width &&
         a.x + a.width > b.x &&
         a.y < b.y + b.height &&
         a.y + a.height > b.y;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function randomChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function getTile(col, row) {
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return TILE.STEEL;
  return map[row][col];
}

function setTile(col, row, value) {
  if (col >= 0 && col < COLS && row >= 0 && row < ROWS) {
    map[row][col] = value;
  }
}

function colRowToPixel(col, row) {
  return { x: col * TILE_SIZE, y: row * TILE_SIZE };
}

function pixelToColRow(x, y) {
  return { col: Math.floor(x / TILE_SIZE), row: Math.floor(y / TILE_SIZE) };
}

// --- Game objects ---

function createTank(x, y, isPlayer = false) {
  return {
    x,
    y,
    width: TILE_SIZE - 4,
    height: TILE_SIZE - 4,
    dir: isPlayer ? DIRECTIONS.UP : DIRECTIONS.DOWN,
    speed: isPlayer ? PLAYER_SPEED : ENEMY_SPEED,
    isPlayer,
    color: isPlayer ? '#4caf50' : '#f44336',
    cooldown: 0,
    alive: true,
    moveTimer: 0
  };
}

function createBullet(x, y, dir, isPlayer) {
  return {
    x,
    y,
    width: 6,
    height: 6,
    dir: { ...dir },
    isPlayer,
    alive: true
  };
}

function createExplosion(x, y) {
  return {
    x,
    y,
    frame: 0,
    maxFrame: 20,
    alive: true
  };
}

function createParticles(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 6,
      vy: (Math.random() - 0.5) * 6,
      life: 30 + Math.random() * 20,
      color,
      size: 2 + Math.random() * 3
    });
  }
}

// --- Level loading ---

function loadLevel() {
  map = [];
  enemies = [];
  bullets = [];
  explosions = [];
  particles = [];

  for (let row = 0; row < ROWS; row++) {
    const rowTiles = [];
    for (let col = 0; col < COLS; col++) {
      const char = LEVEL[row][col];
      let tile = TILE.EMPTY;

      if (char === '#') tile = TILE.BRICK;
      else if (char === '@') tile = TILE.STEEL;
      else if (char === 'B') {
        tile = TILE.BASE;
        const p = colRowToPixel(col, row);
        base = { x: p.x + 4, y: p.y + 4, width: TILE_SIZE - 8, height: TILE_SIZE - 8, alive: true };
      } else if (char === 'P') {
        const p = colRowToPixel(col, row);
        player = createTank(p.x + 2, p.y + 2, true);
      } else if (char === 'E') {
        const p = colRowToPixel(col, row);
        enemies.push(createTank(p.x + 2, p.y + 2, false));
      }

      rowTiles.push(tile);
    }
    map.push(rowTiles);
  }
}

function resetGame() {
  state = 'playing';
  score = 0;
  lives = 3;
  loadLevel();
  messageEl.classList.add('hidden');
  updateHUD();
}

// --- Update logic ---

function update() {
  if (state !== 'playing') return;

  updatePlayer();
  updateEnemies();
  updateBullets();
  updateExplosions();
  updateParticles();

  checkWinLose();
}

function updatePlayer() {
  if (!player.alive) {
    if (keys['KeyR'] || keys['Keyr']) {
      respawnPlayer();
    }
    return;
  }

  let newDir = null;
  let moving = false;

  if (keys['KeyW'] || keys['ArrowUp']) { newDir = DIRECTIONS.UP; moving = true; }
  else if (keys['KeyS'] || keys['ArrowDown']) { newDir = DIRECTIONS.DOWN; moving = true; }
  else if (keys['KeyA'] || keys['ArrowLeft']) { newDir = DIRECTIONS.LEFT; moving = true; }
  else if (keys['KeyD'] || keys['ArrowRight']) { newDir = DIRECTIONS.RIGHT; moving = true; }

  if (newDir) player.dir = newDir;

  if (moving) {
    moveTank(player);
  }

  if (player.cooldown > 0) player.cooldown--;

  if ((keys['Space'] || keys['KeyJ']) && player.cooldown <= 0) {
    shoot(player);
    player.cooldown = SHOOT_COOLDOWN;
  }
}

function respawnPlayer() {
  if (lives > 0) {
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (LEVEL[row][col] === 'P') {
          const p = colRowToPixel(col, row);
          player.x = p.x + 2;
          player.y = p.y + 2;
          player.dir = DIRECTIONS.UP;
          player.alive = true;
          player.cooldown = 60;
          return;
        }
      }
    }
  }
}

function updateEnemies() {
  enemies.forEach(enemy => {
    if (!enemy.alive) return;

    // Simple AI
    enemy.moveTimer++;

    // Try to line up with player and shoot
    const aligned = alignTowardPlayer(enemy);

    if (aligned && enemy.cooldown <= 0) {
      shoot(enemy);
      enemy.cooldown = ENEMY_SHOOT_COOLDOWN;
    }

    // Move forward; change direction if blocked or randomly
    const prevX = enemy.x;
    const prevY = enemy.y;
    moveTank(enemy);

    const blocked = enemy.x === prevX && enemy.y === prevY;
    if (blocked || enemy.moveTimer > 90 + Math.random() * 120) {
      pickEnemyDirection(enemy);
      enemy.moveTimer = 0;
    }

    if (enemy.cooldown > 0) enemy.cooldown--;
  });
}

function alignTowardPlayer(enemy) {
  if (!player.alive) return false;

  const tolerance = TILE_SIZE / 2;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;

  // If close enough in one axis, align direction
  if (Math.abs(dx) < tolerance) {
    enemy.dir = dy > 0 ? DIRECTIONS.DOWN : DIRECTIONS.UP;
    return true;
  }
  if (Math.abs(dy) < tolerance) {
    enemy.dir = dx > 0 ? DIRECTIONS.RIGHT : DIRECTIONS.LEFT;
    return true;
  }

  return false;
}

function pickEnemyDirection(enemy) {
  const candidates = [DIRECTIONS.UP, DIRECTIONS.DOWN, DIRECTIONS.LEFT, DIRECTIONS.RIGHT];
  // Prefer directions toward player
  if (player.alive) {
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    if (Math.abs(dx) > Math.abs(dy)) {
      candidates.unshift(dx > 0 ? DIRECTIONS.RIGHT : DIRECTIONS.LEFT);
    } else {
      candidates.unshift(dy > 0 ? DIRECTIONS.DOWN : DIRECTIONS.UP);
    }
  }
  enemy.dir = randomChoice(candidates);
}

function moveTank(tank) {
  const nextX = tank.x + tank.dir.x * tank.speed;
  const nextY = tank.y + tank.dir.y * tank.speed;

  const hitBox = { x: nextX, y: nextY, width: tank.width, height: tank.height };

  // Check wall collision
  if (!tankHitsWall(hitBox)) {
    // Check tank-tank collision
    let collided = false;
    if (tank.isPlayer) {
      for (const enemy of enemies) {
        if (enemy.alive && rectIntersect(hitBox, enemy)) {
          collided = true;
          break;
        }
      }
    } else {
      if (player.alive && rectIntersect(hitBox, player)) {
        collided = true;
      }
      for (const other of enemies) {
        if (other !== tank && other.alive && rectIntersect(hitBox, other)) {
          collided = true;
          break;
        }
      }
    }

    if (!collided) {
      tank.x = nextX;
      tank.y = nextY;
    }
  }

  // Keep inside canvas
  tank.x = clamp(tank.x, 0, canvas.width - tank.width);
  tank.y = clamp(tank.y, 0, canvas.height - tank.height);
}

function tankHitsWall(hitBox) {
  const left = Math.floor(hitBox.x / TILE_SIZE);
  const right = Math.floor((hitBox.x + hitBox.width - 1) / TILE_SIZE);
  const top = Math.floor(hitBox.y / TILE_SIZE);
  const bottom = Math.floor((hitBox.y + hitBox.height - 1) / TILE_SIZE);

  for (let row = top; row <= bottom; row++) {
    for (let col = left; col <= right; col++) {
      const tile = getTile(col, row);
      if (tile === TILE.BRICK || tile === TILE.STEEL || tile === TILE.BASE) {
        return true;
      }
    }
  }
  return false;
}

function shoot(tank) {
  const cx = tank.x + tank.width / 2;
  const cy = tank.y + tank.height / 2;
  const bx = cx + tank.dir.x * (tank.width / 2 + 6) - 3;
  const by = cy + tank.dir.y * (tank.height / 2 + 6) - 3;
  bullets.push(createBullet(bx, by, tank.dir, tank.isPlayer));
}

function updateBullets() {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.dir.x * BULLET_SPEED;
    b.y += b.dir.y * BULLET_SPEED;

    if (b.x < 0 || b.x > canvas.width || b.y < 0 || b.y > canvas.height) {
      b.alive = false;
      continue;
    }

    // Bullet vs walls
    const left = Math.floor(b.x / TILE_SIZE);
    const right = Math.floor((b.x + b.width - 1) / TILE_SIZE);
    const top = Math.floor(b.y / TILE_SIZE);
    const bottom = Math.floor((b.y + b.height - 1) / TILE_SIZE);

    let hit = false;
    for (let row = top; row <= bottom && !hit; row++) {
      for (let col = left; col <= right && !hit; col++) {
        const tile = getTile(col, row);
        if (tile === TILE.BRICK) {
          setTile(col, row, TILE.EMPTY);
          createParticles(col * TILE_SIZE + TILE_SIZE / 2, row * TILE_SIZE + TILE_SIZE / 2, '#d7a46f', 6);
          hit = true;
        } else if (tile === TILE.STEEL) {
          hit = true;
        } else if (tile === TILE.BASE) {
          base.alive = false;
          setTile(col, row, TILE.EMPTY);
          createParticles(base.x + base.width / 2, base.y + base.height / 2, '#ffcc00', 20);
          hit = true;
        }
      }
    }

    // Bullet vs tanks
    if (!hit && b.isPlayer) {
      for (const enemy of enemies) {
        if (enemy.alive && rectIntersect(b, enemy)) {
          enemy.alive = false;
          b.alive = false;
          score += 100;
          explosions.push(createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2));
          createParticles(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, '#f44336', 12);
          updateHUD();
          break;
        }
      }
    } else if (!hit && !b.isPlayer) {
      if (player.alive && rectIntersect(b, player)) {
        player.alive = false;
        b.alive = false;
        lives--;
        explosions.push(createExplosion(player.x + player.width / 2, player.y + player.height / 2));
        createParticles(player.x + player.width / 2, player.y + player.height / 2, '#4caf50', 12);
        updateHUD();
      }
    }

    if (hit) b.alive = false;
  }

  bullets = bullets.filter(b => b.alive);
  enemies = enemies.filter(e => e.alive);
}

function updateExplosions() {
  explosions.forEach(e => {
    e.frame++;
    if (e.frame >= e.maxFrame) e.alive = false;
  });
  explosions = explosions.filter(e => e.alive);
}

function updateParticles() {
  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
  });
  particles = particles.filter(p => p.life > 0);
}

function checkWinLose() {
  if (!base.alive) {
    endGame('gameover', '基地被毁！');
  } else if (lives <= 0) {
    endGame('gameover', '生命耗尽！');
  } else if (enemies.length === 0) {
    endGame('win', '胜利！所有敌人已被消灭');
  }
}

function endGame(newState, text) {
  state = newState;
  messageTitleEl.textContent = newState === 'win' ? '你赢了！' : '游戏结束';
  messageTextEl.textContent = `${text} 按 R 重新开始`;
  messageEl.classList.remove('hidden');
}

// --- Rendering ---

function draw() {
  // Clear background
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawMap();
  if (base.alive) drawBase();
  if (player.alive) drawTank(player);
  enemies.forEach(drawTank);
  bullets.forEach(drawBullet);
  explosions.forEach(drawExplosion);
  particles.forEach(drawParticle);
}

function drawMap() {
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const tile = map[row][col];
      const x = col * TILE_SIZE;
      const y = row * TILE_SIZE;

      if (tile === TILE.BRICK) {
        ctx.fillStyle = '#8b5a2b';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = '#5c3a1b';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        ctx.beginPath();
        ctx.moveTo(x, y + TILE_SIZE / 2);
        ctx.lineTo(x + TILE_SIZE, y + TILE_SIZE / 2);
        ctx.moveTo(x + TILE_SIZE / 2, y);
        ctx.lineTo(x + TILE_SIZE / 2, y + TILE_SIZE);
        ctx.stroke();
      } else if (tile === TILE.STEEL) {
        ctx.fillStyle = '#7f8c8d';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = '#555';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        ctx.fillStyle = '#95a5a6';
        ctx.fillRect(x + 6, y + 6, TILE_SIZE - 12, TILE_SIZE - 12);
      }
    }
  }
}

function drawBase() {
  const cx = base.x + base.width / 2;
  const cy = base.y + base.height / 2;

  ctx.fillStyle = '#e67e22';
  ctx.fillRect(base.x, base.y, base.width, base.height);

  ctx.fillStyle = '#f1c40f';
  ctx.beginPath();
  ctx.arc(cx, cy, base.width / 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#c0392b';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('基', cx, cy);
}

function drawTank(tank) {
  const cx = tank.x + tank.width / 2;
  const cy = tank.y + tank.height / 2;

  // Body
  ctx.fillStyle = tank.color;
  ctx.fillRect(tank.x, tank.y, tank.width, tank.height);

  // Tread details
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(tank.x + 2, tank.y + 2, tank.width - 4, 4);
  ctx.fillRect(tank.x + 2, tank.y + tank.height - 6, tank.width - 4, 4);

  // Turret
  ctx.fillStyle = tank.isPlayer ? '#66bb6a' : '#ef5350';
  ctx.beginPath();
  ctx.arc(cx, cy, tank.width / 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Barrel
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(
    cx + tank.dir.x * (tank.width / 2 + 4),
    cy + tank.dir.y * (tank.height / 2 + 4)
  );
  ctx.stroke();
}

function drawBullet(b) {
  ctx.fillStyle = b.isPlayer ? '#ffeb3b' : '#ff9800';
  ctx.beginPath();
  ctx.arc(b.x + b.width / 2, b.y + b.height / 2, b.width / 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawExplosion(e) {
  const progress = e.frame / e.maxFrame;
  const radius = progress * 35;
  const alpha = 1 - progress;

  ctx.fillStyle = `rgba(255, ${100 + progress * 100}, 0, ${alpha})`;
  ctx.beginPath();
  ctx.arc(e.x, e.y, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  ctx.beginPath();
  ctx.arc(e.x, e.y, radius * 0.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticle(p) {
  ctx.globalAlpha = p.life / 50;
  ctx.fillStyle = p.color;
  ctx.fillRect(p.x, p.y, p.size, p.size);
  ctx.globalAlpha = 1;
}

function updateHUD() {
  livesEl.textContent = lives;
  scoreEl.textContent = score;
  enemiesEl.textContent = enemies.length;
}

// --- Input ---

const GAME_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'KeyJ', 'KeyR'
]);

function isGameKey(code) {
  return GAME_KEYS.has(code);
}

window.addEventListener('keydown', e => {
  if (isGameKey(e.code)) {
    keys[e.code] = true;
    e.preventDefault();
  }

  if (e.code === 'KeyR') {
    if (state === 'gameover' || state === 'win') {
      resetGame();
    } else if (!player.alive && lives > 0) {
      respawnPlayer();
    }
  }
});

window.addEventListener('keyup', e => {
  if (isGameKey(e.code)) {
    keys[e.code] = false;
    e.preventDefault();
  }
});

// Keep focus on the game area to capture keys reliably
canvas.addEventListener('click', () => {
  window.focus();
  canvas.focus();
});

window.addEventListener('load', () => {
  window.focus();
});

// --- Main loop ---

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

// --- Start ---

loadLevel();
updateHUD();
loop();
