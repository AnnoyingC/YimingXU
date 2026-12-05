// 入口：用 3D 房间还是静态版，index.html 头部的小脚本已经判断过了（<html data-mode="room | soft | plain">），这里照着走。
// 3D 的话 js/boot.js 那时已经开始下载房间的大文件，这里加载 room.js 把房间搭起来；搭不起来就改用静态版。
import { readContent, bookTitle } from './content.js';
import { createNav } from './nav.js';
import { createMusicPlayer } from './music.js';
import { MUSIC_TRACKS } from './music-tracks.js';
import { createAchievements } from './achievements.js';
import { createLangPicker } from './lang-picker.js';
import { pickVersions } from './i18n.js';

const html = document.documentElement;

function plain() {
  nav.unlockAll(); // 纯文字版没有可找的东西：导航栏全部打开
  html.classList.remove('is-room');
  html.classList.add('is-plain');
  document.getElementById('room').hidden = true;
  for (const menu of document.querySelectorAll('#about .pc-menu')) {
    const articles = menu.querySelectorAll(':scope > article:not([data-cmd="WHOAMI"])');
    if (!articles.length) continue;
    const details = document.createElement('details');
    details.className = 'profile-disclosure background-details';
    const summary = document.createElement('summary');
    summary.textContent = menu.lang === 'zh-CN' ? '近况、经历与问答' : 'Updates, timeline and questions';
    menu.append(details);
    details.append(summary, ...articles);
  }
  const work = document.getElementById('work');
  document.getElementById('about').after(work);
  for (const [section, selector, en, zh] of [
    ['papers', '.pp-docs', 'Read GS-UVCE · ICRA 2026', '阅读 GS-UVCE · ICRA 2026'],
    ['shelf', '.books', 'Open my bookshelf', '展开我的书架'],
  ]) {
    const list = document.querySelector('#' + section + ' ' + selector);
    if (!list || list.parentElement.tagName === 'DETAILS') continue;
    const details = document.createElement('details');
    details.className = 'profile-disclosure';
    const summary = document.createElement('summary');
    for (const [lang, label] of [['en', en], ['zh-CN', zh]]) {
      const span = document.createElement('span');
      span.lang = lang;
      span.dataset.l10n = 'disclosure';
      span.textContent = label;
      summary.append(span);
    }
    list.before(details);
    details.append(summary, list);
  }
  pickVersions();
  // 界面语言：标题下面一行，几种语言并排（js/lang-picker.js）
  const hero = document.querySelector('#content .hero');
  if (hero && !hero.querySelector('.lang-line')) {
    const line = createLangPicker({ kind: 'line' });
    if (line) hero.querySelector('.profile-intro').append(line);
  }
  // A hash is an element id, not a CSS selector; malformed input must not break fallback.
  let id = location.hash.slice(1);
  try { id = decodeURIComponent(id); } catch { /* Keep the literal id. */ }
  if (id) document.getElementById(id)?.scrollIntoView();
}

