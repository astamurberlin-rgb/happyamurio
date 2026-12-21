/* Клавиатура телефона — один код для Day, Meal и Sport (Астамур, 02.12.2026: «как в обычных чатах… всё на своём месте»).
   Общий файл: названий экранов приложений в нём нет. Эталон принят в Meal; подключён в Meal, Day и Sport.
   Раздел в дизайн-системе — «Клавиатура телефона».

   Что делает:
   1. Курсор встал в поле на телефоне — нижняя зона (меню, круглая кнопка, полосы над меню) скрыта сразу и никуда не едет.
      Клавиатура ушла — всё проявляется на своём месте: сначала меню с микрофоном, за ним диски (Day).
   2. Главный экран подгоняется под видимую часть: верх не обрезан, строка ввода чата стоит прямо над клавиатурой.
   3. Поле на главном экране подтягивается ровно настолько, чтобы его было видно. Поля в верхней части экран не двигают.
   4. Поле с пометкой растёт вместе с текстом до своего предела, дальше текст прокручивается внутри.
   5. Переписка с пометкой остаётся на последнем сообщении, когда место над клавиатурой меняется.

   Как приложение подключает (всё — пометками в разметке, своего кода не нужно):
     data-happy-kb="menu"      — скрыть при клавиатуре, вернуть первым (нижнее меню вместе с микрофоном, полосы над ним);
     data-happy-kb="button"    — скрыть при клавиатуре, вернуть вторым (то, что рисуется поверх меню: в Day диск
                                 «Сохранить» и колесо; Астамур, 02.12.2026: «сперва меню и микрофон, потом диски»);
     data-happy-kb-frame       — главный экран приложения: подгоняется под видимую часть. Нижние листы не сжимаются:
                                 они сами встают над клавиатурой (data-happy-kb-own);
     data-happy-grow           — поле растёт с текстом до max-height из стилей;
     data-happy-kb-end         — переписка: держать у последнего сообщения;
     data-happy-kb-frame="under" + data-happy-kb-bar на строке ввода — чат Meal: пока курсор в строке ввода,
                                 главный экран не сжимается и уходит под клавиатуру, строка ввода стоит над ней;
     Без пометок: любое поле в области с прокруткой (экран, страница, лист, карточка) остаётся под клавиатурой
                                 вместе с ней: телефон страницу не толкает, строку с полем поднимает сам код.
     data-happy-kb-own         — исключение: слой ведёт себя при клавиатуре сам, общий код его поля не трогает.
   На <html>: класс happy-kb — курсор в поле на телефоне; happy-kb-seen — страница видит клавиатуру;
   happy-kb-back — нижняя зона возвращается; --happy-kb-top и --happy-kb-bottom — сколько окна сверху и снизу не видно.
   Числа пишутся, только если у приложения есть главный экран с пометкой data-happy-kb-frame: без него их некому читать
   (Sport), а каждая запись числа на <html> заставляет телефон заново считать стили всей страницы.
   Стили — happy-keyboard.css (общее); своё у приложения — в его стилях, по тем же классам на <html>.

   Цвет под страницей. Зону вокруг полоски со стрелками и в углах клавиатуры iPhone закрашивает сам, ровным цветом:
   Safari 26 берёт его у закреплённой полосы, которая касается нижнего края страницы, иначе — основной цвет страницы
   (так описывают разработчики; официального описания Apple нет). Поэтому, пока курсор в поле:
   · у нижнего края видимой части лежит полоса цвета низа нашего фона, поверх экранов;
   · основной цвет страницы на это время — тот же цвет низа (проба Астамура в Safari 02.12.2026: одной полосы, лежавшей
     под экранами, телефону не хватило — зона осталась основного цвета). Пометка data-happy-kb-strip-only на <html>
     оставляет одну полосу — так пробуют, хватает ли её.
   В чате под клавиатурой (data-happy-kb-bar) — только основной цвет страницы, без полосы (19.12.2026).
   На iOS 26 полоска со стрелками и галочкой лежит поверх страницы: строка ввода чата стоит выше неё (GLASS_BAR, 20.12.2026).
   Так только на главном экране. Когда поверх открыт лист или другой слой, и там, где главного экрана с пометкой нет
   (Sport), цвет не трогаем: зону красит сам телефон.
   Цвет считается из фона, который сейчас на странице (свой у приложения или выбранная тема), — настраивать нечего.
   Градиент туда продлить нельзя. */
