"""Общее для сценариев клавиатуры телефона (meal_keyboard, day_keyboard): как в облаке повторить то, что iPhone делает
со страницей. Настоящей клавиатуры в облаке нет.

HOST_HTML — окно просмотра Claude: страница стоит во вложенном окне, приложение само поднимает её к полю и странице
ничего не сообщает. FAKE_VIEWPORT — Safari и значок «Домой»: управляемая видимая часть (__keyboard) и, как на iOS 26,
высота самого окна (__window)."""
from common import *

PANEL, WINDOW, KEYBOARD, SCREEN = 113, 739, 327, 852   # панель Claude, окно страницы, клавиатура, экран iPhone
HOST = BASE + "__keyboard-host.html"
HOST_HTML = """<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;overflow:hidden;background:#123}
#bar{position:fixed;left:0;right:0;top:0;height:113px;background:rgba(120,180,240,.8);z-index:5}
#wrap{position:absolute;left:0;right:0;top:113px;height:739px;transition:transform .25s ease}
iframe{border:0;width:100%;height:100%;display:block}
#kb{position:fixed;left:0;right:0;bottom:0;height:327px;background:#1d2f44;z-index:6;transform:translateY(100%);transition:transform .25s ease}
#kb.on{transform:none}</style></head><body>
<div id="bar"></div><div id="wrap"><iframe id="f"></iframe></div><div id="kb"></div>
<script>
// Хозяин окна ведёт себя как WebKit на iPhone: поле видно над клавиатурой целиком — страницу не трогает; иначе ставит
// поле по центру видимой части, но не дальше высоты клавиатуры. Странице ничего не сообщает.
const f=document.getElementById('f'),wrap=document.getElementById('wrap'),kb=document.getElementById('kb');
const TOP=113,KB=327,SCREEN=852;let pan=0,timer=0;
function editable(el){return el&&(el.tagName==='TEXTAREA'||(el.tagName==='INPUT'&&!['button','checkbox','radio','range','file','submit'].includes(el.type))||el.isContentEditable)}
function reveal(){const el=f.contentDocument.activeElement;
 if(!editable(el)){pan=0;kb.classList.remove('on');wrap.style.transform='';return}
 kb.classList.add('on');const r=el.getBoundingClientRect(),top=TOP-pan+r.top,bottom=TOP-pan+r.bottom;
 if(top>=TOP&&bottom<=SCREEN-KB)return;
 pan=Math.max(0,Math.min(KB,Math.round(r.top+r.height/2-(SCREEN-KB-TOP)/2)));wrap.style.transform='translateY('+(-pan)+'px)'}
window.hostState=()=>({wrapTop:wrap.getBoundingClientRect().top,keyboardTop:kb.getBoundingClientRect().top,pan});
f.addEventListener('load',()=>{const d=f.contentDocument;
 for(const name of ['focusin','focusout'])d.addEventListener(name,()=>{clearTimeout(timer);timer=setTimeout(reveal,60)})});
f.src=new URLSearchParams(location.search).get('src');
</script></body></html>"""
# Safari: настоящий visualViewport в облаке клавиатуру не знает — подменяем его управляемым.
FAKE_VIEWPORT = """(()=>{const fake=new EventTarget(),st={cut:0,top:0,win:0},layout=()=>document.documentElement.clientHeight;
 Object.defineProperties(fake,{height:{get:()=>layout()-st.cut},width:{get:()=>innerWidth},offsetTop:{get:()=>st.top},
  offsetLeft:{get:()=>0},pageTop:{get:()=>st.top+window.scrollY},pageLeft:{get:()=>0},scale:{get:()=>1}});
 Object.defineProperty(window,'visualViewport',{get:()=>fake});
 window.__keyboard=(cut,top)=>{st.cut=cut;st.top=top||0;fake.dispatchEvent(new Event('resize'));fake.dispatchEvent(new Event('scroll'))};
 // iOS 26: клавиатура сжимает ещё и само окно (innerHeight), а страница остаётся прежней высоты
 const real=Object.getOwnPropertyDescriptor(window,'innerHeight');
 Object.defineProperty(window,'innerHeight',{configurable:true,get:()=>st.win||real.get.call(window)});
 window.__window=(height)=>{st.win=height||0;window.dispatchEvent(new Event('resize'))};})()"""
AWAY = 9999   # скрыто: на экране нет нигде


def touch_phone(browser, touch=True, with_libraries=False):
    """Телефон с касаниями (или компьютер при touch=False) и придуманным сервером."""
    ctx = browser.new_context(viewport={"width": 393, "height": SCREEN}, device_scale_factor=1, locale="ru-RU",
                              timezone_id="Europe/Moscow", has_touch=touch, is_mobile=touch)
    ctx.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
    ctx.add_init_script(GUEST)
    if with_libraries:
        libraries(ctx)
    return ctx


def samples(page, read, ms, step=40):
    """Что видно на экране каждые step мс: клавиатура выезжает около четверти секунды."""
    got = []
    for _ in range(ms // step):
        got.append(read())
        page.wait_for_timeout(step)
    return got
