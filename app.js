(() => {
  'use strict';

  // A particle must not start a line. Browsers allow a break between a closing quote or bracket
  // and the Korean particle that follows it, so a word joiner (U+2060) is put between the two.
  const closer = /([\u2019\u201D\u300D\u300F\u3009\u300B)\]])(?=[\uAC00-\uD7A3])/g;
  const story = document.querySelector('main');
  // The body text may break inside a word. Keep the end of each paragraph together, so a paragraph does
  // not end with "니다." alone on its last line: the whole last word, or its last four characters when
  // the word is longer, because holding back a long word leaves the line before it with wide gaps.
  document.querySelectorAll('.chapter .copy > p, .study p').forEach(paragraph => {
    const texts = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
    let last = null;
    for (let node = texts.nextNode(); node; node = texts.nextNode()) if (node.data.trim()) last = node;
    if (!last) return;
    const end = last.data.trimEnd().length;
    const tail = last.splitText(Math.max(last.data.lastIndexOf(' ', end - 1) + 1, end - 4, 0));
    const whole = document.createElement('span');
    whole.className = 'whole';
    tail.replaceWith(whole);
    whole.append(tail);
  });
  if (story) {
    const walker = document.createTreeWalker(story, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const joined = node.data.replace(closer, '$1\u2060');
      if (joined !== node.data) node.data = joined;
    }

  // Aligning both edges of the body text lets the browser widen the space next to brackets such as 『 』,
  // which pulls a book title away from its brackets on a loose line. A bracket and what touches it (one
  // character, or a whole Latin word, and the particle after a closing bracket) become one piece that is
  // laid out on its own, so nothing inside it is widened or broken.
  const piece = /[\u300E\u300C\u300A\u3008](?:[A-Za-z0-9]+|\S)|(?:[A-Za-z0-9]+|\S)[\u300F\u300D\u300B\u3009]\u2060?[\uAC00-\uD7A3]?/;
  document.querySelectorAll('.chapter .copy > p, .study p').forEach(paragraph => {
    const texts = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
    const found = [];
    for (let node = texts.nextNode(); node; node = texts.nextNode()) if (piece.test(node.data)) found.push(node);
    found.forEach(node => {
      const parts = document.createDocumentFragment();
      let at = 0;
      for (const match of node.data.matchAll(new RegExp(piece, 'g'))) {
        const span = document.createElement('span');
        span.className = 'piece';
        span.textContent = match[0];
        parts.append(node.data.slice(at, match.index), span);
        at = match.index + match[0].length;
      }
      parts.append(node.data.slice(at));
      node.replaceWith(parts);
    });
  });
  }

  const viewer = document.querySelector('#viewer');
  let opener = null;
  if (viewer) {
    const image = viewer.querySelector('img');
    const imageWindow = viewer.querySelector('.image-window');
    const caption = viewer.querySelector('p');
    const scale = viewer.querySelector('.scale');
    // A picture opens whole. If it holds more detail than fits (a page of text, a tall capture),
    // a click on it or on the + button enlarges it to the width of the window, where it scrolls.
    function fit() {
      if (!image || !imageWindow) return;
      imageWindow.classList.remove('enlarged');
      const room = Math.min(image.naturalWidth, imageWindow.clientWidth);
      const can = image.clientWidth > 0 && room >= image.clientWidth * 1.3;
      imageWindow.classList.toggle('can-enlarge', can);
      image.style.setProperty('--natural', image.naturalWidth + 'px');
      if (scale) {
        scale.hidden = !can;
        scale.textContent = '+';
        scale.setAttribute('aria-label', '크게 보기');
      }
    }
    function resize(event) {
      if (!imageWindow?.classList.contains('can-enlarge')) return;
      if (imageWindow.classList.contains('enlarged')) { fit(); return; }
      // Keep the spot that was clicked in view after the picture grows.
      const box = image.getBoundingClientRect();
      const at = event?.target === image ? (event.clientY - box.top) / box.height : 0;
      imageWindow.classList.add('enlarged');
      imageWindow.scrollTop = Math.max(0, at * image.offsetHeight - imageWindow.clientHeight / 2);
      if (scale) {
        scale.textContent = '−';
        scale.setAttribute('aria-label', '전체 보기');
      }
    }
    image?.addEventListener('load', fit);
    image?.addEventListener('click', resize);
    scale?.addEventListener('click', () => resize());
    window.addEventListener('resize', () => { if (viewer.open) fit(); });
    document.addEventListener('click', event => {
      const button = event.target.closest('button.zoom');
      const source = button?.querySelector('img');
      if (!source || !image) return;
      opener = button;
      image.src = source.currentSrc || source.src;
      image.alt = source.alt;
      image.lang = source.lang || document.documentElement.lang;
      if (caption) {
        const label = button.closest('figure')?.querySelector('figcaption')?.cloneNode(true);
        // The viewer repeats the caption: the title, then its date or note on a line of its own.
        const notes = [...(label?.querySelectorAll('small') || [])];
        notes.forEach(note => note.remove());
        const sourceLink = label?.querySelector('a');
        sourceLink?.remove();
        caption.textContent = label?.textContent.replace(/\s+/g, ' ').trim() || source.alt;
        caption.append(...notes);
        if (sourceLink) caption.append(' ', sourceLink);
      }
      viewer.showModal();
      if (imageWindow) imageWindow.scrollLeft = imageWindow.scrollTop = 0;
      if (image.complete) fit();
    });
    viewer.querySelector('.close')?.addEventListener('click', () => viewer.close());
    viewer.addEventListener('click', event => {
      if (event.target !== viewer) return;
      const rect = viewer.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) viewer.close();
    });
    viewer.addEventListener('close', () => {
      imageWindow?.classList.remove('enlarged', 'can-enlarge');
      if (scale) scale.hidden = true;
      opener?.focus();
      opener = null;
    });
  }

  const revealItems = document.querySelectorAll(
    '.chapter h2, .chapter .archive, .chapter .bookplate, .chapter #finger-vectors, .chapter .mind-link'
  );
  if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    const reveal = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('seen');
        reveal.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
    revealItems.forEach(item => reveal.observe(item));
  }

})();
