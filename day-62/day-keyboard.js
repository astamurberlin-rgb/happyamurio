(() => {
  const viewport = window.visualViewport;
  if (!viewport) return;

  const textInputTypes = new Set(['text', 'search', 'email', 'password', 'tel', 'url', 'number']);
  const frames = '.app, .ask, .imp, .icLayer, .hs-page, .hs-sheet-layer, dialog';
  let fittedFrame = null;
  let pending = 0;
  // 01.12.2026 (Астамур, скрин: нижнее меню и диск «Сохранить» поднялись над клавиатурой и закрыли заметку): во встроенном
  // окне (в том числе в приложении Claude) клавиатура не перекрывает страницу, а сжимает её — тогда меню всё равно прячем.
  // Признак: поле ввода в фокусе, и высота окна стала заметно меньше самой большой, что была.
  let tallest = window.innerHeight;

  function activeEditor() {
    const field = document.activeElement;
    if (!field || field.matches(':disabled, [readonly], [inputmode="none"]')) return null;
    if (field instanceof HTMLInputElement) return textInputTypes.has(field.type) ? field : null;
    return field instanceof HTMLTextAreaElement || field.isContentEditable ? field : null;
  }

  function editorRect(field, availableHeight) {
    const rect = field.getBoundingClientRect();
    if (!field.isContentEditable || rect.height <= availableHeight) return rect;

    // Длинную запись можно прокрутить до курсора, даже если весь редактор в окно не влезает.
    const selection = document.getSelection();
    if (!selection?.rangeCount || !field.contains(selection.focusNode)) return rect;
    const caret = document.createRange();
    caret.setStart(selection.focusNode, selection.focusOffset);
    const point = caret.getBoundingClientRect();
    return point.height ? point : rect;
  }

  function revealEditor(field, frame, visibleTop, visibleBottom) {
    const gap = parseFloat(getComputedStyle(frame).getPropertyValue('--happy-space-16')) || 0;
    // Прокручиваем открытый экран или содержимое листа. Остальное окно остаётся на месте.
    for (let scroller = field.parentElement; frame.contains(scroller); scroller = scroller.parentElement) {
      if (scroller.scrollHeight <= scroller.clientHeight ||
          !['auto', 'scroll'].includes(getComputedStyle(scroller).overflowY)) continue;

      const edge = scroller.getBoundingClientRect().top + scroller.clientTop;
      const top = Math.max(edge, visibleTop) + gap;
      const bottom = Math.min(edge + scroller.clientHeight, visibleBottom) - gap;
      if (bottom <= top) continue;

      const rect = editorRect(field, bottom - top);
      if (rect.top >= top && rect.bottom <= bottom) continue;
      // 01.12.2026 (Астамур: «плохо работает подтягивание… не симпатично»): поле не ставим в центр рывком, а мягко
      // доводим ровно до видимого края — экран сдвигается на столько, сколько нужно, и без скачка.
      const shift = rect.height > bottom - top || rect.top < top
        ? rect.top - top
        : rect.bottom - bottom;
      const to = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, scroller.scrollTop + shift));
      if (Math.abs(to - scroller.scrollTop) < 2) continue;
      if (scroller._dayKbTo != null && Math.abs(scroller._dayKbTo - to) < 2) continue;  // уже едем туда — не дёргать заново
      scroller._dayKbTo = to;
      try { scroller.scrollTo({ top: to, behavior: 'smooth' }); } catch (_) { scroller.scrollTop = to; }
      setTimeout(() => { if (scroller._dayKbTo === to) scroller._dayKbTo = null; }, 400);
    }
  }

  function fitFrame(frame, top, bottom, height) {
    if (frame !== fittedFrame) {
      if (fittedFrame) {
        fittedFrame.classList.remove('day-keyboard-frame');
        for (const name of ['top', 'bottom', 'height']) {
          fittedFrame.style.removeProperty('--day-visible-' + name);
        }
      }
      fittedFrame = frame;
      document.body.classList.toggle('day-keyboard-open', !!frame);
    }
    if (!frame) return;
    frame.style.setProperty('--day-visible-top', top + 'px');
    frame.style.setProperty('--day-visible-bottom', bottom + 'px');
    frame.style.setProperty('--day-visible-height', height + 'px');
    frame.classList.add('day-keyboard-frame');
  }

  function update() {
    pending = 0;
    const field = activeEditor();
    const frame = field?.closest(frames);
    const visibleHeight = viewport.height;
    const layout = document.body.getBoundingClientRect();
    tallest = Math.max(tallest, window.innerHeight);
    if (!frame || Math.abs(viewport.scale - 1) > 0.01 || layout.height - visibleHeight <= 1) {
      fitFrame(null);
      // 01.12.2026, вторая попытка (Астамур: «всё ещё 👎»): окно приложения Claude не всегда сообщает о клавиатуре.
      // На телефоне (палец, а не мышь) поле в фокусе — значит, клавиатура открыта: меню прячем сразу.
      const touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
      const squeezed = !!field && (touch || Math.max(window.innerHeight, visibleHeight) < tallest - 120);
      document.body.classList.toggle('day-keyboard-open', squeezed);
      if (squeezed && frame) revealEditor(field, frame, viewport.offsetTop, viewport.offsetTop + visibleHeight);
      return;
    }

    const visibleTop = viewport.offsetTop;
    const visibleBottom = visibleTop + visibleHeight;
    const top = Math.max(0, Math.ceil(visibleTop - layout.top));
    const bottom = Math.max(0, Math.ceil(layout.bottom - visibleBottom));
    fitFrame(frame, top, bottom, Math.max(0, layout.height - top - bottom));
    revealEditor(field, frame, visibleTop, visibleBottom);
  }

  function schedule() {
    if (!pending) pending = requestAnimationFrame(update);
  }

  viewport.addEventListener('resize', schedule);
  viewport.addEventListener('scroll', schedule);
  window.addEventListener('resize', schedule);
  document.addEventListener('focusin', schedule);
  document.addEventListener('focusout', schedule);
  document.addEventListener('input', event => {
    if (fittedFrame && event.target.isContentEditable) schedule();
  });
  schedule();
})();
