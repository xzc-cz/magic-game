// Chinese copy of the wizard's handwritten marginalia. Keep the doodles,
// tally counts and ink choices from the original notes.
import { NOTES, FEET } from './notes.js';

const copy = (key, t) => {
  const n = NOTES[key];
  return {
    ...n, ...t,
    pet: t.pet ? [n.pet[0], t.pet] : n.pet,
    foot: t.foot ? [n.foot[0], t.foot] : n.foot,
    count: t.count ? [t.count, n.count[1], ...(n.count[2] ? [t.countAfter] : [])] : n.count,
    by: t.by ? { ...n.by, say: t.by } : n.by,
  };
};

export const NOTES_ZH = {
  fire: copy('fire', {
    tried: [['热球', '不行。'], ['呼！', '不行！']], warn: '别对着树篱！', after: '（现在已经没有树篱了。）',
    pet: '我那支好羽毛笔。', red: '它会点燃一切可燃之物。什么都能烧。', count: '丢失的帽子：',
    gold: '很暖和。离书远点。', side: '备忘：买个桶。（参见奇点。）', then: '然后赶紧踩灭。', foot: '终于把茶煮开了。',
  }),
  frost: copy('frost', {
    tried: [['好冷', '不行。'], ['冰水', '不行。']], warn: '别在楼梯上用！', after: '（已经两次了。）',
    pet: '它原本在池塘里，倒是不介意。', red: '鸭子没事。鸭子总是没事。', count: '冰上摔跤：',
    gold: '能灭火。别问我是怎么知道的。', side: '不要舔法杖。真的别问。', then: '然后慢慢走。', paws: '猫滑了一跤。',
  }),
  wind: copy('wind', {
    tried: [['大吹气', '不行。'], ['呼呼', '不行！']], warn: '洗衣日别用！', after: '（袍子飞到隔壁山谷了。）',
    pet: '母鸡飞起来了。', red: '风会助长火势。千万别帮它。', count: '丢失的帽子：',
    gold: '闻起来像远方。', side: '备忘：把帽子钉牢。', then: '然后按住帽子。', foot: '追帽子的我。',
  }),
  growth: copy('growth', {
    tried: [['对不起', '太诚实了。'], ['撤销', '不行。']], warn: '屋里别用！', after: '（厨房现在是草地了。）',
    pet: '早饭时它还是种子。', red: '它能让烧毁的东西重生。这正是我需要它的原因。', count: '修好的东西：',
    gold: '花儿在哼歌，曲调都不一样。', side: '蜗牛赞成。它从不赞成别的。', then: '然后说声抱歉。', foot: '它现在住这儿。', blot: '杰拉尔德。',
  }),
  explosion: copy('explosion', {
    tried: [['砰', '这字太轻了。'], ['很响那个', '不行！']], warn: '数到三，然后跑！', after: '（我只数到了二。）',
    pet: '母鸡现在听不见了。', red: '星期二那座城堡还在。', count: '剩下的眉毛：',
    gold: '法阵才是最好看的部分。', side: '提前松开就什么也不会发生。所以别打喷嚏。', then: '然后跑远一点。', foot: '跑得更远的我。', by: '！！',
  }),
  singularity: copy('singularity', {
    tried: [['虚无', '不行。'], ['饿点', '不行。']], warn: '千万别往里看。', after: '（它也会看回来。）',
    pet: '那个桶。', red: '它吞了井、桶，还有整个星期二。', count: '吞掉的东西：',
    gold: '它并不饿，只是很无礼。', side: '装满之前赶紧松开。虽然我也不知道怎样算满。', then: '然后数数母鸡。', foot: '蜗牛全看见了。', blot: '杰拉尔德。',
  }),
  tornado: copy('tornado', {
    tried: [['大风', '不行。'], ['转转', '不行！']], warn: '别靠近小屋！', after: '（现在没有小屋了。）',
    pet: '母鸡生气了。', red: '它会追着法杖跑。千万别挠鼻子。', count: '飞起来的母鸡：',
    gold: '它晚上会哼歌。', side: '备忘：绑好棚子，还有猫。', then: '然后跑。', foot: '正在离开的我。', paws: '猫走进去了。', blot: '杰拉尔德。', by: '我的最爱',
  }),
  time: copy('time', {
    tried: [['等等', '不行。'], ['再来', '再来。'], ['再来', '快停下。']], warn: '倒回去。什么都别说。', after: '（没人看见。谁也不会知道。）',
    pet: '母鸡记得。', red: '万物停下，茶却还是热的。好好用！', count: '本周的星期二：',
    gold: '我明天写下了这一页。', side: '如果你能读到这段话，说明我倒得还不够远。', then: '然后装作若无其事。', foot: '还是热的。', blot: '杰拉尔德。（又一次。）', by: '再来？再来。',
  }),
  cleave: copy('cleave', {
    tried: [['那条线', '太谦虚了。'], ['剪开', '不行！']], warn: '量两遍！', after: '（我只量了一遍。）',
    pet: '我的羽毛笔，变成两半了。', red: '山丘整块掉下来了，现在在溪里。', count: '被切成两半的东西：',
    gold: '那道线是最安静的部分。', side: '千万不要朝着书画', then: '然后退后。', paws: '猫没事，我确认了两次。',
  }),
  zenith: copy('zenith', {
    tried: [['小太阳', '一点也不小。'], ['正午', '不行！']], warn: '别往下看。', after: '（我往下看了。）',
    pet: '母鸡也跟上来了。', red: '它能带你飞上去，可没人写过怎么下来。', count: '成功着陆：',
    gold: '真暖和。戴好帽子。不，还是摘下来。', side: '备忘：到云层之前就松手。', then: '然后注意落地。', foot: '正在落下的我。',
  }),
  doom: copy('doom', {
    tried: [['糟了', '太诚实了。'], ['终结', '居然还没结束。']], warn: '绝对别念出来。', after: '（我念了。）',
    pet: '母鸡飞上去又回来了，很生气。', red: '一切都飞走了，然后又回来。谁也不知道为什么。', count: '真心想施放的次数：',
    gold: '轻声念反而更可怕。', side: '另一位巫师现在还不跟我说话。', then: '然后装出惊讶的样子。', foot: '掉回来的我。', by: '不要。',
  }),
  domain: copy('domain', {
    tried: [['房间', '太舒服了。'], ['室内', '不行。']], warn: '别站我旁边。', after: '（那座塔站得太近了。）',
    pet: '猫不肯进来，真聪明。', red: '里面的一切都会被切开，不分敌我。', count: '剩下的塔：', countAfter: '（原有一座）',
    gold: '水其实不深，只是看起来深。', side: '这是 pmar 教我的，要怪就怪他。', then: '然后选快还是慢。', foot: '拿来装水，没什么用。',
  }),
  nadir: copy('nadir', {
    tried: [['跺脚', '不行。'], ['摔倒', '不行！']], warn: '别站在我下面。', after: '（我刚才就在自己下面。）',
    pet: '青蛙原本在这里有个池塘。', red: '上升很容易，但那还不是法术本身。', count: '欠青蛙的池塘：',
    gold: '云端很安静，还是要看清你要去的地方。', side: '备忘：坠落之前先选好位置。', then: '然后爬出来。',
  }),
  gather: copy('gather', {
    tried: [['月亮', '不行。'], ['大抬升', '不行。']], warn: '别站在它下面。', after: '（山丘现在矮了一截。）',
    pet: '不是这个！这是真的月亮。', red: '它想要整片草地，只给它一部分。', count: '剩下的山丘：', countAfter: '（原有五座）',
    gold: '事后把草地放回去。', side: '太阳想把它拿回来，慢慢还给它。', then: '然后跑远点。', foot: '这个保住了。',
  }),
};

export const FEET_ZH = [
  { ...FEET[0], say: '丢了一个桶。', small: '（参见奇点）' },
  { ...FEET[1], say: '不是我的。', small: '（它不肯走。）' },
  { ...FEET[2], say: '还在第一页。', small: '（给它点时间。）' },
  { ...FEET[3], say: '先喝茶，再施法。', small: '（顺序不能反。）' },
];
