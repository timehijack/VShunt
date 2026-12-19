#!/usr/bin/env node
// 用法：
//   node scripts/build.mjs            构建 dist/（zh + en/ja/ko/ru）
//   node scripts/build.mjs --extract  重新生成 i18n/_source.json（待翻译键清单）
//   node scripts/build.mjs --check    只做翻译校验，不写 dist/
//
// 源文件 index.html 就是中文母版，翻译以「中文原文」为键。
// 中文页面可以直接改 index.html，其它语言只维护 i18n/<lang>.json。

import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const I18N_DIR = join(ROOT, 'i18n');
const DIST = join(ROOT, 'dist');
const ORIGIN = 'https://vshunt.com';

const LOCALE_DEFS = {
  zh: { code: 'zh', lang: 'zh-CN', hreflang: 'zh-Hans', og: 'zh_CN', native: '简体中文', short: 'ZH' },
  en: { code: 'en', lang: 'en', hreflang: 'en', og: 'en_US', native: 'English', short: 'EN' },
  ja: { code: 'ja', lang: 'ja', hreflang: 'ja', og: 'ja_JP', native: '日本語', short: 'JA' },
  ko: { code: 'ko', lang: 'ko', hreflang: 'ko', og: 'ko_KR', native: '한국어', short: 'KO' },
  ru: { code: 'ru', lang: 'ru', hreflang: 'ru', og: 'ru_RU', native: 'Русский', short: 'RU' },
};

// 页面配置：src 为中文母版，out 为各语言输出子目录（首页为空）。
// 更新记录页目前只提供中文与英文。
const PAGES = [
  { id: 'home', src: 'index.html', out: '', locales: ['zh', 'en', 'ja', 'ko', 'ru'] },
  { id: 'changelog', src: 'changelog.html', out: 'changelog', locales: ['zh', 'en'] },
];

function localePath(code, page) {
  if (!page.out) return code === 'zh' ? '/' : `/${code}/`;
  return code === 'zh' ? `/${page.out}/` : `/${code}/${page.out}/`;
}

const FONTS = {
  en: {
    serif: '"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif',
    sans: '-apple-system,BlinkMacSystemFont,"Helvetica Neue","Segoe UI",Roboto,Arial,sans-serif',
  },
  ja: {
    serif: '"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Songti SC",serif',
    sans: '"Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic","Noto Sans JP","PingFang SC",sans-serif',
  },
  ko: {
    serif: '"AppleMyungjo","Batang","Noto Serif KR",serif',
    sans: '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif',
  },
  ru: {
    serif: '"Iowan Old Style","Palatino Linotype",Palatino,Georgia,"Times New Roman",serif',
    sans: '-apple-system,BlinkMacSystemFont,"Helvetica Neue","Segoe UI",Roboto,Arial,sans-serif',
  },
};

// 中文标题按 7 个字一行设计，其它语言同样字号会撑到 4 行并挤掉右侧演示面板。
const LOCALE_CSS = {
  en: 'h1{font-size:clamp(30px,4.2vw,54px);line-height:1.1;text-wrap:balance}.eyebrow{font-size:11px}',
  ja: 'h1{font-size:clamp(26px,4.4vw,56px);line-height:1.12;text-wrap:balance}',
  ko: 'h1{font-size:clamp(26px,4.4vw,56px);line-height:1.14;text-wrap:balance}',
  ru: 'h1{font-size:clamp(28px,3.6vw,46px);line-height:1.12;text-wrap:balance}.eyebrow{font-size:11px}',
};

const CJK = /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/;
const FRAG_RE = /<!--t-->([\s\S]*?)<!--\/t-->/g;
const fragToken = (i) => `\u0000VSFRAG${i}\u0000`;

// <!--t-->…<!--/t--> 里的整段 HTML 作为一个翻译单元，避免内联标签把句子切碎。
function prepareFragments(source) {
  const fragments = [];
  const prepared = source.replace(FRAG_RE, (match, inner) => {
    fragments.push(inner);
    return fragToken(fragments.length - 1);
  });
  return { prepared, fragments };
}

function tagsOf(html) {
  return (html.match(/<[^>]+>/g) || []).map((tag) => tag.replace(/\s+/g, ' ').trim());
}

