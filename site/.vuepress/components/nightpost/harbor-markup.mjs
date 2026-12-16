import { fisheries } from './harbor-activities.mjs';
import { climates, courtStations, floorNames } from './harbor-world.mjs';
import { FURNITURE } from './homestead-state.mjs';

export const stops = [
  { route: '灯市', icon: '灯', x: -5.1, z: -.7, y: 1.35, color: '#ffc785', resident:'猫掌柜', voice:'夜市还开着。你找的是哪封信的主人？' },
  { route: '云驿', icon: '云', x: 0, z: -4.3, y: 2.35, color: '#a4cff4', resident:'守驿人·阿霁', voice:'风铃刚响了三声，下一班云船就要靠岸。' },
  { route: '归潮', icon: '潮', x: 5.15, z: -.05, y: 1.22, color: '#85e2d2', resident:'灯塔领航人', voice:'潮水正在转向。要带信上船，就交给我吧。' },
];

export const sights = [
  { key: 'market', x: -4.1, y: 1.09, z: .85, name: '不熄的夜市', note: '这排灯笼彻夜不熄，好让晚归的船看得见家。' },
  { key: 'cloud', x: 1.5, y: 1.25, z: -3.65, name: '云驿风铃', note: '云伯用三声铃报风向；今晚第三声，从海上来。' },
  { key: 'beacon', x: 4.3, y: 1.18, z: 1.1, name: '归潮航灯', note: '灯塔转过来之前，领航人用水里的灯影辨别方向。' },
];

