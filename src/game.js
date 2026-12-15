import { createMusic } from './music.js'
import { tracks, lengthOf } from './score.js'
import { chart, updateChart } from './chart.js'
import {
  decide,
  encounter,
  expansion,
  chapter,
  chapters,
  routes,
  cleared,
  nextStop,
  launchRoute,
  board,
  decode,
  hint,
  assemble,
  canDecode,
  fleet,
} from './voyage.js'
import { capacity } from './sim.js'
import { view } from './view.js'
import { handheld } from './viewport.js'
import { flatView } from './flat.js'
import { base, tiles, nearest } from './planet.js'
import {
  types,
  techs,
  labels,
  power,
  grid,
  tick,
  mission,
  invalid,
  fresh,
  rate,
} from './sim.js'
import { icon, resource } from './icons.js'
const $ = (s) => document.querySelector(s),
  all = (s) => document.querySelectorAll(s)
const slot = 'stellar-forge.2'
let s = fresh(),
  muted = false,
  speed = 1,
  lastSpeed = 1,
  tool = '',
  star = false,
  modal = '',
  hover = null,
  saveOk = true
try {
  let data = JSON.parse(
    localStorage.getItem(slot) ?? localStorage.getItem('stellar-forge.1'),
  )
  if (data?.state?.buildings[base.id]) {
    s = { ...expansion(), ...data.state }
    muted = data.muted
  }
} catch {
  saveOk = false
}
function save() {
  try {
    localStorage.setItem(slot, JSON.stringify({ state: s, muted }))
    saveOk = true
  } catch {
    saveOk = false
  }
}
const musicKey = 'stellar-forge.music'
let musicSettings = { enabled: !muted }
try {
  musicSettings = JSON.parse(localStorage.getItem(musicKey)) ?? musicSettings
} catch {}
const music = createMusic(musicSettings, saveMusic)
function saveMusic() {
  try {
    localStorage.setItem(musicKey, JSON.stringify(music.snapshot()))
  } catch {}
  if (modal === 'settings') updatePlayer()
}
let audio
function sound(f = 520, d = 0.086) {
  if (muted || !window.AudioContext) return
  try {
    audio ??= new AudioContext()
    let a = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime
    a.connect(g)
    g.connect(audio.destination)
    a.frequency.value = f
    a.frequency.exponentialRampToValueAtTime(f * 1.42, t + d)
    g.gain.value = 0.045
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    a.start()
    a.stop(t + d)
  } catch {}
}
let v
try {
  v = view()
} catch (e) {
  console.warn('3D rendering unavailable. Using Canvas.', e)
  const canvas = $('#screen')
  canvas.replaceWith(canvas.cloneNode())
  v = flatView()
  document.body.classList.add('lite')
}
const tools = [
  'mine',
  'forge',
  'wind',
  'fab',
  'launch',
  'remove',
  'tide',
  'port',
]
let selected = -1,
  tipCell = -1
const img = (k) => '<img src="' + v.icon(k) + '" draggable="false">'
const num = (n) => Math.floor(n + 1e-7).toLocaleString('en-US')
const item = (k, n) => '<span class="item">' + resource(k) + num(n) + '</span>'
const cost = (t, m = 1) =>
  item('alloy', t.cost * m) + (t.chip ? item('chip', t.chip * m) : '')
const button = (id, name, extra = '') =>
  '<button class="square glass ' +
  extra +
  '" data-act="' +
  id +
  '" title="' +
  name +
  '" aria-label="' +
  name +
  '">' +
  icon(id) +
  '</button>'
const enough = (a, c = 0) => s.alloy + 1e-7 >= a && s.chip + 1e-7 >= c
const fmt = (t) =>
  [Math.floor(t / 3600), Math.floor(t / 60) % 60, Math.floor(t % 60)]
    .map((i) => String(i).padStart(2, '0'))
    .join(':')
$('#dock').innerHTML = tools
  .map(
    (k, i) =>
      '<button data-type="' +
      k +
      '" aria-label="' +
      types[k].name +
      '"><kbd>' +
      (i + 1) +
      '</kbd>' +
      (i === 5 ? icon('remove') : img(k)) +
      '<span>' +
      (types[k].short || types[k].name) +
      '</span></button>',
  )
  .join('')
$('#resources').innerHTML = Object.entries(labels)
  .map(
    ([k, name]) =>
      '<div class="resource" id="' +
      k +
      '">' +
      resource(k) +
      '<div><small>' +
      name +
      '</small><b></b></div></div>',
  )
  .join('')
$('#speeds').innerHTML = [0, 1, 2, 4]
  .map(
    (n) =>
      '<button data-speed="' +
      n +
      '" aria-label="' +
      (n ? n + '倍速' : '暂停') +
      '">' +
      (n ? n + '×' : icon('pause')) +
      '</button>',
  )
  .join('')