// 允许移动 <br> 的位置，其它标签的顺序与写法必须与原文一致。
function tagSignature(html) {
  const tags = tagsOf(html);
  const breaks = tags.filter((tag) => tag === '<br>').length;
  return `${tags.filter((tag) => tag !== '<br>').join('|')}|br:${breaks}`;
}
const TRANSLATABLE_ATTRS = new Set(['alt', 'title', 'aria-label', 'aria-description', 'content', 'placeholder', 'label']);
const JSONLD_SKIP_KEYS = new Set([
  '@context', '@type', '@id', 'url', 'sameAs', 'downloadUrl', 'installUrl', 'softwareHelp',
  'releaseNotes', 'screenshot', 'license', 'datePublished', 'dateModified', 'availability',
  'priceCurrency', 'price', 'applicationCategory', 'inLanguage',
]);
const ASSET_REWRITES = [
  ['src="apple-touch-icon.png"', 'src="/apple-touch-icon.png"'],
  ['href="apple-touch-icon.png"', 'href="/apple-touch-icon.png"'],
  ['href="favicon.ico"', 'href="/favicon.ico"'],
];

const args = new Set(process.argv.slice(2));
const EXTRACT = args.has('--extract');
const CHECK_ONLY = args.has('--check');

function loadDict(code) {
  if (code === 'zh') return null;
  const file = join(I18N_DIR, `${code}.json`);
  if (!existsSync(file)) return {};
  return JSON.parse(readFileSync(file, 'utf8'));
}

function createTranslator(dict, stats, where) {
  return function tr(key) {
    if (!CJK.test(key)) return key;
    if (dict === null) return key;
    const value = dict[key];
    if (typeof value !== 'string') {
      stats.missing.push({ key, where });
      return key;
    }
    stats.used.add(key);
    const tokens = key.match(/\{[a-zA-Z]+\}/g) || [];
    for (const token of tokens) {
      if (!value.includes(token)) stats.badPlaceholder.push({ key, value, token, where });
    }
    const entities = key.match(/&[a-zA-Z]+;/g) || [];
    for (const entity of entities) {
      if (!value.includes(entity)) stats.badEntity.push({ key, value, entity, where });
    }
    return value;
  };
}

function translateTextNode(text, tr) {
  if (!CJK.test(text)) return text;
  const m = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return m[1] + tr(m[2]) + m[3];
}

function handleTag(tag, tr) {
  if (tag.startsWith('<!') || tag.startsWith('<?')) return tag;
  return tag.replace(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*"([^"]*)"/g, (full, name, value) => {
    const lower = name.toLowerCase();
    if (lower === 'data-options') {
      const parts = value.split('|').map((p) => (CJK.test(p) ? tr(p) : p));
      return `${name}="${parts.join('|')}"`;
    }
    if (!TRANSLATABLE_ATTRS.has(lower) && !lower.startsWith('data-')) return full;
    if (!CJK.test(value)) return full;
    return `${name}="${tr(value)}"`;
  });
}

function handleMarkup(chunk, tr) {
  let out = '';
  let i = 0;
  const tagRe = /<[^>]*>/g;
  let m;
  while ((m = tagRe.exec(chunk))) {
    out += translateTextNode(chunk.slice(i, m.index), tr);
    out += handleTag(m[0], tr);
    i = m.index + m[0].length;
  }
  out += translateTextNode(chunk.slice(i), tr);
  return out;
}

function handleCss(css, tr) {
  return css.replace(/content\s*:\s*(["'])([^"']*)\1/g, (full, quote, value) => {
    if (!CJK.test(value)) return full;
    return `content:${quote}${tr(value)}${quote}`;
  });
}

// 扫描内联脚本，只替换字符串字面量，注释原样保留。
function scanJs(src, onString) {
  let out = '';
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') {
      let j = src.indexOf('\n', i);
      if (j < 0) j = n;
      out += src.slice(i, j);
      i = j;
      continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      let j = src.indexOf('*/', i + 2);
      j = j < 0 ? n : j + 2;
      out += src.slice(i, j);
      i = j;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < n) {
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === c || src[j] === '\n') break;
        j++;
      }
      if (j < n && src[j] === c) {
        out += c + onString(src.slice(i + 1, j)) + c;
        i = j + 1;
        continue;
      }
      out += c;
      i++;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

function handleJs(js, tr) {
  return scanJs(js, (literal) => (CJK.test(literal) ? tr(literal) : literal));
}

