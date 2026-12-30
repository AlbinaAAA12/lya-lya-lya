import { episodes } from './episodes.js';
import { play, toggleSound, isSoundOn } from './sound.js';

const hero = document.querySelector('#hero-art');
const heroStage = hero.closest('.hero');
const timeline = document.querySelector('#timeline');
const list = document.querySelector('#timeline-items');
const quotes = [
  'Я верю в мир, который меня окружает.',
  'Зима, ты ещё тут?',
  'Диплом сам себя не напишет.',
  'Перерыв на вкусное.',
  'Письма из будущего.',
  'Делаем преступления!',
  'Держимся, как умеем.',
  'Чашка добра на дорожку.',
  'Математично!',
  'Который час? Время приключений!',
  'Загадай желание.',
  'Письмо с добрыми словами.',
  'Москва уже совсем близко.',
  'Алгебраично!'
];
const ariaHints = [
  'девушка и вечерние мысли',
  'снеговик и зимняя прогулка',
  'ноутбук с дипломом и последними правками',
  'бургер после долгого дня',
  'паспорт и билеты в новую главу',
  'кот играет на гитаре',
  'плотина и прогулка у воды',
  'чашка кофе и короткая передышка',
  'неоновый кот на удачу',
  'билет в следующую главу',
  'торт и день рождения',
  'открытка с добрыми словами',
  'московский небоскрёб',
  'лапша и большие планы'
];
const desktopArtwork = [
  [899,1108,133,133],[-30,95,144,144],[-13,782,220,147],[1167,143,136,136],
  [1295,936,136,136],[355,458,147,147],[322,1214,180,144],[1378,508,147,147],
  [1572,1204,136,136],[435,48,147,147],[507,868,147,147],[1667,164,147,147],
  [1761,821,139,139],[767,151,147,147]
];
const desktopPositions = [[50,80],[3,12],[6,59],[64,15],[71,70],[22,36],[22,87],[76,41],[86,88],[27,10],[30,65],[91,17],[96,61],[44,16]];
const mobilePositions = [[52,81],[6,16],[8,66],[76,21],[70,72],[17,32],[17,85],[90,33],[85,87],[31,9],[29,72],[94,12],[96,65],[49,23]];
const tilt = [-9,8,-4,9,-8,10,-7,6,-4,4,-8,7,-4,8];
let panX = 0;
let panY = 0;
let startX = 0;
let startY = 0;
let lastX = 0;
let lastY = 0;
let down = false;
let didMove = false;
let dragSoundAt = 0;
let activeTipTile = null;

const heroTip = document.createElement('div');
heroTip.className = 'hero-tip';
heroTip.hidden = true;
heroTip.setAttribute('aria-hidden', 'true');
heroStage.append(heroTip);

function hideHeroTip() {
  heroTip.hidden = true;
  activeTipTile = null;
  hero.querySelectorAll('.hero-tile.is-active').forEach(tile => tile.classList.remove('is-active'));
}

function showHeroTip(tile) {
  activeTipTile = tile;
  heroTip.textContent = tile.dataset.quote;
  heroTip.hidden = false;
  heroTip.style.visibility = 'hidden';
  const stageRect = heroStage.getBoundingClientRect();
  const tileRect = tile.getBoundingClientRect();
  const tipWidth = heroTip.offsetWidth;
  const tipHeight = heroTip.offsetHeight;
  const x = Math.max(12, Math.min(stageRect.width - tipWidth - 12, tileRect.left - stageRect.left + tileRect.width / 2 - tipWidth / 2));
  let y = tileRect.bottom - stageRect.top + 8;
  if (y + tipHeight > stageRect.height - 12) y = tileRect.top - stageRect.top - tipHeight - 8;
  y = Math.max(12, Math.min(stageRect.height - tipHeight - 12, y));
  heroTip.style.left = `${x}px`;
  heroTip.style.top = `${y}px`;
  heroTip.style.visibility = 'visible';
}

