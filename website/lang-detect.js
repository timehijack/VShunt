/*!
 * VShunt 语言检测与切换提示
 * 所有语言页面共用；页面语言取自 <html lang>，无需额外配置。
 * 行为：① 点击导航栏语言切换器时写入 vs_lang cookie；② 浏览器语言（或已选语言）
 * 与当前页面语言不一致时，在右下角给出一个小悬浮提示，不做自动跳转。
 */
(function () {
  'use strict';

  // 每类页面各自支持的语言与路径；更新记录页目前只提供中文与英文。
  var ROUTES = {
    home: { zh: '/', en: '/en/', ja: '/ja/', ko: '/ko/', ru: '/ru/' },
    changelog: { zh: '/changelog/', en: '/en/changelog/' }
  };
  var COOKIE = 'vs_lang';
  var MAX_AGE = 31536000;

  var TEXT = {
    zh: { msg: '这个页面有中文版本', go: '切换到中文', stay: '留在当前页面', close: '关闭提示' },
    en: { msg: 'This page is available in English', go: 'Switch to English', stay: 'Stay here', close: 'Dismiss' },
    ja: { msg: 'このページは日本語でもご覧いただけます', go: '日本語に切り替える', stay: 'このまま見る', close: '閉じる' },
    ko: { msg: '이 페이지는 한국어로도 볼 수 있습니다', go: '한국어로 전환', stay: '이 페이지에 머물기', close: '닫기' },
    ru: { msg: 'Эта страница доступна на русском языке', go: 'Переключить на русский', stay: 'Остаться здесь', close: 'Закрыть' }
  };

  var CSS = [
    '.vs-lang-toast{position:fixed;right:20px;bottom:20px;z-index:1100;max-width:320px;padding:16px 18px 14px;',
    'background:#131314;color:#f1ece2;border:1px solid #2a2a2d;font-size:13px;line-height:1.6;',
    'box-shadow:0 12px 32px rgba(0,0,0,.45);opacity:0;transform:translateY(8px);transition:opacity .2s,transform .2s}',
    '.vs-lang-toast.in{opacity:1;transform:none}',
    '.vs-lang-msg{margin:0 0 12px;padding-right:20px}',
    '.vs-lang-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}',
    '.vs-lang-go{display:inline-block;padding:7px 14px;background:#ff5a2b;border:1px solid #ff5a2b;color:#0c0c0d;',
    'font-size:12px;text-decoration:none}',
    '.vs-lang-go:hover{background:#d63f16;border-color:#d63f16}',
    '.vs-lang-stay{padding:7px 10px;background:none;border:1px solid #2a2a2d;color:#a8a39a;font-size:12px;',
    'font-family:inherit;cursor:pointer}',
    '.vs-lang-stay:hover{color:#f1ece2;border-color:#6f6b64}',
    '.vs-lang-close{position:absolute;top:8px;right:10px;width:24px;height:24px;padding:0;border:0;background:none;',
    'color:#6f6b64;font-size:16px;line-height:1;cursor:pointer}',
    '.vs-lang-close:hover{color:#f1ece2}',
    '@media(max-width:600px){.vs-lang-toast{left:16px;right:16px;bottom:16px;max-width:none}}',
    '@media(prefers-reduced-motion:reduce){.vs-lang-toast{transition:none}}'
  ].join('');

  function pathsFor(pathname) {
    var path = String(pathname || '').replace(/\/index\.html$/, '/');
    if (/(^|\/)changelog\/?$/.test(path)) return ROUTES.changelog;
    return ROUTES.home;
  }

  var PATHS = pathsFor(location.pathname);

  function normalize(tag) {
    if (!tag) return '';
    var code = String(tag).toLowerCase().split(/[-_]/)[0];
    return PATHS[code] ? code : '';
  }

  function currentLang() {
    var fromAttr = normalize(document.documentElement.getAttribute('lang'));
    if (fromAttr) return fromAttr;
    var path = location.pathname.replace(/\/index\.html$/, '/');
    var best = '';
    var bestCode = '';
    for (var code in PATHS) {
      var p = PATHS[code];
      if ((path === p || path.indexOf(p) === 0) && p.length > best.length) {
        best = p;
        bestCode = code;
      }
    }
    return bestCode || 'zh';
  }

  function readCookie(name) {
    var match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : '';
  }

  function writeCookie(value) {
    var attrs = ';path=/;max-age=' + MAX_AGE + ';samesite=lax';
    if (location.protocol === 'https:') attrs += ';secure';
    document.cookie = COOKIE + '=' + encodeURIComponent(value) + attrs;
  }

  function browserLang() {
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    for (var i = 0; i < list.length; i++) {
      var code = normalize(list[i]);
      if (code) return code;
    }
    return '';
  }

  function preferredLang() {
    var saved = normalize(readCookie(COOKIE));
    return saved || browserLang();
  }

  function codeOfHref(href) {
    for (var code in PATHS) {
      if (href === PATHS[code]) return code;
    }
    return '';
  }

  function injectStyle() {
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  function showToast(current, target) {
    var text = TEXT[target];
    if (!text) return;
    injectStyle();

    var box = document.createElement('div');
    box.className = 'vs-lang-toast';
    box.setAttribute('role', 'status');
    box.setAttribute('aria-live', 'polite');
    box.setAttribute('lang', target);

    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'vs-lang-close';
    close.setAttribute('aria-label', text.close);
    close.textContent = '×';

    var msg = document.createElement('p');
    msg.className = 'vs-lang-msg';
    msg.textContent = text.msg;

    var actions = document.createElement('div');
    actions.className = 'vs-lang-actions';

    var go = document.createElement('a');
    go.className = 'vs-lang-go';
    go.href = PATHS[target];
    go.textContent = text.go;
    go.addEventListener('click', function () { writeCookie(target); });

    var stay = document.createElement('button');
    stay.type = 'button';
    stay.className = 'vs-lang-stay';
    stay.textContent = text.stay;

    function dismiss() {
      writeCookie(current);
      box.classList.remove('in');
      setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 220);
    }
    close.addEventListener('click', dismiss);
    stay.addEventListener('click', dismiss);

    actions.appendChild(go);
    actions.appendChild(stay);
    box.appendChild(close);
    box.appendChild(msg);
    box.appendChild(actions);
    document.body.appendChild(box);
    requestAnimationFrame(function () { box.classList.add('in'); });
  }

  function bindSwitcher() {
    var box = document.getElementById('langSwitch');
    if (!box) return;
    document.addEventListener('click', function (e) {
      if (box.open && !box.contains(e.target)) box.removeAttribute('open');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') box.removeAttribute('open');
    });
    var links = box.querySelectorAll('a[href]');
    Array.prototype.forEach.call(links, function (a) {
      a.addEventListener('click', function () {
        var code = codeOfHref(a.getAttribute('href'));
        if (code) writeCookie(code);
      });
    });
  }

  function init() {
    bindSwitcher();
    var current = currentLang();
    var target = preferredLang();
    if (target && target !== current) showToast(current, target);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