function walkJson(node, key, tr) {
  if (typeof node === 'string') {
    if (key && JSONLD_SKIP_KEYS.has(key)) return node;
    return CJK.test(node) ? tr(node) : node;
  }
  if (Array.isArray(node)) return node.map((item) => walkJson(item, key, tr));
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) out[k] = walkJson(v, k, tr);
    return out;
  }
  return node;
}

function localizeJsonLd(node, locale, sourceUrl) {
  if (Array.isArray(node)) return node.map((item) => localizeJsonLd(item, locale, sourceUrl));
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === '@id' && typeof v === 'string' && v.startsWith(`${sourceUrl}#`)) {
        out[k] = v.replace(`${sourceUrl}#`, `${ORIGIN}${locale.path}#`);
      } else if (k === 'inLanguage') {
        out[k] = locale.lang;
      } else if (k === 'url' && v === sourceUrl) {
        out[k] = `${ORIGIN}${locale.path}`;
      } else {
        out[k] = localizeJsonLd(v, locale, sourceUrl);
      }
    }
    return out;
  }
  return node;
}

function switcherHtml(locale, dict, page) {
  const aria = (dict && dict['@switcher_aria']) || '切换语言';
  const items = page.locales.map((code) => {
    const l = { ...LOCALE_DEFS[code], path: localePath(code, page) };
    const current = l.code === locale.code ? ' aria-current="true"' : '';
    return `        <li><a href="${l.path}" hreflang="${l.hreflang}" lang="${l.hreflang}"${current}>${l.native}<span class="code">${l.short}</span></a></li>`;
  }).join('\n');
  return [
    '<details class="lang" id="langSwitch">',
    `      <summary aria-label="${aria}">`,
    '        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z"/></svg>',
    `        <span class="lang-cur">${locale.native}</span>`,
    `        <span class="lang-code">${locale.short}</span>`,
    '      </summary>',
    '      <ul class="lang-list">',
    items,
    '      </ul>',
    '    </details>',
  ].join('\n');
}

function buildLocale(rawSource, locale, page) {
  const { prepared: source, fragments } = prepareFragments(rawSource);
  const dict = loadDict(locale.code);
  const stats = { missing: [], used: new Set(), badPlaceholder: [], badEntity: [], badFragment: [] };
  let jsonLdDateModified = null;

  const regionRe = /<(style|script)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  let out = '';
  let i = 0;
  let m;
  while ((m = regionRe.exec(source))) {
    out += handleMarkup(source.slice(i, m.index), createTranslator(dict, stats, 'html'));
    const attrs = m[2] || '';
    const inner = m[3];
    if (m[1].toLowerCase() === 'style') {
      out += `<style${attrs}>${handleCss(inner, createTranslator(dict, stats, 'css'))}</style>`;
    } else if (/application\/ld\+json/i.test(attrs)) {
      const data = JSON.parse(inner);
      const translated = walkJson(data, null, createTranslator(dict, stats, 'jsonld'));
      jsonLdDateModified = findDateModified(translated);
      const sourceUrl = `${ORIGIN}${localePath('zh', page)}`;
      out += `<script${attrs}>${JSON.stringify(localizeJsonLd(translated, locale, sourceUrl), null, 2)}</script>`;
    } else {
      out += `<script${attrs}>${handleJs(inner, createTranslator(dict, stats, 'js'))}</script>`;
    }
    i = m.index + m[0].length;
  }
  out += handleMarkup(source.slice(i), createTranslator(dict, stats, 'html'));

  // 语言相关的结构替换
  const url = `${ORIGIN}${locale.path}`;
  const sourceUrl = `${ORIGIN}${localePath('zh', page)}`;
  out = out
    .replace('<html lang="zh-CN">', `<html lang="${locale.lang}">`)
    .replace(`<link rel="canonical" href="${sourceUrl}">`, `<link rel="canonical" href="${url}">`)
    .replace(`<meta property="og:url" content="${sourceUrl}">`, `<meta property="og:url" content="${url}">`)
    .replace('<meta property="og:locale" content="zh_CN">', `<meta property="og:locale" content="${locale.og}">`);
  if (locale.code !== 'zh') {
    out = out.replace(/(href|src)="\/(?=["#])/g, `$1="/${locale.code}/`);
    const changelogPage = PAGES.find((p) => p.id === 'changelog');
    const changelogCode = changelogPage.locales.includes(locale.code) ? locale.code : 'en';
    out = out.replace(/href="\/changelog\/"/g, `href="${localePath(changelogCode, changelogPage)}"`);
  }
  for (const [from, to] of ASSET_REWRITES) out = out.split(from).join(to);
  out = out.replace(
    /<!-- i18n:switcher:start -->[\s\S]*?<!-- i18n:switcher:end -->/,
    `<!-- i18n:switcher:start -->\n    ${switcherHtml(locale, dict, page)}\n    <!-- i18n:switcher:end -->`,
  );
  if (FONTS[locale.code]) {
    const f = FONTS[locale.code];
    const extra = LOCALE_CSS[locale.code] || '';
    out = out.replace('</style>', `</style>\n<style>:root{--serif:${f.serif};--sans:${f.sans}}${extra}</style>`);
  }

  const fragTr = createTranslator(dict, stats, 'fragment');
  out = out.replace(/\u0000VSFRAG(\d+)\u0000/g, (match, index) => {
    const key = fragments[Number(index)];
    const value = fragTr(key);
    if (value !== key && tagSignature(value) !== tagSignature(key)) {
      stats.badFragment.push({ key, value });
    }
    return value;
  });

  return { html: out, stats, jsonLdDateModified };
}

function findDateModified(node) {
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findDateModified(item);
      if (found) return found;
    }
    return null;
  }
  if (node && typeof node === 'object') {
    if (node['@type'] === 'WebPage' && node.dateModified) return node.dateModified;
    for (const value of Object.values(node)) {
      const found = findDateModified(value);
      if (found) return found;
    }
  }
  return null;
}

