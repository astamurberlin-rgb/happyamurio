(() => {
  const viewport = window.visualViewport;
  if (!viewport) return;

  const textInputTypes = new Set(['text', 'search', 'email', 'password', 'tel', 'url', 'number']);
  const frames = '.app, .ask, .imp, .icLayer, .hs-page, .hs-sheet-layer, dialog';
  let fittedFrame = null;
  let pending = 0;
  let typing = false;            // в растущем поле только что печатали
  let tallest = window.innerHeight, tallestWidth = window.innerWidth;

  // Меню под клавиатурой (Астамур, 30.11–01.12.2026: «пусть внизу стоит, а клавиатура его накрывает»; «должно всегда
  // стоять на своём месте»; «подойти со всей серьёзностью»).
  // Что выяснилось 01.12 по снимкам с iPhone: в окне просмотра Claude при клавиатуре приложение само поднимает ВСЮ страницу
  // на высоту клавиатуры, а странице ничего не сообщает: высота окна, видимая часть и место меню внутри страницы остаются
  // прежними. Мерить изнутри нечего — три прежние правки (сдвиг по сжатию окна, по сообщению о клавиатуре, по замеру места
  // меню) там сработать не могли. В Safari клавиатура накрывает страницу и может сдвинуть видимую часть; во встроенных
  // окнах других приложений — сжимает окно.
  // Поэтому правило без замеров, одно на все случаи: на телефоне курсор встал в поле — меню, диск «Сохранить» и колесо
  // разделов уходят вниз на высоту клавиатуры (с запасом). Что бы телефон ни сделал со страницей — накрыл, сжал или
  // поднял, — выше высоты клавиатуры он меню не поднимет, значит над клавиатурой оно не покажется.
  // Возврат: курсор ушёл из поля; поле спрятано вместе с листом (тогда курсор убираем сами); а там, где страница
  // клавиатуру видит (Safari), — ещё и когда клавиатуры на самом деле нет, хотя курсор в поле.
  // CSS: body.day-kb-pinned и body.day-kb-slide в index.html.
  const touch = window.matchMedia?.('(pointer: coarse)');
  const SLIDE_MS = 500;          // с запасом на скорость листа (--happy-motion-sheet)
  const SETTLE_MS = 900;         // за это время клавиатура успевает выехать и сообщить о себе
  const LEAVE_MS = 400;          // и уехать: раньше меню не возвращаем, иначе оно мелькнёт над уходящей клавиатурой
  let lowered = false, watch = 0, slideTimer = 0, releaseTimer = 0, tappedAt = 0, leftAt = 0;
  let sighted = false;           // страница хоть раз увидела, как после касания поля выехала клавиатура
  let seenThisTime = false;      // и видела её с тех пор, как курсор встал в это поле

  function phone() { return !!touch?.matches && navigator.maxTouchPoints > 0; }
  function keyboardDrop() {      // высота клавиатуры с запасом: больше настоящей — не страшно, меню всё равно под ней
    return Math.max(320, Math.round(Math.max(window.screen?.height || 0, tallest) / 2));
  }
  function keyboardSeen() {      // страница видит клавиатуру: сжалась видимая часть или само окно
    if (Math.abs(viewport.scale - 1) > 0.01) return false;
    const layout = document.body.getBoundingClientRect().height;
    return layout - viewport.height > 150 || tallest - window.innerHeight > 150;
  }
  function shown(field) {        // поле не спрятано вместе со своим листом
    if (!field.isConnected) return false;
    if (field.checkVisibility && !field.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
    const r = field.getBoundingClientRect();
    return r.width > 0 || r.height > 0;
  }
  function slide(on) {
    if (on === lowered) return;
    lowered = on;
    clearTimeout(slideTimer);
    const body = document.body;
    body.classList.add('day-kb-slide');
    if (on) body.style.setProperty('--day-kb-shift', keyboardDrop() + 'px');
    body.classList.toggle('day-kb-pinned', on);
    slideTimer = setTimeout(() => {
      body.classList.remove('day-kb-slide');
      if (!lowered) body.style.removeProperty('--day-kb-shift');
    }, SLIDE_MS);
  }
  function settle() {
    const now = performance.now(), field = activeEditor();
    if (!field || !phone()) {
      // Курсор ушёл из поля. Если страница видит клавиатуру, ждём, пока та уедет (но не дольше секунды с небольшим).
      // Где не видит (окно Claude) — клавиатура уезжает ещё LEAVE_MS: раньше меню не возвращаем, иначе оно мелькнёт над ней.
      if (lowered && now - leftAt < LEAVE_MS - 20) return;
      if (lowered && keyboardSeen() && now - leftAt < 1200) return;
      return rest();
    }
    // Лист закрыли, а курсор остался в спрятанном поле (на iPhone кнопка курсор не забирает) — убираем курсор сами.
    if (!shown(field)) { field.blur(); return rest(); }
    const seen = keyboardSeen(), early = now - tappedAt < SETTLE_MS;
    if (seen) { seenThisTime = true; if (now - tappedAt < 1500) sighted = true; }
    // Меню возвращается при курсоре в поле только в двух случаях, и оба — когда странице можно верить:
    // клавиатура была и уехала (её закрыли, не убирая курсор) или страница клавиатуры видит, а эта не выехала (внешняя).
    // Иначе считаем, что клавиатура есть, а страница её не видит (окно Claude): меню внизу, пока курсор в видимом поле.
    const gone = !seen && !early && (seenThisTime || sighted);
    slide(!gone);
    if (!watch) watch = setInterval(settle, 200);
  }
  function rest() {
    clearInterval(watch); watch = 0;
    slide(false);
  }
  function begin() { tappedAt = performance.now(); seenThisTime = false; settle(); }
  document.addEventListener('focusin', () => {
    clearTimeout(releaseTimer);
    if (activeEditor()) begin();
  });
  document.addEventListener('focusout', () => {
    clearTimeout(releaseTimer);
    leftAt = performance.now();
    releaseTimer = setTimeout(settle, LEAVE_MS);   // переход между полями — без рывка
  });
  // Курсор уже в поле, клавиатуру закрыли и снова коснулись поля — она выезжает опять.
  document.addEventListener('pointerup', event => {
    const field = activeEditor();
    if (field && event.target instanceof Node && field.contains(event.target)) begin();
  }, true);
  viewport.addEventListener('resize', () => { if (watch) settle(); });
  viewport.addEventListener('scroll', () => { if (watch) settle(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { if (watch) settle(); return; }
    // Ушли из приложения с открытой клавиатурой, а страница её не видит: убираем курсор, чтобы по возвращении
    // меню стояло на месте, даже если телефон клавиатуру не вернёт.
    if (lowered && !sighted) activeEditor()?.blur();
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

  function revealEditor(field, frame, visibleTop, visibleBottom, instant) {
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
      // Поле выросло на строку под пальцами — экран сдвигается на ту же строку сразу, без догоняющей прокрутки.
      if (instant) { scroller._dayKbTo = null; scroller.scrollTop = to; continue; }
      if (scroller._dayKbTo != null && Math.abs(scroller._dayKbTo - to) < 2) continue;  // уже едем туда — не дёргать заново
      scroller._dayKbTo = to;
      try { scroller.scrollTo({ top: to, behavior: 'smooth' }); } catch (_) { scroller.scrollTop = to; }
      setTimeout(() => { if (scroller._dayKbTo === to) scroller._dayKbTo = null; }, 400);
    }
  }

  // Поле заметки растёт вниз вместе с текстом (Астамур, 02.12.2026: «когда текста много, он прячется за границы окна
  // для текста… было бы неплохо, если бы окно вниз раскрывалось»). Это заметка раздела и «Заметка дня».
  // Выше 28% экрана поле не растёт, дальше текст прокручивается внутри. Столько помещается над клавиатурой и там,
  // где страница её не видит (окно Claude на iPhone): телефон ставит поле посередине свободного места, и до края
  // клавиатуры остаётся половина этого места.
  const growing = '#note, #wheelNote';
  const fitted = new WeakMap();    // поле → ширина, под которую подогнана высота
  const widths = window.ResizeObserver && new ResizeObserver(entries => {
    for (const { target } of entries) {
      // поле показали или изменилась ширина строки; свою же смену высоты не слушаем
      if (target.clientWidth && target.clientWidth !== fitted.get(target)) requestAnimationFrame(() => fit(target));
    }
  });

  function grows(field) {
    return field instanceof HTMLTextAreaElement && field.matches(growing);
  }

  function fit(field) {
    if (!grows(field)) return;
    if (!fitted.has(field)) { fitted.set(field, 0); widths?.observe(field); }
    if (!field.clientWidth) return;                          // поле спрятано: подгоним, когда покажут
    const style = getComputedStyle(field);
    const gap = parseFloat(style.getPropertyValue('--happy-space-16')) || 0;
    const edges = style.boxSizing === 'border-box'
      ? field.offsetHeight - field.clientHeight
      : -(parseFloat(style.paddingTop) + parseFloat(style.paddingBottom));
    const cap = Math.min(Math.round(tallest * 0.28), viewport.height - 2 * gap);
    // Чтобы узнать высоту текста, поле на миг сжимается: экран под ним при этом не должен прыгнуть.
    const scrollers = [];
    for (let el = field.parentElement; el; el = el.parentElement) if (el.scrollTop) scrollers.push([el, el.scrollTop]);
    const inner = field.scrollTop;
    field.style.resize = 'none';
    field.style.height = 'auto';
    const need = field.scrollHeight + edges;
    field.style.height = Math.min(need, cap) + 'px';
    field.style.overflowY = need > cap ? 'auto' : 'hidden';
    if (field.scrollTop !== inner) field.scrollTop = inner;
    for (const [el, top] of scrollers) {
      if (el.scrollTop === top) continue;
      el.scrollTop = top;
      el._dayKbTo = null;                                    // плавная прокрутка к полю прервана — пусть начнётся заново
    }
    fitted.set(field, field.clientWidth);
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
    const instant = typing;
    typing = false;
    const field = activeEditor();
    const frame = field?.closest(frames);
    const visibleHeight = viewport.height;
    fit(field);
    const layout = document.body.getBoundingClientRect();
    if (window.innerWidth !== tallestWidth) { tallestWidth = window.innerWidth; tallest = window.innerHeight; }   // повернули телефон
    tallest = Math.max(tallest, window.innerHeight);
    if (!frame || Math.abs(viewport.scale - 1) > 0.01 || layout.height - visibleHeight <= 1) {
      fitFrame(null);
      const shrink = tallest - window.innerHeight;
      // Растущее поле держим в окне целиком и без видимой клавиатуры: в окне Claude низ окна как раз и есть её край.
      if (field && frame && (shrink > 120 || grows(field))) revealEditor(field, frame, viewport.offsetTop, viewport.offsetTop + visibleHeight, instant);
      return;
    }
    const visibleTop = viewport.offsetTop;
    const visibleBottom = visibleTop + visibleHeight;
    const top = Math.max(0, Math.ceil(visibleTop - layout.top));
    const bottom = Math.max(0, Math.ceil(layout.bottom - visibleBottom));
    fitFrame(frame, top, bottom, Math.max(0, layout.height - top - bottom));
    revealEditor(field, frame, visibleTop, visibleBottom, instant);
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
    if (grows(event.target)) { fit(event.target); typing = true; schedule(); }
    else if (fittedFrame && event.target.isContentEditable) schedule();
  });
  document.addEventListener('focusin', event => fit(event.target));
  window.DayKeyboard = { fit };   // значение поля поменяли из кода — подогнать высоту
  schedule();
})();
