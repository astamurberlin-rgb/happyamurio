/* 15.12.2026 (Астамур «Да»): системные названия в полях настройки — на языке приложения.
   Правило Астамура: системное (разделы, шкалы и подписи из готового набора) переводится; вписанное человеком — нет.
   Переводчик (shared/happy-i18n.js) поля не трогает. Здесь: когда код Day кладёт в поле название, а у него есть перевод,
   на экране перевод; код при чтении поля получает прежнее русское название, пока человек его не переписал.
   Переписал — сохраняется его текст как есть. По-русски ничего не меняется. */
(() => {
  'use strict';
  const SEL = 'input.dp-nmi, input#dpArcName, input[data-dp-w], input.tpNameIn, input.scTitle';
  const NATIVE = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const state = new WeakMap();   // поле → {ru, shown}
  const I = () => window.HappyI18n;
  const lang = () => (I() && I().lang) || 'ru';

  function show(el, ru) {
    const s = state.get(el);
    const x = lang() !== 'ru' && ru && /[А-Яа-яЁё]/.test(ru) ? I().t(ru) : ru;
    if (x && x !== ru) { s.ru = ru; s.shown = x; NATIVE.set.call(el, x); }
    else { s.ru = s.shown = null; NATIVE.set.call(el, ru); }
    const w = el.parentElement && el.parentElement.hasAttribute('data-v') ? el.parentElement : null;
    if (w) w.setAttribute('data-v', NATIVE.get.call(el) || el.placeholder);   // ширина поля — по тексту на экране; пусто (новый раздел) — по подсказке
  }
  function install(el) {
    if (state.has(el)) return;
    state.set(el, { ru: null, shown: null });
    Object.defineProperty(el, 'value', {
      configurable: true,
      get() { const v = NATIVE.get.call(this), s = state.get(this); return s.shown != null && v === s.shown ? s.ru : v; },
      set(v) { show(this, v == null ? '' : String(v)); }
    });
    show(el, NATIVE.get.call(el));
  }
  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.matches && root.matches(SEL)) install(root);
    if (root.querySelectorAll) root.querySelectorAll(SEL).forEach(install);
  }
  new MutationObserver(list => { for (const m of list) m.addedNodes.forEach(scan); })
    .observe(document.documentElement, { childList: true, subtree: true });
  scan(document.body);
  // смена языка: поля, которые человек не трогал, показываем на новом языке
  window.addEventListener('happy-language', () => document.querySelectorAll(SEL).forEach(el => {
    if (!state.has(el)) return install(el);
    if (document.activeElement === el) return;
    show(el, el.value);
  }));
})();