export function harborMarkup() {
  const fallback = `<svg class="harbor-chart" viewBox="0 0 700 360" preserveAspectRatio="none" aria-hidden="true">
    <defs><pattern id="chart-wave" width="45" height="26" patternUnits="userSpaceOnUse"><path d="M4 12q8-5 16 0t16 0" fill="none" stroke="#4d8c94" stroke-opacity=".45"/></pattern></defs>
    <rect width="700" height="360" fill="url(#chart-wave)"/>
    <path d="M0 38Q120 98 225 25T455 47T700 19M0 305Q120 258 232 326T470 318T700 282" fill="none" stroke="#739e9f" stroke-opacity=".23"/>
    <path d="M345 300V106m0 127L142 237l-1-65m204 61 214 4 11-52" fill="none" stroke="#deb67a" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round"/>
    <path d="m40 164 45-44 92-6 48 45-25 53-80 11-72-24zm216-73 42-60 101 1 51 59-29 49-105 3zm221 82 64-44 78 7 50 42-37 52-103-6z" fill="#182f35" stroke="#578e93" stroke-width="2"/>
    <path d="M83 166h106m94-72h132m85 90h146" stroke="#b8905e" stroke-opacity=".55"/>
    <path d="m95 154 19-19 19 19m28 1 14-15 14 15m125-57 30-27 30 27m179 68 7-31 7 31 6-3m-18 3h16" fill="none" stroke="#f0c987" stroke-width="2"/>
    <circle cx="345" cy="300" r="5" fill="#f6d39c"/>
  </svg>`;
  return `<div class="harbor" data-map="chart" aria-label="山海夜港投递地图">
    ${fallback}<div class="harbor-scene" aria-hidden="true"></div>
    <span class="harbor-tide" aria-hidden="true">◌ <span>潮水起伏</span></span>
    ${stops.map((s, i) => `<button class="harbor-pin harbor-pin-${i}" data-destination="${s.route}" style="--pin:${s.color}" aria-label="投递到${s.route}"><i></i><span>${s.icon}</span><b>${s.route}</b></button>`).join('')}
    <div class="harbor-sights" aria-label="探索地标">${sights.map(s => `<button data-sight="${s.key}" aria-label="发现${s.name}" title="${s.name}">✧</button>`).join('')}</div>
    <div class="harbor-camera" role="group" aria-label="夜港镜头">
      <button data-camera="home" aria-label="回到全岛视角">全岛</button>
      <button data-camera="pier" aria-label="巡游码头">巡港</button>
      <button data-camera="offshore" aria-label="自由浏览外海，拖动平移">外海</button>
      <button data-camera="sun" aria-label="切换白天与夜晚" aria-pressed="false">☀ 白天</button>
      <button data-camera="near" aria-label="拉近岛屿">＋</button>
      <button data-camera="far" aria-label="拉远岛屿">−</button>
      <button data-sky-toggle aria-expanded="false" aria-label="设置时间、天气与海况">当地时间</button>
    </div>
    <aside class="sky-panel" hidden>
      <label>预览全天 <input type="range" data-hour min="0" max="1439" aria-label="预览全天时间"></label>
      <div class="weather-choices" role="group" aria-label="天气">${['自动',...climates].map((name,i)=>`<button data-weather="${i-1}" aria-pressed="${!i}">${name}</button>`).join('')}</div>
      <div class="weather-choices sea-options" role="group" aria-label="海况">海况${['自动','静海','微浪','涌浪','风浪'].map((name,i)=>`<button data-sea="${[-1,0,.35,1.05,1.94][i]}" aria-pressed="${!i}">${name}</button>`).join('')}</div>
      <div class="weather-choices sea-options" role="group" aria-label="风吹向">吹向${['自动','东','南','西','北'].map((name,i)=>`<button data-wind="${i?(i-1)*90:-1}" aria-pressed="${!i}">${name}</button>`).join('')}</div>
      <button data-now>回到当地时间</button>
    </aside>
    <div class="harbor-docks" aria-label="飞往地标">${stops.map(s=>`<button data-harbor-site="${s.route}">${s.route}</button>`).join('')}</div>
    <div class="harbor-atlas">
      <button data-atlas-toggle aria-expanded="false" aria-controls="island-routes"><span>航海图</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
      <aside id="island-routes" aria-label="航海图" hidden>
        <b>巡航与登岛</b>
        <button data-route="atlas">群岛总览</button><button data-route="sail">驾驶邮船</button>
        <button data-route="homestead">我的岛屿</button><button data-route="expedition">外海远征</button>
        <button data-route="fort">眺望潮汐堡</button><button data-route="court">进入潮汐堡</button>
        <b>潜水点</b>
        <button data-route="swim">珊瑚湾</button><button data-route="wreck">沉船湾</button><button data-route="ruins">深海遗迹</button>
        <b>渔场</b>${fisheries.map(f=>`<button data-route="${f.id}">${f.name}</button>`).join('')}
      </aside>
    </div>
    <div class="voyage-stick" aria-hidden="true"><i></i></div>
    <button data-boarding hidden></button>
    <i class="look-reticle" aria-hidden="true"></i>
    <aside class="room-tools" hidden>
      <div data-room-options hidden>
        <output aria-live="polite"></output>
        <div class="room-items">${Object.entries(FURNITURE).map(([id,name])=>`<button data-furnish="${id}">${name}</button>`).join('')}</div>
        <div class="room-row"><button data-room="rotate">旋转</button><button data-room="clear">收起</button></div>
      </div>
      <div class="room-row"><button data-room="edit">布置</button><button data-room="exit">出门</button></div>
    </aside>
    <aside class="voyage-panel" hidden>
      <div class="voyage-info"><b data-world-title></b><p data-world-hint></p><button data-home-guide hidden></button></div>
      <div data-reef-pad hidden><button data-dive>自动下潜</button><button data-relic hidden></button></div>
      <div data-sail-pad><button data-helm="left" aria-label="左舵">↶</button><button data-helm="go">前进</button><button data-helm="back">倒船</button><button data-helm="right" aria-label="右舵">↷</button></div>
      <div data-court-pad>
        <div class="floor-picker">${floorNames.map((name,i)=>`<button data-floor="${i}" aria-label="${i+1}楼${name}">${i+1}F</button>`).join('')}</div>
        ${courtStations.map((s,i)=>`<button data-station="${i}">${s.name}</button>`).join('')}<button data-interact hidden>互动</button>
      </div>
      <button data-home-quick hidden></button>
      <button data-home-toggle hidden aria-controls="home-book" aria-expanded="false">家园</button>
      <div data-expedition-pad hidden><button data-salvage hidden>按住打捞</button><button data-expedition-retry hidden>重新挑战</button></div>
      <button data-harbor-mode="roam">返回全岛</button>
    </aside>
    <div class="battle-wheel" hidden>
      ${[
        ['attack','普攻','M3 20Q7 7 17 4L14 8L21 3L18 12L17 9Q13 16 3 20ZM9 15L15 9'],
        ['wave','潮刃','M3 19Q9 19 10 10Q11 3 20 4Q14 6 16 11Q18 14 22 12Q19 22 3 19ZM3 14Q7 14 7 9'],
        ['star','落星','M13 2L15 9L22 11L15 14L13 21L10 14L3 11L10 9ZM4 3V7M2 5H6M19 17V21M17 19H21'],
        ['dodge','闪避','M3 15L10 11L7 8L21 4L16 17L13 14L7 20M3 20L6 17']
      ].map(([id,label,path])=>`<button data-combat="${id}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg><span>${label}</span><i></i></button>`).join('')}
    </div>
    <div class="sea-target" hidden aria-hidden="true"><span></span><i></i></div>
    <div class="site-action" hidden>
      <button data-site-shift="-1" aria-label="上一项">‹</button>
      <button data-site-act><strong></strong><small></small></button>
      <button data-site-shift="1" aria-label="下一项">›</button>
    </div>
    <aside class="homestead-panel" id="home-book" hidden aria-label="家园手册">
      <header><strong>家园手册</strong><button data-home-close aria-label="关闭家园手册">×</button></header>
      <nav aria-label="家园功能">${[['inventory','采集'],['build','建造'],['craft','制作'],['farm','农场'],['orders','委托']].map(([id,label])=>`<button data-home-tab="${id}">${label}</button>`).join('')}</nav>
      <div class="home-pages"><div data-home-summary></div><div data-home-content></div></div>
    </aside>
    <div class="depth-pad" hidden><button data-helm="rise" aria-label="按住上浮">↑ 上浮</button><output aria-live="off"></output><button data-helm="sink" aria-label="按住下潜">↓ 下潜</button></div>
    <p class="harbor-discovery" hidden role="status"></p>
    <aside class="harbor-person" hidden><strong></strong><p></p><button data-handover="true">把信交给他</button><button data-harbor-close>返回</button></aside>
    <aside class="fish-panel" hidden aria-label="归潮钓鱼">
      <button class="fish-close" data-harbor-mode="roam" aria-label="退出钓鱼">×</button>
      <strong><span class="fish-port"></span>垂钓 <small></small></strong><p role="status"></p>
      <div class="fish-meters" hidden data-danger="false">
        <span>收线进度 <b class="fish-percent" aria-hidden="true">0%</b></span><div class="fish-gauge" role="progressbar" aria-label="收线进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
        <span>鱼线张力</span><div class="fish-gauge" role="meter" aria-label="鱼线张力" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
      </div>
      <button data-fish-action>抛竿</button><button data-fish-book aria-expanded="false">鱼册</button><ul hidden></ul>
    </aside>
    <div class="harbor-receipt" aria-hidden="true" hidden><strong></strong><span></span></div>
    <span class="harbor-traveler" aria-hidden="true"></span><span class="harbor-start" aria-hidden="true">夜邮栈桥</span>
  </div>`;
}
