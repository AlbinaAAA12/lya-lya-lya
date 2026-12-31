import { episodes } from './episodes.js';
import { play } from './sound.js';
import { initTimeline } from './timeline.js';

const board = document.querySelector('#hero-board');
const stage = board.closest('.hero');
const tip = document.querySelector('#hero-tip');
const quotes = [
  'Ты мой лучший друг!',
  'Ледяной король!',
  'Математично!',
  'Мясо — вкусняшка!',
  'Время приключений!',
  'Я просто твоя проблема',
  'Всё остаётся',
  'Блинчики с\u00a0беконом!',
  'Алгебраично!',
  'Который час?',
  'О, мои комочки!',
  'Ты мой лучший друг',
  'Земля Ууу!',
  'Вкусняшка!',
  'Который час? Время приключений!'
];
const imageLabels = [
  'девушка и уютный вечер', 'снеговик зимой', 'ноутбук с выпускным проектом',
  'бургер', 'билеты и паспорт', 'кот с гитарой', 'плотина', 'чашка кофе',
  'неоновый кот', 'путешествие и билеты', 'праздничный торт', 'открытка',
  'московский небоскрёб', 'лапша', 'Никита'
];
const desktopItems = [
  [899,1108,133,133],[-30,95,144,144],[-13,782,220,147],[1167,143,136,136],
  [1295,936,136,136],[355,458,147,147],[322,1214,180,144],[1378,508,147,147],
  [1572,1204,136,136],[435,48,147,147],[507,868,147,147],[1667,164,147,147],
  [1761,821,139,139],[767,151,147,147]
];
const mobilePositions = [
  [52,81],[6,16],[8,66],[76,21],[70,72],[17,32],[17,85],
  [90,33],[85,87],[31,9],[29,72],[94,12],[96,65],[49,23]
];
const rotations = [-9,8,-4,9,-8,10,-7,6,-4,4,-8,7,-4,8];
let panX = 0;
let panY = 0;
let down = false;
let dragged = false;
let startX = 0;
let startY = 0;
let lastX = 0;
let lastY = 0;
let lastDragSound = 0;
let currentTile = null;

function hideTip() {
  tip.hidden = true;
  currentTile = null;
  board.querySelectorAll('.is-active').forEach(item => item.classList.remove('is-active'));
}

function showTip(item) {
  const quote = item.dataset.quote;
  if (!quote) return;
  currentTile = item;
  tip.textContent = quote;
  tip.hidden = false;
  tip.style.visibility = 'hidden';
  const stageRect = stage.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  const width = tip.offsetWidth;
  const height = tip.offsetHeight;
  const x = Math.max(12, Math.min(stageRect.width - width - 12, itemRect.left - stageRect.left + itemRect.width / 2 - width / 2));
  let y = itemRect.bottom - stageRect.top + 8;
  if (y + height > stageRect.height - 12) y = itemRect.top - stageRect.top - height - 8;
  y = Math.max(12, Math.min(stageRect.height - height - 12, y));
  tip.style.left = `${x}px`;
  tip.style.top = `${y}px`;
  tip.style.visibility = 'visible';
}

function attachInteractions(item, { central = false, focusable = true } = {}) {
  item.addEventListener('pointerenter', event => {
    if (down && dragged) return;
    if (event.pointerType !== 'touch') play('hover');
    showTip(item);
  });
  item.addEventListener('pointerleave', event => {
    if (event.pointerType === 'touch') return;
    if (currentTile === item) hideTip();
  });
  if (focusable) {
    item.addEventListener('focus', () => showTip(item));
    item.addEventListener('blur', () => {
      if (currentTile === item) hideTip();
    });
  }
  item.addEventListener('click', () => {
    if (dragged) return;
    const wasActive = currentTile === item && item.classList.contains('is-active');
    hideTip();
    if (!wasActive) {
      item.classList.add('is-active');
      showTip(item);
    }
    play('click');
  });
  if (central && focusable) {
    item.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        item.click();
      }
    });
  }
}

function makeArt(index, container, primary) {
  const item = document.createElement('button');
  item.type = 'button';
  item.className = 'hero-item hero-artwork';
  item.dataset.index = String(index);
  item.dataset.quote = quotes[index];
  item.style.setProperty('--tilt', `${rotations[index]}deg`);
  item.setAttribute('aria-label', `${imageLabels[index]}. ${quotes[index]}`);
  if (!primary) {
    item.tabIndex = -1;
    item.setAttribute('aria-hidden', 'true');
  }
  const image = document.createElement('img');
  image.src = `./assets/hero-${index}.png`;
  image.alt = '';
  image.draggable = false;
  item.append(image);
  container.append(item);
  attachInteractions(item, { focusable: primary });
}

