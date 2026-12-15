import { cards, cardById, harborRoutes, jobs, parallelPrints, routes, tiers } from './catalog.mjs';
import { collectPack, FINALE_ODDS, isCollected, PRICE, STORAGE_KEY, deliver, loadState, markRevealed, openPack, readFishCounts, recordCatch } from './rules.mjs';
import { createAudio } from './audio.mjs';
import { createShowcase, hasShowcase } from './showcase.mjs';
import { harborMarkup } from './harbor-markup.mjs';
import { collectRelic, courtAction, observeFish, passGate } from './harbor-world.mjs';

const main = document.querySelector('main');
const dialog = document.querySelector('dialog');
const live = document.querySelector('#announcer');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const icon = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 13 43 8 27 40l-5-15L5 13Zm17 12L43 8M22 25l-8 10 1-16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const art = name => './art/' + name + '.webp' +
  (typeof __NIGHTPOST_ART__ === 'undefined' ? '' : '?v=' + __NIGHTPOST_ART__[name]);
const delay = ms => new Promise(resolve => {
  if (reducedMotion.matches || document.hidden || !ms) { resolve(); return; }
  const cleanup = () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', hidden);
    resolve();
  };
  const hidden = () => { if (document.hidden) cleanup(); };
  const timer = setTimeout(cleanup, ms);
  document.addEventListener('visibilitychange', hidden);
});
const get = key => { try { return localStorage.getItem(key); } catch { return null; } };
function prepareArtwork(name) {
  if (document.hidden) return Promise.resolve();
  const image = new Image();
  image.src = art(name);
  if (image.complete && image.naturalWidth > 0) return Promise.resolve();
  return new Promise(resolve => {
    const finish = () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visibility);
      resolve();
    };
    const visibility = () => { if (document.hidden) finish(); };
    const timer = setTimeout(finish, 2500);
    document.addEventListener('visibilitychange', visibility);
    image.decode().then(finish, finish);
  });
}
let state = loadState(get(STORAGE_KEY));
if (!state.fish) {
  const legacyFish = readFishCounts(get('nightpost-fish-v1'));
  if (Object.keys(legacyFish).length) state = { ...state, fish: legacyFish };
}
const opensPeople = location.hash === '#people';
let view = location.hash==='#island' ? 'jobs' : opensPeople ? 'album' : 'desk';
let filter = opensPeople ? 'people' : 'all', albumRoute = 'all', wrong = '', busy = false;
let compactDesk = state.opened > 0, deskNotice = '', stampGuide = false, albumPage = 0;
const ALBUM_PAGE_SIZE = 24;
let harbor, delivery, rewardFx, homeRules, pendingHarborMode;
const soundButton = document.querySelector('#sound');
const musicButton = document.querySelector('#music');
const islandMenu = document.querySelector('#island-menu');
const header = document.querySelector('#post-office');
const screenButton = document.querySelector('#island-fullscreen');
const landscape = matchMedia('(orientation: landscape) and (max-height: 510px)');
const standalone = matchMedia('(display-mode: standalone)');
const screenRoot = document.documentElement;
const fullscreen = () => (document.fullscreenElement || document.webkitFullscreenElement) === screenRoot;
const requestScreen = screenRoot.requestFullscreen || screenRoot.webkitRequestFullscreen;
const exitScreen = document.exitFullscreen || document.webkitExitFullscreen;
const supportsScreen = requestScreen && exitScreen && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
const touchDevice = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
let immersive = false, pendingScreen = false, switchingScreen = false;

function toggleMenu(open) {
  islandMenu.setAttribute('aria-expanded', String(open));
}
async function setFullscreen(on) {
  if (switchingScreen || on === fullscreen()) return;
  pendingScreen = false;
  switchingScreen = true;
  try {
    if (on) await requestScreen.call(screenRoot, { navigationUI: 'hide' });
    else await exitScreen.call(document);
  } catch { /* Keep the immersive viewport if the browser denies fullscreen. */ }
  finally { switchingScreen = false; }
}

