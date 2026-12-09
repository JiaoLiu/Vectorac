import { seasonBatches } from './season-one.mjs';

const make = (id, title, tier, route, art, story, print = '原版', subject = id, scene, collection) =>
  Object.freeze({ id, title, tier, route, art, story, print, subject, scene, collection });

const people = (id, title, tier, route, art, story, print, scene) =>
  make(id, title, tier, route, art, story, print, id, scene, '夜邮人物志');

const initials = { 灯市: 'LM', 云驿: 'CY', 归潮: 'GC', 雪关: 'XG', 沙海: 'SH', 极夜: 'JY' };
const cutNames = { SR: '手札特卡', SSR: '异景特卡', HR: '幻景特卡', UR: '镇邮特卡' };
const routeScenes = { 灯市: 'blossom', 云驿: 'starlight', 归潮: 'surge', 雪关: 'snow', 沙海: 'sand', 极夜: 'aurora' };
const season = seasonBatches.flatMap(([route, key, rows]) => rows.map(([type, title, story], index) => {
  const tier = type.replace(/P$/, '');
  const groupOffset = key.endsWith('wonders') || key.endsWith('special') ? 16 : 1;
  const id = `S1-${initials[route]}-${String(index + groupOffset).padStart(2, '0')}`;
  return make(id, title, tier, route, `${key}-${index + 1}`, story, cutNames[tier], id,
    ['SSR', 'HR', 'UR'].includes(tier) ? routeScenes[route] : undefined, type.endsWith('P') ? '夜邮人物志' : undefined);
}));
const originals = [
  make('LM-01', '雨巷邮筒', 'N', '灯市', 'mailbox', '雨最大的那晚，邮筒里却有一封晒得暖洋洋的信。'),
  make('CY-02', '背灯纸鹤', 'N', '云驿', 'crane', '纸鹤飞得很慢，生怕背上的那截烛光被风吹灭。'),
  make('LM-03', '猫掌柜', 'R', '灯市', 'cat', '掌柜不收铜钱。给它讲一个好故事，它就替你盖一枚邮戳。'),
  make('GC-04', '潮汐钟楼', 'R', '归潮', 'tower', '钟响的时候，旧信从退潮的石阶上浮出来。'),
  make('CY-05', '云鲸邮船', 'R', '云驿', 'whale', '每到月升，云鲸便贴着悬崖低飞，等山上的人递来一捆信。'),
  make('LM-06', '长巷灯笼', 'N', '灯市', 'market-lantern', '给迷路的人留一盏灯，是灯市不成文的旧规矩。'),
  make('LM-07', '未凉茶摊', 'N', '灯市', 'tea-stall', '摊主换了几代，最后一盏茶始终留给夜班邮差。'),
  make('LM-08', '赤尾信使', 'R', '灯市', 'fox-courier', '它记得灯市每家的脚步声，从来不需要看门牌。'),
  make('CY-09', '悬云索桥', 'N', '云驿', 'cloud-bridge', '把信贴近胸口走过桥，就不怕风偷读了。'),
  make('CY-10', '山驿风铃', 'N', '云驿', 'wind-bell', '三短一长，是云鲸即将靠岸的信号。'),
  make('CY-11', '雪蹄邮差', 'R', '云驿', 'goat-courier', '送完山顶最后一封信，它只收一把晒过的苔草。'),
  make('GC-12', '海玻璃信瓶', 'N', '归潮', 'glass-letters', '有人用海水写信。等月亮出来，字才显在瓶壁上。'),
  make('GC-13', '回潮渡船', 'N', '归潮', 'tide-skiff', '请在小船亮灯时登船。亮第二盏灯，就该回岸了。'),
  make('GC-14', '蓝钳投递员', 'R', '归潮', 'crab-courier', '它横着走遍了整个归潮，没有一封信落进水里。'),
  people('LM-15', '折梅·苏晚', 'R', '灯市', 'portrait-plum-fan', '她把落梅夹在扇骨里，等远行的人拆信时，便能闻见家里的春天。'),
  people('LM-16', '尺素·谢砚', 'N', '灯市', 'portrait-calligrapher', '他替不识字的人写信。问起报酬，只说这封信要认真收好。'),
  people('LM-17', '修灯·阿绒', 'N', '灯市', 'portrait-lantern-mender', '坏掉的灯别扔。阿绒总能从里面修出一点旧日的亮。'),
  people('LM-18', '花笺·闻芷', 'R', '灯市', 'portrait-florist', '她用花瓣给信纸染色，唯有告别信依旧用白。'),
  people('LM-19', '红印·柳青黛', 'R', '灯市', 'portrait-wax-keeper', '收印前她会再等半刻钟，好让跑慢的人也能赶上最后一班邮。'),
  people('CY-20', '司星·沈星眠', 'R', '云驿', 'portrait-stargazer', '风吹乱星图时，她把最亮的一颗星折进袖口，沿途就有路了。'),
  people('CY-21', '行风·陆离', 'R', '云驿', 'portrait-wind-courier', '他送信从不抄近道，除非云上的邮站又被风吹远了。'),
  people('CY-22', '养鹤·阿霁', 'N', '云驿', 'portrait-crane-keeper', '她给折得歪歪扭扭的那只纸鹤，留了飞向月亮的第一班。'),
  people('CY-23', '算星·裴衡', 'N', '云驿', 'portrait-astrolabe', '他用星盘算天气，却不算回信哪天到。等待也该留一点惊喜。'),
  people('CY-24', '竹笛·林照', 'R', '云驿', 'portrait-flutist', '雾里听见三声竹笛，别回头，那是她在替邮船指路。'),
  people('GC-25', '拾潮·沈听澜', 'R', '归潮', 'portrait-letter-diver', '她从潮水里捞信，只留下收件人的名字，从不偷看正文。'),
  people('GC-26', '掌舵·温屿', 'N', '归潮', 'portrait-boatkeeper', '船头有一盏故意点得慢的灯，留给还没走到的人。'),
  people('GC-27', '月历·南枝', 'R', '归潮', 'portrait-moonkeeper', '她记得每次月圆的潮高，却总忘了自己的生日。'),
  people('GC-28', '贝铃·阿珊', 'N', '归潮', 'portrait-shell-maker', '她把好天气收进贝壳；打开的时候，雨也能停一小会儿。'),
  people('GC-29', '断针·祁舟', 'R', '归潮', 'portrait-compass-maker', '他的旧罗盘不指南，只朝寄件人最想回去的地方。'),
  ...season.filter(card => card.print === '原版'),
];
const parallel = (subject, print, story) => {
  const original = originals.find(card => card.id === subject);
  return make(subject + { 银折: '-S', 烫金: '-G', 黑曜: '-B' }[print], original.title, original.tier,
    original.route, original.art, story, print, subject, undefined, original.collection);
};