(() => {
  if (window.HappyKeyboard) return;
  const root = document.documentElement;
  const viewport = window.visualViewport;
  const textInputTypes = new Set(['text', 'search', 'email', 'password', 'tel', 'url', 'number']);
  const touch = window.matchMedia?.('(pointer: coarse)');
  const SEEN_KEY = 'happy-keyboard-seen';
  const SETTLE_MS = 900;         // за это время клавиатура успевает выехать и сообщить о себе
  const LEAVE_MS = 150;          // курсор ушёл из поля — нижняя зона начинает возвращаться почти сразу; пауза только на переход между полями
  const KEYBOARD_MIN = 150;      // меньшее сжатие — не клавиатура (панели браузера, окно просмотра во весь экран и обратно)
  // iOS 26: полоска со стрелками и галочкой над клавиатурой стала плавающей и лежит поверх страницы — телефон не вычитает
  // её из видимой части, и строка ввода чата оказывалась под ней (снимок Астамура с пробной копии, 20.12.2026). Спрятать
  // полоску из кода страницы нельзя, поэтому строку ввода ставим выше на её высоту (по снимку — 58 точек вместе с зазором).
  const GLASS_BAR = (() => {
    const ua = navigator.userAgent || '';
    const ios = /iP(hone|od|ad)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!ios) return 0;
    const version = ua.match(/Version\/(\d+)/);   // Safari пишет свою версию; значок «Домой» её не пишет — там версия системы (на iOS 26 она застыла на 18_6)
    return (version ? +version[1] >= 26 : /OS (1[89]|[2-9]\d)_/.test(ua)) ? 58 : 0;
  })();

  let lowered = false, watch = 0, releaseTimer = 0, tappedAt = 0, leftAt = 0, pending = 0, typing = false;
  let tallest = window.innerHeight, tallestWidth = window.innerWidth;
  let seenThisTime = false;      // страница видела клавиатуру с тех пор, как курсор встал в это поле
  // Странице можно верить, если она хоть раз видела, как после касания поля выехала клавиатура, или открыта значком
  // с экрана «Домой». Иначе считаем, что клавиатура есть, а страница её не видит (окно Claude).
  let sighted = navigator.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches || remembered();
  let framed = [];               // слои, подогнанные под видимую часть
  let box = null;                // сколько окна не видно: {top, bottom}
  let held = false;              // идёт работа с полем: экран можно подгонять под видимую часть
  let inset = null;              // под что экран подогнан сейчас: {top, bottom} или ничего
  let windowTells = false;       // здесь клавиатура сжимает само окно
  let stay = false;              // главный экран с пометкой data-happy-kb-frame="under" остаётся под клавиатурой, курсор в строке ввода
  let loweredAt = 0;             // когда курсор встал в поле
  const GUESS_MS = 1500;         // столько ждём числа клавиатуры, пока строка ввода стоит по прошлой высоте
  let beneath = false;           // курсор в поле раздела, который остаётся под клавиатурой (data-happy-kb-under): экран не сжимаем
  const nudge = { top: 0, bottom: 0 };   // поправка: на сколько слой встал мимо видимой части
  let nudges = 0;                // сколько раз поправляли за эту клавиатуру (чтобы не гоняться за числами без конца)

  function remembered() { try { return localStorage.getItem(SEEN_KEY) === '1'; } catch (_) { return false; } }
  function remember() {
    if (sighted) return;
    sighted = true;
    try { localStorage.setItem(SEEN_KEY, '1'); } catch (_) {}
  }
  function phone() { return !!touch?.matches && navigator.maxTouchPoints > 0; }

  function activeEditor() {
    const field = document.activeElement;
    if (!field || field.matches(':disabled, [readonly], [inputmode="none"]')) return null;
    if (field instanceof HTMLInputElement) return textInputTypes.has(field.type) ? field : null;
    return field instanceof HTMLTextAreaElement || field.isContentEditable ? field : null;
  }
  function shown(field) {        // поле не спрятано вместе со своим листом
    if (!field.isConnected) return false;
    if (field.checkVisibility && !field.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
    const r = field.getBoundingClientRect();
    return r.width > 0 || r.height > 0;
  }

  // ── полоса с часами ──
  // У значка на экране «Домой» страница идёт под полосу с часами, и экраны отступают сверху на безопасную зону.
  // При клавиатуре телефон сдвигает видимую часть, и безопасная зона сверху у страницы обнуляется, хотя часы на месте
  // (проба Астамура со значка 02.12.2026: заголовок чата заехал под часы). Помним зону в покое и возвращаем потерянное.
  let gauge = null, restSafeTop = 0, lost = 0;
  function safeTop() {
    if (!gauge && document.body) {
      gauge = document.createElement('div');
      gauge.setAttribute('aria-hidden', 'true');
      gauge.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;padding-top:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none';
      document.body.appendChild(gauge);
    }
    return gauge ? parseFloat(getComputedStyle(gauge).paddingTop) || 0 : 0;
  }

  // ── видимая часть окна ──
  function measure() {
    if (window.innerWidth !== tallestWidth) { tallestWidth = window.innerWidth; tallest = window.innerHeight; }   // повернули телефон
    tallest = Math.max(tallest, window.innerHeight);
    box = null;
    if (viewport && Math.abs(viewport.scale - 1) <= 0.01) {
      const top = Math.max(0, Math.round(viewport.offsetTop));
      const bottom = Math.max(0, Math.round(root.clientHeight - viewport.offsetTop - viewport.height));
      if (top + bottom > 1) box = { top, bottom };
    }
    const safe = safeTop();
    if (!box) restSafeTop = safe;
    if (box && box.top + box.bottom > KEYBOARD_MIN) cutSeen = box.top + box.bottom;
    // Клавиатуры нет совсем — и окно, и видимая часть в покое: при следующем открытии заново решаем, чему верить (keyboardSeen).
    // Телефон в одной и той же странице ведёт себя по-разному: то сжимает само окно, то только видимую часть (снимки Астамура
    // из Safari 03.12.2026: окно 695 при «видно 391», позже — окно 570). Раз и навсегда запомненное «верим окну» во второй раз
    // прятало бы клавиатуру от страницы: в облачной пробе меню через секунду возвращалось при открытой клавиатуре.
    if (windowTells && tallest - window.innerHeight <= KEYBOARD_MIN && !(box && box.top + box.bottom > KEYBOARD_MIN)) windowTells = false;
    // Экран трогаем только во время работы с полем: с момента, когда курсор встал в поле, и до тех пор, пока клавиатура
    // не уедет совсем. Видимая часть сжимается и без нас — системный лист паролей, панели браузера, клавиатура, которая
    // ещё уходит, когда страница уже открывается заново, — и тогда экран стоит как стоял (Астамур, 02.12.2026:
    // «пляшет даже смайлик загрузки»).
    if (lowered) held = true; else if (!keyboardSeen()) held = false;
    const fit = inset = held && keyboardSeen() ? box : null;
    const was = beneath;
    stay = stays();
    beneath = stay || keeps();
    if (was !== beneath && lowered) floor(true);   // телефон сдвинул страницу, вернуть не вышло — прежний порядок, с цветом под страницей
    lost = fit ? Math.max(0, Math.round(restSafeTop - safe)) : 0;
    if (!fit) { nudge.top = nudge.bottom = 0; nudges = 0; }
    place();
    root.classList.toggle('happy-kb-seen', held && keyboardSeen());
  }
  function place() {             // числа, по которым встают слои, строка ввода и полоса
    root.classList.toggle('happy-kb-under', stay);
    if (stay) {
      // Главный экран остаётся под клавиатурой: верх на месте, строка ввода встаёт над клавиатурой. Пока клавиатура не
      // сообщила о себе, берём её прошлую высоту (в первый раз — 45 % окна), чтобы строка ехала вверх вместе с ней.
      // Клавиатура сжала само окно (встроенное окно другого приложения) — строка ввода уже у его нижнего края, угадывать нечего.
      const waiting = !inset && performance.now() - loweredAt < GUESS_MS && tallest - window.innerHeight <= KEYBOARD_MIN;
      const up = !!inset || waiting || tallest - window.innerHeight > KEYBOARD_MIN;
      const bottom = (inset ? inset.bottom : waiting ? cutSeen || Math.round(root.clientHeight * 0.45) : 0) + (up ? GLASS_BAR : 0);
      root.style.setProperty('--happy-kb-top', '0px');
      root.style.setProperty('--happy-kb-bottom', bottom + 'px');
    } else if (inset && !beneath && layers().length) {
      root.style.setProperty('--happy-kb-top', inset.top + lost + nudge.top + 'px');
      root.style.setProperty('--happy-kb-bottom', inset.bottom + nudge.bottom + 'px');
    } else {
      root.style.removeProperty('--happy-kb-top');
      root.style.removeProperty('--happy-kb-bottom');
    }
  }
  function keyboardSeen() {      // страница видит клавиатуру: сжалось само окно или видимая часть
    // Где клавиатура сжимает само окно (Safari и значок на iOS 26: окно 695 → 365), верим окну: когда клавиатура
    // уходит, окно возвращается сразу, а видимая часть ещё какое-то время сообщает старые числа (проба Астамура
    // 02.12.2026: «окно 695 · видно 365» — экран на миг оставался сжатым, внизу была видна полоска).
    const shrunk = tallest - window.innerHeight > KEYBOARD_MIN;
    if (shrunk) windowTells = true;   // на время этой клавиатуры; сбрасывается в measure(), когда клавиатуры нет совсем
    if (windowTells) return shrunk;
    return !!box && box.top + box.bottom > KEYBOARD_MIN;
  }

  // ── нижняя зона: скрыта, пока курсор в поле ──
  function slide(on) {
    if (on === lowered) return;
    lowered = on;
    if (on) restY = window.scrollY; else backFor = null;
    root.classList.toggle('happy-kb', on);
    root.classList.toggle('happy-kb-back', !on);
    if (on) { loweredAt = performance.now(); setTimeout(schedule, GUESS_MS + 50); }
    stay = stays();
    beneath = stay || keeps();
    place();
    floor(on);
    if (on) toEnd(); else unpad();
  }

  // ── цвет под страницей ──
  let strip = null, painted = [];
  function floor(on) {
    // Чат под клавиатурой (строка ввода с пометкой data-happy-kb-bar): основной цвет страницы — цвет низа фона, без полосы.
    // Иначе телефон красил зону вокруг клавиатуры основным цветом страницы — в Meal бордовая накладка (Астамур 19.12.2026).
    // Полосу не кладём: она легла бы поперёк переписки над клавиатурой. Последнее слово — за пробой на iPhone.
    const color = on && document.body && (stay || !beneath && bare()) ? floorColor() : '';
    if (strip && color === strip.style.backgroundColor) return;
    if (!strip && color && painted.length && color === root.style.backgroundColor) return;
    // Полоса ставится заново при каждой смене цвета: цвет у неё телефон читает в момент появления.
    strip?.remove();
    strip = null;
    for (const [el, value, priority] of painted) {            // основной цвет страницы — как был
      if (value) el.style.setProperty('background-color', value, priority); else el.style.removeProperty('background-color');
    }
    painted = [];
    if (!color) return;
    if (stay || !root.hasAttribute('data-happy-kb-strip-only')) {
      // Цвет кладётся под картинку фона, поэтому на вид страница не меняется. Где фон задан одним цветом без картинки
      // (у <body> при выбранной теме он прозрачный), не трогаем — иначе закрасили бы сам фон.
      for (const el of [root, document.body]) {
        if (el === document.body && getComputedStyle(el).backgroundImage === 'none') continue;
        painted.push([el, el.style.getPropertyValue('background-color'), el.style.getPropertyPriority('background-color')]);
        el.style.setProperty('background-color', color, 'important');
      }
    }
    // Строка ввода чата (data-happy-kb-bar) — полосы нет ни в каком случае: она ложилась ровной бордовой полосой под строку
    // ввода, на переписку (проба Астамура в лаборатории 20.12.2026: «как будто бы мы ее туда поставили»).
    const field = activeEditor();
    if (stay || (field && barOf(field))) return;
    strip = document.createElement('div');
    strip.className = 'happy-kb-floor';
    strip.setAttribute('aria-hidden', 'true');
    strip.style.backgroundColor = color;
    document.body.prepend(strip);
  }
  // Цвет подкладываем, только когда у нижнего края видимой части виден сам фон приложения — открыт главный экран.
  // Поверх лежит лист или другой слой (у него свой цвет), либо главного экрана с пометкой у приложения нет (Sport) —
  // не трогаем: полоса цвета фона легла бы поперёк листа (проба Астамура 02.12.2026, Sport, лист замеров: «странный
  // синий зазор» и в Safari, и со значка). Там зону под страницей телефон красит сам.
  function bare() {
    const main = layers()[0];
    if (!main) return false;
    const box = main.getBoundingClientRect();
    let covered = 0;
    for (const x of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const top = document.elementsFromPoint(box.left + box.width * x, box.bottom - 2).find(el => el !== strip);
      if (top && top !== root && top !== document.body && !main.contains(top)) covered++;
    }
    return covered < 3;
  }
  function floorColor() {          // цвет фона страницы у нижнего края видимой части: среднее по пяти точкам
    const hidden = inset ? inset.bottom : 0;                     // клавиатура накрыла низ страницы — берём цвет там, где страница кончается на экране
    // Фон лежит на <body>, на слое .bg сразу под ним (так в Sport и у тем) или на <html>.
    for (const el of [document.body, document.querySelector('body > .bg'), root].filter(Boolean)) {
      const image = getComputedStyle(el).backgroundImage, w = el.clientWidth || window.innerWidth, h = el.clientHeight || window.innerHeight;
      const sum = [0, 0, 0];
      let n = 0;
      for (const x of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        const c = colorAt(image, w, h, w * x, h - hidden - 0.5);
        if (!c) break;
        for (let i = 0; i < 3; i++) sum[i] += c[i];
        n++;
      }
      if (n === 5) return 'rgb(' + sum.map(v => Math.round(v / n)).join(', ') + ')';
    }
    for (const el of [document.body, root]) {                // фон без градиента — его цвет
      const color = getComputedStyle(el).backgroundColor;
      if (channels(color)?.[3] > 0.99) return color;
    }
    return '';
  }
  function channels(color) {       // «rgb(70, 39, 71)» → [70, 39, 71, 1]
    if (/^\s*transparent\s*$/.test(color || '')) return [0, 0, 0, 0];
    const m = /rgba?\(([^)]+)\)/.exec(color || '');
    if (!m) return null;
    const v = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
    return v.length >= 3 && v.every(Number.isFinite) ? [v[0], v[1], v[2], v.length > 3 ? v[3] : 1] : null;
  }
  function layersOf(image) {       // слои фона: запятые внутри скобок не делят
    const list = [];
    let depth = 0, from = 0;
    for (let i = 0; i < image.length; i++) {
      const ch = image[i];
      if (ch === '(') depth++; else if (ch === ')') depth--;
      else if (ch === ',' && !depth) { list.push(image.slice(from, i).trim()); from = i + 1; }
    }
    list.push(image.slice(from).trim());
    return list;
  }
  function stopsOf(text) {
    const stops = [...text.matchAll(/(rgba?\([^)]+\)|transparent)(?:\s+(-?[\d.]+)%)?/g)].map(m => ({ color: channels(m[1]), at: m[2] === undefined ? null : +m[2] }));
    if (!stops.length || stops.some(s => !s.color)) return null;
    stops.forEach((s, i) => { if (s.at === null) s.at = stops.length > 1 ? i * 100 / (stops.length - 1) : 0; });
    return stops;
  }
  function along(stops, t) {       // цвет на линии градиента; прозрачность смешивается, как в CSS
    let lo = stops[0], hi = stops[stops.length - 1];
    if (t <= lo.at) hi = lo; else if (t >= hi.at) lo = hi;
    else for (let i = 1; i < stops.length; i++) if (t <= stops[i].at) { lo = stops[i - 1]; hi = stops[i]; break; }
    const k = hi.at > lo.at ? (t - lo.at) / (hi.at - lo.at) : 0;
    const alpha = lo.color[3] + (hi.color[3] - lo.color[3]) * k;
    const part = i => lo.color[i] * lo.color[3] + (hi.color[i] * hi.color[3] - lo.color[i] * lo.color[3]) * k;
    return alpha > 0 ? [part(0) / alpha, part(1) / alpha, part(2) / alpha, alpha] : [0, 0, 0, 0];
  }
  function colorAt(image, w, h, x, y) {
    // Фон — основа (линейный градиент, последний слой) и свечения поверх неё (радиальные). Слой, который не разобрать,
    // пропускаем; без основы цвета нет.
    let color = null;
    for (const layer of layersOf(image || '').reverse()) {
      const stops = stopsOf(layer);
      if (!stops) continue;
      let over = null;
      if (layer.startsWith('linear-gradient(')) {
        const deg = /^linear-gradient\(\s*(-?[\d.]+)deg/.exec(layer);
        const a = (deg ? +deg[1] : 180) * Math.PI / 180;     // без угла градиент идёт сверху вниз
        const length = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
        over = along(stops, length ? (0.5 + ((x - w / 2) * Math.sin(a) - (y - h / 2) * Math.cos(a)) / length) * 100 : 100);
      } else {
        const m = /^radial-gradient\(\s*(?:ellipse\s+)?([\d.]+)%\s+([\d.]+)%\s+at\s+(-?[\d.]+)%\s+(-?[\d.]+)%/.exec(layer);
        if (!m || !+m[1] || !+m[2]) continue;
        over = along(stops, Math.hypot((x - w * m[3] / 100) / (w * m[1] / 100), (y - h * m[4] / 100) / (h * m[2] / 100)) * 100);
      }
      if (!color) { if (over[3] > 0.99) color = over.slice(0, 3); continue; }
      color = color.map((v, i) => v + (over[i] - v) * over[3]);
    }
    return color;
  }
  // Возврат закончен, когда проявилось всё (кнопка идёт второй); длительности — только в стилях.
  document.addEventListener('animationend', event => {
    if (event.animationName !== 'happy-kb-in' || !root.classList.contains('happy-kb-back')) return;
    const going = document.getAnimations?.().some(a => a.animationName === 'happy-kb-in' && a.playState !== 'finished');
    if (!going) root.classList.remove('happy-kb-back');
  });
  function settle() {
    const now = performance.now(), field = activeEditor();
    if (!field || !phone()) {
      // Курсор ушёл из поля — нижняя зона возвращается, не дожидаясь, пока уедет клавиатура (Астамур, 02.12.2026:
      // «на какой-то момент его просто нет, и это смущает… чтобы уже начинался возврат футера»).
      if (lowered && now - leftAt < LEAVE_MS - 20) return;
      return rest();
    }
    // Лист закрыли, а курсор остался в спрятанном поле (на iPhone кнопка курсор не забирает) — убираем курсор сами.
    if (!shown(field)) { field.blur(); return rest(); }
    const seen = keyboardSeen(), soon = now - tappedAt < SETTLE_MS;
    if (seen) { seenThisTime = true; if (now - tappedAt < 1500) remember(); }
    // Нижняя зона возвращается при курсоре в поле только когда странице можно верить: клавиатура была и уехала
    // (её закрыли, не убирая курсор) или страница клавиатуры видит, а эта не выехала (внешняя).
    const gone = !seen && !soon && (seenThisTime || sighted);
    slide(!gone);
    if (!watch) watch = setInterval(settle, 200);
  }
  function rest() {
    clearInterval(watch); watch = 0;
    slide(false);
  }
  function begin() { tappedAt = performance.now(); seenThisTime = false; settle(); }

  document.addEventListener('focusin', event => {
    clearTimeout(releaseTimer);
    fit(event.target);
    if (activeEditor()) begin();
    if (lowered) floor(true);      // курсор перешёл в другое поле — оно может быть уже в листе
    schedule();
  });
  document.addEventListener('focusout', () => {
    clearTimeout(releaseTimer);
    leftAt = performance.now();
    releaseTimer = setTimeout(settle, LEAVE_MS);   // переход между полями — без рывка
    schedule();
  });
  // Курсор уже в поле, клавиатуру закрыли и снова коснулись поля — она выезжает опять. Ждём конца касания (click):
  // строка ввода при этом переезжает, и если сдвинуть её раньше, конец касания придётся мимо поля и заберёт курсор.
  document.addEventListener('click', event => {
    const field = activeEditor();
    if (field && event.target instanceof Node && field.contains(event.target)) begin();
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { if (watch) settle(); return; }
    // Ушли из приложения с открытой клавиатурой, а страница её не видит: убираем курсор, чтобы по возвращении
    // меню стояло на месте, даже если телефон клавиатуру не вернёт.
    if (lowered && !sighted) activeEditor()?.blur();
  });
  // Видимая часть изменилась: числа, нижняя зона и слои меняются в одном кадре.
  function changed() {
    measure();
    if (watch) settle();
    frame();
    if (lowered) floor(true);      // видимая часть сдвинулась — цвет у её нижнего края мог стать другим
    schedule();
  }
  viewport?.addEventListener('resize', changed);
  viewport?.addEventListener('scroll', changed);
  window.addEventListener('resize', changed);

  // ── видимая часть в числах страницы ──
  // Safari на iPhone меряет элементы от верха видимой части, остальные браузеры — от верха окна (проба Астамура
  // в Safari 02.12.2026: окно 365, сдвиг 330, а строка ввода у страницы «на −31»). Чтобы не гадать, считаем от самой
  // страницы: где её начало в этих числах, там и точка отсчёта. Своих элементов в страницу модуль не добавляет.
  function visible() {
    if (!viewport) return [0, window.innerHeight];
    const top = viewport.pageTop + root.getBoundingClientRect().top;
    return [top + lost, top + viewport.height];
  }

  // ── слои под видимую часть ──
  // Под видимую часть подгоняется только то, что приложение пометило само (главный экран с чатом). Листы, страницы
  // входа, профиля и целей не трогаем: у них кнопки стоят у низа и поднялись бы вместе с краем (Астамур, 02.12.2026:
  // «было ровно, а сейчас все кнопки наверх поднимаются»). Поле на таких экранах телефон показывает сам.
  function layers() { return [...document.querySelectorAll('[data-happy-kb-frame]')]; }
  function frame() {
    const list = inset && !beneath ? layers() : [];
    for (const el of framed) if (!list.includes(el)) el.classList.remove('happy-kb-frame');
    for (const el of list) el.classList.add('happy-kb-frame');
    framed = list;
    // Сверяем: слой и правда встал в видимую часть? У значка на экране «Домой» iOS 26 считает закреплённые слои от другой
    // высоты, чем сообщает странице (проба Астамура 02.12.2026: экран встал на высоту полосы с часами выше, заголовок чата
    // оказался под ней). Числа телефона не угадываем — меряем, куда слой встал, и сдвигаем на разницу.
    if (!inset || !list.length || nudges >= 4) return;
    const at = list[0].getBoundingClientRect(), [top, bottom] = visible();
    const up = Math.round(top - at.top), down = Math.round(at.bottom - bottom);
    if (Math.abs(up) <= 1 && Math.abs(down) <= 1) return;
    nudge.top += up;
    nudge.bottom += down;
    nudges++;
    place();
  }

  // ── поле видно над клавиатурой ──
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
  function reveal(field, visibleTop, visibleBottom, instant) {
    const gap = space(field);
    // Прокручиваем открытый экран или содержимое листа. Остальное окно остаётся на месте.
    for (let scroller = field.parentElement; scroller && scroller !== root; scroller = scroller.parentElement) {
      if (scroller.scrollHeight <= scroller.clientHeight ||
          !['auto', 'scroll'].includes(getComputedStyle(scroller).overflowY)) continue;
      const edge = scroller.getBoundingClientRect().top + scroller.clientTop;
      const top = Math.max(edge, visibleTop) + gap;
      const bottom = Math.min(edge + scroller.clientHeight, visibleBottom) - gap;
      if (bottom <= top) continue;
      const rect = editorRect(field, bottom - top);
      if (rect.top >= top && rect.bottom <= bottom) continue;
      // Поле не ставим в центр рывком, а мягко доводим ровно до видимого края (Астамур, 01.12.2026).
      const shift = rect.height > bottom - top || rect.top < top ? rect.top - top : rect.bottom - bottom;
      const to = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, scroller.scrollTop + shift));
      if (Math.abs(to - scroller.scrollTop) < 2) continue;
      // Поле выросло на строку под пальцами — экран сдвигается на ту же строку сразу, без догоняющей прокрутки.
      if (instant) { scroller._happyKbTo = null; scroller.scrollTop = to; continue; }
      if (scroller._happyKbTo != null && Math.abs(scroller._happyKbTo - to) < 2) continue;   // уже едем туда — не дёргать заново
      scroller._happyKbTo = to;
      try { scroller.scrollTo({ top: to, behavior: 'smooth' }); } catch (_) { scroller.scrollTop = to; }
      setTimeout(() => { if (scroller._happyKbTo === to) scroller._happyKbTo = null; }, 400);
    }
  }
  function space(el) { return parseFloat(getComputedStyle(el).getPropertyValue('--happy-space-16')) || 0; }

  function update() {
    pending = 0;
    const instant = typing;
    typing = false;
    const field = activeEditor();
    measure();
    frame();
    if (!field) return;
    fit(field);
    if (direct && barOf(field)) {
      back(field);
      // место под перепиской выросло на высоту клавиатуры — держим её конец
      if (stay) for (const [log, was] of logs) if (log.clientHeight && atEnd(was)) { log.scrollTop = log.scrollHeight; note(log); }
    }
    if (under(field, instant)) return;
    // Страница клавиатуры не видит (окно Claude): двигать нечего — кроме растущего поля, его держим в окне целиком:
    // низ окна там как раз и есть край клавиатуры.
    // Подтягиваем поле только на главном экране (он подогнан под видимую часть) и растущее поле; на листах и страницах
    // входа, профиля и целей поле показывает сам телефон, как и раньше.
    const ours = !!field.closest('[data-happy-kb-frame]');
    if ((ours && (inset || tallest - window.innerHeight > 120)) || grows(field)) { const [top, bottom] = visible(); reveal(field, top, bottom, instant); }
  }
  function schedule() { if (!pending) pending = requestAnimationFrame(update); }

  // ── раздел, который остаётся под клавиатурой (data-happy-kb-under) ──
  // Раздел с прокруткой внутри — в Sport карточка тренировки и экран тренировки. Астамур, 03.12.2026, снимки из Safari:
  // «если поле ввода внизу — некрасиво… если вверху, то всё норм». Поле внизу телефон сам толкает вверх до упора, раздел
  // кончается ровно у края клавиатуры, а дальше Safari наши закреплённые слои не рисует. Поле вверху телефон почти не
  // двигает — и раздел красиво уходит под пилюлю адреса и клавиатуру.
  // Поэтому здесь телефон страницу не толкает совсем: курсор в поле ставим сами, с пометкой preventScroll (с ней Safari
  // к полю не подъезжает — так в коде его движка, WKContentView _zoomToRevealFocusedElement; официального описания нет),
  // а строку с полем поднимаем над клавиатурой прокруткой внутри раздела. Чтобы поднять можно было и последние строки, на
  // время клавиатуры у области прокрутки добавляется место снизу — на ту высоту, что закрыта клавиатурой. Пока клавиатура
  // не сообщила о себе, берём её прошлую высоту (в первый раз — 45 % окна): строка едет вверх вместе с клавиатурой.
  // Во вложенном окне (окно просмотра Claude) страницу поднимает само приложение — там всё по-старому.
  const direct = (() => { try { return window.self === window.top; } catch (_) { return false; } })();
  let cutSeen = 0;                 // сколько окна закрыла клавиатура в прошлый раз
  const padded = new Map();        // область прокрутки → как у неё было записано место снизу
  // Правило одно на все экраны, страницы и листы (Астамур, 04.12.2026: «логичнее сделать все, а если надо какую-то
  // по другому то исключения. Иначе они будут вылазить: на одной есть, на другой нет»): любое поле в области с
  // прокруткой остаётся под клавиатурой вместе с ней. Пометка data-happy-kb-under больше не нужна (старые не мешают).
  // Исключения — пометка data-happy-kb-own на слое, который ведёт себя при клавиатуре сам (нижние листы встают над
  // ней), и строка ввода чата (data-happy-kb-bar). Страница, которая прокручивается целиком (body), — как раньше.
  function underOf(el) {
    if (!el?.closest || el.closest('[data-happy-kb-own]') || el.closest('[data-happy-kb-bar]')) return null;
    return el.closest('[data-happy-kb-under]') || document.body;
  }
  function scrollerOf(field, area) {   // что прокручивается вокруг поля внутри раздела
    for (let el = field.parentElement; el; el = el.parentElement) {
      if (el === document.body) break;
      if (['auto', 'scroll'].includes(getComputedStyle(el).overflowY)) return el;
      if (el === area) break;
    }
    return null;
  }
  function pad(scroller, extra) {
    let was = padded.get(scroller);
    if (!was) {
      if (!extra) return;
      was = { value: scroller.style.getPropertyValue('padding-bottom'), priority: scroller.style.getPropertyPriority('padding-bottom'),
        base: parseFloat(getComputedStyle(scroller).paddingBottom) || 0, room: scroller.clientHeight };
      padded.set(scroller, was);
    }
    // Место снизу не больше самой области: иначе область в гибкой раскладке вытянулась бы за свой раздел.
    const value = was.base + Math.max(0, Math.min(extra, was.room - was.base - space(scroller))) + 'px';
    if (scroller.style.getPropertyValue('padding-bottom') !== value) scroller.style.setProperty('padding-bottom', value, 'important');
  }
  function unpad(keep) {
    for (const [scroller, was] of padded) {
      if (scroller === keep) continue;
      if (was.value) scroller.style.setProperty('padding-bottom', was.value, was.priority); else scroller.style.removeProperty('padding-bottom');
      padded.delete(scroller);
    }
  }
  // Телефон всё-таки вытолкнул страницу до упора (низ экрана — у самого края клавиатуры): так бывает, когда к полю
  // перешли стрелками на полоске над клавиатурой, и может быть у значка на экране «Домой». Тогда раздел под клавиатурой
  // не остаётся, и действует прежний порядок: главный экран подгоняется под видимую часть, зона под ним — цвета низа фона.
  // Считается только то, что телефон сделал сам, пока клавиатура выезжает или курсор переходит в другое поле (PUSH_MS).
  // Позже видимую часть двигает уже палец — человек листает страницу при открытой клавиатуре, и порядок на ходу не меняем
  // (Астамур, 04.12.2026, замеры тела в Meal: «когда прокручиваешь таблицу… часть её пропадает, потом появляется»).
  const PUSH_MS = 1500;
  let pushedField = null;
  document.addEventListener('focusin', () => { pushedField = null; }, true);
  function early() { return performance.now() - tappedAt < PUSH_MS; }   // tappedAt: курсор встал в поле или поля коснулись снова
  function pushed() {
    const now = !!inset && inset.bottom < 1 && inset.top >= 1;
    if (!now) return false;
    const field = activeEditor();
    if (early()) pushedField = field;
    return !!field && pushedField === field;
  }
  // Курсор ушёл из поля такого раздела, а клавиатура ещё уезжает: экран не сжимаем и в эти мгновения — иначе он на миг
  // обрезается по краю клавиатуры, которой уже почти нет (тот же снимок Астамура 04.12.2026: меню вернулось, таблица
  // обрезана посреди экрана).
  let underHeld = false;
  function keeps() {
    if (underNow()) return underHeld = true;
    if (!held || activeEditor()) underHeld = false;
    return underHeld;
  }
  // Телефон страницу всё-таки сдвинул, хотя его просили не подъезжать (Sport, экран тренировки и лист упражнения —
  // снимки Астамура 03.12.2026: «сдвиг 304 · снизу 0»). Возвращаем страницу на место, где она стояла до клавиатуры:
  // раздел снова лежит под клавиатурой, а строку поднимаем прокруткой внутри него. Не больше трёх раз на одно поле,
  // чтобы не спорить с телефоном без конца; не помогло — действует прежний порядок (pushed).
  let restY = 0, backs = 0, backFor = null;
  function back(field) {
    if (backFor !== field) { backFor = field; backs = 0; }
    if (!inset || inset.top < 1 || backs >= 3 || !early()) return;
    backs++;
    window.scrollTo(window.scrollX, restY);
    schedule();
  }
  // Главный экран с пометкой data-happy-kb-frame="under" (чат Meal, Астамур 03.12.2026: «чтобы под клавиатуру
  // страница заходила без перекрывающей полоски»): пока курсор в строке ввода (data-happy-kb-bar), экран не сжимаем и
  // цвет под страницей не кладём — переписка уходит под строку ввода и клавиатуру. Телефон страницу сдвинул и вернуть
  // её не вышло — прежний порядок.
  function barOf(field) {
    const main = layers()[0];
    return main && main.getAttribute('data-happy-kb-frame') === 'under' ? field?.closest?.('[data-happy-kb-bar]') || null : null;
  }
  function stays() {
    if (!direct || !lowered) return false;
    const field = activeEditor();
    if (!field || !barOf(field)) return false;
    return !(inset && inset.top >= 1 && backFor === field && backs >= 3);
  }
  function underNow() {            // курсор в поле такого раздела, и телефон страницу до упора не вытолкнул
    if (!direct || !lowered || pushed()) return false;
    const field = activeEditor(), area = field && underOf(field);
    return !!area && !!scrollerOf(field, area);
  }
  function under(field, instant) {     // поле в таком разделе: место снизу и подъём над клавиатурой
    const area = direct && lowered ? underOf(field) : null, scroller = area && scrollerOf(field, area);
    if (!scroller) { unpad(); return false; }
    back(field);
    if (pushed()) {
      unpad();
      // Экрана с пометкой у приложения нет (Sport), а поле телефон не показал — просим показать его обычным способом.
      if (!layers().length) {
        const [top, bottom] = visible(), rect = field.getBoundingClientRect();
        if (rect.top < top || rect.bottom > bottom) field.scrollIntoView({ block: 'nearest' });
      }
      return false;
    }
    unpad(scroller);
    const [top, bottom] = visible();
    // Сколько низа окна закрыто: клавиатура уже сообщила — берём её число; ещё нет — прошлую высоту (в первый раз 45 % окна).
    // Видимую часть сдвинули пальцем — место снизу то же: иначе содержимое раздела прыгает на каждый сдвиг.
    const cut = inset ? inset.top + inset.bottom : cutSeen || Math.round(root.clientHeight * 0.45);
    pad(scroller, cut);
    reveal(field, top, inset ? bottom : bottom - cut, instant);
    return true;
  }
  // Курсор в поле такого раздела ставим сами — до того, как это сделает телефон. Поле уже с курсором не трогаем:
  // второе касание ставит курсор в нужное место текста, как обычно.
  document.addEventListener('mousedown', event => {
    if (!direct || !phone() || event.button) return;
    const target = event.target instanceof Element ? event.target : null;
    const field = target && (target.closest('input, textarea') || target.closest('label')?.control);
    if (!liftable(field) || field === document.activeElement) return;
    event.preventDefault();
    field.focus({ preventScroll: true });
  }, true);
  function liftable(field) {       // поле для текста в области прокрутки такого раздела
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return false;
    if (field instanceof HTMLInputElement && !textInputTypes.has(field.type)) return false;
    if (field.matches(':disabled, [readonly], [inputmode="none"]')) return false;
    if (barOf(field)) return true;
    const area = underOf(field);
    return !!area && !!scrollerOf(field, area);
  }
  // Курсор в такое поле ставит и само приложение (нажал «Свой тег» — появилось поле с курсором). Чтобы телефон не толкал
  // страницу и тогда, просьба «не подъезжать» добавляется к любой постановке курсора в поле такого раздела — в одном
  // месте, а не в каждом приложении. Где приложение само сказало, подъезжать или нет, — как оно сказало.
  const focusField = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (options) {
    if (direct && phone() && !(options && 'preventScroll' in options) && liftable(this)) return focusField.call(this, { ...options, preventScroll: true });
    return focusField.apply(this, arguments);
  };

  // ── поле растёт вместе с текстом ──
  const fitted = new WeakMap();    // поле → ширина, под которую подогнана высота
  const widths = window.ResizeObserver && new ResizeObserver(entries => {
    for (const { target } of entries) {
      // поле показали или изменилась ширина строки; свою же смену высоты не слушаем
      if (target.clientWidth && target.clientWidth !== fitted.get(target)) requestAnimationFrame(() => fit(target));
    }
  });
  function grows(field) { return field instanceof HTMLTextAreaElement && field.hasAttribute('data-happy-grow'); }
  function fit(field) {
    if (!grows(field)) return;
    if (!fitted.has(field)) { fitted.set(field, 0); widths?.observe(field); }
    if (!field.clientWidth) return;                          // поле спрятано: подгоним, когда покажут
    const style = getComputedStyle(field);
    const edges = style.boxSizing === 'border-box'
      ? field.offsetHeight - field.clientHeight
      : -(parseFloat(style.paddingTop) + parseFloat(style.paddingBottom));
    const limit = parseFloat(style.maxHeight);               // предел — в стилях поля
    const room = (viewport ? viewport.height : window.innerHeight) - 2 * space(field);
    const cap = Math.min(Number.isFinite(limit) ? limit : Infinity, room);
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
      el._happyKbTo = null;                                  // плавная прокрутка к полю прервана — пусть начнётся заново
    }
    fitted.set(field, field.clientWidth);
  }
  document.addEventListener('input', event => {
    if (grows(event.target)) { fit(event.target); typing = true; schedule(); }
    else if (box && event.target.isContentEditable) schedule();
  });

  // ── переписка остаётся на последнем сообщении ──
  const logs = new Map();          // переписка → что было видно до перемены: {content, top, height}
  const atEnd = was => was.content - was.top - was.height < 8;
  const heights = window.ResizeObserver && new ResizeObserver(entries => {
    for (const { target } of entries) {
      // Изменилось место для переписки, а до этого был виден её конец — держим конец.
      if (atEnd(logs.get(target))) target.scrollTop = target.scrollHeight;
      note(target);
    }
  });
  function note(log) { logs.set(log, { content: log.scrollHeight, top: log.scrollTop, height: log.clientHeight }); }
  function follow() {
    for (const log of document.querySelectorAll('[data-happy-kb-end]')) {
      if (logs.has(log)) continue;
      note(log);
      heights?.observe(log);
      log.addEventListener('scroll', () => note(log), { passive: true });
      // переписку перерисовали, оставив место чтения, — запоминаем, виден ли теперь конец
      new MutationObserver(() => note(log)).observe(log, { childList: true, subtree: true });
    }
  }
  function toEnd() {               // клавиатура открывается — переписка у последнего сообщения
    follow();
    for (const log of logs.keys()) if (log.clientHeight) { log.scrollTop = log.scrollHeight; note(log); }
  }

  function state() {               // цифры для пробы на телефоне (плашка лаборатории)
    return { open: lowered, seen: keyboardSeen(), trusted: sighted, phone: phone(),
      window: window.innerHeight, layout: root.clientHeight, visible: viewport ? Math.round(viewport.height) : null,
      shift: viewport ? Math.round(viewport.offsetTop) : null, top: box ? box.top : 0, bottom: box ? box.bottom : 0, held: !!inset, nudge: [nudge.top, nudge.bottom],
      seenAt: visible().map(Math.round),     // верх и низ видимой части в числах страницы
      safeTop: Math.round(safeTop()), safeTopRest: Math.round(restSafeTop), floor: strip ? strip.style.backgroundColor : '',
      beneath, stay, glassBar: GLASS_BAR, pageY: Math.round(window.scrollY), restY: Math.round(restY), backs };
  }
  window.HappyKeyboard = { fit, state };   // fit — значение поля поменяли из кода: подогнать высоту
  const start = () => { follow(); measure(); schedule(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