function makeTile(index, plane, isPrimary) {
  const tile = document.createElement('button');
  tile.type = 'button';
  tile.className = 'hero-tile';
  tile.dataset.index = String(index);
  tile.dataset.quote = quotes[index];
  tile.style.setProperty('--tilt', `${tilt[index]}deg`);
  tile.setAttribute('aria-label', `${ariaHints[index]}. ${quotes[index]}`);
  if (!isPrimary) {
    tile.tabIndex = -1;
    tile.setAttribute('aria-hidden', 'true');
  }
  const image = document.createElement('img');
  image.src = `./assets/hero-${index}.png`;
  image.alt = '';
  image.draggable = false;
  tile.append(image);
  plane.append(tile);
  tile.addEventListener('pointerenter', event => {
    if (down && didMove) return;
    play('hover');
    showHeroTip(tile);
  });
  tile.addEventListener('pointerleave', event => {
    if (event.pointerType === 'touch') return;
    if (activeTipTile === tile) hideHeroTip();
  });
  tile.addEventListener('focus', () => showHeroTip(tile));
  tile.addEventListener('blur', () => {
    if (activeTipTile === tile) hideHeroTip();
  });
  tile.addEventListener('click', () => {
    if (!didMove) {
      const alreadyActive = activeTipTile === tile && tile.classList.contains('is-active');
      hideHeroTip();
      if (!alreadyActive) {
        tile.classList.add('is-active');
        showHeroTip(tile);
      }
      play('click');
    }
  });
}

function makePlane(offsetX, offsetY, isPrimary = false) {
  const plane = document.createElement('div');
  plane.className = 'hero-plane';
  plane.style.setProperty('--plane-x', `${offsetX * 100}%`);
  plane.style.setProperty('--plane-y', `${offsetY * 100}%`);
  if (!isPrimary) plane.setAttribute('aria-hidden', 'true');
  hero.append(plane);
  for (let i = 0; i < desktopArtwork.length; i++) makeTile(i, plane, isPrimary);
  return plane;
}

const planes = [];
for (let y = -1; y <= 1; y++) {
  for (let x = -1; x <= 1; x++) planes.push(makePlane(x, y, x === 0 && y === 0));
}

function placeArtwork() {
  const width = hero.clientWidth;
  const height = hero.clientHeight;
  const mobile = matchMedia('(max-width: 700px)').matches;
  const positions = mobile ? mobilePositions : desktopPositions;
  const scale = Math.min(width / 1920, height / 1465);
  const titleWidth = Math.min(551.75, width - (mobile ? 24 : 40));
  const titleHeight = titleWidth * (73.5 / 551.75);
  const titleBounds = {
    left: (width - titleWidth) / 2,
    right: (width + titleWidth) / 2,
    top: height * .5,
    bottom: height * .5 + titleHeight
  };
  const portrait = document.querySelector('.hero-portrait-tile');
  portrait.style.width = mobile ? `${Math.min(width * .38, 148, height * .19)}px` : `${272 * scale}px`;

  planes.forEach(plane => {
    plane.querySelectorAll('.hero-tile').forEach(tile => {
      const index = Number(tile.dataset.index);
      let [x, y] = positions[index];
      let size;
      if (mobile) {
        size = Math.max(46, Math.min(78, desktopArtwork[index][2] * .36));
        if (index === 13 && width <= 360) y = 18;
      } else {
        const [left, top, originalWidth, originalHeight] = desktopArtwork[index];
        size = originalWidth * scale;
        x = ((left + originalWidth / 2) / 1920) * 100;
        y = ((top + originalHeight / 2) / 1465) * 100;
      }
      if (!mobile) {
        let px = width * x / 100;
        let py = height * y / 100;
        const overlapsTitle = px + size / 2 > titleBounds.left - 64 && px - size / 2 < titleBounds.right + 64 && py + size / 2 > titleBounds.top - 64 && py - size / 2 < titleBounds.bottom + 64;
        if (overlapsTitle) {
          const toLeft = px < width / 2;
          const candidate = toLeft ? titleBounds.left - 64 - size / 2 : titleBounds.right + 64 + size / 2;
          if (candidate >= size / 2 + 8 && candidate <= width - size / 2 - 8) px = candidate;
          const isAbove = py < titleBounds.top;
          py = isAbove ? Math.min(py, titleBounds.top - 64 - size / 2) : Math.max(py, titleBounds.bottom + 64 + size / 2);
          py = Math.max(size / 2 + 8, Math.min(height - size / 2 - 8, py));
          x = px / width * 100;
          y = py / height * 100;
        }
      }
      let px = width * x / 100;
      let py = height * y / 100;
      px = Math.max(size / 2 + 8, Math.min(width - size / 2 - 8, px));
      py = Math.max(size / 2 + 8, Math.min(height - size / 2 - 8, py));
      x = px / width * 100;
      y = py / height * 100;
      tile.style.setProperty('--tile-size', `${size}px`);
      tile.style.setProperty('--tile-x', `${x}%`);
      tile.style.setProperty('--tile-y', `${y}%`);
    });
  });
}