const originalCatalog = [
  ...originals,
  make('CY-05-S', '云鲸邮船', 'R', '云驿', 'whale', '这是云驿发行的银折版。把它斜向灯光，看看银线怎样穿过云海。', '银折', 'CY-05'),
  make('CY-05-B', '云鲸邮船', 'R', '云驿', 'whale', '深黑箔面下，只有邮船上的灯还亮着。稀有的是印法，原画和等级都没有变。', '黑曜', 'CY-05'),
  parallel('LM-06', '银折', '银箔只印在灯穗和屋檐上，转个角度，就像风刚吹过。'),
  parallel('LM-08', '黑曜', '黑曜箔上只留一线赤色；那是信使经过的最后一道灯影。'),
  parallel('CY-09', '银折', '山色沉在纸底，桥索浮在银箔上。'),
  parallel('GC-12', '银折', '瓶里有一道退潮留下的月光。'),
  parallel('GC-13', '银折', '船过水面，银纹才肯散开。'),
  parallel('GC-14', '黑曜', '深海色的箔下，蓝钳上还有一枚未干的邮戳。'),
  parallel('LM-15', '银折', '抬起卡片，银色梅瓣一片片从扇缘落下。'),
  parallel('LM-19', '黑曜', '红蜡嵌在铜金细线之间，只在逆光时亮一下。'),
  parallel('CY-20', '银折', '银箔沿着星图移动，像一条还没画完的航线。'),
  parallel('CY-21', '黑曜', '深色箔把山脊隐进夜里，只给围巾留了一线光。'),
  parallel('GC-25', '银折', '瓶口转向光线，可以看到银色的潮线。'),
  parallel('GC-27', '银折', '月历上的几道银纹，正是退潮最慢的那几晚。'),
  make('SP-01', '猫掌柜的夜班手札', 'SR', '灯市', 'cat-ledger', '账簿末页只记了两个字：等你。', '手札特卡', 'LM-03'),
  make('SP-02', '潮汐钟楼·双月', 'SSR', '归潮', 'double-moon', '倒影先响了。真正的钟，要再等一张潮汐表。', '双月特卡', 'GC-04'),
  make('HR-01', '云鲸穿过雷海', 'HR', '云驿', 'storm', '雷声之后，鲸背上的灯一盏盏亮起来。今晚也没有一封信丢失。', '幻景特卡', 'CY-05'),
  make('HR-02', '满月渡潮', 'HR', '归潮', 'moon-surge', '真正的渡口只有满月时才出现，而今晚的船票是一封信。', '幻景特卡', 'GC-13', 'surge'),
  make('UR-01', '第一封夜邮', 'UR', '云驿', 'first-letter', '寄信人落款是昨天，收信人的戳记却已经等了整整一百年。', '镇邮特卡'),
  make('UR-02', '万灯引凤', 'UR', '灯市', 'lantern-phoenix', '等山海的灯全亮了，凤凰才记起第一封信的地址。', '镇邮特卡', 'UR-02', 'phoenix'),
  people('SP-03', '桂香·许微', 'SR', '灯市', 'portrait-tea-host', '她把迟来的回信放在茶盏旁。你的茶还热，信也是。', '手札特卡'),
  people('SP-04', '掌云·白霁川', 'SSR', '云驿', 'portrait-airship-captain', '云鲸停航的夜里，是白霁川点亮船尾灯，接走最后一叠过山的信。', '异景特卡', 'skyline'),
  people('HR-03', '引潮·洛汐', 'HR', '归潮', 'portrait-tide-guide', '她用蓝缎系住一轮水里的月亮，才没让潮水把无处投递的信卷走。', '幻景特卡', 'surge'),
  people('HR-04', '桃灯·裴知春', 'HR', '灯市', 'portrait-blossom-dancer', '她最后一次回袖，桃灯一盏盏亮起来。那封没署名的信，正好落在台前。', '幻景特卡', 'blossom'),
  people('HR-05', '织星·闻青遥', 'HR', '云驿', 'portrait-star-weaver', '她把走错路的星星接回星图，下一班邮船就认得归途了。', '幻景特卡', 'starlight'),
  people('SP-05', '唱雾·柳绛', 'SSR', '灯市', 'portrait-mist-singer', '她唱到换气处时，窗外的雨顿了一顿，像在等她唱完这一句。', '异景特卡', 'opera'),
  people('SP-06', '月织·顾映白', 'SSR', '云驿', 'portrait-moon-silk', '最细的那根线织不进衣裳，倒刚好能系住一封信。', '异景特卡', 'starlight'),
  people('SP-07', '藏梦·江芷汀', 'SSR', '归潮', 'portrait-glass-dreamer', '玻璃瓶里装的不是潮水，是城里那些没做完的梦。', '异景特卡', 'tide'),
];

