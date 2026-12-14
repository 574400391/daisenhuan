import { icon, resource } from './icons.js'
import {
  events,
  encounter,
  routes,
  available,
  cleared,
  chapter,
  chapters,
  fleet,
  gateCost,
  contractCost,
  chargeRate,
  speedFactor,
  cargo,
  board,
  canDecode,
} from './voyage.js'
import { grid, labels } from './sim.js'

const home = { x: 9, y: 49, name: '伊甸', tint: '#57fbe2' }
const button = (id, name, css = '') =>
  '<button class="action ' +
  css +
  '" data-act="' +
  id +
  '">' +
  name +
  '</button>'
const meter = (n, max) =>
  '<progress max="' + max + '" value="' + n + '"></progress>'
function bill(cost) {
  return (
    '<div class="bill">' +
    cost
      .map(
        (n, i) =>
          '<span title="' +
          labels[cargo[i]] +
          '">' +
          resource(cargo[i]) +
          '<b data-have="' +
          cargo[i] +
          '" data-need="' +
          n +
          '"></b> / ' +
          n +
          '</span>',
      )
      .join('') +
    '</div>'
  )
}
function mapArt(s, selected) {
  let edges = '',
    nodes = ''
  const places = [...routes, home]
  places.forEach((r, i) => {
    const isHome = i === 6,
      done = isHome || cleared(s, i),
      open = done || available(s, i),
      flight = s.flights.find((f) => f.id === i)
    if (!isHome)
      for (let parent of r.need.length ? r.need : [6]) {
        let src = places[parent]
        edges +=
          '<line class="' +
          (done ? 'charted' : flight ? 'transit' : open ? 'open' : '') +
          '" x1="' +
          src.x +
          '%" y1="' +
          src.y +
          '%" x2="' +
          r.x +
          '%" y2="' +
          r.y +
          '%"/>'
      }
    const label =
      r.name +
      (flight
        ? flight.left && !encounter(flight)
          ? ' ↑'
          : ' !'
        : !isHome && done
          ? ' ✓'
          : '')
    nodes +=
      '<button data-act="route' +
      (isHome ? -1 : i) +
      '" style="left:' +
      r.x +
      '%;top:' +
      r.y +
      '%;--hue:' +
      r.tint +
      '" class="node ' +
      (open ? '' : 'locked ') +
      (selected === (isHome ? -1 : i) ? 'selected ' : '') +
      (flight ? 'enroute' : '') +
      '"><i></i><span>' +
      label +
      '</span></button>'
  })
  return (
    '<div class="starmap"><svg width="100%" height="100%">' +
    edges +
    '</svg>' +
    nodes +
    '</div>'
  )
}
function signal(s, id, tip) {
  return (
    '<p>点按一格会切换自身和上下左右相邻格。点亮全部九格即可解码。</p><div class="signal">' +
    Array.from(
      { length: 9 },
      (_, j) =>
        '<button aria-label="信号格 ' +
        (j + 1) +
        '" aria-pressed="' +
        !!(board(s, id) & (1 << j)) +
        '" class="' +
        (tip === j ? 'hint' : '') +
        '" data-act="cell' +
        j +
        '"></button>',
    ).join('') +
    '</div><div class="signalActions">' +
    button('hint', '提示一步', 'soft') +
    button('again', '重置图案', 'soft') +
    '</div>'
  )
}
function routeInfo(s, id, tip) {
  if (id < 0)
    return (
      '<h2>伊甸 · 初始信标</h2>' +
      (s.homeSignal
        ? '<p>信号已还原，补给已交付。</p>'
        : '<p class="perk">解码奖励　30 合金 · 6 芯片</p>' +
          signal(s, id, tip)) +
      '<p>集齐 36 面太阳帆后，在海上提炼燃料，建造船坞，开启远航。</p>'
    )
  let r = routes[id],
    f = s.flights.find((x) => x.id === id)
  let html =
    '<h2>' +
    r.name +
    ' <small>' +
    (cleared(s, id)
      ? '已探索'
      : f?.left === 0
        ? '等待解码'
        : f
          ? '航行中'
          : available(s, id)
            ? '可派遣'
            : '未解锁') +
    '</small></h2><p>' +
    r.desc +
    '</p><div class="perk">' +
    r.bonus +
    '</div>'
  if (cleared(s, id))
    return (
      html +
      '<p>信标已接入，永久加成已生效。</p>' +
      button('nextRoute', '下一目标')
    )
  if (!available(s, id))
    return (
      html +
      '<p>前置条件 · ' +
      (s.sails < 36
        ? '完成第一章'
        : r.need
            .filter((n) => !cleared(s, n))
            .map((n) => routes[n].name)
            .join('、') + ' 信标已解码') +
      '</p>'
    )
  if (f?.left === 0) return html + signal(s, id, tip)
  if (encounter(f)) {
    const [name, text, k, n] = events[id]
    return (
      html +
      '<h3>' +
      name +
      '</h3><p>' +
      text +
      '</p>' +
      meter(r.duration - f.left, r.duration) +
      '<p data-time></p><p>绕航增加 30 秒基础航程。忽略事件将按原计划航行。</p>' +
      button('salvage', '回收 ' + n + ' ' + labels[k]) +
      button('shortcut', '剩余航程减半', 'soft')
    )
  }
  if (f)
    return (
      html +
      '<p>' +
      (f.choice === 'salvage'
        ? '物资已回收。'
        : f.choice
          ? '已进入快速航道。'
          : '') +
      '船只抵达后可解码星球信标。</p>' +
      meter(r.duration - f.left, r.duration) +
      '<p data-time></p>' +
      button('close', '返回基地', 'soft')
    )
  return (
    html +
    '<p>航程 ' +
    Math.ceil(r.duration / speedFactor(s)) +
    ' 秒 · 占用 1 个泊位</p>' +
    bill(r.cost) +
    (fleet(s) <= s.flights.length
      ? '<p>需要空闲泊位。建造或升级船坞，或解码已抵达的信标。</p>' +
        button('buildport', '建造船坞')
      : button('send', '派遣飞船')) +
    (!Object.values(s.buildings).some((b) => b.type === 'tide')
      ? button('buildtide', '建造提炼站', 'soft')
      : '')
  )
}
function gateInfo(s, tip) {
  if (s.jumped)
    return (
      '<h2>星际委托 #' +
      (s.contracts + 1) +
      '</h2><p>为星门另一端的殖民地运送补给。每完成一单，下一批货物的需求都会增加。</p>' +
      bill(contractCost(s)) +
      (canDecode(s, s.contracts + 6)
        ? signal(s, s.contracts + 6, tip)
        : '<p>备齐物资后解码交付信号。</p>') +
      button('visit', '查看星门', 'soft')
    )
  if (s.found.length < 6)
    return (
      '<h2>跃迁星门</h2><p>每颗星球都保存着一段蓝图。解码全部六座信标后，即可在恒星外围组装星门。</p>' +
      meter(s.found.length, 6) +
      '<p>蓝图　' +
      s.found.length +
      ' / 6</p>' +
      button('nextRoute', '查看星图')
    )
  if (s.gate < 6)
    return (
      '<h2>门框安装 · ' +
      s.gate +
      ' / 6</h2><p>运送物资到恒星外围。安装完成后，星门会用电网余电充能。</p>' +
      bill(gateCost(s)) +
      button('assemble', '安装第 ' + (s.gate + 1) + ' 段') +
      button('visit', '查看星门', 'soft')
    )
  if (s.charge < 100) {
    const g = grid(s),
      r = chargeRate(s, g)
    return (
      '<h2>星门充能</h2><p>余电 ' +
      Math.max(0, g.gen - g.used) +
      ' MW · 最高接收 120 MW</p>' +
      meter(s.charge, 100) +
      '<p data-time></p>' +
      (!r ? '<p>缺少余电。请加建风电机，或暂停生产设施。</p>' : '') +
      button('buildwind', '建造风电机') +
      button('visit', '查看星门', 'soft')
    )
  }
  return (
    '<h2>星门就绪</h2><p>六座信标已经同步，远征船队等待出发。跃迁后将保留现有基地并开放星际委托。</p>' +
    button('jump', '启动跃迁')
  )
}
function gateArt(s) {
  const arcs = Array.from(
    { length: 6 },
    (_, i) =>
      '<circle cx="100" cy="100" r="72" fill="none" stroke-width="12" stroke="' +
      (s.gate > i ? '#67efff' : '#274566') +
      '" stroke-dasharray="70 400" transform="rotate(' +
      (i * 60 - 90) +
      ' 100 100)"/>',
  ).join('')
  return (
    '<div class="starmap portal"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="86" fill="none" stroke="#70ceef" stroke-dasharray="1 5"/>' +
    arcs +
    '</svg><strong>' +
    (s.jumped
      ? s.contracts
      : s.gate < 6
        ? s.gate + ' / 6'
        : '<b data-charge></b>') +
    '<small>' +
    (s.jumped ? '已交付委托' : s.gate < 6 ? '已安装门框' : '跃迁能量') +
    '</small></strong></div>'
  )
}
export function chart(s, id, tip) {
  const gate = id === 'gate'
  return (
    '<div class="chartTabs">' +
    button('map', '星图 · ' + s.found.length + '/6', gate ? 'soft' : '') +
    button('gate', s.jumped ? '星际委托' : '星门工程', gate ? '' : 'soft') +
    '<small>泊位 ' +
    s.flights.length +
    ' / ' +
    fleet(s) +
    '</small><button class="chartSpeed" data-act="chartSpeed"></button></div><div class="chartBody">' +
    (gate ? gateArt(s) : mapArt(s, id)) +
    '<div class="chartInfo">' +
    (gate ? gateInfo(s, tip) : routeInfo(s, id, tip)) +
    '</div></div><div class="chapters">' +
    chapters
      .map(
        (name, i) =>
          '<span class="' +
          (i === chapter(s) ? 'current' : '') +
          '">' +
          (i < chapter(s) || s.jumped ? '✓ ' : '0' + (i + 1) + ' ') +
          name +
          '</span>',
      )
      .join('') +
    '</div>'
  )
}
export function updateChart(s, id, speed) {
  const d = document.querySelector('#dialog')
  d.querySelectorAll('[data-have]').forEach((b) => {
    let n = Math.floor(s[b.dataset.have] + 1e-7)
    b.textContent = n
    b.classList.toggle('shortage', n < +b.dataset.need)
  })
  d.querySelector('.chartSpeed').textContent = speed
    ? '速度 ' + speed + '×'
    : '继续'
  const clock = d.querySelector('[data-time]')
  if (clock) {
    const f = s.flights.find((x) => x.id === id),
      r = chargeRate(s, grid(s))
    d.querySelector('progress').value = f
      ? routes[id].duration - f.left
      : s.charge
    const seconds = f
      ? f.left / speedFactor(s)
      : r
        ? (100 - s.charge) / r
        : Infinity
    clock.textContent = !speed
      ? '已暂停 · 空格继续'
      : isFinite(seconds)
        ? '剩余 ' + Math.ceil(seconds) + ' 秒 · ' + speed + '×'
        : '等待供电'
  }
  const counter = d.querySelector('[data-charge]')
  if (counter) counter.textContent = Math.floor(s.charge) + '%'
}