// The first vertical drag scrolls the document behind the fixed island. Once
// Safari expands the viewport, hand vertical drags back to the camera.
let viewportFrame, settle = [], referenceHeight = 0, scrollStart = 0;
function enablePagePan() {
  if (window.scrollY > 120) window.scrollTo(0, 1);
  scrollStart = Math.max(0, window.scrollY);
  screenRoot.setAttribute('data-island-pan', '');
}
function fitViewport() {
  if (!screenRoot.hasAttribute('data-island-scroll')) return;
  cancelAnimationFrame(viewportFrame);
  viewportFrame = requestAnimationFrame(() => {
    const vv = window.visualViewport;
    const height = vv?.height && vv.scale === 1 ? vv.height : innerHeight;
    // Compare against a stable height: the toolbar can animate a few px per frame.
    if (Math.abs(referenceHeight - height) > 12) {
      if (height < referenceHeight) enablePagePan();
      else if (referenceHeight) screenRoot.removeAttribute('data-island-pan');
      referenceHeight = height;
    }
    // Some browsers scroll without reporting a change in visualViewport.
    if (window.scrollY - scrollStart > 40) screenRoot.removeAttribute('data-island-pan');
    screenRoot.style.setProperty('--island-height', height + 'px');
  });
}
function syncScroll(enabled) {
  if (screenRoot.hasAttribute('data-island-scroll') === enabled) return;
  screenRoot.toggleAttribute('data-island-scroll', enabled);
  settle.forEach(clearTimeout);
  settle = [];
  cancelAnimationFrame(viewportFrame);
  if (enabled) {
    referenceHeight = 0;
    enablePagePan();
    const recover = () => {
      if (!scrollY) window.scrollTo(0, 1);
      fitViewport();
    };
    recover();
    settle = [80, 240, 600].map(delay => setTimeout(recover, delay));
  } else {
    screenRoot.removeAttribute('data-island-pan');
    screenRoot.style.removeProperty('--island-height');
    window.scrollTo(0, 0);
  }
}
function syncScreen() {
  toggleMenu(false);
  const active = fullscreen();
  const inApp = standalone.matches || navigator.standalone;
  const next = view === 'jobs' && landscape.matches;
  if (next !== immersive) {
    immersive = next;
    pendingScreen = next && touchDevice && supportsScreen && !inApp && !active;
  }
  if (active || inApp) pendingScreen = false;
  document.body.toggleAttribute('data-island-compact', next);
  syncScroll(next && !active && !inApp && /iPhone|iPod/.test(navigator.userAgent));
  screenButton.hidden = !active && (inApp || !supportsScreen);
  screenButton.textContent = active ? '退出全屏' : '进入全屏';
  if (!next && active) setFullscreen(false);
  else if (pendingScreen && navigator.userActivation?.isActive) setFullscreen(true);
}
islandMenu.addEventListener('click', () => toggleMenu(islandMenu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('pointerdown', event => {
  if (islandMenu.getAttribute('aria-expanded') === 'true' &&
      !header.contains(event.target) && !islandMenu.contains(event.target)) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && islandMenu.getAttribute('aria-expanded') === 'true') {
    event.stopImmediatePropagation();
    toggleMenu(false);
    islandMenu.focus();
  }
});
screenButton.addEventListener('click', () => setFullscreen(!fullscreen()));
// Request on pointerdown, before audio or camera handlers can consume the
// gesture. Pointerup and click remain fallbacks without cancelling the action.
function enterOnPlay(event) {
  if (!pendingScreen || !event.isTrusted || !main.contains(event.target)) return;
  if (event.type === 'pointerdown' && navigator.userActivation?.isActive === false) return;
  setFullscreen(true);
}
for (const type of ['pointerdown', 'pointerup', 'click']) document.addEventListener(type, enterOnPlay, true);
window.addEventListener('resize', fitViewport);
window.addEventListener('scroll', fitViewport, { passive: true });
window.visualViewport?.addEventListener('resize', fitViewport);
window.visualViewport?.addEventListener('scroll', fitViewport);
window.addEventListener('pageshow', () => { syncScreen(); fitViewport(); });
landscape.addEventListener('change', syncScreen);
standalone.addEventListener('change', syncScreen);
document.addEventListener('fullscreenchange', syncScreen);
document.addEventListener('webkitfullscreenchange', syncScreen);
function setAudioButton(button, label, on) {
  button.textContent = label + (on ? ' 开' : ' 关');
  button.setAttribute('aria-pressed', on);
}
const audio = createAudio(get('nightpost-sound') !== 'off', get('nightpost-music') === 'on');
setAudioButton(soundButton, '音效', get('nightpost-sound') !== 'off');
setAudioButton(musicButton, '音乐', get('nightpost-music') === 'on');
let saved = true;
function persist(next) {
  state = next;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch { saved = false; document.querySelector('footer span:nth-child(2)').textContent = '浏览器存储不可用 · 本局仅保存在当前页面'; }
  sync();
}

function sync() {
  document.querySelector('#stamps').textContent = state.stamps;
  document.querySelectorAll('[data-view]').forEach(button => {
    if (button.closest('nav')) {
      if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
  });
}

function face(card, lazy = false) {
  const finish = { 银折: 'silver', 烫金: 'gold', 黑曜: 'obsidian' }[card.print] || 'ink';
  return `<span class="face tier-${card.tier} finish-${finish}">
    <img src="${art(card.art)}" class="${card.collection ? 'portrait' : ''}" alt="" draggable="false" decoding="async" ${lazy ? 'loading="lazy"' : ''}>
    <span class="card-top"><b>${card.tier}</b><span>${card.id}</span></span>
    <span class="card-caption"><small>${card.route} · ${card.collection && card.print === '原版' ? '人物志' : card.print}</small><strong>${card.title}</strong></span>
    <span class="foil" aria-hidden="true"></span></span>`;
}
const back = () => '<span class="card-back"><small>山海夜邮</small></span>';
const story = card => `<span class="story"><span class="story-letter"><i>夜邮来信</i><b>${card.title}</b><p>${card.story}</p><small>${card.id} · ${card.route}</small></span></span>`;
const title = (index, subtitle, heading, copy) => `<div class="section-title"><p class="eyebrow">${index} <i></i> ${subtitle}</p><h1>${heading}</h1><p>${copy}</p></div>`;
const showCard = createShowcase({ dialog: document.querySelector('#showcase'), face, makeBack: story, art, audio });
const odds = () => `<details class="pack-odds"><summary>查看随机包概率</summary>
  <p>每包只有第 5 张可出平行版或特卡；前 4 张均为基础卡。首包是固定入门包，不计入概率。当前无保底。</p>
  <dl>${FINALE_ODDS.map(({ label, weight }) => `<div><dt>${label}</dt><dd>${weight / 100}%</dd></div>`).join('')}</dl></details>`;

function replay(id) {
  if (busy || !isCollected(state, id)) return;
  busy = true;
  void showCard(cardById[id], true).finally(() => { busy = false; });
}

const notice = () => `<div class="desk-feedback"><p class="desk-notice" role="status">${deskNotice}</p>
  <button class="button outline" data-earn-stamps ${stampGuide ? '' : 'hidden'}>去岛上赚邮票 ↗</button></div>`;
const stampShortage = (stamps, prefix = '') => `${prefix}邮票不足：还差 ${PRICE - stamps} 张。去岛上送信或钓鱼都能赚邮票。`;

function desk() {
  if (state.pending) return packStage();
  if (compactDesk) return readyDesk();
  return `<section class="hero"><div class="hero-copy">
    <p class="eyebrow"><i></i> SEASON 01 / 山海夜邮</p>
    <h1>夜航邮局<span>夜里寄出的信，总有人收。</span></h1>
    <p class="hero-note">送一封信，赚几枚邮票。<br>拆开夜邮，收藏不同邮路上的故事。</p>
    <button class="button amber" data-view="${state.stamps >= PRICE ? 'desk' : 'jobs'}" ${state.stamps >= PRICE ? 'data-scroll-pack' : ''}>${state.stamps >= PRICE ? '前往拆包桌' : '接取投递委托'} <span>↗</span></button>
    <button class="button outline" data-people>夜邮人物志 ↗</button>
  </div><small class="hero-index">ILL. 01 <i></i> 云鲸进港</small></section>
  <section class="desk-row" id="pack-order">
    <div class="order">
      <p class="eyebrow">01 <i></i> THE PACK TABLE</p>
      <h2>兑换夜邮包 <small>5 张 / 包</small></h2>
      <p>全邮路混合，每包 4 张基础卡和 1 张压轴卡。压轴也可能是基础卡。</p>
      <button class="button amber" data-action="order">拿到卡包 <span>✦ ${PRICE}</span></button>
      ${notice()}
      ${odds()}
    </div>
    <div class="teasers" aria-hidden="true">${Array.from({length: 3}, () => `<span class="card-button">${back()}</span>`).join('')}</div>
  </section>`;
}

function readyDesk() {
  return `<section class="opening ready-desk" id="pack-order">
    ${title('01', 'NIGHT DELIVERY', '继续拆包', '全邮路混合，每包五张，用 100 邮票兑换。')}
    <div class="stage stage-paper ready-paper">${envelope(true)}</div>
    <div class="ready-controls">
      <div class="stage-actions"><button class="button amber" data-action="order">再拆一包 <span>✦ ${PRICE}</span></button>
      <button class="button outline" data-view="album">查看收藏册</button></div>
      ${notice()}${odds()}
    </div>
  </section>`;
}

function envelope(displayOnly = false) {
  return `<div class="paper-wrap"><div class="paper">
    <span class="paper-index">BY NIGHT AIR <i></i> No. 01</span>
    <div class="paper-mark">${icon}<b>山海夜邮</b><small>NIGHT DELIVERY</small></div>
    <div class="wax-seal" aria-hidden="true"><i>郵</i><i>郵</i></div>
    <span class="paper-shard" aria-hidden="true"></span><span class="pack-mouth" aria-hidden="true"></span>
    <div class="tear-scar"></div>
    ${displayOnly ? '' : '<button class="tear-grip" data-action="tear" aria-label="向右拖动或点击撕开"><span>沿此处撕开</span><b>❯</b></button>'}
    <span class="paper-bottom">五张入封 <i></i> FIRST EDITION</span>
  </div></div>`;
}

const tearLight = () => `<div class="tear-light" aria-hidden="true"><span></span>${Array.from({length:23}, (_, i) =>
  `<i style="--a:${(i * 137.5) % 360}deg;--d:${38+i%6*14}px;--spark:${i%3===0?'#f69354':'#fff1bb'};--lag:${i%5*13}ms"></i>`).join('')}</div>`;

function packStage(dealing = false) {
  const pack = state.pending;
  const done = pack.flipped.length === 5;
  const firstUnturned = pack.items.findIndex((_, i) => !pack.flipped.includes(i));
  return `<section class="opening">
    ${title('01', pack.demo ? 'FIRST DELIVERY' : 'NIGHT DELIVERY', !pack.torn ? '拆开夜邮' : done ? '今夜入藏' : '翻开你的卡片',
      !pack.torn ? '捏住封口向右拉，也可以点按拆包。' : done ? '可以查看卡片，也可以收录后直接拆下一包。' : '逐张翻牌。最后一张有机会翻到平行版或特卡。')}
    <div class="stage ${pack.torn ? 'stage-cards' : 'stage-paper'}${dealing ? ' stage-dealing' : ''}" ${dealing ? 'aria-busy="true"' : ''}>
      ${!pack.torn ? envelope() + tearLight() : `${dealing ? tearLight() : ''}<div class="deal">${pack.items.map((item, i) => {
        const flipped = pack.flipped.includes(i), card = cardById[item.id], next = i === firstUnturned;
        const caption = flipped ? item.fresh ? '首次收录' : `重复 · +${item.wax} 封蜡` : next ? '点此翻牌' : '待揭晓';
        return `<div class="slot ${next ? 'next' : ''}">
          <button class="card-button ${flipped ? 'is-front' : ''}" ${flipped ? `data-inspect="${item.id}"` : `data-reveal="${i}"`} aria-label="${flipped ? card.title + ' ' + card.print : '翻开第 ' + (i + 1) + ' 张'}"><span class="card-turn">${back()}${flipped ? face(card) : ''}</span></button><small>${caption}</small>
        </div>`;
      }).join('')}</div>`}
    </div>
    <div class="stage-actions">${!pack.torn ? '<button class="button outline" data-action="tear">点击拆包 →</button>' : done ? `<button class="button amber" data-action="again">收录并拆下一包 <span>✦ ${PRICE}</span></button><button class="button outline" data-action="finish">收录本包</button>` : `<button class="button amber" data-action="next" ${dealing ? 'disabled' : ''}>翻下一张 <span>↗</span></button><button class="button outline" data-action="flip-all" ${dealing ? 'disabled' : ''}>全部翻开</button>`}</div>${done ? notice() : ''}
  </section>`;
}

const harborActivities = [
  ['post', '邮差', 'M5 4.5h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3ZM3 6l8 6a1.7 1.7 0 0 0 2 0l8-6'],
  ['fish', '钓鱼', 'M2 6.5 7 10Q15 1 22 12 15 23 7 14l-5 3.5 1.5-5.5L2 6.5ZM15 7q-4 5 0 10M18 11h.2'],
  ['swim', '潜水', 'M5 8h10a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3h-1l-4-3-4 3H5a3 3 0 0 1-3-3v-3a3 3 0 0 1 3-3ZM21 3v13a5 5 0 0 1-5 5h-5v-2M5 12l1-1'],
];

function jobPage() {
  const job = jobs[state.deliveries % jobs.length];
  return `<section class="jobs" aria-label="山海夜港">
    ${harborMarkup()}
    <div class="harbor-tools" role="group" aria-label="岛上活动">
      ${harborActivities.map(([mode, label, path]) => `<button data-harbor-mode="${mode}" aria-expanded="false"${mode === 'swim' ? ' hidden' : ''}>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>${label}
      </button>`).join('')}
    </div>
    <aside class="letter" hidden aria-label="邮差的信袋"><button data-harbor-mode="roam" class="letter-close" aria-label="收起信袋">×</button>
      <p class="eyebrow">夜邮信袋 · ${state.deliveries} 封已送达</p><h2>${job.letter}</h2><p class="job-clue">${job.clue}</p>
      <p class="job-note" role="status">${wrong || '点路面走动，点地名找收件人。'}</p>
      <button data-view="desk" data-scroll-pack ${state.stamps >= PRICE ? '' : 'hidden'}>邮票已够 · 去拆包 ↗</button>
    </aside>
  </section>`;
}

function album() {
  const options = [['all', '全部'], ['people', '人物志'], ['base', '基础卡'], ['parallel', '平行版'], ['special', '特卡'], ['owned', '已收录']];
  const visible = new Set(Object.keys(state.owned).filter(id => isCollected(state, id)));
  const filtered = cards.filter(card => (albumRoute === 'all' || card.route === albumRoute) &&
    (filter === 'all' || (filter === 'people' && card.collection) || (filter === 'base' && card.print === '原版') || (filter === 'parallel' && parallelPrints.has(card.print))
    || (filter === 'special' && !['N', 'R'].includes(card.tier))
    || (filter === 'owned' && visible.has(card.id))));
  const ordered = [...filtered.filter(card => visible.has(card.id)), ...filtered.filter(card => !visible.has(card.id))];
  const pages = Math.max(1, Math.ceil(ordered.length / ALBUM_PAGE_SIZE));
  albumPage = Math.min(Math.max(0, albumPage), pages - 1);
  const page = ordered.slice(albumPage * ALBUM_PAGE_SIZE, (albumPage + 1) * ALBUM_PAGE_SIZE);
  const locked = '<div class="archive-item archive-locked"><span class="card-button" aria-hidden="true">' + back() + '</span><small>未收录</small></div>';
  return `<section class="inner album${filter === 'people' ? ' album-people' : ''}">
    ${title('03', 'THE NIGHT ARCHIVE', filter === 'people' ? '夜邮人物志' : '山海收藏册', '未收录卡只显示卡背。解锁后可放大查看，也可以翻读背面的来信。')}
    <div class="album-tools"><div class="route-picker" aria-label="筛选收藏">${options.map(([id, label]) => `<button data-filter="${id}" aria-pressed="${filter === id}">${label}</button>`).join('')}</div>
    <div class="album-count">已收录 <b>${visible.size}</b> / ${cards.length} <i></i> 封蜡 <b>${state.wax}</b></div></div>
    <div class="route-picker album-routes" aria-label="按邮路筛选">${['all', ...routes].map(r => `<button data-album-route="${r}" aria-pressed="${r === albumRoute}">${r === 'all' ? '全部邮路' : r}</button>`).join('')}</div>
    ${pages > 1 ? `<div class="album-pagination" role="group" aria-label="收藏册翻页">
      <button data-album-page="-1" aria-label="上一页" ${albumPage === 0 ? 'disabled' : ''}>← 上一页</button>
      <span tabindex="-1" data-page-status>第 ${albumPage + 1} / ${pages} 页 · ${filtered.length} 个版本</span>
      <button data-album-page="1" aria-label="下一页" ${albumPage === pages - 1 ? 'disabled' : ''}>下一页 →</button>
    </div>` : ''}
    <div class="album-grid">${page.length ? page.map(card => visible.has(card.id) ?
    `<div class="archive-item"><button class="card-button" data-inspect="${card.id}" aria-label="${card.title} ${card.print}">${face(card, true)}</button><small>已收录 ×${state.owned[card.id]}</small></div>` : locked).join('') : '<p>没有符合筛选条件的卡。</p>'}</div>
  </section>`;
}

function render() {
  stopReward();
  pendingHarborMode = null;
  delivery = null;
  harbor?.dispose();
  harbor = null;
  document.body.dataset.nightpostView = view;
  syncScreen();
  main.innerHTML = view === 'desk' ? desk() : view === 'jobs' ? jobPage() : album();
  sync();
  const island = main.querySelector('.harbor');
  if (island) {
    void import('./harbor-layout.mjs').then(({ mountHarbor }) => {
      if (view !== 'jobs' || !island.isConnected) return;
      const map = harbor = mountHarbor(island, {
      getHomestead:()=>state.homestead,
      homeAction(name,...args){
        const allowed=['gatherNode','buildHouse','placeFacility','craftTool','plantCrop','harvestCrop','feedHen','collectEgg','acceptRotation','completeCommission','beginExpedition','settleExpedition'];
        if(!homeRules||!allowed.includes(name))return null;
        const next=homeRules[name](state,...args);
        if(!next)return null;
        persist(next);audio.play('seal');
        main.querySelector('.letter [data-scroll-pack]').hidden=state.stamps<PRICE;
        return next;
      },
      getFish: () => state.fish || {},
      getReef:()=>({mask:state.reefMarks&7,lit:!!state.reefLit,seen:state.reefSeen||{},towerStep:state.towerStep||0,gates:state.gates||0}),
      crossGate(s){
        const next=passGate(state,s);
        if(!next)return false;
        persist(next);audio.play('seal');
        main.querySelector('.letter [data-scroll-pack]').hidden=state.stamps<PRICE;
        return true;
      },
      observe(id){
        const next=observeFish(state,id);
        if(!next)return '';
        const reward=next.stamps-state.stamps;
        persist(next);audio.play('seal');
        main.querySelector('.letter [data-scroll-pack]').hidden=state.stamps<PRICE;
        return reward?'集齐！+100 邮票':'新发现';
      },
      collect(index,swimmer){
        const next=collectRelic(state,index,swimmer);
        if(!next)return;
        persist(next);audio.play('seal');
      },
      interact(index) {
        const result=courtAction(state,index);
        if(result.state) {
          persist(result.state);
          main.querySelector('.letter [data-scroll-pack]').hidden=state.stamps<PRICE;
          audio.play('seal');
        }
        return result.message;
      },
      caught(id, source) {
        if (map !== harbor || view !== 'jobs') return 0;
        const next = recordCatch(state, id);
        if (!next) return 0;
        const reward = next.stamps - state.stamps;
        persist(next);
        main.querySelector('.letter [data-scroll-pack]').hidden = state.stamps < PRICE;
        animateReward(source, reward);
        audio.play('seal');
        return reward;
      },
    });
    const requestedMode = pendingHarborMode;
    pendingHarborMode = null;
    if (requestedMode) map.mode(requestedMode);
    void import('./harbor.mjs').then(({ makeScene }) => {
      if (harbor === map) map.enable3D(makeScene);
    }).catch(() => {}); // Keep the animated chart if loading 3D fails.
    void import('./homestead-rules.mjs').then(module => {
      homeRules=module;if(harbor===map)map.enableHomestead(module);
    }).catch(() => {});
    }).catch(() => {
      if (island.isConnected) announce('航海图加载失败，请刷新页面重试。');
    });
  }
}

function stopReward() {
  if (!rewardFx) return;
  const { flight, flash, token } = rewardFx;
  rewardFx = null;
  flight.cancel();
  flash?.cancel();
  token.remove();
}

function animateReward(source, amount) {
  if (document.hidden || reducedMotion.matches || !source.animate) return;
  stopReward();
  const withinViewport = rect => rect.top >= 0 && rect.bottom <= innerHeight &&
    rect.left >= 0 && rect.right <= innerWidth;
  const wallet = document.querySelector('.wallet');
  const target = wallet;
  const from = source.getBoundingClientRect(), to = target.getBoundingClientRect();
  if (!to.width || !withinViewport(from) || !withinViewport(to)) return;
  const x = from.x + from.width / 2, y = from.y + from.height / 2;
  const dx = to.x + to.width / 2 - x, dy = to.y + to.height / 2 - y;
  const token = document.createElement('span');
  token.className = 'stamp-flight';
  token.setAttribute('aria-hidden', 'true');
  token.textContent = '✦ +' + amount;
  token.style.left = x + 'px';
  token.style.top = y + 'px';
  document.body.append(token);
  const flight = token.animate([
    { transform: 'translate(-50%,-50%) scale(.82)', opacity: 0 },
    { transform: 'translate(-50%,-50%) translateY(-12px) scale(1.09)', opacity: 1, offset: .22 },
    { transform: `translate(calc(-50% + ${dx*.62}px),calc(-50% + ${dy*.5-20}px)) scale(.92)`, opacity: 1, offset: .68 },
    { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.4)`, opacity: 0 },
  ], { duration: 830, easing: 'cubic-bezier(.35,.04,.48,1)' });
  const fx = rewardFx = { token, flight };
  flight.finished.then(() => {
    if (rewardFx !== fx) return;
    token.remove();
    fx.flash = target.animate([
      { boxShadow: '0 0 0 0 #ffe0a9bf', backgroundColor: '#755029' },
      { boxShadow: '0 0 0 10px #ffe0a900' },
    ], { duration: 470, easing: 'ease-out' });
    fx.flash.finished.then(() => { if (rewardFx === fx) rewardFx = null; }, () => {});
  }, () => token.remove());
}

async function sendLetter(destination) {
  if (delivery || !harbor || !harborRoutes.includes(destination)) return;
  const task = { state, view };
  delivery = task;
  const panel = main.querySelector('.jobs'), note = panel.querySelector('.job-note');
  harbor.mode('post');
  const correct = jobs[state.deliveries % jobs.length].destination === destination;
  stopReward();
  note.classList.remove('job-arrived');
  note.textContent = `邮差正前往${destination}…`;
  harbor.showReceipt(destination, 'traveling', '投递中', '前往' + destination);
  const arrived = await harbor.deliver(destination, correct);
  if (delivery !== task || task.state !== state || view !== task.view || !panel.isConnected) return;
  delivery = null;
  if (!arrived) {
    harbor.showReceipt(destination, 'paused', '投递已暂停', '请重新选择');
    note.textContent = '投递已暂停，请重新选择地点。';
    return;
  }
  const next = deliver(state, destination);
  const amount = next ? next.stamps - state.stamps : 0;
  wrong = next ? `投递送达 · +${amount} 邮票！` : `${destination}没有这位收件人。再看看信上的线索。`;
  if (next) {
    persist(next);
    const receipt = harbor.showReceipt(destination, 'delivered', '✓ 投递成功', '+' + amount + ' 邮票');
    animateReward(receipt, amount);
    audio.play('seal');
    const following = jobs[state.deliveries % jobs.length];
    panel.querySelector('.letter h2').textContent = following.letter;
    panel.querySelector('.letter .eyebrow').textContent = `夜邮信袋 · ${state.deliveries} 封已送达`;
    panel.querySelector('.job-clue').textContent = following.clue;
    panel.querySelector('[data-scroll-pack]').hidden = state.stamps < PRICE;
  } else {
    harbor.showReceipt(destination, 'missed', '✕ 送错地点', '不扣邮票，请重选');
  }
  note.textContent = wrong;
  note.classList.toggle('job-arrived', Boolean(next));
}

function announce(message) { live.textContent = ''; requestAnimationFrame(() => { live.textContent = message; }); }
function switchView(next, scrollToPack = false) {
  if (busy) return;
  if(next==='jobs') history.replaceState(null,'',location.pathname+location.search+'#island');
  else if(location.hash==='#island' || (next !== 'album' && location.hash === '#people'))
    history.replaceState(null, '', location.pathname + location.search);
  view = next;
  render();
  if (scrollToPack) document.querySelector('#pack-order')?.scrollIntoView({ block: 'start' });
  else if (!screenRoot.hasAttribute('data-island-scroll')) window.scrollTo(0, 0);
}

function inspect(id) {
  if (!isCollected(state, id)) return;
  const inspection = cardById[id];
  dialog.querySelector('.inspect-content').innerHTML = `<button class="inspect-close" aria-label="关闭详情">×</button>
    <button class="inspect-card card-button" aria-label="翻看卡背"><span class="card-turn">${face(inspection)}${story(inspection)}</span></button>
    <div class="inspect-copy"><p class="eyebrow">${inspection.id} <i></i> ${inspection.route}${inspection.collection ? ' · ' + inspection.collection : ''}</p><h2>${inspection.title}</h2>
    <p>${inspection.tier} · ${tiers[inspection.tier]} / ${inspection.print}</p><button class="button outline inspect-flip">翻到背面 ↻</button></div>`;
  dialog.classList.remove('flipped');
  dialog.showModal();
}

function orderPack(collectFirst = false) {
  const source = collectFirst ? collectPack(state) : state;
  if (!source) return;
  if (source.stamps < PRICE) {
    deskNotice = stampShortage(source.stamps);
    stampGuide = true;
    const status = main.querySelector('.desk-notice');
    if (status) status.textContent = deskNotice;
    const guide = main.querySelector('[data-earn-stamps]');
    if (guide) {
      guide.hidden = false;
      guide.scrollIntoView({ block: 'nearest' });
    }
    return;
  }
  const next = openPack(source);
  if (!next) return;
  deskNotice = '';
  stampGuide = false;
  compactDesk = true;
  persist(next);
  render();
  window.scrollTo(0, 0);
  main.querySelector('.paper-wrap')?.classList.add('arriving');
  main.querySelector('.tear-grip')?.focus({ preventScroll: true });
  if (!saved) announce('浏览器存储不可用，本局仅保存在当前页面。');
  audio.play(collectFirst ? 'seal' : 'land');
}

async function tear() {
  if (busy || view !== 'desk' || !state.pending || state.pending.torn) return;
  busy = true;
  const original = main.querySelector('.stage-paper');
  const paper = original.querySelector('.paper-wrap');
  original.classList.add('tearing');
  paper.querySelector('.paper').style.setProperty('--rip','1');
  try {
    audio.play('tear');
    await delay(235);
    const box = paper.getBoundingClientRect(), effects = original.querySelector('.tear-light');
    const origin = { x: box.left+box.width*.51, y: box.top+box.height*.22 };
    persist({ ...state, pending: { ...state.pending, torn: true } });
    main.innerHTML = packStage(true);
    const stage = main.querySelector('.stage');
    const viewport = stage.getBoundingClientRect();
    const base = paper.getAttribute('style') ?? '';
    stage.append(effects, paper);
    paper.style.cssText = base;
    Object.assign(paper.style, { position:'absolute', inset:'auto', margin:'0',
      width:box.width+'px', left:(box.left-viewport.left)+'px', top:(box.top-viewport.top)+'px' });
    Object.assign(effects.style, { left:(origin.x-viewport.left)+'px', top:(origin.y-viewport.top)+'px' });
    effects.classList.add('bursting');
    if (!reducedMotion.matches && !document.hidden) {
      paper.classList.add('pack-falling');
      audio.play('lift');
      const flightCards=[...stage.querySelectorAll('.slot .card-button')];
      flightCards.forEach((button,i) => {
        const r=button.getBoundingClientRect(), x=origin.x-r.x-r.width/2, y=origin.y-r.y-r.height/2;
        const flight = button.animate([
          { opacity:0, transform:`translate(${x}px,${y+18}px) scale(.47) rotate(6deg)` },
          { opacity:1, transform:`translate(${x*.90}px,${y-67}px) scale(.72) rotate(${(i-2)*13}deg)`, offset:.31 },
          { opacity:1, transform:`translate(${x*.21}px,${y*.23-22}px) scale(1.03) rotate(${(i-2)*8}deg)`, offset:.69 },
          { opacity:1, transform:'translate(0,0) scale(1) rotate(0)' },
        ], { duration:620, delay:i*46, fill:'both', easing:'cubic-bezier(.18,.62,.26,1)' });
        flight.finished.then(()=>flight.cancel(),()=>{});
      });
      await delay(320);
      audio.play('fan');
      await delay(500);
    }
  } finally {
    render();
    busy = false;
  }
  main.querySelector('[data-action=next]')?.focus({ preventScroll: true });
}

async function reveal(index, all = false) {
  if (busy || !state.pending?.torn || state.pending.flipped.length === 5) return;
  busy = true;
  const indices = all ? [0, 1, 2, 3, 4].filter(i => !state.pending.flipped.includes(i)) : [index];
  try {
    for (const i of indices) {
      const next = markRevealed(state, i);
      if (next === state) continue;
      const card = cardById[next.pending.items[i].id];
      const headline = hasShowcase(card);
      if (headline && !document.hidden) {
        main.querySelectorAll('.slot')[i]?.classList.add('charging');
        await Promise.all([delay(230), prepareArtwork(card.art)]);
        if (!document.hidden) await showCard(card);
      } else audio.play(card.print === '原版' ? 'flip' : card.print === '黑曜' ? 'obsidian' : card.tier === 'SR' ? 'ink' : 'shine');
      persist(next);
      render();
      if (!headline) {
        const slot = main.querySelectorAll('.slot')[i];
        slot?.classList.add('reveal-now');
        if (card.print === '银折') slot?.classList.add('reveal-silver');
        if (card.print === '烫金') slot?.classList.add('reveal-gold');
        if (card.print === '黑曜') slot?.classList.add('reveal-obsidian');
        if (card.tier === 'SR') slot?.classList.add('reveal-ink');
      }
      announce(`${card.tier} · ${card.title} · ${card.print}`);
      if (!headline) await delay(all ? 255 : card.print === '原版' ? 385 : 660);
    }
  } finally {
    busy = false;
    main.querySelector(state.pending.flipped.length === 5 ? '[data-action=finish]' : '[data-action=next]')?.focus({ preventScroll: true });
  }
}

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button === soundButton) {
    const on = audio.toggle();
    setAudioButton(button, '音效', on);
    try { localStorage.setItem('nightpost-sound', on ? 'on' : 'off'); } catch {}
    return;
  }
  if (button === musicButton) {
    const on = audio.toggleMusic();
    setAudioButton(button, '音乐', on);
    try { localStorage.setItem('nightpost-music', on ? 'on' : 'off'); } catch {}
    return;
  }
  const d = button.dataset;
  // Request fullscreen before resuming audio, which can consume Safari's gesture.
  if (!busy && view !== 'jobs' && landscape.matches &&
      (d.view === 'jobs' || Object.hasOwn(d, 'earnStamps')) &&
      touchDevice && supportsScreen && !standalone.matches && !navigator.standalone) {
    pendingScreen = true;
    setFullscreen(true);
  }
  audio.open();
  if (button.closest('#showcase')) return;
  if (button.closest('#inspection')) {
    if (button.classList.contains('inspect-close')) dialog.close();
    else {
      const turned = dialog.classList.toggle('flipped');
      dialog.querySelector('.inspect-card').setAttribute('aria-label', turned ? '翻回正面' : '翻看卡背');
      dialog.querySelector('.inspect-flip').textContent = turned ? '翻回正面 ↻' : '翻到背面 ↻';
      audio.play('flip');
    }
    return;
  }
  if (busy) return;
  if (d.view) switchView(d.view, Object.hasOwn(d, 'scrollPack'));
  else if (Object.hasOwn(d, 'people')) {
    filter = 'people';
    albumRoute = 'all';
    albumPage = 0;
    switchView('album');
  }
  else if (Object.hasOwn(d, 'earnStamps')) {
    deskNotice = '';
    stampGuide = false;
    switchView('jobs');
    pendingHarborMode = 'post';
  }
  else if (d.filter) { filter = d.filter; albumPage = 0; render(); }
  else if (d.albumRoute) { albumRoute = d.albumRoute; albumPage = 0; render(); }
  else if (d.albumPage) {
    albumPage += Number(d.albumPage);
    render();
    const nextButton = main.querySelector(`[data-album-page="${d.albumPage}"]:enabled`);
    (nextButton || main.querySelector('[data-page-status]'))?.focus({ preventScroll: true });
    announce(main.querySelector('[data-page-status]')?.textContent || '');
  }
  else if (d.inspect) {
    if (hasShowcase(cardById[d.inspect])) replay(d.inspect);
    else inspect(d.inspect);
  }
  else if (d.destination || d.harborSite) {
    const target=d.destination || d.harborSite;
    if (harbor?.select(target)) void sendLetter(target);
  }
  else if (d.handover) {
    const target=harbor?.chosen();
    if (target) void sendLetter(target);
  }
  else if (d.action === 'order') orderPack();
  else if (d.action === 'again') orderPack(true);
  else if (d.action === 'tear') void tear();
  else if (d.action === 'next') void reveal(state.pending.items.findIndex((_, i) => !state.pending.flipped.includes(i)));
  else if (d.action === 'flip-all') void reveal(0, true);
  else if (d.reveal !== undefined) void reveal(Number(d.reveal));
  else if (d.action === 'finish') {
    const collected = collectPack(state);
    if (!collected) return;
    stampGuide = state.stamps < PRICE;
    deskNotice = stampGuide ? stampShortage(state.stamps, '本包已收录。') : '本包已收录。';
    compactDesk = true;
    persist(collected);
    audio.play('seal');
    render();
    window.scrollTo(0, 0);
    main.querySelector('[data-action=order]')?.focus({ preventScroll: true });
  }
});

let drag, suppressClickUntil = 0;
main.addEventListener('click', event => {
  if (event.target.closest('.tear-grip') && performance.now() <= suppressClickUntil) {
    event.preventDefault();
    event.stopPropagation();
  }
}, true);
main.addEventListener('pointerdown', event => {
  const grip = event.target.closest('.tear-grip');
  if (!grip || busy || !event.isPrimary || event.button !== 0) return;
  suppressClickUntil = 0;
  audio.open();
  grip.setPointerCapture(event.pointerId);
  const travel=Math.min(115,window.innerWidth-event.clientX-20);
  drag = { x: event.clientX, id: event.pointerId, grip, tick: 0, moved: false, travel:Math.max(65,travel), progress:0 };
});
main.addEventListener('pointermove', event => {
  if (!drag || drag.id !== event.pointerId) return;
  const dx = Math.max(0, event.clientX - drag.x);
  const progress = drag.progress = Math.min(1, Math.max(drag.progress, dx / drag.travel));
  drag.moved ||= Math.abs(event.clientX - drag.x) > 8;
  const paper=drag.grip.closest('.paper');
  paper?.style.setProperty('--rip', progress);
  if (dx - drag.tick > 20) { audio.play('drag'); drag.tick = dx; }
  if (progress >= 1) { suppressClickUntil=performance.now()+450; drag = null; void tear(); }
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  main.addEventListener(type, () => {
    if (!drag) return;
    const { grip, moved } = drag;
    drag = null;
    grip.closest('.paper')?.style.removeProperty('--rip');
    if (moved) suppressClickUntil = performance.now() + 350;
  });
}

function tilt(e) {
  const card = e.target.closest('.face');
  if (!card || reducedMotion.matches) return;
  const rect = card.getBoundingClientRect();
  card.style.setProperty('--mx', Math.max(0, Math.min(100, 100 * (e.clientX - rect.left) / rect.width)) + '%');
  card.style.setProperty('--my', Math.max(0, Math.min(100, 100 * (e.clientY - rect.top) / rect.height)) + '%');
}
main.addEventListener('pointermove', tilt);
dialog.addEventListener('pointermove', tilt);
dialog.addEventListener('pointerdown', tilt);
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) stopReward(); });
window.addEventListener('pagehide', event => {
  stopReward();
  if (!event.persisted) {
    delivery = null;
    harbor?.dispose();
    audio.close();
  }
});
render();
