// Costs are expressed in alloy, chips and fuel. Times are simulation seconds.
export const routes = [
  {
    name: '赤砂',
    x: 32,
    y: 25,
    tint: '#ff8050',
    desc: '铁红色沙丘下埋着一座古老冶炼站。',
    bonus: '熔炼炉同量原料多产 25% 合金',
    need: [],
    cost: [60, 24, 50],
    duration: 75,
  },
  {
    name: '雾海',
    x: 32,
    y: 74,
    tint: '#4bdffe',
    desc: '巨浪冻结的瞬间，海面传来陌生的潮汐频率。',
    bonus: '海上燃料产量增加 50%',
    need: [],
    cost: [40, 38, 60],
    duration: 90,
  },
  {
    name: '映雪',
    x: 56,
    y: 17,
    tint: '#c5ddff',
    desc: '晶体环带折射的光线，正好描出一幅电路图。',
    bonus: '芯片厂同量原料多产 25% 芯片',
    need: [0],
    cost: [115, 66, 110],
    duration: 120,
  },
  {
    name: '青丘',
    x: 56,
    y: 79,
    tint: '#67efa3',
    desc: '藤蔓覆盖整颗行星，根系沿地下矿层生长。',
    bonus: '采矿机产量增加 50%',
    need: [1],
    cost: [95, 85, 120],
    duration: 135,
  },
  {
    name: '流金',
    x: 74,
    y: 44,
    tint: '#ffcb61',
    desc: '双星引力形成稳定的航道，船队可以借力加速。',
    bonus: '所有在途船只航速增加 50%',
    need: [0, 1],
    cost: [150, 105, 160],
    duration: 165,
  },
  {
    name: '长夜',
    x: 90,
    y: 72,
    tint: '#b497ff',
    desc: '在最后一颗暗星的背面，六段星门蓝图终于拼合。',
    bonus: '电网增加 40 MW，解锁星门工程',
    need: [2, 3, 4],
    cost: [210, 150, 230],
    duration: 210,
  },
]
export const chapters = ['逐日计划', '潮汐远航', '群星回响', '穿越星门']
export const events = [
  ['磁暴中的矿船', '铁磁风暴中发现废弃矿船，货舱还封存着合金。', 'alloy', 65],
  ['冰层下的储罐', '浮冰带下漂着失联船队的燃料储罐。', 'fuel', 85],
  ['远古计算阵列', '晶环遮蔽了一片废旧计算阵列，芯片仍可回收。', 'chip', 75],
  ['林海之上', '一座轨道电梯的残骸进入航线，结构材料尚且完好。', 'alloy', 120],
  ['双星潮汐', '星际货轮丢失的燃料舱正向双星之间漂移。', 'fuel', 150],
  ['黑暗中的回声', '最后一座中继站的存储核心仍在回应呼叫。', 'chip', 115],
]
export const encounter = (f) =>
  f && !f.choice && f.left > 0 && f.left <= routes[f.id].duration * 0.6
export function decide(s, id, choice) {
  const flight = s.flights.find((f) => f.id === id)
  if (!encounter(flight)) return false
  flight.choice = choice
  if (choice === 'salvage') {
    const [, , resource, amount] = events[id]
    s[resource] += amount
    flight.left += 30
  } else flight.left *= 0.5
  return true
}
export const expansion = () => ({
  fuel: 0,
  flights: [],
  found: [],
  boards: {},
  gate: 0,
  charge: 0,
  jumped: false,
  contracts: 0,
  homeSignal: false,
})
export const cleared = (s, i) => s.found.includes(i)
export const available = (s, i) =>
  s.sails >= 36 && routes[i].need.every((n) => cleared(s, n))
export const fleet = (s) =>
  Object.values(s.buildings).reduce(
    (n, b) => n + (b.type === 'port' ? b.level : 0),
    0,
  )
export const has = (s, k) =>
  Object.values(s.buildings).some((b) => b.type === k)
export const chapter = (s) =>
  s.sails < 36 ? 0 : s.found.length < 2 ? 1 : s.found.length < 6 ? 2 : 3
export const speedFactor = (s) =>
  (cleared(s, 4) ? 1.5 : 1) * (s.tech.includes(5) ? 1.5 : 1)
export const cargo = ['alloy', 'chip', 'fuel']
export function afford(s, cost) {
  return cost.every((n, i) => s[cargo[i]] + 1e-7 >= n)
}
export function spend(s, cost) {
  if (!afford(s, cost)) return false
  cost.forEach((n, i) => (s[cargo[i]] = Math.max(0, s[cargo[i]] - n)))
  return true
}
export function launchRoute(s, i) {
  const r = routes[i]
  if (
    !r ||
    !available(s, i) ||
    cleared(s, i) ||
    s.flights.some((f) => f.id === i)
  )
    return '航线不可用'
  if (fleet(s) <= s.flights.length) return '泊位已满，请建造或升级船坞'
  if (!spend(s, r.cost)) return '远航物资不足'
  s.flights.push({ id: i, left: r.duration })
  return ''
}
export const gateCost = (s) => [
  180 + s.gate * 45,
  90 + s.gate * 25,
  160 + s.gate * 40,
]
export const chargeRate = (s, grid) =>
  s.gate < 6 || s.charge >= 100
    ? 0
    : Math.min(120, Math.max(0, grid.gen - grid.used)) / 180