function makeCenter(container, primary) {
  const center = document.createElement('div');
  center.className = 'hero-center';
  const portrait = document.createElement('img');
  portrait.className = 'hero-portrait';
  portrait.src = './assets/hero-14.png';
  portrait.alt = '';
  portrait.draggable = false;
  const title = document.createElement('h1');
  const lettering = document.createElement('img');
  lettering.className = 'title-lettering';
  lettering.src = './lettering/title.png';
  lettering.alt = primary ? 'а я Никита ля-ля-ля' : '';
  lettering.draggable = false;
  title.append(lettering);
  center.append(portrait, title);
  container.append(center);
}

function makePlane(offsetX, offsetY, primary) {
  const plane = document.createElement('div');
  plane.className = 'hero-plane';
  plane.style.setProperty('--plane-x', `${offsetX * 100}%`);
  plane.style.setProperty('--plane-y', `${offsetY * 100}%`);
  if (!primary) plane.setAttribute('aria-hidden', 'true');
  board.append(plane);
  const stars = document.createElement('div');
  stars.className = 'star-field';
  stars.setAttribute('aria-hidden', 'true');
  plane.append(stars);
  for (let index = 0; index < 14; index++) makeArt(index, plane, primary);
  makeCenter(plane, primary);
  return plane;
}

function radicalInverse(value, base) {
  let result = 0;
  let fraction = 1 / base;
  while (value > 0) {
    result += (value % base) * fraction;
    value = Math.floor(value / base);
    fraction /= base;
  }
  return result;
}

function placeDecorations(plane, width, height, mobile, centerBounds) {
  const field = plane.querySelector('.star-field');
  field.replaceChildren();
  const artwork = [...plane.querySelectorAll('.hero-artwork')].map(item => ({
    x: Number.parseFloat(item.style.left),
    y: Number.parseFloat(item.style.top),
    size: Number.parseFloat(item.style.getPropertyValue('--size'))
  }));
  const points = [];
  const target = mobile ? 16 : 29;
  const minimumDistance = mobile ? 24 : 38;
  for (let seed = 41; points.length < target && seed < 1800; seed++) {
    const x = 14 + radicalInverse(seed, 2) * (width - 28);
    const y = 18 + radicalInverse(seed, 3) * (height - 36);
    const size = 3 + (seed * 7 % 4);
    const centerCollision = x > centerBounds.left - 20 && x < centerBounds.right + 20
      && y > centerBounds.top - 20 && y < centerBounds.bottom + 20;
    const artCollision = artwork.some(item => Math.abs(x - item.x) < item.size / 2 + 10
      && Math.abs(y - item.y) < item.size / 2 + 10);
    const crowded = points.some(point => Math.hypot(point.x - x, point.y - y) < minimumDistance);
    if (centerCollision || artCollision || crowded) continue;
    points.push({ x, y, size, seed });
  }
  for (const point of points) {
    const dot = document.createElement('span');
    dot.className = 'sky-point';
    const color = point.seed % 13 === 0 ? '#EACB91' : point.seed % 3 === 0 ? '#BFE69A' : '#F2EFEA';
    dot.style.left = `${point.x}px`;
    dot.style.top = `${point.y}px`;
    dot.style.setProperty('--point-w', `${point.size * (point.seed % 5 === 0 ? 1.5 : 1)}px`);
    dot.style.setProperty('--point-h', `${point.size}px`);
    dot.style.setProperty('--point-color', color);
    dot.style.setProperty('--point-rotation', `${point.seed * 23 % 80 - 40}deg`);
    field.append(dot);
  }
  const stars = [];
  const starTarget = mobile ? 4 : 5;
  for (let seed = 227; stars.length < starTarget && seed < 2200; seed++) {
    const x = 18 + radicalInverse(seed, 2) * (width - 36);
    const y = 22 + radicalInverse(seed, 3) * (height - 44);
    const centerCollision = x > centerBounds.left - 24 && x < centerBounds.right + 24
      && y > centerBounds.top - 24 && y < centerBounds.bottom + 24;
    const artCollision = artwork.some(item => Math.abs(x - item.x) < item.size / 2 + 14
      && Math.abs(y - item.y) < item.size / 2 + 14);
    const crowded = [...points, ...stars].some(point => Math.hypot(point.x - x, point.y - y) < (mobile ? 34 : 50));
    if (centerCollision || artCollision || crowded) continue;
    stars.push({ x, y, seed });
  }
  for (const star of stars) {
    const element = document.createElement('span');
    element.className = 'sky-star';
    element.style.left = `${star.x}px`;
    element.style.top = `${star.y}px`;
    element.style.setProperty('--star-size', `${8 + star.seed % 5}px`);
    element.style.setProperty('--star-color', star.seed % 4 === 0 ? '#EACB91' : star.seed % 2 === 0 ? '#BFE69A' : '#F2EFEA');
    element.style.setProperty('--star-rotation', `${star.seed * 19 % 45}deg`);
    field.append(element);
  }
}

