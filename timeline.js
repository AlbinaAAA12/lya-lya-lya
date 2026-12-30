export function initTimeline(episodes, play = () => {}) {
  const section = document.querySelector('.journey#moments');
  if (!section) return;

  const body = document.createElement('div');
  body.className = 'timeline-body';
  const thread = document.createElement('div');
  thread.className = 'timeline-thread';
  thread.setAttribute('aria-hidden', 'true');
  const threadColor = document.createElement('div');
  threadColor.className = 'timeline-thread__color';
  thread.append(threadColor);

  const list = document.createElement('div');
  list.className = 'timeline-items';
  list.setAttribute('aria-label', 'Эпизоды 2026 года');

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function makeReveal(path, alt, className = '') {
    const reveal = document.createElement('span');
    reveal.className = `timeline-reveal ${className}`.trim();
    const muted = document.createElement('img');
    muted.className = 'timeline-reveal__muted';
    muted.src = path;
    muted.alt = '';
    muted.setAttribute('aria-hidden', 'true');
    muted.draggable = false;
    const color = document.createElement('img');
    color.className = 'timeline-reveal__color';
    color.src = path;
    color.alt = alt;
    color.draggable = false;
    if (className.includes('timeline-date-reveal') || className.includes('timeline-name-reveal')) {
      const targetHeight = className.includes('timeline-date-reveal') ? 27.65 : 19.5;
      const setLetteringSize = () => {
        if (!color.naturalWidth || !color.naturalHeight) return;
        const height = Math.min(targetHeight, color.naturalHeight / 4);
        reveal.style.width = `${color.naturalWidth * height / color.naturalHeight}px`;
        reveal.style.height = `${height}px`;
      };
      color.addEventListener('load', setLetteringSize, { once: true });
      muted.addEventListener('load', setLetteringSize, { once: true });
      if (color.complete) setLetteringSize();
    }
    reveal.append(muted, color);
    return reveal;
  }

  for (const [index, episode] of episodes.entries()) {
    const row = document.createElement('article');
    row.className = `timeline-item${index % 2 === 1 ? ' timeline-item--right' : ''}`;

    const card = document.createElement('div');
    card.className = 'timeline-card';

    const meta = document.createElement('header');
    meta.className = 'timeline-meta';

    const date = document.createElement('time');
    date.className = 'timeline-date';
    const parsedDate = episode.date.match(/^(\d{1,2}) (\S+) (\d{4})$/);
    const monthNumber = parsedDate && ({
      января: '01', февраля: '02', марта: '03', апреля: '04', мая: '05', июня: '06',
      июля: '07', августа: '08', сентября: '09', октября: '10', ноября: '11', декабря: '12'
    })[parsedDate[2]];
    date.dateTime = parsedDate && monthNumber
      ? `${parsedDate[3]}-${monthNumber}-${parsedDate[1].padStart(2, '0')}`
      : '2026';
    const readableDate = document.createElement('span');
    readableDate.className = 'timeline-sr-only';
    readableDate.textContent = episode.date;
    date.append(readableDate, makeReveal(`./lettering/date-${episode.id}.png`, '', 'timeline-date-reveal'));

    const dot = document.createElement('span');
    dot.className = 'timeline-dot';
    dot.setAttribute('aria-hidden', 'true');

    const title = document.createElement('h2');
    title.className = 'timeline-title';
    const readableTitle = document.createElement('span');
    readableTitle.className = 'timeline-sr-only';
    readableTitle.textContent = episode.title;
    title.append(readableTitle, makeReveal(`./lettering/name-${episode.id}.png`, '', 'timeline-name-reveal'));
    meta.append(date, dot, title);

    const media = document.createElement('div');
    media.className = 'timeline-media';
    const artwork = makeReveal(`./assets/episode-${episode.id}.png`, `Иллюстрация к эпизоду «${episode.title}»`, 'timeline-art-reveal');
    artwork.querySelectorAll('img').forEach(image => {
      image.loading = 'lazy';
      image.decoding = 'async';
    });
    media.append(artwork);

    const description = document.createElement('p');
    description.className = 'timeline-copy';
    const readableDescription = document.createElement('span');
    readableDescription.className = 'timeline-sr-only';
    readableDescription.textContent = episode.text;
    description.append(readableDescription, makeReveal(`./lettering/text-${episode.id}.png`, ''));

    card.append(meta, media, description);
    row.append(card);
    list.append(row);
  }

  const footer = document.createElement('footer');
  footer.className = 'timeline-footer';
  const ending = document.createElement('div');
  ending.className = 'timeline-footer__ending';
  const wordmark = document.createElement('img');
  wordmark.className = 'timeline-footer__wordmark';
  wordmark.src = './lettering/footer.png';
  wordmark.alt = 'Время приключений и 2027…';
  const number = document.createElement('img');
  number.className = 'timeline-footer__number';
  number.src = './lettering/number.png';
  number.alt = '67';
  ending.append(wordmark, number);

  const top = document.createElement('a');
  top.className = 'timeline-footer__top';
  top.href = '#top';
  top.setAttribute('aria-label', 'Наверх');
  const arrow = document.createElement('img');
  arrow.src = './assets/icons/hero-scroll.svg';
  arrow.alt = '';
  top.append(arrow);
  top.addEventListener('click', () => play('back'));
  footer.append(ending, top);

  body.append(thread, list);
  section.replaceChildren(body, footer);

  const clamp = value => Math.max(0, Math.min(1, value));
  const edgeOffsets = [-0.007, 0.004, -0.003, 0.008, -0.006, 0.002];
  function setPaintProgress(reveal, progress) {
    const eased = 1 - (1 - progress) ** 1.15;
    reveal.style.setProperty('--mask-position', `${100 * (1 - eased)}% 0`);
    reveal.style.setProperty('--muted-opacity', `${0.26 * (1 - progress)}`);
  }

  let frame = 0;
  function updateScrollPaint() {
    frame = 0;
    const viewportHeight = window.innerHeight || 800;
    const bodyRect = body.getBoundingClientRect();
    const bodyDocumentTop = window.scrollY + bodyRect.top;
    const paintLineDocumentY = window.scrollY + viewportHeight * 0.53;
    const atBottom = window.scrollY + viewportHeight >= document.documentElement.scrollHeight - 3;
    const threadProgress = atBottom ? 1 : clamp((paintLineDocumentY - bodyDocumentTop) / Math.max(1, bodyRect.height));
    body.style.setProperty('--thread-progress', `${threadProgress * 100}%`);

    for (const row of list.children) {
      const rect = row.getBoundingClientRect();
      if (rect.bottom < -viewportHeight * 0.4 || rect.top > viewportHeight * 1.5) continue;
      const stages = [0, 0.14, 0.27];
      row.querySelectorAll('.timeline-reveal').forEach((reveal, revealIndex) => {
        const stage = stages[Math.min(revealIndex, stages.length - 1)];
        const revealTop = reveal.getBoundingClientRect().top;
        const revealProgress = atBottom || reducedMotion
          ? 1
          : clamp((viewportHeight * 0.88 - revealTop) / (viewportHeight * 0.36));
        setPaintProgress(reveal, atBottom || reducedMotion ? 1 : clamp((revealProgress - stage) / (1 - stage)));
      });
    }
  }

  function requestScrollPaint() {
    if (frame) return;
    frame = requestAnimationFrame(updateScrollPaint);
  }

  if (reducedMotion) {
    for (const reveal of section.querySelectorAll('.timeline-reveal')) setPaintProgress(reveal, 1);
    for (const card of section.querySelectorAll('.timeline-card')) card.classList.add('is-visible');
  } else {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    section.querySelectorAll('.timeline-card').forEach(card => observer.observe(card));
  }

  window.addEventListener('scroll', requestScrollPaint, { passive: true });
  window.addEventListener('resize', requestScrollPaint, { passive: true });
  requestScrollPaint();
}
