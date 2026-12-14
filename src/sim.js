import { base, winds, tiles } from './planet.js'
export const labels = {
  iron: '铁矿',
  copper: '铜矿',
  alloy: '合金',
  chip: '芯片',
  power: '电力',
}
export const types = {
  hub: {
    name: '指挥中心',
    power: 8,
    desc: '管理全球仓库，无人机自动在设施之间运送物资。',
  },
  mine: {
    name: '采矿机',
    cost: 10,
    power: -2,
    desc: '建在蓝色铁矿或橙色铜矿上，每秒开采 2 单位矿石。',
  },
  forge: {
    name: '熔炼炉',
    cost: 18,
    power: -4,
    desc: '每秒消耗 2 铁矿和 1 铜矿，冶炼 1 合金。',
  },
  wind: {
    name: '风力发电机',
    short: '风电机',
    cost: 8,
    power: 8,
    desc: '为全球电网持续提供 8 MW 电力。',
  },
  fab: {
    name: '芯片厂',
    cost: 24,
    power: -6,
    desc: '每 2 秒消耗 1 合金和 2 铜矿，制造 1 芯片。',
  },
  launch: {
    name: '发射台',
    cost: 30,
    chip: 5,
    power: -10,
    desc: '每 5 秒消耗 2 合金和 2 芯片，发射 1 面太阳帆。',
  },
  remove: { name: '拆除', desc: '点击设施拆除，全额返还建造和升级材料。' },
}
export const techs = [
  ['深层开采', '采矿机产量提升 50%', 18, 0],
  ['超导电网', '所有风电机的发电量翻倍', 20, 2],
  ['精密制造', '熔炼炉和芯片厂的速度提升 50%', 25, 4],
  ['轨道弹射', '发射台的发射速度翻倍', 32, 6],
]
export function fresh() {
  let buildings = { [base.id]: { type: 'hub', level: 1 } }
  winds.forEach((t) => (buildings[t.id] = { type: 'wind', level: 1 }))
  return {
    buildings,
    iron: 0,
    copper: 0,
    chip: 0,
    alloy: 80,
    sails: 0,
    flight: 0,
    time: 0,
    tech: [],
    done: false,
  }
}
export const power = (b, s) =>
  types[b.type].power *
  b.level *
  (b.type === 'wind' && s.tech.includes(1) ? 2 : 1)
export function grid(s) {
  let gen = s.sails,
    used = 0
  for (let b of Object.values(s.buildings)) {
    const v = power(b, s)
    if (v > 0) gen += v
    else used -= v
  }
  return { gen, used, eff: Math.min(1, gen / (used || 1)) }
}
export function rate(type, s) {
  return (type === 'mine' && s.tech.includes(0)) ||
    (['fab', 'forge'].includes(type) && s.tech.includes(2))
    ? 1.5
    : type === 'launch' && s.tech.includes(3)
      ? 2
      : 1
}
export function tick(s, dt) {
  s.time += dt
  let g = grid(s),
    n = { mine: 0, iron: 0, copper: 0, forge: 0, fab: 0, launch: 0 }
  for (let [id, b] of Object.entries(s.buildings)) {
    let key = b.type === 'mine' ? tiles[id].kind : b.type
    if (key in n) n[key] += b.level * g.eff * rate(b.type, s)
  }
  s.iron += n.iron * 2 * dt
  s.copper += n.copper * 2 * dt
  let f = Math.min(n.forge * dt, s.iron / 2, s.copper)
  s.iron -= f * 2
  s.copper -= f
  s.alloy += f
  let c = Math.min((n.fab * dt) / 2, s.copper / 2, s.alloy)
  s.copper -= c * 2
  s.alloy -= c
  s.chip += c
  if (s.sails < 36 && n.launch > 0) {
    s.flight = Math.min(1, s.flight + (dt * n.launch) / 5)
    if (s.flight >= 1 && s.chip >= 2 && s.alloy >= 2) {
      s.flight = 0
      s.chip -= 2
      s.alloy -= 2
      s.sails++
    }
  }
}
export function invalid(t, tool, s) {
  if (tool === 'remove')
    return !s.buildings[t.id]
      ? '这里没有设施'
      : t === base
        ? '指挥中心不可拆除'
        : ''
  if (s.buildings[t.id]) return '此处已有设施'
  if (t.n.distanceTo(base.n) < 0.19) return '指挥中心占用中'
  if (tool === 'mine')
    return ['iron', 'copper'].includes(t.kind)
      ? ''
      : '请在蓝色铁矿或橙色铜矿上建造'
  return ['sand', 'forest', 'land'].includes(t.kind)
    ? ''
    : '请在空地或森林上建造'
}
export function mission(s) {
  let b = Object.entries(s.buildings),
    has = (k) =>
      b.some(
        ([id, x]) =>
          k === x.type || (x.type === 'mine' && tiles[id].kind === k),
      )
  let tasks = [
    [
      '建立采矿基地',
      [
        ['在铁矿上建造采矿机', 'iron'],
        ['在铜矿上建造采矿机', 'copper'],
      ],
    ],
    ['冶炼合金', [['建造 1 座熔炼炉', 'forge']]],
    ['生产芯片', [['建造 1 座芯片厂', 'fab']]],
    ['准备发射', [['建造 1 座发射台', 'launch']]],
    ['建成戴森环', [['向恒星发射 36 面太阳帆', 'star']]],
  ]
  let i =
    s.sails >= 36
      ? 4
      : tasks.findIndex(([, parts]) => parts.some(([, k]) => !has(k)))
  let [title, items] = tasks[i]
  return {
    i,
    title,
    items: items.map(([name, k]) => ({
      name,
      k,
      ok: k === 'star' ? s.sails >= 36 : has(k),
    })),
  }
}