$('#settings').innerHTML = icon('settings')
$('#settings').dataset.act = 'settings'
$('#nav').innerHTML = [
  ['map', '星图'],
  ['tech', '科技'],
  ['star', '戴森环'],
  ['stats', '统计'],
]
  .map(
    ([id, name]) =>
      '<button class="glass" data-act="' +
      id +
      '">' +
      icon(id) +
      '<span>' +
      name +
      '</span></button>',
  )
  .join('')
$('#zoom').innerHTML =
  button('focus', '回到初始视角 (R)') +
  '<div class="glass">' +
  button('plus', '放大') +
  button('minus', '缩小') +
  '</div>' +
  button('help', '操作指南')
$('#hud').style.display = 'block'
$('#load').remove()
v.resize()
v.rebuild(s.buildings)
function setSpeed(n) {
  speed = n
  if (n) lastSpeed = n
  all('[data-speed]').forEach((b) =>
    b.classList.toggle('active', +b.dataset.speed === n),
  )
  $('#speeds').classList.toggle('paused', !n)
}
setSpeed(1)
let notice
function toast(message) {
  let el = $('#toast')
  el.innerHTML = message
  el.classList.add('show')
  clearTimeout(notice)
  notice = setTimeout(() => el.classList.remove('show'), 2250)
}
function tip(html, x, y, above = false) {
  const el = $('#tip')
  el.innerHTML = html
  el.style.display = 'block'
  el.style.left =
    Math.min(
      Math.max(8, x - (above ? el.offsetWidth / 2 : 0)),
      innerWidth - el.offsetWidth - 8,
    ) + 'px'
  el.style.top =
    Math.max(
      5,
      Math.min(
        y - (above ? el.offsetHeight + 10 : 0),
        innerHeight - el.offsetHeight - 8,
      ),
    ) + 'px'
}
function clearTip() {
  hover = null
  $('#tip').style.display = 'none'
  v.select(null)
}
function toolInfo(k) {
  let t = types[k]
  return (
    '<b>' +
    t.name +
    '</b>' +
    (t.cost
      ? '<div class="row">' +
        cost(t) +
        '<span>' +
        resource('power') +
        (t.power > 0 ? '+' : '') +
        t.power +
        ' MW</span></div>'
      : '') +
    '<p>' +
    t.desc +
    '</p>'
  )
}
all('[data-type]').forEach((b) => {
  b.onpointerenter = (e) => {
    if (e.pointerType === 'touch') return
    let r = b.getBoundingClientRect()
    tip(
      toolInfo(b.dataset.type),
      r.x + r.width / 2,
      $('#dock').getBoundingClientRect().top,
      true,
    )
  }
  b.onpointerleave = clearTip
})
function choose(k = '') {
  if (['tide', 'port'].includes(k) && s.sails < 36) {
    toast('建成戴森环后解锁')
    return
  }
  if (star && k) {
    toggleStar()
    refresh()
  }
  clearTip()
  tool = k
  all('[data-type]').forEach((b) =>
    b.classList.toggle('active', b.dataset.type === tool),
  )
  let el = $('#place')
  el.hidden = !k
  if (k) {
    let t = types[k]
    el.innerHTML =
      '<span>' +
      t.name +
      '</span>' +
      (t.cost ? cost(t) : '') +
      '<em>' +
      (k === 'mine'
        ? '点击蓝色或橙色矿脉'
        : k === 'remove'
          ? '点击设施返还材料'
          : k === 'tide'
            ? '点击海面建造'
            : '点击空地或森林建造') +
      '</em><button data-act="toolInfo" aria-label="设施说明">' +
      icon('help') +
      '</button><button data-act="cancel" aria-label="取消建造">' +
      icon('close') +
      '</button>'
  }
  v.highlight((t) => (k === 'mine' || k === 'tide') && !invalid(t, k, s))
  $('#screen').classList.toggle('placing', !!k)
}
choose()
function toggleStar() {
  choose()
  star = !star
  v.switchView(star)
  document.body.classList.toggle('starview', star)
  let b = $('[data-act="star"]')
  b.innerHTML = star
    ? icon('planet') + '<span>返回</span>'
    : icon('star') + '<span>戴森环</span>'
  b.classList.toggle('active', star)
  redraw()
}
function redraw() {
  document.body.classList.toggle('expanded', s.sails >= 36)
  const alert =
    s.flights.some((f) => !f.left || encounter(f)) ||
    (!s.homeSignal && s.sails < 36)
  $('#nav [data-act="map"]').classList.toggle('notify', alert)
  let { used, gen, eff } = grid(s)
  for (let k in labels) {
    let el = $('#' + k + ' b')
    const amount = (n) =>
      innerWidth <= 920 && n >= 10000
        ? Math.floor(n / 1000) / 10 + '万'
        : num(n)
    let text = k === 'power' ? used + ' / ' + gen + ' MW' : amount(s[k])
    if (el.textContent !== text) el.textContent = text
  }
  $('#power').classList.toggle('danger', eff < 1)
  $('#power small').textContent =
    eff < 1 ? '缺电 · ' + Math.floor(eff * 100) + '%' : '电力'
  let m = mission(s),
    done = s.sails >= 36
  let ch = chapter(s),
    progress = m.i === 4 ? [s.sails, 36] : m.progress
  let html =
    '<div class="taskhead">' +
    icon('flag') +
    '<b>' +
    chapters[ch] +
    '</b><small>0' +
    (ch + 1) +
    ' / 04</small>' +
    icon('arrow') +
    '</div><h2>' +
    m.title +
    '</h2>' +
    m.items
      .map(
        (x) =>
          '<div class="task ' +
          (x.ok ? 'ok' : '') +
          '"><i>' +
          (x.ok ? icon('check') : '') +
          '</i>' +
          x.name +
          '</div>',
      )
      .join('') +
    (progress
      ? '<progress max="' +
        progress[1] +
        '" value="' +
        progress[0] +
        '"></progress><small>' +
        progress.join(' / ') +
        '</small>'
      : '')
  if ($('#mission').innerHTML !== html) $('#mission').innerHTML = html
  $('#planet').innerHTML =
    '<div>' +
    icon(star ? 'star' : 'planet') +
    '<b>' +
    (star ? '恒星 · 赫利俄斯' : '新星 · 伊甸') +
    '</b></div><small>' +
    icon('time') +
    fmt(s.time) +
    ' <span>·</span> ' +
    (star ? '太阳帆 ' + s.sails + ' / 36' : speed ? '运行中' : '已暂停') +
    '</small>'
  if (star) {
    if (!$('#back'))
      $('#dock').innerHTML =
        '<button data-act="star" id="back">' +
        icon('planet') +
        '返回星球</button><div><b></b><progress max="36"></progress><small></small></div>'
    if (s.gate) {
      $('#dock b').textContent = '跃迁星门　' + s.gate + ' / 6'
      $('#dock progress').max = 6
      $('#dock progress').value = s.gate
      $('#dock small').textContent = s.jumped
        ? '跃迁成功 · 开放星际委托'
        : s.gate === 6
          ? '充能 ' + Math.floor(s.charge) + '%'
          : '前往星图继续安装'
      return
    }
    $('#dock b').textContent = '戴森环建造进度　' + s.sails + ' / 36'
    $('#dock progress').value = s.sails
    $('#dock small').textContent =
      '并网发电 +' +
      s.sails +
      ' MW　' +
      (done
        ? '轨道已满'
        : !Object.values(s.buildings).some((x) => x.type === 'launch')
          ? '等待建造发射台'
          : s.flight >= 1
            ? '等待合金与芯片'
            : '下一次发射 ' + Math.floor(100 * s.flight) + '%')
  }
}
const dockNodes = Array.from($('#dock').children)
function refresh() {
  if (!star && !$('[data-type]')) $('#dock').replaceChildren(...dockNodes)
  redraw()
  save()
}
function rebuild() {
  v.rebuild(s.buildings)
  refresh()
  choose(tool)
}
function build(t) {
  let tdef = types[tool],
    msg = invalid(t, tool, s)
  if (msg) {
    toast(msg)
    sound(170)
    return
  }
  if (tool === 'remove') {
    let { type, level } = s.buildings[t.id],
      def = types[type],
      refund = (level * (level + 1)) / 2
    if (type === 'port' && fleet(s) - level < s.flights.length) {
      toast('仍有船只占用泊位，请先解码信标')
      return
    }
    s.alloy += def.cost * refund
    s.chip += (def.chip || 0) * refund
    delete s.buildings[t.id]
    toast('已拆除' + def.name + '　返还 ' + cost(def, refund))
    sound(250)
  } else {
    if (!enough(tdef.cost, tdef.chip)) {
      toast('材料不足　需要 ' + cost(tdef))
      sound(170)
      return
    }
    s.alloy -= tdef.cost
    s.chip -= tdef.chip || 0
    s.buildings[t.id] = { type: tool, level: 1 }
    let { eff } = grid(s)
    toast(tdef.name + '已建成' + (eff < 1 ? ' · 电力不足，请建造风电机' : ''))
    sound(680)
    if (tool !== 'mine' || mission(s).i > 0) choose()
  }
  rebuild()
}
function show(title, html, id) {
  clearTip()
  if (modal !== id) $('#dialog').scrollTop = 0
  modal = id
  $('#dialog').classList.toggle('wide', id === 'chart')
  $('#overlay').hidden = false
  $('#dialog').innerHTML =
    '<div class="title"><h2>' +
    title +
    '</h2><button data-act="close" aria-label="关闭">' +
    icon('close') +
    '</button></div>' +
    html
}
function close() {
  modal = ''
  $('#overlay').hidden = true
}
const line = (a, b) =>
  '<div class="line"><span>' + a + '</span><strong>' + b + '</strong></div>'
