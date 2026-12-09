import { tiers } from './catalog.mjs';

const styles = {
  tide: { title: '潮声过后，双月照面。', sound: 'tide' },
  storm: { title: '雷海尽头，灯火未灭。', sound: 'storm' },
  dawn: { title: '一封寄向百年之后的信。', sound: 'dawn' },
  surge: { title: '潮水托起最后一封信。', sound: 'surge' },
  phoenix: { title: '万家灯火，为一封信引路。', sound: 'phoenix' },
  skyline: { title: '云海合拢之前，最后一班启程。', sound: 'tide' },
  blossom: { title: '灯火满街，桃瓣落成一封信。', sound: 'blossom' },
  starlight: { title: '每道星轨，都有一个归处。', sound: 'starlight' },
  opera: { title: '这一折，唱给没收到信的人。', sound: 'dawn' },
  snow: { title: '风雪过后，信封仍是暖的。', sound: 'tide' },
  sand: { title: '金色尘浪没过了邮路，灯还在。', sound: 'dawn' },
  aurora: { title: '整片天幕，为一封信亮起。', sound: 'starlight' },
};
const sceneFor = card => card?.scene || { SSR: 'tide', HR: 'storm', UR: 'dawn' }[card?.tier];
export const hasShowcase = card => Object.hasOwn(styles, sceneFor(card));

