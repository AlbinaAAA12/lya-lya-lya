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
  [52,81],[6,16],[15,65],[73,23],[66,72],[17,35],[17,85],
  [90,36],[85,87],[32,10],[32,74],[88,12],[86,64],[46,26]
];
const rotations = [-9,8,-4,9,-8,10,-7,6,-4,4,-8,7,-4,8];
let panX = 0;
let panY = 0;
let gridShiftX = 0;
let gridShiftY = 0;
let down = false;
let dragged = false;
let gestureCanceled = false;
let gesturePointerId = null;
let gesturePointerType = '';
let gestureTarget = null;
let gestureStartTime = 0;
let startX = 0;
let startY = 0;
let lastX = 0;
let lastY = 0;
let lastDragSound = 0;
let dragSamples = [];
let inertiaFrame = 0;
let inertiaVelocityX = 0;
let inertiaVelocityY = 0;
let inertiaLastTime = 0;
let currentTile = null;
let tipRevision = 0;
let autoFrame = 0;
let mouseInsideBoard = false;
let mouseOverWidget = false;
let heroIsVisible = true;
let mouseX = 0;
let mouseY = 0;
let autoVelocityX = 0;
let autoVelocityY = 0;
let autoLastTime = 0;
let mouseDeltaX = 0;
let mouseDeltaY = 0;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function hideTip() {
  tipRevision++;
  tip.hidden = true;
  currentTile = null;
  board.querySelectorAll('.is-active').forEach(item => item.classList.remove('is-active'));
}