const action = (id, label, kind = 'primary') =>
  '<button class="action ' +
  kind +
  '" data-act="' +
  id +
  '">' +
  label +
  '</button>'
function openChart(id = selected, tip = -1) {
  selected = id
  tipCell = tip
  show('深空航行', chart(s, id, tip), 'chart')
  updateChart(s, id, speed)
}
function player() {
  return `<section class="player" aria-label="音乐播放器">
 <div class="musicHead"><b>背景音乐</b><button class="action soft" data-act="bgm" aria-label="背景音乐"></button></div>
 <div class="nowPlaying">
 <div class="album" aria-hidden="true"><i></i></div>
 <div class="song" aria-live="polite"><b></b><small></small></div>
 <button data-act="nextSong" aria-label="下一首"><svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor"><path d="M2 2v12l9-6zm9 0h2v12h-2z"/></svg>下一首</button>
 </div>
 <div class="timeline"><small id="position"></small><progress id="songProgress" aria-label="歌曲播放进度"></progress><small id="duration"></small></div>
 <label class="volume">${icon('sound')}<input aria-label="音乐音量" id="musicVolume" type="range" min="0" max="100" step="1"><output for="musicVolume"></output></label>
 </section>`
}
function updatePlayer() {
  const { index, enabled, volume } = music.snapshot(),
    song = music.track
  const toggle = $('[data-act="bgm"]')
  toggle.textContent = enabled ? '已开启' : '已关闭'
  toggle.setAttribute('aria-pressed', String(enabled))
  $('.player').style.setProperty('--accent', song.tint)
  $('.player').classList.toggle('silent', !music.playing)
  $('.song b').textContent = song.name
  $('.song small').textContent =
    index +
    1 +
    ' / ' +
    tracks.length +
    '　' +
    (enabled ? (volume ? song.style : '音量为零') : '音乐关闭')
  $('#musicVolume').value = volume
  $('.volume output').textContent = volume + '%'
  $('#duration').textContent = fmt(lengthOf(song)).slice(3)
  $('#songProgress').max = lengthOf(song)
  updateTime()
}
function updateTime() {
  $('#songProgress').value = music.elapsed()
  $('#position').textContent = fmt(music.elapsed()).slice(3)
  $('.player').classList.toggle('silent', !music.playing)
}
$('#dialog').addEventListener('input', (e) => {
  if (e.target.id === 'musicVolume') music.setVolume(e.target.valueAsNumber)
})
function panel(id) {
  if (id === 'toolInfo' && tool)
    show('设施说明', toolInfo(tool) + action('close', '知道了'), id)
  if (id === 'map') openChart(s.sails < 36 ? -1 : nextStop(s))
  if (id === 'gate') openChart('gate')
  let { gen, used, eff } = grid(s)
  if (id === 'settings') {
    show(
      '游戏设置',
      player() +
        (document.body.classList.contains('lite')
          ? line('画面模式', '轻量模式')
          : '') +
        line('游戏音效', action('mute', muted ? '已关闭' : '已开启', 'soft')) +
        line('本地自动存档', saveOk ? '已启用' : '不可用') +
        action('help', '操作指南', 'soft') +
        action('save', '保存进度') +
        action('reset', '重新开始', 'warn'),
      id,
    )
    updatePlayer()
  }
  if (id === 'reset')
    show(
      '重新开始',
      '<p>这会清除本浏览器中的当前进度，重新生成初始基地。</p>' +
        action('close', '取消', 'soft') +
        action('restart', '确认重置', 'warn'),
      id,
    )
  if (id === 'help')
    show(
      '操作指南',
      '<p>单指拖动旋转星球，双指捏合或使用滚轮缩放。点击任务卡定位建造位置。选中建筑后，点问号查看说明，点 × 取消。</p><h3>从矿石到戴森环</h3><p>① 选择采矿机，分别点击蓝色铁矿和橙色铜矿。<br>② 在空地建熔炼炉，自动合成合金。<br>③ 建芯片厂、风电机和发射台。每发射一面太阳帆，电网增加 1 MW，集齐 36 面完成第一章。</p><h3>星际远航</h3><p>在星图解码伊甸信标领取补给。第二章解锁海上提炼站和星际船坞。派船远航，抵达后在星图点亮九格，回收泊位。收齐六份蓝图，组装星门，再用电网余电为它充能。星图打开时生产和航行继续。</p><p>所有设施共用仓库。缺电时产线降速，点击设施可升级，拆除会返还全部建造材料。</p><p>数字键 1–8 选择工具，右键或 Esc 取消，空格暂停或继续。游戏会自动保存到本浏览器。</p>' +
        action('close', '开始建造'),
      id,
    )
  if (id === 'tech')
    show(
      '科技研发',
      '<p>研究成果对所有同类设施永久生效。</p>' +
        techs
          .slice(0, s.sails >= 36 ? 6 : 4)
          .map(
            ([name, desc, a, c], i) =>
              '<div class="line"><div><b>' +
              name +
              '</b><p>' +
              desc +
              '</p></div>' +
              (s.tech.includes(i)
                ? '<strong>已研发</strong>'
                : action(
                    'research' + i,
                    item('alloy', a) + (c ? item('chip', c) : ''),
                    'soft',
                  )) +
              '</div>',
          )
          .join(''),
      id,
    )
  if (id === 'stats') {
    let { n } = capacity(s)
    const issues = []
    if (n.iron < n.forge) issues.push('铁矿不足，增加铁矿机')
    if (n.copper * 2 < n.forge + n.fab) issues.push('铜矿不足，增加铜矿机')
    if (n.forge * (cleared(s, 0) ? 1.25 : 1) <= n.fab / 2)
      issues.push('合金偏紧，增建熔炼炉或暂停芯片厂')
    if (eff < 1) issues.push('电力不足，增加风电机')
    show(
      '生产统计',
      line('电力负载', used + ' / ' + gen + ' MW') +
        line('供电效率', Math.round(eff * 100) + '%') +
        '<h3>每分钟产能</h3>' +
        line('铁矿', num(120 * n.iron)) +
        line('铜矿', num(120 * n.copper)) +
        line('合金', num(60 * n.forge * (cleared(s, 0) ? 1.25 : 1))) +
        line('芯片', num(30 * n.fab * (cleared(s, 2) ? 1.25 : 1))) +
        (s.sails < 36
          ? line('太阳帆', num(12 * n.launch))
          : line('燃料', num(30 * n.tide))) +
        (issues.length
          ? '<p class="shortage">' + issues.join('<br>') + '</p>'
          : '') +
        '<p>按当前电力和充足原料计算。游戏暂停时生产停止。</p>',
      id,
    )
  }
  if (id === 'win')
    show(
      '第一章完成 · 戴森环建成',
      '<p>36 面太阳帆已在恒星轨道就位，为基地提供 36 MW 清洁电力。第二章已解锁，点击左侧任务定位海面，建造提炼站和船坞。</p>' +
        line('建设用时', fmt(s.time)) +
        action('close', '进入第二章', 'soft') +
        action('visit', '查看戴森环'),
      id,
    )
}
function inspect(t) {
  let b = s.buildings[t.id]
  if (!b) {
    let k = ['iron', 'copper'].includes(t.kind) ? 'mine' : null
    if (k) {
      choose(k)
      toast(labels[t.kind] + '脉 · 再次点击建造采矿机')
    } else
      toast(
        { water: '海洋 · 不可建造', mountain: '山峰 · 不可建造' }[t.kind] ||
          '请先从下方选择要建造的设施',
      )
    return
  }
  let def = types[b.type],
    m = b.level + 1
  let a = power(b, s)
  let html =
    '<p>' +
    def.desc +
    '</p>' +
    line(a > 0 ? '发电量' : '耗电量', Math.abs(a) + ' MW')
  if (b.type === 'mine')
    html +=
      line('开采矿物', labels[t.kind]) +
      '<p class="signature">感谢某位不愿透露姓名的星老板提供的精神赞助。</p>'
  if (b.type === 'port')
    html +=
      line('全局泊位', s.flights.length + ' / ' + fleet(s)) +
      action('map', '进入星图', 'soft')
  if (['mine', 'forge', 'fab', 'tide'].includes(b.type))
    html += action(
      'pauseUnit' + t.id,
      b.paused ? '恢复生产' : '暂停生产',
      'soft',
    )
  if (b.type === 'launch' && s.sails >= 36)
    html += '<p>戴森环已建成，发射台已自动停机，可拆除回收材料。</p>'
  if (b.type === 'launch')
    html += line(
      '发射进度',
      s.sails >= 36
        ? '已完工'
        : s.flight >= 1
          ? '等待材料'
          : Math.floor(s.flight * 100) + '%',
    )
  if (t !== base && !(b.type === 'launch' && s.sails >= 36))
    html +=
      line('基础产能倍率', b.level * rate(b.type, s) + '×') +
      (b.level < 3
        ? action('upgrade' + t.id, '升级至 Lv.' + m + '　' + cost(def, m))
        : '<p>已达到最高等级</p>')
  else if (t === base)
    html +=
      line('设施总数', Object.keys(s.buildings).length) +
      action('stats', '查看统计')
  show(def.name + (t === base ? '' : '　Lv.' + b.level), html, 'building')
}
function missionClick() {
  let m = mission(s)
  let target = m.items.find((x) => !x.ok)?.k
  if (target === 'map' || target === 'gate') {
    panel(target)
    return
  }
  if (m.i === 4) {
    if (!star) toggleStar()
    return
  }
  if (star) {
    toggleStar()
    refresh()
  }
  let k = m.items.find((x) => !x.ok).k
  if (['iron', 'copper'].includes(k)) {
    choose('mine')
    v.focus(nearest(base.n, (t) => t.kind === k && !invalid(t, 'mine', s)))
    toast('将采矿机建在' + (k === 'iron' ? '蓝色铁矿' : '橙色铜矿') + '上')
  } else {
    choose(k)
    v.focus(nearest(base.n, (t) => !invalid(t, k, s)))
  }
}
// Touch browsers may suppress the synthetic click immediately after a pinch.
// Dispatch a single activation for stationary HUD taps. Scrollable dialogs
// retain native click/scroll behavior.
let tapTarget
$('#hud').addEventListener(
  'touchstart',
  (e) => {
    const button = e.target.closest('button')
    const t = e.changedTouches[0]
    tapTarget =
      button && e.touches.length === 1
        ? { button, id: t.identifier, x: t.clientX, y: t.clientY }
        : null
  },
  { passive: true },
)
$('#hud').addEventListener('touchcancel', () => {
  tapTarget = null
})
$('#hud').addEventListener(
  'touchend',
  (e) => {
    const t = e.changedTouches[0],
      tap = tapTarget
    tapTarget = null
    if (!tap || tap.id !== t.identifier || !e.cancelable) return
    e.preventDefault()
    if (
      Math.hypot(tap.x - t.clientX, tap.y - t.clientY) < 12 &&
      tap.button.isConnected
    )
      tap.button.click()
  },
  { passive: false },
)
$('#mission').onclick = missionClick
$('#overlay').onclick = (e) => {
  if (e.target === $('#overlay')) close()
}
document.addEventListener('click', (e) => {
  let b = e.target.closest('button')
  if (!b) return
  let { type, speed: n, act: id } = b.dataset
  if (id === 'nextSong') {
    music.next()
    return
  }
  if (id === 'bgm') {
    music.toggle()
    return
  }
  sound()
  if (type) {
    choose(tool === type ? '' : type)
    return
  }
  if (n !== undefined) {
    setSpeed(+n)
    redraw()
    return
  }
  if (!id) return
  if (id.startsWith('demolish-') && modal === 'demolish' && tool === 'remove') {
    close()
    build(tiles[Number(id.slice(9))])
    choose()
    return
  }
  if (id.startsWith('pauseUnit')) {
    const b = s.buildings[+id.slice(9)]
    b.paused = !b.paused
    close()
    rebuild()
    toast(b.paused ? '设施已暂停' : '设施已恢复')
    return
  }
  if (id.startsWith('route')) {
    openChart(+id.slice(5))
    return
  }
  if (id.startsWith('build')) {
    close()
    let k = id.slice(5)
    choose(k)
    v.focus(nearest(base.n, (t) => !invalid(t, k, s)))
    return
  }
  if (id === 'nextRoute') {
    if (s.found.length === 6) openChart('gate')
    else openChart(s.sails < 36 ? -1 : nextStop(s))
    return
  }
  if (id === 'chartSpeed') {
    setSpeed(speed === 4 ? 1 : speed === 2 ? 4 : speed === 1 ? 2 : lastSpeed)
    updateChart(s, selected, speed)
    return
  }
  if (id === 'salvage' || id === 'shortcut') {
    if (decide(s, selected, id)) {
      refresh()
      openChart()
      sound(750, 0.2)
    }
    return
  }
  if (id === 'send') {
    const error = launchRoute(s, selected)
    if (error) {
      toast(error)
      return
    }
    refresh()
    openChart()
    sound(880, 0.18)
    return
  }
  if (id === 'hint' || id === 'again' || id.startsWith('cell')) {
    const index = selected === 'gate' ? 6 + s.contracts : selected
    if (!canDecode(s, index)) return
    if (id === 'hint') {
      openChart(selected, hint(board(s, index)))
      return
    }
    if (id === 'again') {
      delete s.boards[index]
      openChart()
      save()
      return
    }
    const solved = decode(s, index, +id.slice(4))
    if (solved) {
      sound(980, 0.32)
      toast(
        index === -1
          ? '收到补给 · 30 合金和 6 芯片'
          : index >= 6
            ? '委托交付成功'
            : routes[index].name + ' · 信标已接入',
      )
    }
    refresh()
    openChart(solved && index === 5 ? 'gate' : selected)
    return
  }
  if (id === 'assemble') {
    if (!assemble(s)) {
      toast('星门材料不足')
      return
    }
    sound(420, 0.35)
    refresh()
    openChart()
    return
  }
  if (id === 'jump' && s.charge >= 100 && !s.jumped) {
    s.jumped = true
    save()
    close()
    if (!star) toggleStar()
    v.focus()
    v.warp()
    sound(110, 2.4)
    setTimeout(() => {
      if (s.jumped && !modal)
        show(
          '穿越星门 · 远征完成',
          '<p>来自伊甸的第一支船队已抵达新星系。原有基地继续运转，星图已开放可重复的星际委托。</p>' +
            line('远征用时', fmt(s.time)) +
            line('解码星球', '6 / 6') +
            action('gate', '查看委托') +
            action('close', '继续建设', 'soft'),
          'ending',
        )
    }, 2750)
    return
  }
  if (id.startsWith('research')) {
    let i = +id.slice(8),
      [, desc, a, c] = techs[i]
    if (!enough(a, c)) {
      toast('研发材料不足')
      return
    }
    s.tech.push(i)
    s.alloy -= a
    s.chip -= c
    panel('tech')
    refresh()
    toast(desc)
    return
  }
  if (id.startsWith('upgrade')) {
    let x = s.buildings[+id.slice(7)],
      def = types[x.type],
      m = x.level + 1
    if (!enough(def.cost * m, (def.chip || 0) * m)) {
      toast('升级材料不足')
      return
    }
    x.level++
    s.alloy -= def.cost * m
    s.chip -= (def.chip || 0) * m
    close()
    rebuild()
    toast('升级成功')
    return
  }
  switch (id) {
    case 'plus':
      v.magnify(1.17)
      break
    case 'minus':
      v.magnify(1 / 1.17)
      break
    case 'focus':
      v.focus()
      break
    case 'close':
      close()
      break
    case 'cancel':
      choose()
      break
    case 'mute':
      muted = !muted
      saveMusic()
      save()
      panel('settings')
      break
    case 'save':
      save()
      close()
      toast(saveOk ? '进度已保存' : '浏览器无法存档')
      break
    case 'restart':
      s = fresh()
      close()
      if (star) toggleStar()
      choose()
      setSpeed(1)
      v.focus()
      rebuild()
      break
    case 'visit':
      close()
      if (!star) toggleStar()
      break
    case 'star':
      toggleStar()
      refresh()
      break
    default:
      panel(id)
  }
})
window.onkeydown = (e) => {
  if (e.key === 'Escape') {
    if (modal) close()
    else if (tool) choose()
    else if (star) {
      toggleStar()
      refresh()
    }
    return
  }
  if (modal === 'chart' && e.code === 'Space') {
    e.preventDefault()
    if (!e.repeat) setSpeed(speed ? 0 : lastSpeed)
    return
  }
  if (modal || e.repeat || e.ctrlKey || e.metaKey) return
  if (e.code === 'Space') {
    e.preventDefault()
    setSpeed(speed ? 0 : lastSpeed)
    redraw()
  }
  if (e.key.toLowerCase() === 'r') v.focus()
  if (!star && tools[+e.key - 1])
    choose(tool === tools[+e.key - 1] ? '' : tools[+e.key - 1])
}
const screen = $('#screen'),
  pointers = new Map()
