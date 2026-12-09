/* ==========================================================================
   GYMBOXX RELOADED — interaction layer
   No dependencies. Everything degrades: content is in the HTML, motion is
   progressive, and placeholder video slots explain their empty state.
   ========================================================================== */

(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(pointer: fine)');

  /* ------------------------------------------------------------- hero film */

  const video = $('[data-hero-video]');
  const filmToggle = $('[data-film-toggle]');
  let userPaused = false;
  let inView = true;

  if (video && filmToggle) {
    const syncToggle = () => {
      const paused = video.paused;
      filmToggle.setAttribute('aria-pressed', String(paused));
      const label = filmToggle.querySelector('.film-btn__label');
      if (label) label.textContent = paused ? 'Play film' : 'Pause film';
      filmToggle.setAttribute('aria-label', paused ? 'Play the hero film' : 'Pause the hero film');
    };

    const play = () => {
      const attempt = video.play();
      if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {});
    };

    if (reduceMotion.matches) {
      // `autoplay` keeps the film working without JS; opt out explicitly here.
      video.autoplay = false;
      video.pause();
    } else {
      play();
    }
    syncToggle();

    filmToggle.addEventListener('click', () => {
      if (video.paused) {
        userPaused = false;
        play();
      } else {
        userPaused = true;
        video.pause();
      }
      syncToggle();
    });

    video.addEventListener('play', syncToggle);
    video.addEventListener('pause', syncToggle);

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        if (!inView && !video.paused) video.pause();
        else if (inView && !userPaused && !reduceMotion.matches) play();
      }, { threshold: 0.05 });
      io.observe(video);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !video.paused) video.pause();
      else if (!document.hidden && !userPaused && !reduceMotion.matches && inView) play();
    });

    reduceMotion.addEventListener?.('change', () => {
      if (reduceMotion.matches) {
        video.autoplay = false;
        video.pause();
      } else if (!userPaused && inView) {
        play();
      }
    });
  }

  /* ------------------------------------------------------------ header state */

  const header = $('[data-header]');
  const hero = $('.hero');
  const progress = $('[data-progress]');
  const navLinks = $$('[data-nav]');
  const navSections = navLinks
    .map(link => {
      const id = link.getAttribute('href') || '';
      // Only same-page anchors take part in scroll-spy. Links to about.html
      // are separate pages and must not be treated as CSS selectors.
      return id.startsWith('#') ? document.querySelector(id) : null;
    })
    .filter(Boolean);

  const navH = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 78;

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY || window.pageYOffset;
      if (header && hero) {
        const threshold = hero.offsetTop + hero.offsetHeight - navH() - 12;
        header.classList.toggle('is-stuck', y > threshold);
      } else if (header) {
        // Inner pages have no full-height film; the bar goes solid on scroll.
        header.classList.toggle('is-stuck', y > 80);
      }
      if (progress) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        progress.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, y / max)) : 0})`;
      }
      ticking = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  if ('IntersectionObserver' in window && navSections.length) {
    const navObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        navLinks.forEach(link => {
          const active = link.getAttribute('href') === `#${entry.target.id}`;
          link.classList.toggle('is-active', active);
          if (active) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-35% 0px -55% 0px', threshold: 0 });
    navSections.forEach(section => navObserver.observe(section));
  }

  /* ---------------------------------------------------------- skip link */

  const skipLink = $('.skip');
  if (skipLink) {
    skipLink.addEventListener('click', event => {
      const main = $('#main');
      if (!main) return;
      event.preventDefault();
      main.focus({ preventScroll: true });
      main.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
      if (window.history?.replaceState) window.history.replaceState(null, '', '#main');
    });
  }

  /* --------------------------------------------------------------- reveal */

  const revealItems = $$('[data-reveal]');
  if (reduceMotion.matches || !('IntersectionObserver' in window)) {
    revealItems.forEach(el => el.classList.add('is-in'));
  } else {
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealItems.forEach(el => revealObserver.observe(el));
    window.setTimeout(() => revealItems.forEach(el => el.classList.add('is-in')), 3500);
  }

  /* -------------------------------------------------------------- parallax */

  const parallaxEls = $$('[data-parallax]');
  if (finePointer.matches && !reduceMotion.matches && parallaxEls.length) {
    let raf = 0;
    const update = () => {
      const vh = window.innerHeight;
      parallaxEls.forEach(el => {
        const rect = el.getBoundingClientRect();
        if (rect.bottom < -80 || rect.top > vh + 80) return;
        const img = el.querySelector('img');
        if (!img) return;
        const progressVal = (vh / 2 - (rect.top + rect.height / 2)) / vh;
        const offset = Math.max(-13, Math.min(13, progressVal * 26));
        img.style.setProperty('--py', `${offset.toFixed(2)}px`);
      });
      raf = 0;
    };
    const request = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request, { passive: true });
    update();
  }

  /* ------------------------------------------------------------ mobile menu */

  const menu = $('[data-menu]');
  const shell = $('.shell');
  const menuOpen = $('[data-menu-open]');
  const menuClose = $('[data-menu-close]');
  const menuLinks = $$('[data-menu-link]');
  let lastFocus = null;

  if (menu && shell && menuOpen) {
    const setOpen = open => {
      menu.classList.toggle('is-open', open);
      menu.setAttribute('aria-hidden', String(!open));
      menu.inert = !open;
      menuOpen.setAttribute('aria-expanded', String(open));
      menuOpen.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.body.classList.toggle('menu-open', open);
      shell.inert = open;
      if (open) {
        lastFocus = document.activeElement;
        window.setTimeout(() => menuClose?.focus(), 60);
      } else if (lastFocus && typeof lastFocus.focus === 'function') {
        window.setTimeout(() => lastFocus.focus(), 40);
      }
    };

    menuOpen.addEventListener('click', () => setOpen(true));
    menuClose?.addEventListener('click', () => setOpen(false));
    menuLinks.forEach(link => link.addEventListener('click', () => setOpen(false)));

    document.addEventListener('keydown', event => {
      if (!menu.classList.contains('is-open')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = $$('a[href], button:not([disabled])', menu).filter(el => el.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 980 && menu.classList.contains('is-open')) setOpen(false);
    });
  }

  /* ---------------------------------------------------------- gallery modal */

  const galleryModal = $('#gallery-modal');
  const galleryMedia = $('.modal__media', galleryModal || document);
  const galleryCaption = $('[data-gallery-caption]');
  const galleryTitle = $('#gallery-modal-title');

  if (galleryModal && galleryMedia) {
    $$('[data-lightbox]').forEach(button => {
      button.addEventListener('click', () => {
        const src = button.getAttribute('data-full');
        const caption = button.getAttribute('data-caption') || '';
        if (!src) return;
        // Created on first open so the page never ships an empty <img>.
        let image = $('[data-gallery-image]', galleryMedia);
        if (!image) {
          image = document.createElement('img');
          image.setAttribute('data-gallery-image', '');
          image.alt = '';
          galleryMedia.append(image);
        }
        image.src = src;
        image.alt = caption;
        if (galleryCaption) galleryCaption.textContent = caption;
        if (galleryTitle) galleryTitle.textContent = caption.split('—')[0]?.trim() || 'Film still';
        galleryModal.showModal();
      });
    });
  }

  /* -------------------------------------------------------------- dialogs */

  $$('dialog').forEach(dialog => {
    $$('[data-close-dialog]', dialog).forEach(button => {
      button.addEventListener('click', () => dialog.close());
    });
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
      const body = dialog.querySelector('[data-video-body]');
      if (body) body.replaceChildren();
    });
  });

  /* ----------------------------------------------------------- social cards */

  const social = window.GYMBOXX_SOCIAL;

  /* -------------------------------------------------------- live offers strip */

  // Editable strings live in `offers-data.js`. Two identical groups make the
  // loop seamless (translate -50%); the duplicate is aria-hidden. Speed is set
  // from the measured group width so the strip never looks rushed, and the
  // whole animation is skipped when reduced motion is requested.
  const renderOffers = () => {
    const viewport = $('[data-offers]');
    const items = window.GYMBOXX_OFFERS;
    if (!viewport || !Array.isArray(items) || !items.length) return;

    const star = item => (item.tone === 'lime' ? '' : '<span class="offers__star" aria-hidden="true">✳</span>');
    const markup = item => `
      <li class="offers__item${item.tone === 'lime' ? ' offers__item--lime' : ''}">
        ${star(item)}<span>${item.label}</span>
      </li>`;

    const group = document.createElement('ul');
    group.className = 'offers__group';
    group.innerHTML = items.map(markup).join('');

    const track = document.createElement('div');
    track.className = 'offers__track';
    track.append(group);

    // A group must be at least as wide as the viewport so the loop is seamless
    // (one copy is always on screen as the other scrolls in). Measure with the
    // real fonts in place, and cap the repeat count so the DOM stays light.
    const measure = () => {
      viewport.replaceChildren(track);
      // Always start from one clean copy so repeated calls don't accumulate.
      group.innerHTML = items.map(markup).join('');
      const needed = Math.max(1, viewport.clientWidth);
      let width = group.getBoundingClientRect().width;
      let repeats = 0;
      while (width < needed && repeats < 4) {
        group.innerHTML += items.map(markup).join('');
        width = group.getBoundingClientRect().width;
        repeats += 1;
      }
      return width;
    };

    let width = measure();

    const mirror = group.cloneNode(true);
    mirror.setAttribute('aria-hidden', 'true');
    mirror.querySelectorAll('a, button').forEach(el => el.setAttribute('tabindex', '-1'));
    track.append(mirror);

    if (width > 0) {
      const speed = parseFloat(getComputedStyle(viewport).getPropertyValue('--speed')) || 74;
      track.style.setProperty('--duration', `${Math.round(width / speed)}s`);
    }

    // Re-measure once webfonts land — text width changes with the real metrics.
    if (document.fonts && typeof document.fonts.ready.then === 'function') {
      document.fonts.ready.then(() => {
        if (!viewport.isConnected) return;
        width = measure();
        const fresh = group.cloneNode(true);
        fresh.setAttribute('aria-hidden', 'true');
        track.replaceChildren(group, fresh);
        if (width > 0) {
          const speed = parseFloat(getComputedStyle(viewport).getPropertyValue('--speed')) || 74;
          track.style.setProperty('--duration', `${Math.round(width / speed)}s`);
        }
      });
    }
  };

  renderOffers();
  let offersResize = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(offersResize);
    offersResize = window.setTimeout(renderOffers, 250);
  });
  const videoModal = $('#video-modal');
  const videoBody = $('[data-video-body]');
  const videoLabel = $('[data-video-label]');

  // Any inline preview that is playing is paused and rewound when another
  // preview starts, or when a dialog takes over. `except` keeps the new one.
  const pauseInlinePreviews = except => {
    $$('[data-preview-video]').forEach(previewVideo => {
      if (previewVideo === except) return;
      const card = previewVideo.closest('[data-preview]');
      previewVideo.pause();
      try { previewVideo.currentTime = 0; } catch (error) { /* not loaded yet */ }
      card?.classList.remove('is-previewing');
      const toggle = card?.querySelector('[data-preview-toggle]');
      toggle?.setAttribute('aria-pressed', 'false');
      card?.dispatchEvent(new CustomEvent('preview:stop'));
    });
  };

  const platformLabel = platform => (platform === 'instagram' ? 'Instagram' : 'YouTube');
  const platformIcon = platform =>
    `<svg class="icon" aria-hidden="true"><use href="#i-${platform}"/></svg>`;

  const deriveEmbed = item => {
    if (item.embed) return { kind: item.embed, src: item.embed };
    const url = (item.url || '').trim();
    if (!url) return null;

    if (item.platform === 'youtube') {
      const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
      if (match) return { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${match[1]}?autoplay=1&rel=0` };
    }
    if (item.platform === 'instagram') {
      const match = url.match(/instagram\.com\/(?:reel|p)\/([\w-]+)/);
      if (match) return { kind: 'instagram', src: `https://www.instagram.com/reel/${match[1]}/embed/` };
    }
    return { kind: 'link', src: url };
  };

  const openVideo = item => {
    if (!videoModal || !videoBody) return;
    pauseInlinePreviews();
    if (videoLabel) videoLabel.textContent = `${platformLabel(item.platform)} / ${item.index}`;
    const embed = deriveEmbed(item);

    if (embed && embed.kind === 'youtube') {
      videoBody.innerHTML = `<iframe src="${embed.src}" title="${item.title.replace(/"/g, '&quot;')}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>`;
    } else if (embed && embed.kind === 'instagram') {
      videoBody.innerHTML = `<div class="ig-embed"><iframe src="${embed.src}" title="${item.title.replace(/"/g, '&quot;')}" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
    } else if (embed && embed.kind === 'link') {
      videoBody.innerHTML = `<div class="video-fallback"><p>This video lives on ${platformLabel(item.platform)}.</p><p><a href="${embed.src}" target="_blank" rel="noopener">Open ${item.title} ↗</a></p></div>`;
    } else {
      videoBody.innerHTML = `
        <div class="video-empty">
          <div class="video-empty__inner">
            <span class="video-empty__index"><span class="dot"></span>${platformLabel(item.platform)} · ${item.index} · Preview</span>
            <h3>${item.title}</h3>
            <p>This slot is ready for a video link. Add the ${platformLabel(item.platform)} URL and it will play here — no broken embeds in the meantime.</p>
            <span class="video-empty__note">UI placeholder / integration ready</span>
          </div>
        </div>`;
      if (videoLabel) videoLabel.textContent = `${platformLabel(item.platform)} / ${item.index}`;
    }
    videoModal.showModal();
  };

  const renderSocial = () => {
    if (!social) return;
    ['instagram', 'youtube'].forEach(platform => {
      const grid = document.querySelector(`[data-social-grid="${platform}"]`);
      const items = social[platform];
      if (!grid || !items) return;
      grid.replaceChildren();
      items.forEach(item => {
        const card = document.createElement('article');
        card.className = `vcard tone-${item.tone || 'cobalt'}`;
        card.dataset.videoId = item.id;
        if (item.preview) card.dataset.preview = '';
        const previewMarkup = item.preview ? `
          <video class="vcard__video" data-preview-video muted loop playsinline preload="none"
            poster="${item.thumb}" aria-hidden="true">
            <source src="${item.preview}" type="video/mp4">
          </video>
          <button class="preview-btn vcard__preview" type="button" data-preview-toggle
            aria-label="Play inline preview for ${item.title}">
            <svg class="icon icon--play" aria-hidden="true"><use href="#i-play"/></svg>
            <svg class="icon icon--pause" aria-hidden="true"><use href="#i-pause"/></svg>
          </button>` : '';
        card.innerHTML = `
          <div class="vcard__media">
            <img src="${item.thumb}" alt="" loading="lazy" decoding="async">
            ${previewMarkup}
          </div>
          <div class="vcard__top">
            <span class="vcard__index">${item.index}</span>
            <span class="vcard__platform">${platformIcon(item.platform)}${platform === 'instagram' ? 'IG' : 'YT'}</span>
          </div>
          <span class="vcard__play" aria-hidden="true"><svg class="icon"><use href="#i-play"/></svg></span>
          <div class="vcard__body">
            <h4>${item.title}</h4>
            <p class="vcard__meta"><span>${item.caption}</span><i></i><em class="vcard__preview">${item.url ? 'Watch' : 'Preview'}</em></p>
          </div>
          <button class="vcard__hit" type="button" aria-label="${item.url ? 'Play' : 'Preview'} ${item.title} — ${platformLabel(item.platform)} ${item.index}">
            <span class="sr-only">Open ${item.title}</span>
          </button>`;
        card.querySelector('.vcard__hit')?.addEventListener('click', () => openVideo(item));
        grid.appendChild(card);
      });
    });
  };
  renderSocial();

  /* ---------------------------------------------------------------- reviews */

  // Static demo reviews from `reviews-data.js`. Every card carries a visible
  // "Demo" chip so placeholder copy can never be mistaken for real feedback.
  const renderReviews = () => {
    const grid = $('[data-reviews]');
    const items = window.GYMBOXX_REVIEWS;
    if (!grid || !Array.isArray(items) || !items.length) return;

    grid.replaceChildren(...items.map((item, index) => {
      const article = document.createElement('article');
      article.className = `review${item.featured ? ' review--lead' : ''}`;
      article.dataset.reviewId = item.id;

      const stars = Array.from({ length: 5 }, (_, i) =>
        `<svg class="icon${i < item.stars ? ' is-on' : ''}" aria-hidden="true"><use href="#i-star"/></svg>`
      ).join('');

      article.innerHTML = `
        <svg class="review__mark" aria-hidden="true" viewBox="0 0 48 36"><path d="M20 36V21C20 9 26 2 37 0l2 6c-6 2-9 6-9 12h9v18H20Zm-20 0V21C0 9 6 2 17 0l2 6c-6 2-9 6-9 12h9v18H0Z"/></svg>
        <span class="review__stars" role="img" aria-label="${item.stars} out of 5 stars, demo rating">${stars}</span>
        <blockquote>${item.quote}</blockquote>
        <footer class="review__foot">
          <span class="review__avatar"><img src="${item.avatar}" width="88" height="88" loading="lazy" decoding="async" alt=""></span>
          <span class="review__who">
            <strong>${item.name}</strong>
            <span>${item.role}${item.date ? ' · ' + item.date : ''}</span>
          </span>
          <span class="review__demo">Demo ${String(index + 1).padStart(2, '0')}</span>
        </footer>`;
      return article;
    }));
  };

  renderReviews();

  /* ------------------------------------------------- add-a-review demo form */

  // Front-end demo only: no network request, no storage, no “published”
  // confirmation. It states plainly that submission is not connected yet.
  const addReviewForm = $('[data-add-review]');

  if (addReviewForm) {
    const stars = $$('[data-star]', addReviewForm);
    const readout = $('[data-rating-readout]', addReviewForm);
    const status = $('[data-form-status]', addReviewForm);
    const photoInput = $('[data-photo-input]', addReviewForm);
    const photoPreview = $('[data-photo-preview]', addReviewForm);
    let rating = 0;

    const paintStars = value => {
      stars.forEach(button => {
        const on = Number(button.dataset.star) <= value;
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-checked', String(Number(button.dataset.star) === value));
      });
    };

    stars.forEach(button => {
      const value = Number(button.dataset.star);
      const set = () => {
        rating = value;
        paintStars(value);
        if (readout) readout.textContent = `${value} of 5 selected`;
      };
      button.addEventListener('click', set);
      button.addEventListener('pointerenter', () => {
        stars.forEach(el => el.classList.toggle('is-on', Number(el.dataset.star) <= value));
      });
      button.addEventListener('pointerleave', () => paintStars(rating));
      // Arrow keys move the selection, as expected from a radiogroup.
      button.addEventListener('keydown', event => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          const next = Math.min(5, Math.max(1, (event.key === 'ArrowRight' ? rating + 1 : rating - 1) || 1));
          rating = next;
          paintStars(next);
          if (readout) readout.textContent = `${next} of 5 selected`;
          stars[next - 1]?.focus();
        }
      });
    });

    if (photoInput && photoPreview) {
      photoInput.addEventListener('change', () => {
        const file = photoInput.files && photoInput.files[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
          if (status) status.textContent = 'That file is not an image — choose a JPG or PNG.';
          return;
        }
        const url = URL.createObjectURL(file);
        photoPreview.src = url;
        photoPreview.hidden = false;
        photoPreview.addEventListener('load', () => URL.revokeObjectURL(url), { once: true });
      });
    }

    addReviewForm.addEventListener('submit', event => {
      event.preventDefault();
      const name = $('#review-name', addReviewForm);
      const email = $('#review-email', addReviewForm);
      const text = $('#review-text', addReviewForm);

      const missing = [];
      if (!name.value.trim()) missing.push('name');
      if (!email.value.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) missing.push('email');
      if (!text.value.trim()) missing.push('review');
      if (!rating) missing.push('rating');

      if (missing.length) {
        if (status) status.textContent = `Demo form — add ${missing.join(', ')} to see the confirmation state. Nothing is sent.`;
        return;
      }
      if (status) status.textContent = 'Demo form — review would be sent for moderation once the backend is connected. Nothing was submitted or stored.';
    });
  }

  /* -------------------------------------------------- inline video previews */

  // Thumbnail first, always. A video is only fetched and played when the
  // pointer enters (fine pointers) or the preview button is activated (touch
  // and keyboard). Leaving pauses and rewinds. Nothing goes fullscreen.
  $$('[data-preview]').forEach(card => {
    const previewVideo = $('[data-preview-video]', card);
    const toggle = $('[data-preview-toggle]', card);
    if (!previewVideo || !toggle) return;

    let pinned = false;
    const baseLabel = toggle.getAttribute('aria-label') || 'Play preview';

    const setState = playing => {
      card.classList.toggle('is-previewing', playing);
      toggle.setAttribute('aria-pressed', String(playing));
      toggle.setAttribute('aria-label', playing
        ? baseLabel.replace(/^Play/, 'Pause')
        : baseLabel);
    };

    const play = () => {
      pauseInlinePreviews(previewVideo);
      const attempt = previewVideo.play();
      if (attempt && typeof attempt.catch === 'function') {
        attempt.catch(() => setState(false));
      }
      setState(true);
    };

    const stop = () => {
      previewVideo.pause();
      try { previewVideo.currentTime = 0; } catch (error) { /* not loaded yet */ }
      setState(false);
    };

    toggle.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      if (previewVideo.paused) {
        pinned = true;
        play();
      } else {
        pinned = false;
        stop();
      }
    });

    card.addEventListener('preview:stop', () => { pinned = false; });

    if (finePointer.matches) {
      card.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse' && !pinned) play();
      });
      card.addEventListener('pointerleave', event => {
        if (event.pointerType === 'mouse' && !pinned) stop();
      });
    }

    reduceMotion.addEventListener?.('change', () => {
      if (reduceMotion.matches) stop();
    });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseInlinePreviews();
  });

  /* ------------------------------------------------------- sticky offsets */

  // Keep anchor targets clear of the sticky navigation even after resize.
  const setScrollPadding = () => {
    document.documentElement.style.scrollPaddingTop = `${navH() + 20}px`;
  };
  setScrollPadding();
  window.addEventListener('resize', setScrollPadding, { passive: true });
})();