export const tiers = { N: '普通', R: '稀有', SR: '手札', SSR: '异景', HR: '幻景', UR: '镇邮' };
export const harborRoutes = ['灯市', '云驿', '归潮'];
export const routes = [...harborRoutes, '雪关', '沙海', '极夜'];
export const parallelPrints = new Set(['银折', '烫金', '黑曜']);
const existingIds = new Set(originalCatalog.map(card => card.id));
const newPrints = [];
for (const route of routes) {
  const routeCards = originals.filter(card => card.route === route);
  for (const card of routeCards) {
    if (!existingIds.has(card.id + '-S')) newPrints.push(parallel(card.id, '银折', '覆上银折的「' + card.title + '」，要斜着看，细纹才会浮出来。'));
  }
  const selection = [...routeCards.filter(card => card.tier === 'R'), ...routeCards.filter(card => card.tier === 'N')];
  // The black foil series includes the original pilot editions and stays capped to two per route.
  const previousBlack = originalCatalog.filter(card => card.route === route && card.print === '黑曜');
  const black = [...previousBlack.map(card => card.subject),
    ...selection.filter(card => !existingIds.has(card.id + '-B')).slice(0, 2 - previousBlack.length).map(card => card.id)];
  const gold = [...black, ...selection.filter(card => !black.includes(card.id)).slice(0, 4).map(card => card.id)];
  for (const id of gold) newPrints.push(parallel(id, '烫金', '烫金是这一季的纪念印。只压一道，转到暖灯下就能看见。'));
  for (const id of black) {
    if (!existingIds.has(id + '-B')) newPrints.push(parallel(id, '黑曜', '黑箔压低了整幅画的光。侧着看时，才认得出夜里那一道邮路。'));
  }
}
export const cards = Object.freeze([...originalCatalog, ...season.filter(card => card.print !== '原版'), ...newPrints]);
export const cardById = Object.fromEntries(cards.map(card => [card.id, card]));
export const jobs = [
  { destination: '云驿', clue: '这封信要送往山脊之上。收件人每天搭云鲸进城。', letter: '给今晚最后一班船' },
  { destination: '归潮', clue: '只有退潮时，收件人门口的石阶才露出水面。', letter: '请在涨潮前拆阅' },
  { destination: '灯市', clue: '收件人就在长巷尽头，桌上有一枚猫爪邮戳。', letter: '给还没打烊的掌柜' },
  { destination: '云驿', clue: '雪关换班的信，由山脊索桥旁的云船先捎上去。', letter: '雪关的第一班邮差' },
  { destination: '归潮', clue: '封套写着「月升开船」；水边的灯塔是交班处。', letter: '寄给今晚的守塔人' },
  { destination: '灯市', clue: '沙海客商在长巷摆摊，认门口那盏柿子形灯笼。', letter: '给远道来的香料商' },
  { destination: '云驿', clue: '这封要挂在山驿的风铃下，风来时高空来船会接走。', letter: '三声铃之后' },
  { destination: '归潮', clue: '极夜那边等一张潮图。随下一班潮水外航的船寄出。', letter: '递给看不见日出的人' },
  { destination: '灯市', clue: '这封是给花笺店的，店门口隔着雨也能闻到桂香。', letter: '折一朵桂花入信' },
  { destination: '云驿', clue: '收信人等在云鲸过桥的地方，身边有只背灯纸鹤。', letter: '一张没有署名的船票' },
  { destination: '归潮', clue: '只有水退到最下一级，搁浅的信瓶和脚印才会一起露出来。', letter: '给拾瓶人' },
  { destination: '灯市', clue: '信纸画了红漆邮筒和糖画摊；要送进点满灯笼的长街。', letter: '今夜的小小庆典' },
  { destination: '云驿', clue: '极光观测记录要交给高山星图师，不必等船下海。', letter: '上弦月以前' },
  { destination: '归潮', clue: '收件人傍着海潮到港，佩一枚贝壳形的铜铃。', letter: '请闭着眼听这封信' },
  { destination: '灯市', clue: '收件人借街边卖茶的炉子烘纸；暖茶摊还没收牌。', letter: '最后一碗未凉茶' },
];