let moved = false
const gap = () => {
  let [a, b] = pointers.values()
  return Math.hypot(a.x - b.x, a.y - b.y)
}
screen.oncontextmenu = (e) => {
  e.preventDefault()
  choose()
}
screen.onwheel = (e) => {
  e.preventDefault()
  clearTip()
  v.magnify(Math.exp(-e.deltaY * 0.0013))
}
screen.onpointerdown = (e) => {
  if (e.button !== 0) return
  if (modal) return
  screen.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  moved = pointers.size > 1
  clearTip()
}
screen.onpointermove = (e) => {
  let x = e.clientX,
    y = e.clientY,
    p = pointers.get(e.pointerId)
  if (p) {
    if (pointers.size > 2) return
    if (pointers.size === 2) {
      let d = gap()
      p.x = x
      p.y = y
      if (d > 1) v.magnify(gap() / d)
      return
    }
    if (
      !moved &&
      Math.hypot(p.x - x, p.y - y) < (e.pointerType === 'touch' ? 9 : 4)
    )
      return
    moved = true
    v.turn(x - p.x, y - p.y)
    p.x = x
    p.y = y
    return
  }
  if (star || e.pointerType === 'touch') return
  let t = v.pick(x, y, !tool || tool === 'remove')
  if (!t) {
    clearTip()
    return
  }
  let b = s.buildings[t.id],
    invalidMsg = tool ? invalid(t, tool, s) : ''
  v.select(t, invalidMsg ? 0xff6653 : tool ? 0x76ffff : 0xffffff)
  let msg =
    invalidMsg ||
    (tool
      ? '建造' + types[tool].name
      : b
        ? types[b.type].name + ' · Lv.' + b.level
        : labels[t.kind]
          ? labels[t.kind] + '脉'
          : '')
  if (tool === 'remove' && !invalidMsg) msg = '拆除' + types[b.type].name
  if (msg) tip(msg, x + 16, y + 18)
  else $('#tip').style.display = 'none'
}
screen.onpointerleave = clearTip
screen.onpointercancel = screen.onlostpointercapture = (e) =>
  pointers.delete(e.pointerId)