async function showTip(item) {
  const quote = item.dataset.quote;
  if (!quote) return;
  currentTile = item;
  const revision = ++tipRevision;
  const quoteImage = document.createElement('img');
  quoteImage.alt = quote;
  quoteImage.decoding = 'async';
  const index = Number(item.dataset.index);
  quoteImage.src = `./lettering/quote-${index}.png`;
  tip.replaceChildren(quoteImage);
  tip.hidden = false;
  tip.style.visibility = 'hidden';
  try { await quoteImage.decode(); } catch { return; }
  if (revision !== tipRevision || currentTile !== item) return;
  const scale = matchMedia('(max-width: 700px)').matches ? Math.min(1, window.innerWidth * .043 / 22.66) : 1;
  quoteImage.style.width = `${quoteImage.naturalWidth / 4 * scale}px`;
  quoteImage.style.height = 'auto';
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
    if (down) return;
    stopAutoPan();
    mouseOverWidget = true;
    play('hover');
    showTip(item);
  });
  item.addEventListener('pointerleave', event => {
    if (event.pointerType === 'touch') return;
    if (currentTile === item) hideTip();
    mouseOverWidget = false;
    startAutoPan();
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

function makeArt(index, container, primary, centerArtwork = false) {
  const item = document.createElement('button');
  item.type = 'button';
  item.className = 'hero-item hero-artwork';
  if (centerArtwork) item.classList.add('hero-center-art');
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
  return item;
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

function positiveMod(value, modulus) {
  return ((value % modulus) + modulus) % modulus;
}

function populatePlane(plane) {
  const { element, contentX, contentY } = plane;
  const accessible = contentX === 0 && contentY === 0;
  const hasPortrait = positiveMod(contentX, 3) === 0 && positiveMod(contentY, 3) === 0;
  element.replaceChildren();
  if (accessible) element.removeAttribute('aria-hidden');
  else element.setAttribute('aria-hidden', 'true');
  const stars = document.createElement('div');
  stars.className = 'star-field';
  stars.setAttribute('aria-hidden', 'true');
  element.append(stars);
  for (let index = 0; index < 14; index++) makeArt(index, element, accessible);
  if (hasPortrait) {
    makeCenter(element, accessible);
    return;
  }
  const seed = positiveMod(contentX * 37 + contentY * 19, 14);
  const count = positiveMod(contentX + contentY, 2) === 0 ? 2 : 1;
  const indices = [seed, positiveMod(seed + 5 + Math.abs(contentX * contentY), 14)];
  for (let index = 0; index < count; index++) {
    const item = makeArt(indices[index], element, accessible, true);
    item.style.setProperty('--tilt', `${index === 0 ? -5 : 6}deg`);
    item.dataset.centerSlot = String(index);
  }
}

function makePlane(gridX, gridY) {
  const plane = document.createElement('div');
  plane.className = 'hero-plane';
  board.append(plane);
  const result = { element: plane, gridX, gridY, contentX: gridX - gridShiftX, contentY: gridY - gridShiftY };
  populatePlane(result);
  return result;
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

function resolveArtworkSpacing(plane, width, height, mobile) {
  const items = [...plane.querySelectorAll('.hero-artwork:not(.hero-center-art)')];
  const gapX = width * .045;
  const gapY = height * .045;
  for (let pass = 0; pass < 3; pass++) {
    for (let first = 0; first < items.length; first++) {
      for (let second = first + 1; second < items.length; second++) {
        const a = items[first];
        const b = items[second];
        const sizeA = Number.parseFloat(a.style.getPropertyValue('--size'));
        const sizeB = Number.parseFloat(b.style.getPropertyValue('--size'));
        const ax = Number.parseFloat(a.style.left);
        const ay = Number.parseFloat(a.style.top);
        const bx = Number.parseFloat(b.style.left);
        const by = Number.parseFloat(b.style.top);
        const requiredX = (sizeA + sizeB) / 2 + gapX;
        const requiredY = (sizeA + sizeB) / 2 + gapY;
        const deltaX = bx - ax;
        const deltaY = by - ay;
        if (Math.abs(deltaX) >= requiredX || Math.abs(deltaY) >= requiredY) continue;
        const moveX = requiredX - Math.abs(deltaX);
        const moveY = requiredY - Math.abs(deltaY);
        if (moveX < moveY) {
          const direction = deltaX < 0 ? -1 : 1;
          const next = Math.max(sizeB / 2 + 8, Math.min(width - sizeB / 2 - 8, bx + direction * moveX));
          b.style.left = `${next}px`;
        } else {
          const direction = deltaY < 0 ? -1 : 1;
          const bottom = mobile ? 56 : 64;
          const next = Math.max(sizeB / 2 + 8, Math.min(height - bottom - sizeB / 2, by + direction * moveY));
          b.style.top = `${next}px`;
        }
      }
    }
  }
}

const planes = [];
for (let row = -1; row <= 1; row++) {
  for (let column = -1; column <= 1; column++) {
    planes.push(makePlane(column, row));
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
  const centerY = mobile ? height * .465 : height / 2 - stackHeight / 2 + titleHeight;
  const bounds = {
    left: (width - centerWidth) / 2,
    right: (width + centerWidth) / 2,
    top: centerY - stackHeight / 2,
    bottom: centerY + stackHeight / 2
  };
  const compactLandscape = !mobile && (height < 600 || bounds.top < 150);

  planes.forEach(planeData => {
    const plane = planeData.element;
    const primary = planeData.contentX === 0 && planeData.contentY === 0;
    plane.querySelectorAll('.hero-artwork:not(.hero-center-art)').forEach(item => {
      const index = Number(item.dataset.index);
      let x;
      let y;
      let size;
      if (mobile) {
        [x, y] = mobilePositions[index];
        const sourceWidth = desktopItems[index][2];
        size = Math.max(44, Math.min(68, sourceWidth * .31));
        if (width <= 360 && index === 2) { x = 15; y = 66; size = 38; }
        if (width <= 360 && index === 10) { x = 32; y = 74; size = 44; }
        if (width > 360 && height < 680 && index === 2) { x = 15; y = 67; }
        if (width <= 360 && index === 12) { x = 86; y = 66; }
        if (width > 360 && height < 680 && index === 12) { x = 86; y = 67; }
      } else {
        const [left, top, sourceWidth] = desktopItems[index];
        size = sourceWidth * scale;
        x = (left + sourceWidth / 2) / 1920 * 100;
        y = (top + desktopItems[index][3] / 2) / 1465 * 100;
        if (index === 2) x = 10.5;
        if (index === 12) x = 89;
        if (index === 9) x = 25;
        if (index === 13) x = 46;
        if (index === 10) x = 26;
        if (index === 4) x = 74;
        if (compactLandscape && index === 3) x = 64;
      }
      let px = width * x / 100;
      let py = height * y / 100;
      const shortTopTile = compactLandscape && [3, 9, 13].includes(index);
      if (shortTopTile) {
        const fixedX = index === 3 ? 64 : index === 9 ? 25 : 46;
        px = width * fixedX / 100;
        py = Math.min(py, bounds.top - 16 - size / 2);
      }
      const padding = mobile ? 8 : 64;
      const intersectsCenter = px + size / 2 > bounds.left - (mobile ? 6 : 64)
        && px - size / 2 < bounds.right + (mobile ? 6 : 64)
        && py + size / 2 > bounds.top - (mobile ? 6 : 64)
        && py - size / 2 < bounds.bottom + (mobile ? 6 : 64);
      if (intersectsCenter && index !== 0 && !shortTopTile) {
        const candidates = [
          { x: bounds.left - padding - size / 2, y: py, distance: Math.abs(px - (bounds.left - padding - size / 2)) },
          { x: bounds.right + padding + size / 2, y: py, distance: Math.abs(px - (bounds.right + padding + size / 2)) },
          { x: px, y: bounds.top - padding - size / 2, distance: Math.abs(py - (bounds.top - padding - size / 2)) },
          { x: px, y: bounds.bottom + padding + size / 2, distance: Math.abs(py - (bounds.bottom + padding + size / 2)) }
        ].filter(candidate => candidate.x >= size / 2 + 8 && candidate.x <= width - size / 2 - 8
          && candidate.y >= size / 2 + 8 && candidate.y <= height - (mobile ? 56 : 64) - size / 2);
        candidates.sort((a, b) => a.distance - b.distance);
        if (candidates.length) { px = candidates[0].x; py = candidates[0].y; }
      }
      px = Math.max(size / 2 + 8, Math.min(width - size / 2 - 8, px));
      const bottomClearance = mobile ? 56 : 64;
      py = Math.max(size / 2 + 8, Math.min(height - bottomClearance - size / 2, py));
      item.style.setProperty('--size', `${size}px`);
      item.style.left = `${px}px`;
      item.style.top = `${py}px`;
    });
    resolveArtworkSpacing(plane, width, height, mobile);

    const center = plane.querySelector('.hero-center');
    if (center) {
      center.style.width = `${centerWidth}px`;
      center.style.setProperty('--portrait-width', `${portraitWidth}px`);
      center.style.setProperty('--center-gap', `${gap}px`);
      center.style.left = `${width / 2}px`;
      center.style.top = `${centerY}px`;
    }
    const centerArts = [...plane.querySelectorAll('.hero-center-art')];
    const centerArtSize = mobile ? 44 : Math.max(54, Math.min(84, 132 * scale));
    const centerArtSpread = mobile ? 38 : Math.max(58, centerArtSize * .95);
    centerArts.forEach(item => {
      const slot = Number(item.dataset.centerSlot);
      const offset = centerArts.length === 1 ? 0 : (slot === 0 ? -centerArtSpread : centerArtSpread);
      item.style.setProperty('--size', `${centerArtSize}px`);
      item.style.left = `${width / 2 + offset}px`;
      item.style.top = `${height / 2}px`;
    });
    placeDecorations(plane, width, height, mobile, bounds);
  });
  syncPlaneTransforms();
}

function syncPlaneTransforms() {
  const width = board.clientWidth || innerWidth;
  const height = board.clientHeight || innerHeight;
  for (const plane of planes) {
    plane.element.style.transform = `translate3d(${plane.gridX * width + panX}px, ${plane.gridY * height + panY}px, 0)`;
  }
}

function recycleColumn(direction) {
  const width = board.clientWidth || innerWidth;
  panX += direction > 0 ? -width : width;
  gridShiftX += direction;
  for (const plane of planes) plane.gridX += direction;
  const gridValues = planes.map(plane => plane.gridX);
  const minimum = Math.min(...gridValues);
  const maximum = Math.max(...gridValues);
  const edge = direction > 0 ? maximum : minimum;
  const destination = direction > 0 ? minimum - 1 : maximum + 1;
  const rows = [...new Set(planes.map(plane => plane.gridY))];
  for (const row of rows) {
    const plane = planes.find(item => item.gridY === row && item.gridX === edge);
    plane.gridX = destination;
    plane.contentX = destination - gridShiftX;
    populatePlane(plane);
  }
}

function recycleRow(direction) {
  const height = board.clientHeight || innerHeight;
  panY += direction > 0 ? -height : height;
  gridShiftY += direction;
  for (const plane of planes) plane.gridY += direction;
  const gridValues = planes.map(plane => plane.gridY);
  const minimum = Math.min(...gridValues);
  const maximum = Math.max(...gridValues);
  const edge = direction > 0 ? maximum : minimum;
  const destination = direction > 0 ? minimum - 1 : maximum + 1;
  const columns = [...new Set(planes.map(plane => plane.gridX))];
  for (const column of columns) {
    const plane = planes.find(item => item.gridX === column && item.gridY === edge);
    plane.gridY = destination;
    plane.contentY = destination - gridShiftY;
    populatePlane(plane);
  }
}

function moveBoard(dx, dy) {
  const width = board.clientWidth || innerWidth;
  const height = board.clientHeight || innerHeight;
  panX += dx;
  panY += dy;
  let recycled = false;
  while (panX > width / 2) { recycleColumn(1); recycled = true; }
  while (panX < -width / 2) { recycleColumn(-1); recycled = true; }
  while (panY > height / 2) { recycleRow(1); recycled = true; }
  while (panY < -height / 2) { recycleRow(-1); recycled = true; }
  if (recycled) placeBoard();
  else syncPlaneTransforms();
}

function isOverAnyWidget(event) {
  if (event.target.closest('.hero-artwork')) return true;
  return [...board.querySelectorAll('.hero-center')].some(center => {
    const rect = center.getBoundingClientRect();
    return event.clientX >= rect.left && event.clientX <= rect.right
      && event.clientY >= rect.top && event.clientY <= rect.bottom;
  });
}

function stopAutoPan() {
  if (autoFrame) cancelAnimationFrame(autoFrame);
  autoFrame = 0;
  autoVelocityX = 0;
  autoVelocityY = 0;
  autoLastTime = 0;
  mouseDeltaX = 0;
  mouseDeltaY = 0;
}

function stopInertia() {
  if (inertiaFrame) cancelAnimationFrame(inertiaFrame);
  inertiaFrame = 0;
  inertiaVelocityX = 0;
  inertiaVelocityY = 0;
  inertiaLastTime = 0;
}

function inertiaTick(timestamp) {
  inertiaFrame = 0;
  if (reduceMotion || !heroIsVisible) {
    stopInertia();
    return;
  }
  const deltaTime = inertiaLastTime ? Math.min(.05, (timestamp - inertiaLastTime) / 1000) : 1 / 60;
  inertiaLastTime = timestamp;
  moveBoard(inertiaVelocityX * deltaTime, inertiaVelocityY * deltaTime);
  const friction = Math.exp(-deltaTime / .2);
  inertiaVelocityX *= friction;
  inertiaVelocityY *= friction;
  if (Math.hypot(inertiaVelocityX, inertiaVelocityY) > 24) {
    inertiaFrame = requestAnimationFrame(inertiaTick);
  } else {
    stopInertia();
  }
}

function startInertia(velocityX, velocityY) {
  if (reduceMotion || !heroIsVisible) return;
  const speed = Math.hypot(velocityX, velocityY);
  if (speed > 1400) {
    velocityX *= 1400 / speed;
    velocityY *= 1400 / speed;
  }
  if (Math.hypot(velocityX, velocityY) < 80) return;
  inertiaVelocityX = velocityX;
  inertiaVelocityY = velocityY;
  inertiaLastTime = 0;
  inertiaFrame = requestAnimationFrame(inertiaTick);
}

function cancelGesture(suppressClick = true) {
  if (!down) return;
  down = false;
  gestureCanceled = true;
  dragged = suppressClick;
  hideTip();
  try {
    if (gestureTarget?.hasPointerCapture?.(gesturePointerId)) gestureTarget.releasePointerCapture(gesturePointerId);
  } catch {}
}

function syncBoardTouchAction() {
  const topHasLeftScreen = stage.getBoundingClientRect().top < -1;
  board.style.touchAction = topHasLeftScreen ? 'pan-y pinch-zoom' : 'pinch-zoom';
}

function recentDragVelocity() {
  const now = performance.now();
  const samples = dragSamples.filter(sample => now - sample.time <= 120);
  if (samples.length < 2) return { x: 0, y: 0 };
  const first = samples[0];
  const last = samples[samples.length - 1];
  if (now - last.time > 90) return { x: 0, y: 0 };
  const delta = Math.max(1, last.time - first.time);
  return { x: (last.x - first.x) * 1000 / delta, y: (last.y - first.y) * 1000 / delta };
}

function autoPanFrame(timestamp) {
  autoFrame = 0;
  if (reduceMotion || !mouseInsideBoard || mouseOverWidget || !heroIsVisible || down) return;
  const deltaTime = autoLastTime ? Math.min(.05, (timestamp - autoLastTime) / 1000) : 1 / 60;
  autoLastTime = timestamp;
  const rect = board.getBoundingClientRect();
  const nx = (mouseX - rect.left) / rect.width;
  const ny = (mouseY - rect.top) / rect.height;
  let targetX = (.5 - nx) * 240;
  let targetY = (.5 - ny) * 200;
  if (nx < .08) targetX += 100;
  else if (nx > .92) targetX -= 100;
  if (ny < .08) targetY += 80;
  else if (ny > .92) targetY -= 80;
  targetX = Math.max(-230, Math.min(230, targetX - mouseDeltaX * .12 / deltaTime));
  targetY = Math.max(-220, Math.min(220, targetY - mouseDeltaY * .12 / deltaTime));
  mouseDeltaX = 0;
  mouseDeltaY = 0;
  const easing = 1 - Math.exp(-deltaTime / .18);
  autoVelocityX += (targetX - autoVelocityX) * easing;
  autoVelocityY += (targetY - autoVelocityY) * easing;
  if (Math.abs(autoVelocityX) + Math.abs(autoVelocityY) > .15) moveBoard(autoVelocityX * deltaTime, autoVelocityY * deltaTime);
  if (Math.abs(autoVelocityX) + Math.abs(autoVelocityY) > 1 || Math.abs(targetX) + Math.abs(targetY) > 2) {
    autoFrame = requestAnimationFrame(autoPanFrame);
  } else {
    autoLastTime = 0;
  }
}

function startAutoPan() {
  if (reduceMotion || !mouseInsideBoard || mouseOverWidget || !heroIsVisible || autoFrame) return;
  autoFrame = requestAnimationFrame(autoPanFrame);
}

board.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || down) return;
  mouseInsideBoard = true;
  mouseX = event.clientX;
  mouseY = event.clientY;
  mouseDeltaX += event.movementX || 0;
  mouseDeltaY += event.movementY || 0;
  mouseOverWidget = isOverAnyWidget(event);
  if (mouseOverWidget) stopAutoPan();
  else startAutoPan();
});
board.addEventListener('pointerleave', event => {
  if (event.pointerType === 'touch') return;
  mouseInsideBoard = false;
  mouseOverWidget = false;
  stopAutoPan();
  stopInertia();
  if (down) cancelGesture(true);
});

const visibilityObserver = new IntersectionObserver(entries => {
  heroIsVisible = entries.some(entry => entry.isIntersecting);
  if (!heroIsVisible) {
    stopAutoPan();
    stopInertia();
  }
  else if (mouseInsideBoard && !mouseOverWidget) startAutoPan();
}, { threshold: .05 });
visibilityObserver.observe(stage);

board.addEventListener('pointerdown', event => {
  stopInertia();
  down = true;
  dragged = false;
  gestureCanceled = false;
  gesturePointerId = event.pointerId;
  gesturePointerType = event.pointerType;
  gestureTarget = event.target.closest('.hero-item') || board;
  gestureStartTime = performance.now();
  stopAutoPan();
  startX = lastX = event.clientX;
  startY = lastY = event.clientY;
  dragSamples = [{ x: event.clientX, y: event.clientY, time: gestureStartTime }];
});
window.addEventListener('pointermove', event => {
  if (!down || event.pointerId !== gesturePointerId) return;
  const dx = event.clientX - lastX;
  const dy = event.clientY - lastY;
  const totalX = event.clientX - startX;
  const totalY = event.clientY - startY;
  const distanceX = Math.abs(totalX);
  const distanceY = Math.abs(totalY);
  const pointerIsTouch = gesturePointerType === 'touch';
  const pagePanActive = pointerIsTouch && board.style.touchAction.includes('pan-y');
  const dragThreshold = pointerIsTouch ? 6 : 4;
  const thresholdReached = Math.hypot(totalX, totalY) >= dragThreshold
    && (!pagePanActive || distanceX > distanceY * 1.15);
  if (pagePanActive && !dragged && Math.hypot(totalX, totalY) >= dragThreshold && !thresholdReached) {
    cancelGesture(true);
    return;
  }
  if (!dragged && thresholdReached) {
    if (!dragged) hideTip();
    dragged = true;
    try { gestureTarget.setPointerCapture(event.pointerId); } catch {}
    moveBoard(totalX, totalY);
    dragSamples = [{ x: event.clientX, y: event.clientY, time: performance.now() }];
  } else if (dragged) {
    const rect = board.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
      cancelGesture(true);
      stopInertia();
      return;
    }
    moveBoard(dx, dy);
    const now = performance.now();
    dragSamples.push({ x: event.clientX, y: event.clientY, time: now });
    dragSamples = dragSamples.filter(sample => now - sample.time <= 140);
    if (now - lastDragSound > 180) {
      play('drag');
      lastDragSound = now;
    }
  }
  lastX = event.clientX;
  lastY = event.clientY;
});
window.addEventListener('pointerup', event => {
  if (event.pointerId !== gesturePointerId) return;
  const endedInBoard = event.clientX >= board.getBoundingClientRect().left
    && event.clientX <= board.getBoundingClientRect().right
    && event.clientY >= board.getBoundingClientRect().top
    && event.clientY <= board.getBoundingClientRect().bottom;
  const shouldInertial = down && dragged && !gestureCanceled && endedInBoard;
  const velocity = shouldInertial ? recentDragVelocity() : { x: 0, y: 0 };
  try {
    if (gestureTarget?.hasPointerCapture?.(gesturePointerId)) gestureTarget.releasePointerCapture(gesturePointerId);
  } catch {}
  down = false;
  if (shouldInertial) startInertia(velocity.x, velocity.y);
  if (gestureCanceled || dragged) setTimeout(() => { dragged = false; gestureCanceled = false; }, 60);
  gesturePointerId = null;
  gestureTarget = null;
});
window.addEventListener('pointercancel', () => {
  stopInertia();
  down = false;
  dragged = true;
  gestureCanceled = true;
  hideTip();
  gesturePointerId = null;
  gestureTarget = null;
  setTimeout(() => { dragged = false; gestureCanceled = false; }, 60);
});
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.hero-item')) hideTip();
});
board.addEventListener('wheel', event => {
  if (event.ctrlKey || window.scrollY > 1 || stage.getBoundingClientRect().top < -1) return;
  const shifted = event.shiftKey;
  const deltaX = shifted ? (event.deltaX || event.deltaY) : event.deltaX;
  const deltaY = shifted ? 0 : event.deltaY;
  if (Math.abs(deltaX) < .1 && Math.abs(deltaY) < .1) return;
  event.preventDefault();
  stopAutoPan();
  stopInertia();
  moveBoard(-deltaX, -deltaY);
}, { passive: false });
window.addEventListener('scroll', () => {
  syncBoardTouchAction();
  stopInertia();
  if (down && gesturePointerType === 'touch' && !dragged) cancelGesture(true);
}, { passive: true });
window.addEventListener('blur', hideTip);
window.addEventListener('resize', () => {
  placeBoard();
  syncBoardTouchAction();
});
document.querySelector('.scroll-hint').addEventListener('click', () => play('click'));

initTimeline(episodes, play);
placeBoard();
syncBoardTouchAction();
