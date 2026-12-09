/* ==========================================================================
   GYMBOXX RELOADED — showcase layer
   --------------------------------------------------------------------------
   Renders the trainer carousel and the About-page testimonial slots from
   `showcase-data.js`. No dependencies. Motion is class-driven so CSS can
   disable it for `prefers-reduced-motion`; the content still switches.
   ========================================================================== */

(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pad = value => String(value).padStart(2, '0');

  /* --------------------------------------------------------------- trainers */

  const initTrainers = (stage, trainers) => {
    const scope = stage.parentElement || document;
    const stack = $('[data-tr-stack]', stage);
    const thumbs = $('[data-tr-thumbs]', scope);
    const details = $('[data-tr-details]', stage);
    if (!stack || !details) return;

    const nameEl = $('[data-tr-name]', stage);
    const roleEl = $('[data-tr-role]', stage);
    const quoteEl = $('[data-tr-quote]', stage);
    const bioEl = $('[data-tr-bio]', stage);
    const focusEl = $('[data-tr-focus]', stage);
    const factsEl = $('[data-tr-facts]', stage);
    const ghostEl = $('[data-tr-ghost]', stage);
    const kickerEl = $('[data-tr-kicker]', stage);
    const currentEl = $('[data-tr-current]', stage);
    const totalEl = $('[data-tr-total]', stage);
    const progressEl = $('[data-tr-progress]', scope);
    const liveEl = $('[data-tr-live]', scope);
    const prevBtn = $('[data-tr-prev]', stage);
    const nextBtn = $('[data-tr-next]', stage);

    if (totalEl) totalEl.textContent = pad(trainers.length);

    let current = 0;
    let swapTimer = 0;
    let clearTimer = 0;

    trainers.forEach((trainer, i) => {
      const plate = document.createElement('figure');
      plate.className = 'tr-plate' + (i === 0 ? ' is-active' : '');
      plate.dataset.slide = String(i);
      plate.innerHTML = `
        <img src="${trainer.image}" alt="${trainer.alt}" width="1200" height="1800"
          loading="${i === 0 ? 'eager' : 'lazy'}" decoding="async">
        <span class="tr-plate__wash" aria-hidden="true"></span>
        <span class="tr-plate__rule" aria-hidden="true"></span>`;
      stack.appendChild(plate);

      if (thumbs) {
        const thumb = document.createElement('button');
        thumb.className = 'tr-thumb';
        thumb.type = 'button';
        thumb.dataset.trThumb = String(i);
        thumb.setAttribute('aria-label', `Show ${trainer.name}`);
        thumb.setAttribute('aria-current', i === 0 ? 'true' : 'false');
        thumb.innerHTML = `<img src="${trainer.image}" alt="" loading="lazy" decoding="async"><span>${trainer.index}</span>`;
        thumb.addEventListener('click', () => goTo(i, i > current ? 1 : -1));
        thumbs.appendChild(thumb);
      }
    });

    const fill = index => {
      const trainer = trainers[index];
      if (!trainer) return;
      if (nameEl) nameEl.textContent = trainer.name;
      if (roleEl) roleEl.textContent = trainer.role;
      if (quoteEl) quoteEl.textContent = trainer.quote;
      if (bioEl) bioEl.textContent = trainer.bio;
      if (focusEl) {
        focusEl.replaceChildren(...trainer.focus.map(item => {
          const li = document.createElement('li');
          li.textContent = item;
          return li;
        }));
      }
      if (factsEl) {
        factsEl.replaceChildren(...trainer.facts.map(([label, value]) => {
          const row = document.createElement('div');
          const dt = document.createElement('dt');
          const dd = document.createElement('dd');
          dt.textContent = label;
          dd.textContent = value;
          row.append(dt, dd);
          return row;
        }));
      }
      if (ghostEl) ghostEl.textContent = trainer.index;
      if (kickerEl) kickerEl.textContent = `Trainer ${trainer.index} / ${pad(trainers.length)}`;
      if (currentEl) currentEl.textContent = trainer.index;
      if (progressEl) progressEl.style.width = `${((index + 1) / trainers.length) * 100}%`;
      if (liveEl) {
        liveEl.textContent = `Trainer ${index + 1} of ${trainers.length}: ${trainer.name}. ${trainer.role}.`;
      }
      if (thumbs) {
        $$('.tr-thumb', thumbs).forEach((thumb, i) => {
          thumb.setAttribute('aria-current', i === index ? 'true' : 'false');
        });
      }
    };

    const goTo = (index, direction = index > current ? 1 : -1) => {
      const nextIndex = (index + trainers.length) % trainers.length;
      if (nextIndex === current) return;

      const outgoing = $(`.tr-plate[data-slide="${current}"]`, stack);
      const incoming = $(`.tr-plate[data-slide="${nextIndex}"]`, stack);
      stage.dataset.dir = direction < 0 ? 'prev' : 'next';

      // Rapid clicks must not leave older plates stuck mid-transition.
      $$('.tr-plate.is-leaving', stack).forEach(plate => plate.classList.remove('is-leaving'));

      if (outgoing) {
        outgoing.classList.remove('is-active');
        outgoing.classList.add('is-leaving');
      }
      if (incoming) {
        incoming.classList.add('is-active');
      }

      window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => {
        if (outgoing) outgoing.classList.remove('is-leaving');
      }, reduceMotion.matches ? 0 : 960);

      current = nextIndex;
      window.clearTimeout(swapTimer);
      details.classList.add('is-swapping');
      swapTimer = window.setTimeout(() => {
        fill(current);
        details.classList.remove('is-swapping');
      }, reduceMotion.matches ? 0 : 180);

      // Move focus with the arrows only when the user asked with a key.
      // (Clicking arrows leaves focus on the button, which is correct.)
    };

    const step = direction => goTo(current + direction, direction);
    prevBtn?.addEventListener('click', () => step(-1));
    nextBtn?.addEventListener('click', () => step(1));

    stage.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        step(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        step(1);
      } else if (event.key === 'Home') {
        event.preventDefault();
        goTo(0, -1);
      } else if (event.key === 'End') {
        event.preventDefault();
        goTo(trainers.length - 1, 1);
      }
    });

    // Touch swipe on the portrait — vertical scrolling is untouched.
    let startX = 0;
    let startY = 0;
    stack.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse') return;
      startX = event.clientX;
      startY = event.clientY;
    }, { passive: true });
    stack.addEventListener('pointerup', event => {
      if (!startX) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      startX = 0;
      startY = 0;
      if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        step(dx < 0 ? 1 : -1);
      }
    }, { passive: true });

    fill(0);
    stage.classList.add('is-ready');
  };

  const trainerStage = $('[data-trainers]');
  if (trainerStage && Array.isArray(window.GYMBOXX_TRAINERS) && window.GYMBOXX_TRAINERS.length) {
    initTrainers(trainerStage, window.GYMBOXX_TRAINERS);
  }

  /* ----------------------------------------------------------- testimonials */

  const voiceGrid = $('[data-testimonials]');
  const voiceData = window.GYMBOXX_TESTIMONIALS;

  if (voiceGrid && Array.isArray(voiceData)) {
    voiceData.forEach(item => {
      const card = document.createElement('article');
      card.className = `tcard tone-${item.tone || 'cobalt'}`;
      card.dataset.preview = '';
      card.innerHTML = `
        <div class="tcard__media">
          <img src="${item.thumb}" alt="${item.alt}" width="900" height="1600" loading="lazy" decoding="async">
          <video class="tcard__video" data-preview-video muted loop playsinline preload="none"
            poster="${item.thumb}" aria-hidden="true">
            <source src="${item.preview}" type="video/mp4">
          </video>
          <span class="tcard__badge"><svg class="icon" aria-hidden="true"><use href="#i-instagram"/></svg>Instagram / testimonial</span>
          <button class="preview-btn tcard__preview" type="button" data-preview-toggle
            aria-label="Play the preview for ${item.name}">
            <svg class="icon icon--play" aria-hidden="true"><use href="#i-play"/></svg>
            <svg class="icon icon--pause" aria-hidden="true"><use href="#i-pause"/></svg>
          </button>
          <span class="tcard__hint tcard__hint--hover">Hover to preview</span>
          <span class="tcard__hint tcard__hint--tap">Tap to preview</span>
        </div>
        <div class="tcard__body">
          <div class="tcard__meta">
            <span>${item.caption}</span>
            <span class="dot" aria-hidden="true"></span>
            <span>@gymboxxreloaded</span>
          </div>
          <h3>${item.name}</h3>
          ${item.url
            ? `<a class="tcard__link" href="${item.url}" target="_blank" rel="noopener">View on Instagram <svg class="icon" aria-hidden="true"><use href="#i-arrow"/></svg></a>`
            : '<span class="chip chip--ghost">Link to be added</span>'}
        </div>`;
      voiceGrid.appendChild(card);
    });
  }
})();