export function assemble(s) {
  if (s.found.length !== 6 || s.gate >= 6 || !spend(s, gateCost(s)))
    return false
  s.gate++
  return true
}
export function advance(s, dt, g) {
  for (let flight of s.flights)
    flight.left = Math.max(0, flight.left - dt * speedFactor(s))
  s.charge = Math.min(100, s.charge + dt * chargeRate(s, g))
}
export const contractCost = (s) => [
  240 + s.contracts * 60,
  130 + s.contracts * 35,
  210 + s.contracts * 45,
]
// A press flips the selected cell and its four neighbours. Generate by
// scrambling a solved board so every signal has a solution.
export function flip(mask, k) {
  let change = 1 << k
  if (k % 3 !== 0) change |= 1 << (k - 1)
  if (k % 3 !== 2) change |= 1 << (k + 1)
  if (k >= 3) change |= 1 << (k - 3)
  if (k < 6) change |= 1 << (k + 3)
  return mask ^ change
}
function apply(mask, moves) {
  for (let j = 0; j < 9; j++) if (moves & (1 << j)) mask = flip(mask, j)
  return mask
}
export const initial = (i) =>
  apply(511, [17, 260, 73, 165, 387, 342, 455][i + 1] ?? 1 + ((i * 181) % 511))
export const board = (s, i) => s.boards[i] ?? initial(i)
export function hint(mask) {
  for (let j = 1; j < 512; j++)
    if (apply(mask, j) === 511) return Math.log2(j & -j)
}
export function canDecode(s, i) {
  if (i === -1) return !s.homeSignal
  if (i >= 6)
    return s.jumped && i === 6 + s.contracts && afford(s, contractCost(s))
  return s.flights.some((f) => f.id === i && f.left === 0)
}
export function decode(s, i, k) {
  if (!canDecode(s, i) || k < 0 || k > 8) return false
  s.boards[i] = flip(board(s, i), k)
  if (s.boards[i] !== 511) return false
  delete s.boards[i]
  if (i === -1) {
    s.homeSignal = true
    s.alloy += 30
    s.chip += 6
  } else if (i >= 6) {
    spend(s, contractCost(s))
    s.contracts++
  } else {
    s.flights = s.flights.filter((f) => f.id !== i)
    s.found.push(i)
  }
  return true
}
export function nextStop(s) {
  const ready = s.flights.find((f) => !f.left)
  if (ready) return ready.id
  const pending = s.flights.find(encounter)
  if (pending) return pending.id
  const target = routes.findIndex(
    (r, i) =>
      available(s, i) && !cleared(s, i) && !s.flights.some((f) => f.id === i),
  )
  return target !== -1 && fleet(s) > s.flights.length
    ? target
    : (s.flights[0]?.id ?? Math.max(0, target))
}
export function objective(s, g) {
  const ch = chapter(s)
  let title,
    goal,
    k = 'map',
    progress
  if (s.jumped) {
    title = '星际委托'
    goal = '已完成 ' + s.contracts + ' 单 · 接取下一单'
    k = 'gate'
  } else if (ch === 3) {
    k = 'gate'
    if (s.gate < 6) {
      title = '组装跃迁星门'
      goal = '安装第 ' + (s.gate + 1) + ' 段门框'
      progress = [s.gate, 6]
    } else if (s.charge < 100) {
      title = '引导恒星能量'
      goal =
        g.gen <= g.used
          ? '增加风电机，留出余电'
          : '余电充能 · ' + Math.floor(s.charge) + '%'
      progress = [Math.floor(s.charge), 100]
      if (g.gen <= g.used) k = 'wind'
    } else {
      title = '驶向新纪元'
      goal = '启动星门跃迁'
    }
  } else if (!has(s, 'tide')) {
    title = '深海燃料'
    goal = '在海面建造提炼站'
    k = 'tide'
  } else if (!has(s, 'port')) {
    title = '造船计划'
    goal = '在陆地建造星际船坞'
    k = 'port'
  } else {
    const i = nextStop(s),
      f = s.flights.find((f) => f.id === i)
    title = f?.left === 0 ? '解码星球信标' : f ? '远航进行中' : '开辟新航线'
    goal =
      routes[i].name +
      ' · ' +
      (f?.left === 0
        ? '信号已收到'
        : f
          ? '剩余 ' + Math.ceil(f.left / speedFactor(s)) + ' 秒'
          : '打开星图派船')
    if (encounter(f)) {
      title = '航行事件'
      goal = routes[i].name + ' · ' + events[i][0]
    }
    progress = [s.found.length, 6]
  }
  return { title, items: [{ name: goal, k, ok: false }], progress }
}
