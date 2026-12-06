// Подменяем распознавание, звук и удалённую функцию до загрузки пробной страницы.
// Реплики проходят через настоящие обработчики чата и справочник Meal.
(() => {
  const calls = [], audio = [], phone = [];
  let recognizer, answer;
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (url, init) => {
    if (!String(url).endsWith('/functions/v1/meal-bot-model')) return originalFetch(url, init);
    const body = JSON.parse(init.body);
    calls.push(body);
    const result = body.mode === 'tts' ? {voice: body.voice, audio: 'dynamic'}
      : {result: answer};
    return {ok: true, status: 200, json: async () => result};
  };
  window.SpeechRecognition = class {
    start() { recognizer = this; }
    abort() {}
  };
  window.Audio = class {
    play() {
      if (!this.muted) {
        audio.push(this.src.split(',')[1]);
        queueMicrotask(() => this.onended?.());
      }
      return Promise.resolve();
    }
    pause() {}
  };
  Object.defineProperty(window, 'speechSynthesis', {configurable: true, value: {
    getVoices: () => [], cancel() {},
    speak(utterance) { phone.push(utterance.text); queueMicrotask(() => utterance.onend?.()); }
  }});
  window.SpeechSynthesisUtterance = class {constructor(text) { this.text = text; }};

  window.checkMealVoice = async () => {
    const check = (ok, msg) => { if (!ok) throw Error(msg); };
    const settle = () => new Promise(resolve => setTimeout(resolve, 0));
    const typed = text => {
      const m = {id: 'm' + (++D.seq), who: 'me', kind: 'text', text};
      D.msgs.push(m);
      check(HaikuChat.take(D, m, {render: renderChat, respond}), 'Ввод не принят');
    };
    const say = async text => {
      const r = recognizer;
      check(r, 'Микрофон не включился');
      recognizer = null;
      r.onresult({results: [[{transcript: text}]]});
      r.onend();
      await settle();
    };
    const button = id => document.getElementById(id);
    const entries = () => Object.values(DB.days).flatMap(d => d.items || []);
    const adds = () => calls.filter(c => !c.mode);
    const tts = () => calls.filter(c => c.mode === 'tts');
    const pack = {};
    for (const voice of ['Charon', 'Wavenet-B']) {
      pack[voice] = {};
      for (const id of ['listen', 'greet', 'ask', 'saved']) pack[voice][id] = voice + '/' + id;
    }
    window.HaikuVoiceClips = pack;
    button('haikuVoice').click();
    document.querySelector('button[aria-label="Послушать Wavenet-B"]').click();
    await settle();
    check(audio.at(-1) === 'Wavenet-B/listen' && button('haikuVoice').textContent.includes('Charon'), 'Предпрослушивание изменило выбор');
    document.querySelector('#jrPerWrap .impSheet').lastElementChild.click();
    typed('привет');
    check(D.msgs.at(-1).html.includes('Привет!'), 'Приветствие с клавиатуры');
    button('haikuTalk').click();
    await settle();
    await say('привет');
    check(audio.at(-1) === 'Charon/greet', 'Приветствие из пакета');
    await say('запиши еду');
    check(audio.at(-1) === 'Charon/ask', 'Приглашение из пакета');
    await say('другой голос');
    check(audio.at(-1) === 'Wavenet-B/listen', 'Переключение голоса');
    await say('привет');
    check(audio.at(-1) === 'Wavenet-B/greet', 'Приветствие вторым голосом');
    check(calls.length === 0, 'Дежурная реплика обратилась к серверу');
    const before = entries().length;
    let release;
    const written = MealData.written;
    MealData.written = () => new Promise(resolve => { release = resolve; });
    answer = {commands: [{op: 'add', product: 'гречка', amount: 150, unit: 'г', time: '13:00'}], reply: 'Записано.'};
    await say('привет, съел гречку');
    check(adds().length === 1 && adds()[0].text === 'привет, съел гречку', 'Модель должна получить всю фразу один раз');
    check(entries().length === before + 1 && entries().some(x => x.fid === 'buc' && x.g === 150), 'Гречка не попала в дневник');
    check(typeof release === 'function' && !audio.includes('Wavenet-B/saved'), 'Преждевременное подтверждение');
    release(true);
    await settle();
    check(audio.at(-1) === 'Wavenet-B/saved' && !tts().length, 'Подтверждение после сохранения');
    MealData.written = async () => false;
    answer = {commands: [{op: 'add', product: 'гречка', amount: 80, unit: 'г', time: '18:30'}]};
    await say('съел ещё гречку');
    check(audio.filter(x => x === 'Wavenet-B/saved').length === 1 && D.msgs.at(-1).html.includes('Не удалось подтвердить'), 'Ошибка сохранения получила подтверждение');
    MealData.written = written;
    answer = {commands: [], reply: 'Записано.'};
    const after = entries().length;
    await say('проверь мою запись');
    check(entries().length === after && !D.msgs.at(-1).html.includes('Записано.'), 'Ложное подтверждение модели');
    answer = {commands: [{op: 'ask', question: 'Сколько было поке с лососем?'}]};
    await say('пока с лососем');
    check(adds().at(-1).text === 'пока с лососем' && recognizer && D.msgs.at(-1).html.includes('поке'), 'Разговор оборвался на названии блюда');
    delete pack['Wavenet-B'].greet;
    const count = calls.length;
    await say('привет');
    check(calls.length === count && phone.at(-1)?.includes('Привет!'), 'Отсутствующий MP3 вызвал сервер');
    button('haikuTalk').click();
    return 'OK: два голоса, словарь, еда, сохранение, офлайн и число запросов';
  };
})();
