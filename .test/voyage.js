import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { fresh } from '../src/sim.js'
import { expansion } from '../src/voyage.js'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.setDefaultTimeout(10000)
  const errors = []
  p.on('pageerror', (e) => {
    console.error(e)
    errors.push(e)
  })
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  const url = process.env.GAME_URL || 'http://127.0.0.1:4173/'
  const act = (k) =>
    p
      .locator('[data-act="' + k + '"]:visible')
      .first()
      .click()
  const state = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('stellar-forge.2')).state)
  async function load(s) {
    await p.evaluate(
      (s) =>
        sessionStorage.setItem(
          'testSeed',
          JSON.stringify({ state: s, muted: true }),
        ),
      s,
    )
    await p.reload()
    await p.waitForSelector('#dock button')
  }
  const shot = async (k) => {
    await p.waitForTimeout(300)
    await p.screenshot({ path: '.test/' + k + '.png' })
  }
  const solve = async () => {
    for (let i = 0; i < 10 && (await p.isVisible('.signal')); i++) {
      await act('hint')
      await p.click('.signal button.hint')
    }
    assert(!(await p.isVisible('.signal')))
  }
  await p.addInitScript(() => {
    const seed = sessionStorage.getItem('testSeed')
    if (seed) {
      localStorage.removeItem('stellar-forge.2')
      localStorage.setItem(
        'fuel' in JSON.parse(seed).state
          ? 'stellar-forge.2'
          : 'stellar-forge.1',
        seed,
      )
      sessionStorage.removeItem('testSeed')
    }
  })
  const res = await p.goto(url)
  assert.equal(res.status(), 200)
  await act('map')
  await shot('intro')
  await solve()
  assert((await state()).homeSignal)
  await act('close')
  // Simulate migration from an old save in an isolated browser profile.
  let legacy = fresh()
  for (let k in expansion()) delete legacy[k]
  Object.assign(legacy, { sails: 36, done: true, alloy: 5000, chip: 4000 })
  for (let [i, k] of [
    [291, 'mine'],
    [692, 'mine'],
    [296, 'forge'],
    [690, 'fab'],
    [306, 'launch'],
  ])
    legacy.buildings[i] = { type: k, level: 1 }
  await load(legacy)
  await shot('second')
  await p.mouse.click(552, 340)
  assert(
    (await p.innerText('#dialog')).includes(
      '感谢某位不愿透露姓名的星老板提供的精神赞助。',
    ),
  )
  await act('pauseUnit291')
  assert((await state()).buildings[291].paused)
  await p.mouse.click(552, 340)
  await act('pauseUnit291')
  for (let k of ['tide', 'port']) {
    await p.click('#mission')
    await p.waitForTimeout(1200)
    await p.mouse.click(640, 325)
    assert(
      Object.values((await state()).buildings).some((b) => b.type === k),
      k,
    )
  }
  await act('tech')
  await act('research4')
  await act('research5')
  await act('close')
  let s = await state()
  assert(s.fuel > 0)
  s.fuel = 6000
  await load(s)
  await act('map')
  await act('send')
  assert.equal((await state()).flights.length, 1)
  await shot('map')
  await p.reload()
  await act('map')
  assert((await p.innerText('#dialog')).includes('航行中'))
  await act('close')
  for (let i = 0; i < 6; i++) {
    if (i !== 0) {
      await act('map')
      await act('route' + i)
      await act('send')
    }
    s = await state()
    assert(s.flights.some((f) => f.id === i))
    if (i < 2) {
      s.flights[0].left = 36
      await load(s)
      await act('map')
      const choice = i === 0 ? 'salvage' : 'shortcut'
      await act(choice)
      let updated = await state()
      assert.equal(updated.flights[0].choice, choice)
      if (i === 0) assert(updated.alloy >= s.alloy + 65)
      else assert(updated.flights[0].left <= 18)
      s = updated
    }
    // Skip waiting, leaving the final tick, UI and rewards to the game.
    s.flights[0].left = 0.25
    await load(s)
    await p.waitForTimeout(650)
    await act('map')
    await p.waitForSelector('.signal')
    if (i === 0) {
      await act('cell2')
      const bits = (await state()).boards[0]
      await p.reload()
      await act('map')
      assert.equal((await state()).boards[0], bits)
    }
    if (i === 3) {
      await p.setViewportSize({ width: 390, height: 844 })
      await shot('mobile')
      await act('close')
      await shot('mobileGame')
      await act('map')
      await p.setViewportSize({ width: 1280, height: 720 })
    }
    if (i === 5) await shot('last')
    await solve()
    assert.equal((await state()).found.length, i + 1)
    if (i !== 5) await act('close')
  }
  for (let i = 0; i < 6; i++) await act('assemble')
  await shot('charge')
  await act('visit')
  await shot('portal')
  await act('settings')
  await act('save')
  s = await state()
  assert.equal(s.gate, 6)
  assert(s.charge > 0)
  await p.reload()
  await act('settings')
  await act('save')
  assert((await state()).charge >= s.charge)
  s.charge = 99.999
  await load(s)
  await p.click('#mission')
  await act('jump')
  await p.waitForTimeout(3200)
  assert((await state()).jumped)
  assert((await p.innerText('#dialog')).includes('远征完成'))
  await act('gate')
  await act('cell0')
  await act('cell6')
  assert.equal((await state()).contracts, 1)
  assert.deepEqual(errors, [])
  console.log(
    'PASS',
    url,
    'migration, new buildings, tech, 6 routes, puzzles, gate, jump, contract',
  )
} finally {
  await browser.close()
}
