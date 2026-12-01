(() => {
  const viewport = window.visualViewport;
  if (!viewport) return;

  const textInputTypes = new Set(['text', 'search', 'email', 'password', 'tel', 'url', 'number']);
  const frames = '.app, .ask, .imp, .icLayer, .hs-page, .hs-sheet-layer, dialog';
  let fittedFrame = null;
  let pending = 0;
  // 01.12.2026 (Астамур: «пусть внизу стоит, а клавиатура его накрывает; главное, чтобы страница подтягивала поле»):
  // во встроенном окне (в том числе в приложении Claude) клавиатура не накрывает страницу, а сжимает её, и всё, что прибито
  // к низу окна, едет вверх. Тогда меню, микрофон и диск «Сохранить» сдвигаем вниз ровно на столько, на сколько сжалось окно:
  // они стоят на своём месте под клавиатурой, ничего не прячется и не мелькает (CSS: body.day-kb-pinned в index.html).
  let tallest = window.innerHeight, tallestWidth = window.innerWidth;
  function pin() {}   // прежний способ (сдвиг по сообщению о клавиатуре) — заменён закреплением ниже

  // 01.12.2026, вторая версия (Астамур на iPhone: «то нормально, то опять поднимается»): телефон не всегда сообщает,
  // что окно сжалось под клавиатуру. Поэтому не ждём сообщения: пока курсор в поле, каждый кадр сравниваем высоту окна
  // с той, что была до клавиатуры, и опускаем меню, диск «Сохранить» и колесо разделов ровно на эту разницу
  // (CSS: body.day-kb-pinned в index.html). Они стоят там же, где без клавиатуры, и клавиатура их накрывает.
  // Курсор ушёл из поля — всё возвращается к низу окна.
  // 01.12.2026, третья версия (Астамур на iPhone в приложении Claude: меню всё ещё поднимается над клавиатурой). Там окно
  // не сжимается, а клавиатура двигает видимую часть страницы, поэтому высота окна не меняется и прежняя проверка молчала.
  // Теперь меряем само меню: где оно на экране было до клавиатуры и где оно сейчас, и каждый кадр опускаем его на эту разницу.
  // Так работает при любом поведении телефона: сжал он окно или сдвинул видимую часть.
  let frozen = false, calmTop = null, thawTimer = 0, loop = 0, drop = 0;
  const dockEl = () => document.querySelector('.dock');
  function naturalTop() {   // где меню стояло бы на экране без нашего сдвига
    const dock = dockEl();
    if (!dock) return null;
    const r = dock.getBoundingClientRect();
    if (!r.height) return null;
    return r.top - viewport.offsetTop - drop;
  }
  function setDrop(d) {
    d = Math.max(0, Math.round(d));
    if (d === drop) return;
    drop = d;
    document.body.style.setProperty('--day-kb-shift', d + 'px');
    document.body.classList.toggle('day-kb-pinned', d > 0);
  }
  function track() {
    loop = 0;
    if (!frozen) return;
    const now = naturalTop();
    if (now != null && calmTop != null) setDrop(calmTop - now);
    loop = requestAnimationFrame(track);
  }
  function calm() {   // без клавиатуры: запоминаем, где меню стоит
    if (frozen) return;
    const t = naturalTop();
    if (t != null) calmTop = t;
  }
  function freeze() {
    clearTimeout(thawTimer);
    if (!frozen) { calm(); frozen = true; }
    // Страховка (так было в версии, которую Астамур видел «нормально»): на телефоне, пока курсор в поле, клавиатура
    // всё равно закрывает низ экрана. Если телефон сдвинул экран так, что замер этого не видит, меню не вылезет над ней:
    // оно сразу невидимо, без анимации, — для глаза это то же, что «закрыто клавиатурой».
    if (window.matchMedia && matchMedia('(pointer: coarse)').matches) document.body.classList.add('day-kb-cover');
    if (!loop) loop = requestAnimationFrame(track);
  }
  function thaw() {
    frozen = false;
    if (loop) { cancelAnimationFrame(loop); loop = 0; }
    setDrop(0);
    document.body.classList.remove('day-kb-pinned', 'day-kb-cover');
    document.body.style.removeProperty('--day-kb-shift');
    settle();
  }
  // 01.12.2026 (Астамур, снимок: главный экран уехал вниз, сверху пустая полоса, меню не видно). В облачном браузере
  // не повторяется; догадка — на телефоне курсор остался в поле, которое уже ушло с экрана, и телефон держит страницу
  // сдвинутой под клавиатуру. Страховка: поле, которого на экране уже нет, отпускаем; клавиатура ушла — страницу
  // возвращаем к началу. Сама страница Day не прокручивается (прокручиваются экраны внутри), так что это ничего не ломает.
  function settle() {
    if (window.scrollY || document.documentElement.scrollTop || document.body.scrollTop) window.scrollTo(0, 0);
  }
  function dropLost() {
    const field = activeEditor();
    if (field && !field.getClientRects().length) field.blur();
  }
  document.addEventListener('pointerdown', dropLost, true);
  document.addEventListener('click', () => setTimeout(dropLost, 0), true);   // после нажатия экран мог смениться
  document.addEventListener('pointerdown', calm, true);   // до фокуса, пока клавиатуры ещё нет
  document.addEventListener('touchstart', calm, { capture: true, passive: true });
  document.addEventListener('focusin', () => { if (activeEditor()) freeze(); });
  document.addEventListener('focusout', () => {
    clearTimeout(thawTimer);
    thawTimer = setTimeout(() => { if (!activeEditor()) thaw(); }, 400);   // переход между полями — без рывка
  });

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
    if (window.innerWidth !== tallestWidth) { tallestWidth = window.innerWidth; tallest = window.innerHeight; }   // повернули телефон
    tallest = Math.max(tallest, window.innerHeight);
    if (!frame || Math.abs(viewport.scale - 1) > 0.01 || layout.height - visibleHeight <= 1) {
      fitFrame(null);
      const shrink = tallest - window.innerHeight;
      pin(field && shrink > 120 ? shrink : 0);
      if (field && shrink > 120 && frame) revealEditor(field, frame, viewport.offsetTop, viewport.offsetTop + visibleHeight);
      return;
    }
    pin(0);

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