export function createShowcase({ dialog, face, makeBack, art, audio }) {
  let ready, drag, yaw, pitch, blocked, detach;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pose = (x, y) => {
    yaw = x;
    pitch = y;
    const model = dialog.querySelector('.show-model');
    if (!model) return;
    model.style.setProperty('--yaw', x + 'deg');
    model.style.setProperty('--pitch', y + 'deg');
    model.style.setProperty('--mx', 50 - Math.sin(x * Math.PI / 180) * 62 + '%');
    model.style.setProperty('--my', 40 + 2 * y + '%');
    model.style.setProperty('--art-x', Math.sin(x * Math.PI / 180) * -4 + '%');
    model.style.setProperty('--art-y', Math.max(-3, Math.min(3, y * -.065)) + '%');
  };
  function endEntrance() {
    if (ready || !dialog.open) return;
    ready = true;
    audio.stopEntrance();
    dialog.classList.add('show-ready');
    dialog.querySelector('.show-skip').hidden = true;
    dialog.querySelector('.show-controls').inert = false;
    dialog.querySelector('.show-card').tabIndex = 0;
    dialog.querySelector('.show-continue').focus({ preventScroll: true });
  }
  const turn = () => {
    if (!ready) return;
    pose(Math.round(yaw / 180) * 180 + 180, 0);
    audio.play('flip');
  };
  const reset = () => { if (ready) pose(Math.round(yaw / 360) * 360, -4); };
  dialog.addEventListener('click', event => {
    const action = event.target.closest('[data-show]')?.dataset.show;
    if (action === 'skip') endEntrance();
    if (action === 'continue') dialog.close();
    if (action === 'turn' || (event.target.closest('.show-card') && performance.now() > blocked)) turn();
    if (action === 'reset') reset();
  });
  dialog.addEventListener('keydown', event => {
    if (!ready || !event.target.closest('.show-card')) return;
    const step = { ArrowLeft: [-18, 0], ArrowRight: [18, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[event.key];
    if (!step) return;
    event.preventDefault();
    pose(yaw + step[0], Math.max(-50, Math.min(50, pitch + step[1])));
  });
  dialog.addEventListener('pointerdown', event => {
    const target = event.target.closest('.show-card');
    if (!ready || !target || !event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch, target, moved: false };
    target.setPointerCapture(event.pointerId);
  });
  dialog.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    dialog.classList.add('show-dragging');
    pose(drag.yaw + dx * 1.18, Math.max(-50, Math.min(50, drag.pitch - dy * .67)));
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    dialog.addEventListener(name, event => {
      if (!drag || drag.id !== event.pointerId) return;
      if (drag.moved) blocked = performance.now() + 380;
      drag = null;
      dialog.classList.remove('show-dragging');
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (dialog.open && document.hidden) endEntrance();
  });

  return function show(card, replay = false) {
    const scene = sceneFor(card);
    const design = styles[scene];
    if (!design || dialog.open) return Promise.resolve();
    const restore = document.activeElement;
    ready = false;
    blocked = -1;
    dialog.className = 'showcase show-' + scene;
    dialog.style.setProperty('--scene-art', `url("${art(card.art)}")`);
    const particles = Array.from({ length: 26 }, (_, i) =>
      `<i style="--angle:${i * 137.508}deg;--distance:${22 + i % 6 * 7}vmin;--delay:${(i % 7) * 41}ms;--size:${i % 4 + 2}px"></i>`).join('');
    dialog.innerHTML = `<div class="show-world" aria-hidden="true"><div class="show-halo"></div><div class="show-floor"></div><div class="show-weather"></div>
      <svg class="show-bolt" viewBox="0 0 1000 620" preserveAspectRatio="none" focusable="false"><path d="M814-10 711 117 774 149 609 234 653 253 514 341 553 370 401 436M720 118l-63 2-81 58-55 8M611 234l-28 57-90 16-66 63M537 368l23 57-71 71" /></svg>
      ${scene === 'surge' ? '<svg class="tide-band" viewBox="0 0 1000 600" preserveAspectRatio="none" focusable="false"><path d="M-70 540 C70 345 209 550 436 372 S768 176 1070 265 M-70 594 C110 410 236 589 460 418 S785 219 1070 306 M-70 630 C100 451 249 618 468 466 S803 268 1070 343"/></svg>' : ''}
      ${scene === 'phoenix' ? `<svg class="phoenix-wings" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs><linearGradient id="fire-feather"><stop stop-color="#e34b1d" stop-opacity="0"/><stop offset=".58" stop-color="#ff9d54"/><stop offset="1" stop-color="#ffedb0"/></linearGradient>
        <g id="feather-lines"><path d="M500 350C405 276 240 342 104 105C224 240 333 260 452 294M492 345C399 331 244 371 60 208C234 310 336 311 450 313M488 351C384 370 242 403 63 317C201 352 344 349 445 335M488 352C418 405 315 447 160 422C281 413 367 391 437 360M472 340C408 275 318 265 269 151C332 228 410 263 466 308"/></g></defs>
        <use href="#feather-lines"/><use href="#feather-lines" transform="translate(1000 0) scale(-1 1)"/></svg>` : ''}
      <div class="show-particles">${particles}</div></div>
      <div class="show-chrome"><span>山海夜邮 <i></i> 珍藏放映室</span><button class="button outline show-skip" data-show="skip">跳过入场</button></div>
      <div class="show-layout">
        <div class="show-platform"><div class="show-shadow"></div>
          <div class="show-flight"><button class="show-card card-button" type="button" tabindex="-1" aria-label="三维卡片，拖动或用方向键旋转，点击翻面"><span class="show-model">
            ${face(card)}${makeBack(card)}<i class="model-edge edge-l"></i><i class="model-edge edge-r"></i><i class="model-edge edge-t"></i><i class="model-edge edge-b"></i>
          </span></button></div>
        </div>
        <div class="show-copy"><p class="show-kicker">${card.print} <i></i> ${card.id}</p><strong class="show-rank" aria-label="${tiers[card.tier]}">${card.tier}</strong><h2>${card.title}</h2><p class="show-line">${design.title}</p>
          <div class="show-controls" inert>
            <p class="show-hint">按住拖动，看侧边、背面和箔面反光</p>
            <div class="show-buttons"><button class="button outline" data-show="turn">翻面 ↻</button><button class="button outline" data-show="reset">回正</button></div>
            <button class="button amber show-continue" data-show="continue">${replay ? '结束预览' : '回到拆包桌'} <span>↗</span></button>
          </div>
        </div>
      </div>`;
    pose(0, -4);
    dialog.showModal();
    dialog.querySelector('.show-skip').focus({ preventScroll: true });
    const flight = dialog.querySelector('.show-flight');
    if (reduced.matches || document.hidden) endEntrance();
    else audio.play(design.sound);
    return new Promise(resolve => {
      const timeout = setTimeout(endEntrance, 3050);
      const finish = () => { clearTimeout(timeout); endEntrance(); };
      const fastExit = () => { if (reduced.matches) finish(); };
      flight.addEventListener('animationend', finish, { once: true });
      reduced.addEventListener('change', fastExit);
      detach = () => {
        clearTimeout(timeout);
        audio.stopEntrance();
        reduced.removeEventListener('change', fastExit);
        drag = null;
        dialog.replaceChildren();
        dialog.className = '';
        dialog.removeAttribute('style');
        restore?.focus?.({ preventScroll: true });
        resolve();
      };
      dialog.addEventListener('close', () => { detach?.(); detach = null; }, { once: true });
    });
  };
}