function normalizePan() {
  const width = hero.clientWidth || innerWidth;
  const height = hero.clientHeight || innerHeight;
  panX = ((panX + width / 2) % width + width) % width - width / 2;
  panY = ((panY + height / 2) % height + height) % height - height / 2;
  hero.style.setProperty('--pan-x', `${panX}px`);
  hero.style.setProperty('--pan-y', `${panY}px`);
}

function lettering(file, alt = '') {
  const img = document.createElement('img');
  img.src = `./lettering/${file}.png`;
  img.alt = alt;
  img.setAttribute('aria-hidden', 'true');
  if (file.startsWith('date-')) img.className = 'lettering-date';
  else if (file.startsWith('name-')) img.className = 'lettering-name';
  else if (file.startsWith('text-')) img.className = 'lettering-text';
  return img;
}

for (const episode of episodes) {
  const row = document.createElement('article');
  row.className = 'moment';
  const card = document.createElement('div');
  card.className = 'moment-card';

  const meta = document.createElement('div');
  meta.className = 'moment-meta';
  const time = document.createElement('time');
  time.className = 'sr-only';
  time.textContent = episode.date;
  meta.append(time, lettering(`date-${episode.id}`));
  const separator = document.createElement('img');
  separator.className = 'moment-separator';
  separator.src = './assets/icons/date-separator.svg';
  separator.alt = '';
  separator.setAttribute('aria-hidden', 'true');
  meta.append(separator);

  const title = document.createElement('h3');
  title.className = 'moment-title';
  title.setAttribute('aria-label', episode.title);
  title.append(lettering(`name-${episode.id}`));
  meta.append(title);

  const art = document.createElement('img');
  art.className = 'moment-art';
  art.src = `./assets/episode-${episode.id}.png`;
  art.alt = '';
  art.loading = 'lazy';
  art.decoding = 'async';
  art.setAttribute('aria-hidden', 'true');

  const description = document.createElement('p');
  description.className = 'moment-text';
  description.setAttribute('aria-label', episode.text);
  description.append(lettering(`text-${episode.id}`));
  card.append(meta, art, description);

  const node = document.createElement('span');
  node.className = 'moment-node';
  node.setAttribute('aria-hidden', 'true');
  row.append(card, node);
  list.append(row);
}

const reveal = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      reveal.unobserve(entry.target);
    }
  }
}, { threshold: .12, rootMargin: '0px 0px -4%' });
document.querySelectorAll('.moment').forEach(moment => reveal.observe(moment));

function drawThread() {
  const width = timeline.clientWidth;
  const height = timeline.scrollHeight;
  const mobile = matchMedia('(max-width: 700px)').matches;
  const nodes = [...timeline.querySelectorAll('.moment-node')];
  const points = [{ x: mobile ? 8 : width * .5, y: 0 }];
  nodes.forEach((node, index) => {
    const row = node.closest('.moment');
    const top = row.offsetTop + node.offsetTop + node.offsetHeight / 2;
    const x = mobile ? 8 + Math.sin(index * Math.PI / 2) * 5 : width * .5;
    node.style.left = `${x}px`;
    points.push({ x, y: top });
  });
  points.push({ x: mobile ? 8 : width * .5, y: height });
  let pathData = `M ${points[0].x} ${points[0].y}`;
  for (let index = 1; index < points.length; index++) {
    const previous = points[index - 1];
    const current = points[index];
    const midY = (previous.y + current.y) / 2;
    pathData += ` C ${previous.x} ${midY}, ${current.x} ${midY}, ${current.x} ${current.y}`;
  }
  for (const path of timeline.querySelectorAll('path')) {
    path.setAttribute('d', pathData);
    path.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }
  updateProgress();
}