const planes = [];
for (let row = -1; row <= 1; row++) {
  for (let column = -1; column <= 1; column++) {
    planes.push(makePlane(column, row, column === 0 && row === 0));
  }
}

function placeBoard() {
  const width = board.clientWidth;
  const height = board.clientHeight;
  const mobile = matchMedia('(max-width: 700px)').matches;
  const scale = Math.min(width / 1920, height / 1465);
  const centerWidth = mobile ? Math.min(width * .64, 280) : Math.max(300, Math.min(width * 546 / 1920, 546));
  const portraitWidth = centerWidth * 272 / 546;
  const gap = centerWidth * 20 / 546;
  const titleHeight = centerWidth * 73.5 / 546;
  const portraitHeight = portraitWidth * 234 / 272;
  const stackHeight = portraitHeight + gap + titleHeight;
  const centerY = mobile ? height / 2 : height / 2 - stackHeight / 2 + titleHeight;
  const bounds = {
    left: (width - centerWidth) / 2,
    right: (width + centerWidth) / 2,
    top: centerY - stackHeight / 2,
    bottom: centerY + stackHeight / 2
  };

  planes.forEach(plane => {
    const primary = !plane.hasAttribute('aria-hidden');
    plane.querySelectorAll('.hero-artwork').forEach(item => {
      const index = Number(item.dataset.index);
      let x;
      let y;
      let size;
      if (mobile) {
        [x, y] = mobilePositions[index];
        const sourceWidth = desktopItems[index][2];
        size = Math.max(44, Math.min(68, sourceWidth * .31));
      } else {
        const [left, top, sourceWidth] = desktopItems[index];
        size = sourceWidth * scale;
        x = (left + sourceWidth / 2) / 1920 * 100;
        y = (top + desktopItems[index][3] / 2) / 1465 * 100;
        if (index === 10) x = 26;
        if (index === 4) x = 74;
      }
      let px = width * x / 100;
      let py = height * y / 100;
      const padding = mobile ? 8 : 64;
      const intersectsCenter = px + size / 2 > bounds.left - (mobile ? 6 : 64)
        && px - size / 2 < bounds.right + (mobile ? 6 : 64)
        && py + size / 2 > bounds.top - (mobile ? 6 : 64)
        && py - size / 2 < bounds.bottom + (mobile ? 6 : 64);
      if (intersectsCenter && index !== 0) {
        if (px < width / 2) px = bounds.left - padding - size / 2;
        else px = bounds.right + padding + size / 2;
      }
      px = Math.max(size / 2 + 8, Math.min(width - size / 2 - 8, px));
      const bottomClearance = mobile ? 56 : 64;
      py = Math.max(size / 2 + 8, Math.min(height - bottomClearance - size / 2, py));
      item.style.setProperty('--size', `${size}px`);
      item.style.left = `${px}px`;
      item.style.top = `${py}px`;
    });

    const center = plane.querySelector('.hero-center');
    center.style.width = `${centerWidth}px`;
    center.style.setProperty('--portrait-width', `${portraitWidth}px`);
    center.style.setProperty('--center-gap', `${gap}px`);
    center.style.left = `${width / 2}px`;
    center.style.top = `${centerY}px`;
    placeDecorations(plane, width, height, mobile, bounds);
  });
}

function moveBoard(dx, dy) {
  const width = board.clientWidth || innerWidth;
  const height = board.clientHeight || innerHeight;
  panX = ((panX + dx + width / 2) % width + width) % width - width / 2;
  panY = ((panY + dy + height / 2) % height + height) % height - height / 2;
  board.style.setProperty('--pan-x', `${panX}px`);
  board.style.setProperty('--pan-y', `${panY}px`);
}

board.addEventListener('pointerdown', event => {
  down = true;
  dragged = false;
  startX = lastX = event.clientX;
  startY = lastY = event.clientY;
});
window.addEventListener('pointermove', event => {
  if (!down) return;
  const dx = event.clientX - lastX;
  const dy = event.clientY - lastY;
  if (Math.abs(event.clientX - startX) + Math.abs(event.clientY - startY) > 8) {
    if (!dragged) hideTip();
    dragged = true;
  }
  if (dragged) {
    moveBoard(dx, dy);
    if (performance.now() - lastDragSound > 180) {
      play('drag');
      lastDragSound = performance.now();
    }
  }
  lastX = event.clientX;
  lastY = event.clientY;
});
window.addEventListener('pointerup', () => {
  down = false;
  setTimeout(() => { dragged = false; }, 50);
});
window.addEventListener('pointercancel', () => {
  down = false;
  dragged = false;
  hideTip();
});
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.hero-item')) hideTip();
});
window.addEventListener('blur', hideTip);
window.addEventListener('resize', placeBoard);
document.querySelector('.scroll-hint').addEventListener('click', () => play('click'));

initTimeline(episodes, play);
placeBoard();
