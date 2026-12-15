import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { fresh } from '../src/sim.js'
const lite = process.argv.includes('--lite')
const b = await chromium.launch({
  channel: 'chrome',
  args: [lite ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
})
try {
  const p = await b.newPage({
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    viewport: { width: 390, height: 844 },
  })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  p.setDefaultTimeout(5500)
  const url = process.env.GAME_URL || 'http://127.0.0.1:4173/'
  const result = await p.goto(url)
  assert(result.ok())
  const tap = (sel) => p.locator(sel).first().tap()
  const act = (id) => tap('[data-act="' + id + '"]:visible')
  const tool = (k) => tap('[data-type="' + k + '"]')
  const shot = (name) =>
    p.screenshot({
      path: '.test/' + (lite ? 'lite-' : '') + name + '.png',
      scale: 'css',
    })
  const saved = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('stellar-forge.2'))?.state)
  await p.waitForSelector('#dock button')
  assert.equal(await p.locator('body.lite').count(), Number(lite))
  const cdp = await p.context().newCDPSession(p)
  const dispatch = (type, points) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    })
  const point = async () => {
    const { x, y, width, height } = await p.locator('#playArea').boundingBox()
    const u = Math.min(width * 0.085, height * 0.088)
    return [
      x + width * 0.5,
      y +
        height * 0.5 -
        0.06 * 5.15 * u * Math.min(2.35, Math.max(1.35, 57 / u)),
    ]
  }
  const sizes = [
    [320, 568],
    [375, 667],
    [393, 852],
    [430, 932],
    [568, 320],
    [667, 375],
    [844, 390],
    [915, 412],
    [768, 1024],
  ]
  async function layout() {
    for (let [width, height] of sizes) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(140)
      const failures = await p.evaluate(() => {
        const checks = [
          '#settings',
          '#mission',
          '#nav button',
          '#dock button',
          '#zoom button',
          '#speeds button',
          '#resources',
        ]
        return Array.from(document.querySelectorAll(checks.join(','))).flatMap(
          (el) => {
            const r = el.getBoundingClientRect()
            if (!r.width) return []
            const top = document.elementFromPoint(
              r.x + r.width / 2,
              r.y + r.height / 2,
            )
            if (
              !el.contains(top) ||
              r.bottom > innerHeight + 1 ||
              r.right > innerWidth + 1 ||
              r.left < -1 ||
              r.top < -1 ||
              el.scrollWidth > el.clientWidth + 2
            )
              return [
                el.outerHTML.slice(0, 60) +
                  ' ' +
                  [r.x, r.y, r.width, r.height, el.scrollWidth, el.clientWidth],
              ]
            return []
          },
        )
      })
      assert.deepEqual(
        failures,
        [],
        width + 'x' + height + ' ' + JSON.stringify(failures),
      )
    }
  }
  await layout()
  await p.setViewportSize({ width: 390, height: 844 })
  await p.waitForTimeout(320)
  await shot('portrait')
  await tap('#mission')
  await p.waitForTimeout(900)
  await shot('aim')
  await act('toolInfo')
  assert((await p.innerText('#dialog')).includes('采矿机'))
  await act('close')
  await p.touchscreen.tap(...(await point()))
  await p.waitForTimeout(350)
  assert.equal(Object.keys((await saved()).buildings).length, 4)
  await tap('#mission')
  await p.waitForTimeout(900)
  await p.touchscreen.tap(...(await point()))
  assert.equal(Object.keys((await saved()).buildings).length, 5)
  await tool('remove')
  await p.touchscreen.tap(...(await point()))
  await p.waitForSelector('[data-act^=demolish]')
  await act('close')
  assert.equal(Object.keys((await saved()).buildings).length, 5)
  await p.touchscreen.tap(...(await point()))
  await tap('[data-act^=demolish]')
  assert.equal(Object.keys((await saved()).buildings).length, 4)
  await p.reload()
  await p.waitForSelector('#dock button')
  await tool('wind')
  await dispatch('touchStart', [
    [145, 425],
    [245, 425],
  ])
  await dispatch('touchMove', [
    [105, 425],
    [285, 425],
  ])
  await dispatch('touchEnd', [])
  await dispatch('touchStart', [[195, 430]])
  await dispatch('touchMove', [[256, 415]])
  await dispatch('touchEnd', [])
  await p.waitForTimeout(450)
  await shot('pinch')
  assert.equal(Object.keys((await saved()).buildings).length, 4)
  await act('cancel')
  await p.waitForSelector('#place', { state: 'hidden' })
  await p.setViewportSize({ width: 844, height: 390 })
  await p.waitForTimeout(250)
  await act('focus')
  await p.waitForTimeout(900)
  await shot('landscape')
  await act('settings')
  await act('nextSong')
  assert.equal(await p.innerText('.song b'), '轨道脉冲')
  await act('close')
  await tap('[data-speed="4"]')
  await tap('#mission')
  await p.waitForTimeout(900)
  await p.touchscreen.tap(...(await point()))
  assert.equal(Object.keys((await saved()).buildings).length, 5)
  await act('map')
  await act('cell0')
  await act('cell4')
  assert((await saved()).homeSignal)
  await act('close')
  await act('star')
  await p.waitForTimeout(350)
  await shot('mobileSun')
  await tap('#back')
  await p.addInitScript(
    (state) =>
      localStorage.setItem(
        'stellar-forge.2',
        JSON.stringify({ state, muted: true }),
      ),
    {
      ...fresh(),
      sails: 36,
      alloy: 56340,
      chip: 5000,
      fuel: 2500,
      copper: 7965,
      iron: 156712,
    },
  )
  await p.reload()
  await p.waitForSelector('[data-type="tide"]')
  await layout()
  await p.setViewportSize({ width: 320, height: 568 })
  await p.waitForTimeout(250)
  await shot('expanded320')
  await tap('#mission')
  await p.waitForTimeout(1000)
  await p.touchscreen.tap(...(await point()))
  assert(
    Object.values((await saved()).buildings).some((b) => b.type === 'tide'),
  )
  await tap('#mission')
  await p.waitForTimeout(1000)
  await p.touchscreen.tap(...(await point()))
  assert(
    Object.values((await saved()).buildings).some((b) => b.type === 'port'),
  )
  await act('map')
  await act('send')
  assert.equal((await saved()).flights.length, 1)
  assert.deepEqual(errors, [])
  console.log(
    'PASS',
    lite ? 'Canvas' : 'WebGL',
    url,
    'layout, touch, rotation, pinch, building, demolition, music, signal, fleet and save',
  )
} finally {
  await b.close()
}