function updateProgress() {
  const progress = document.querySelector('.thread-progress');
  if (!progress) return;
  const length = progress.getTotalLength();
  const rect = timeline.getBoundingClientRect();
  const visible = Math.max(0, Math.min(1, (innerHeight * .72 - rect.top) / (rect.height - innerHeight * .28)));
  progress.style.strokeDasharray = `${length}`;
  progress.style.strokeDashoffset = `${length * (1 - visible)}`;
  const footerTop = document.querySelector('.site-footer').getBoundingClientRect().top;
  document.querySelector('.back-top').classList.toggle('is-shown', scrollY > innerHeight * .8 && footerTop > innerHeight - 80);
}

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let parallaxFrame = 0;
function updateParallax() {
  if (reduceMotion || parallaxFrame) return;
  parallaxFrame = requestAnimationFrame(() => {
    parallaxFrame = 0;
    for (const art of document.querySelectorAll('.moment-art')) {
      const rect = art.getBoundingClientRect();
      if (rect.bottom < -80 || rect.top > innerHeight + 80) continue;
      const centerOffset = (innerHeight / 2 - (rect.top + rect.height / 2)) / innerHeight;
      const offset = Math.max(-8, Math.min(8, centerOffset * 16));
      art.style.setProperty('--parallax-y', `${offset}px`);
    }
  });
}

hero.addEventListener('pointerdown', event => {
  startX = lastX = event.clientX;
  startY = lastY = event.clientY;
  down = true;
  didMove = false;
});
window.addEventListener('pointermove', event => {
  if (!down) return;
  const dx = event.clientX - lastX;
  const dy = event.clientY - lastY;
  if (Math.abs(event.clientX - startX) + Math.abs(event.clientY - startY) > 8) didMove = true;
  if (didMove) {
    hideHeroTip();
    panX += dx;
    panY += dy;
    normalizePan();
    if (performance.now() - dragSoundAt > 180) {
      play('drag');
      dragSoundAt = performance.now();
    }
  }
  lastX = event.clientX;
  lastY = event.clientY;
});
window.addEventListener('pointerup', () => {
  down = false;
  setTimeout(() => { didMove = false; }, 40);
});
window.addEventListener('pointercancel', () => {
  down = false;
  didMove = false;
});
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.hero-tile')) hideHeroTip();
});
window.addEventListener('blur', hideHeroTip);

const portrait = document.querySelector('.hero-portrait-tile');
portrait.addEventListener('click', () => {
  portrait.classList.toggle('is-active');
  play('click');
});

const soundButton = document.querySelector('#sound-toggle');
function syncSound() {
  const enabled = isSoundOn();
  soundButton.setAttribute('aria-pressed', String(enabled));
  soundButton.setAttribute('aria-label', enabled ? 'Выключить звуки' : 'Включить звуки');
  soundButton.querySelector('.sound-label').textContent = enabled ? 'звук вкл.' : 'звук выкл.';
  soundButton.querySelector('.sound-icon').textContent = enabled ? '♫' : '♪';
}
soundButton.addEventListener('click', () => {
  toggleSound();
  syncSound();
  play('click');
});
syncSound();
document.querySelector('.back-top').addEventListener('click', () => play('back'));
document.querySelector('.footer-back').addEventListener('click', () => play('back'));
document.querySelector('.scroll-hint').addEventListener('click', () => play('click'));

const resizeObserver = new ResizeObserver(() => {
  placeArtwork();
  drawThread();
});
resizeObserver.observe(hero);
resizeObserver.observe(timeline);
window.addEventListener('scroll', () => {
  updateProgress();
  updateParallax();
}, { passive: true });
window.addEventListener('resize', () => {
  placeArtwork();
  drawThread();
});
placeArtwork();
requestAnimationFrame(drawThread);