function collectKeys(rawSource) {
  const { prepared: source, fragments } = prepareFragments(rawSource);
  const keys = [];
  const seen = new Set();
  const push = (key, where) => {
    if (!CJK.test(key) || seen.has(key)) return;
    seen.add(key);
    keys.push({ key, where });
  };
  for (const fragment of fragments) push(fragment, 'fragment');
  const regionRe = /<(style|script)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  let i = 0;
  let m;
  while ((m = regionRe.exec(source))) {
    const chunk = source.slice(i, m.index);
    for (const text of chunk.split(/<[^>]*>/)) push(text.trim(), 'html');
    for (const tag of chunk.match(/<[^>]*>/g) || []) {
      for (const [, name, value] of tag.matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*"([^"]*)"/g)) {
        const lower = name.toLowerCase();
        if (lower === 'data-options') value.split('|').forEach((p) => push(p, 'attr'));
        else if (TRANSLATABLE_ATTRS.has(lower) || lower.startsWith('data-')) push(value, 'attr');
      }
    }
    const attrs = m[2] || '';
    const inner = m[3];
    if (m[1].toLowerCase() === 'style') {
      for (const [, , value] of inner.matchAll(/content\s*:\s*(["'])([^"']*)\1/g)) push(value, 'css');
    } else if (/application\/ld\+json/i.test(attrs)) {
      const walk = (node, key) => {
        if (typeof node === 'string') {
          if (!key || !JSONLD_SKIP_KEYS.has(key)) push(node, 'jsonld');
        } else if (Array.isArray(node)) node.forEach((item) => walk(item, key));
        else if (node && typeof node === 'object') Object.entries(node).forEach(([k, v]) => walk(v, k));
      };
      walk(JSON.parse(inner), null);
    } else {
      scanJs(inner, (literal) => { push(literal, 'js'); return literal; });
    }
    i = m.index + m[0].length;
  }
  const rest = source.slice(i);
  for (const text of rest.split(/<[^>]*>/)) push(text.trim(), 'html');
  return keys;
}

function validateConsistency(dict, code) {
  const problems = [];
  const segPrefix = dict['片段-{n}'];
  if (segPrefix === undefined) return problems;
  for (let n = 1; n <= 5; n++) {
    const expected = segPrefix.replace('{n}', String(n));
    const actual = dict[`片段-${n}`];
    if (actual !== undefined && actual !== expected) {
      problems.push(`${code}: 「片段-${n}」应与「片段-{n}」保持一致（期望「${expected}」，实际「${actual}」）`);
    }
  }
  return problems;
}

function sitemap(lastmods) {
  const urls = [];
  for (const page of PAGES) {
    const locales = page.locales.map((code) => ({ ...LOCALE_DEFS[code], path: localePath(code, page) }));
    const links = locales.map(
      (l) => `    <xhtml:link rel="alternate" hreflang="${l.hreflang}" href="${ORIGIN}${l.path}"/>`,
    ).join('\n');
    const lastmod = lastmods[page.id] || new Date().toISOString().slice(0, 10);
    for (const l of locales) {
      urls.push(`  <url>\n    <loc>${ORIGIN}${l.path}</loc>\n${links}\n    <lastmod>${lastmod}</lastmod>\n  </url>`);
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
}

const sources = {};
for (const page of PAGES) {
  sources[page.id] = readFileSync(join(ROOT, page.src), 'utf8');
}

if (EXTRACT) {
  const keys = [];
  for (const page of PAGES) {
    for (const item of collectKeys(sources[page.id])) keys.push({ ...item, page: page.src });
  }
  writeFileSync(join(I18N_DIR, '_source.json'), `${JSON.stringify(keys, null, 2)}\n`);
  console.log(`i18n/_source.json 已更新，共 ${keys.length} 个待翻译键`);
  process.exit(0);
}

let failed = false;
const results = {};
const usedByLocale = {};
for (const page of PAGES) {
  results[page.id] = {};
  for (const code of page.locales) {
    const locale = { ...LOCALE_DEFS[code], path: localePath(code, page) };
    const result = buildLocale(sources[page.id], locale, page);
    results[page.id][code] = result;
    if (code !== 'zh') {
      usedByLocale[code] = usedByLocale[code] || new Set();
      for (const key of result.stats.used) usedByLocale[code].add(key);
    }
  }
}

for (const page of PAGES) {
  for (const code of page.locales) {
    if (code === 'zh') continue;
    const { stats } = results[page.id][code];
    const dict = loadDict(code);
    const problems = [
      ...stats.badPlaceholder.map((p) => `${page.src} / ${code}: 占位符 ${p.token} 丢失 —— ${p.key}`),
      ...stats.badEntity.map((p) => `${page.src} / ${code}: 实体 ${p.entity} 丢失 —— ${p.key}`),
      ...stats.badFragment.map((p) => `${page.src} / ${code}: 整段翻译里的标签与原文不一致 —— ${p.key}`),
      ...validateConsistency(dict, code),
    ];
    console.log(`\n[${page.src}][${code}] 已用 ${stats.used.size} 键 / 缺失 ${stats.missing.length}`);
    if (stats.missing.length) {
      failed = true;
      const unique = [...new Set(stats.missing.map((item) => `${item.where}|${item.key}`))];
      console.log('  缺失：');
      for (const item of unique.slice(0, 60)) {
        const [where, key] = item.split('|');
        console.log(`    - (${where}) ${key}`);
      }
      if (unique.length > 60) console.log(`    … 另有 ${unique.length - 60} 条`);
    }
    for (const problem of problems) {
      failed = true;
      console.log(`  错误：${problem}`);
    }
  }
}

for (const code of Object.keys(usedByLocale)) {
  const dict = loadDict(code);
  const unused = Object.keys(dict).filter((k) => !usedByLocale[code].has(k) && !k.startsWith('@'));
  if (unused.length) {
    console.log(`\n[${code}] 多余（所有页面均未使用）：`);
    for (const key of unused.slice(0, 20)) console.log(`    - ${key}`);
    if (unused.length > 20) console.log(`    … 另有 ${unused.length - 20} 条`);
  }
}

if (CHECK_ONLY) {
  process.exit(failed ? 1 : 0);
}

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });
const lastmods = {};
for (const page of PAGES) {
  for (const code of page.locales) {
    const { html, jsonLdDateModified } = results[page.id][code];
    if (!lastmods[page.id]) lastmods[page.id] = jsonLdDateModified;
    const path = localePath(code, page);
    const dir = join(DIST, path.replace(/^\/+|\/+$/g, ''));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), html);
  }
}
for (const asset of ['favicon.ico', 'apple-touch-icon.png', 'lang-detect.js']) {
  const from = join(ROOT, asset);
  if (existsSync(from)) copyFileSync(from, join(DIST, asset));
}
writeFileSync(join(DIST, 'sitemap.xml'), sitemap(lastmods));
console.log(`\ndist/ 构建完成（${PAGES.map((p) => p.src).join(' + ')}）`);
process.exit(failed ? 1 : 0);