window.addEventListener('blur', () => pointers.clear())
window.addEventListener('resize', () => {
  pointers.clear()
  clearTip()
})
screen.onpointerup = (e) => {
  if (!pointers.delete(e.pointerId) || moved || star || modal) return
  let t = v.pick(e.clientX, e.clientY, !tool || tool === 'remove')
  if (!t) return
  if (e.pointerType === 'touch' && tool === 'remove' && !invalid(t, tool, s)) {
    const b = s.buildings[t.id],
      def = types[b.type]
    show(
      '拆除' + def.name + '？',
      line('返还材料', cost(def, (b.level * (b.level + 1)) / 2)) +
        action('close', '取消', 'soft') +
        action('demolish-' + t.id, '确认拆除', 'warn'),
      'demolish',
    )
    return
  }
  tool ? build(t) : inspect(t)
}
window.addEventListener('pagehide', save)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) save()
})
setInterval(save, 5000)
let last = performance.now(),
  lastFrame = 0,
  ui = 0
redraw()
function loop(now) {
  let dt = Math.max(0, Math.min(0.5, (now - last) * 0.001))
  last = now
  if (speed && (!modal || modal === 'chart') && !document.hidden) {
    const quiet = s.flights.filter((f) => !encounter(f))
    let arriving = s.flights.filter((f) => f.left > 0),
      wasCharging = s.charge < 100
    let r = dt * speed,
      prev = s.sails
    while (r > 0) {
      let step = Math.min(r, 0.1)
      tick(s, step)
      r -= step
    }
    if (quiet.some(encounter)) {
      sound(512, 0.21)
      if (modal === 'chart') openChart(selected, tipCell)
      else toast('收到远航通讯 · 星图中可选择行动')
      save()
    }
    if (
      arriving.some((f) => f.left === 0) ||
      (wasCharging && s.charge >= 100)
    ) {
      sound(760, 0.25)
      save()
      toast(s.charge >= 100 ? '星门已充能' : '船只已抵达 · 请在星图解码')
      if (modal === 'chart') openChart(selected, tipCell)
    }
    if (s.sails !== prev) {
      sound(960, 0.19)
      if (!star)
        v.launch(
          Object.keys(s.buildings).find(
            (id) => s.buildings[id].type === 'launch',
          ),
        )
      if (s.sails === 36) {
        s.done = true
        panel('win')
      } else if (!star && (s.sails === 1 || s.sails % 6 === 0))
        toast('太阳帆入轨　' + s.sails + ' / 36')
      save()
    }
  }
  if (!document.hidden && (!handheld.matches || now - lastFrame >= 1000 / 32)) {
    v.render(
      Math.min(0.5, (now - lastFrame) / 1000),
      s.time,
      s.sails,
      s.gate,
      s.charge,
    )
    lastFrame = now
  }
  if (modal === 'settings' && now - ui > 240) {
    updateTime()
    ui = now
  }
  if (now - ui > 240 && (!modal || modal === 'chart')) {
    if (modal === 'chart') {
      if (
        selected === 'gate' &&
        s.jumped &&
        canDecode(s, s.contracts + 6) &&
        !$('#dialog .signal')
      )
        openChart()
      else updateChart(s, selected, speed)
    }
    redraw()
    ui = now
  }
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