// 只在本地的个人内容（这几个文件夹不进 Git，公开仓库里 index.html 是样例）：打开个人模式时有就换进内容层，没有就照样用样例。
//   assets/papers/papers.html         真实的论文、报道（几个 article.pp-doc，写法和 index.html #papers 一样）→ #papers
//                                     （3D 版每次拿起纸都从内容层复制，纯文字版直接显示）
//   assets/messages/messages.html     真实留言的几个 <li>（写法和 index.html #messages 一样）→ #messages 的列表（答录机、纯文字版）
//   assets/resume/contact.html        真实联系方式的几个 <li> → #online 的列表（记事本、联系面板、纯文字版）
//                                     这两个文件也可以按语言写几份 <ol> / <ul>（没写 lang 的那份是网站原本的语言，其余写 lang="zh-CN" 这样）：
//                                     整组换进去，和模板一样按界面语言显示一份
//   assets/books/books.html           真实书单的 <li>（和样例一样多、一样的顺序和尺寸：房间是按样例的尺寸烘焙的）→ #shelf 的列表
//   assets/books/covers/covers.json   书名 → 真实封面的文件名 → #shelf 那本书的 data-cover
//   assets/photos/photos.json         做旧过的真实照片 → 照片墙（js/room.js 读）
// 个人模式默认关着：本地预览和公开的 GitHub 版一模一样（全是样例），不会一半真一半假。
// 网址加 ?personal，或者 <html data-personal>（个人网站的构建脚本会加上）才打开。
// 3D 场景等这几样换好了再读内容层
// 纯文字版里的纸：每页是固定 794 × 1123 的版式，按框的宽度整体缩放（--k）
const pageFit = new ResizeObserver((es) => { for (const e of es) e.target.style.setProperty('--k', String(e.contentRect.width / 794)); });
const fitPages = () => document.querySelectorAll('#papers .pp-frame').forEach((f) => pageFit.observe(f));
fitPages();
const PERSONAL = new URLSearchParams(location.search).has('personal') || document.documentElement.hasAttribute('data-personal');
// 个人内容换进来以后，这一块就只有这一份了：模板里别的语言版本（js/i18n.js pickVersions）删掉，留下的这份一定显示
const onlyVersion = (el) => {
  if (!el?.dataset.l10n) return;
  for (const sib of [...el.parentElement.children]) if (sib !== el && sib.dataset.l10n === el.dataset.l10n) sib.remove();
  delete el.dataset.l10n;
  el.removeAttribute('lang');
  el.hidden = false;
};
// 把文件里的列表换进 list：文件按语言写了几份 <ul> / <ol> 就整组换（模板里那几份语言版本删掉），只写了几个 <li> 就换进这一份
const swapLists = (list, html) => {
  if (!html || !list) return;
  const t = document.createElement('template');
  t.innerHTML = html;
  const tag = list.tagName.toLowerCase();
  const versions = [...t.content.children].filter((el) => el.tagName.toLowerCase() === tag && el.querySelector('li'));
  if (!versions.length) {
    const items = t.content.querySelectorAll('li');
    if (items.length) { list.replaceChildren(...items); onlyVersion(list); }
    return;
  }
  const key = list.dataset.l10n || tag;
  if (list.dataset.l10n) for (const sib of [...list.parentElement.children]) if (sib !== list && sib.dataset.l10n === key) sib.remove();
  list.replaceWith(...versions.map((v) => {
    const el = list.cloneNode(false);
    el.removeAttribute('lang');
    el.hidden = false;
    delete el.dataset.l10n;
    if (v.getAttribute('lang')) el.lang = v.getAttribute('lang');
    if (versions.length > 1) el.dataset.l10n = key;
    el.append(...v.childNodes);
    return el;
  }));
  pickVersions();
};
const local = (path, as) => (PERSONAL ? fetch(new URL(path, import.meta.url), { cache: 'no-cache' })
  .then((r) => (r.ok ? r[as]() : null)).catch(() => null) : Promise.resolve(null));
const personal = Promise.all([
  local('../assets/papers/papers.html', 'text').then((html) => {
    const list = document.querySelector('#papers .pp-docs');
    if (!html || !list) return;
    const t = document.createElement('template');
    t.innerHTML = html;
    const docs = t.content.querySelectorAll('.pp-doc');
    if (docs.length) { list.replaceChildren(...docs); fitPages(); }
  }),
  local('../assets/resume/contact.html', 'text').then((html) => swapLists(document.querySelector('#online .links'), html)),
  // 封面按书名对：先换好书单再对封面
  Promise.all([local('../assets/books/books.html', 'text').then((html) => {
    const list = document.querySelector('#shelf .books');
    if (!html || !list) return;
    const t = document.createElement('template');
    t.innerHTML = html;
    const items = t.content.querySelectorAll('li');
    if (items.length) list.replaceChildren(...items);
  }), local('../assets/books/covers/covers.json', 'json')]).then(([, map]) => {
    if (!map || typeof map !== 'object') return;
    for (const li of document.querySelectorAll('#shelf li')) {
      const file = map[bookTitle(li)];
      if (typeof file === 'string' && file) li.dataset.cover = file;
    }
  }),
]);

const mode = html.dataset.mode || 'plain';
// 成就（js/achievements.js）：导航栏里还没找到的几项先上锁，在房间里找到了才打开
const achievements = mode === 'room' ? createAchievements({ label: (route) => nav.label(route) }) : null;
const nav = createNav(document, { locked: achievements?.lockedRoutes() ?? [] }); // 和下面加的 is-room / is-plain 在同一帧里生效，不会闪
achievements?.onUnlock((a) => { if (a.route) nav.unlock(a.route); });
if (mode !== 'room') {
  plain();
} else {
  html.classList.add('is-room');
  // 没配曲目（js/music-tracks.js 是空的）就不放播放器，唱机上的唱片空着
  const music = MUSIC_TRACKS.length ? createMusicPlayer({ vinyl: true, collapsed: true }) : null; // 唱片卡片收着，点唱机才打开；字跟着界面语言（js/i18n.js）
  import('./room.js')
    .then((m) => personal.then(() => m.start(readContent(), { nav, music, achievements, personal: PERSONAL })))
    .catch((err) => { music?.destroy(); console.error('3D 房间加载失败，改用静态版', err); plain(); });
}
