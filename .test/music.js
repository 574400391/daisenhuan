import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--enable-unsafe-swiftshader',
    '--autoplay-policy=user-gesture-required',
  ],
})
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  await p.addInitScript(() => {
    // Probe the game audio bus without modifying the computer's volume.
    window.meters = []
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (dest, ...args) {
      if (dest === this.context.destination) {
        const meter = this.context.createAnalyser()
        meter.fftSize = 4096
        window.meters.push(meter)
        connect.call(this, meter)
      }
      return connect.call(this, dest, ...args)
    }
  })
  const url = process.env.GAME_URL || 'http://127.0.0.1:4173/'
  const open = () => p.click('#settings')
  const click = (k) => p.click('[data-act="' + k + '"]')
  const title = () => p.innerText('.song b')
  const prefs = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('stellar-forge.music')))
  const level = () =>
    p.evaluate(() => {
      const m = window.meters[0],
        data = new Float32Array(m.fftSize)
      m.getFloatTimeDomainData(data)
      return Math.max(...data.map(Math.abs))
    })
  await p.goto(url)
  await p.waitForSelector('#dock button')
  assert.equal(await p.evaluate(() => window.meters.length), 0)
  await open()
  const checkTrack = async (name) => {
    await p.waitForTimeout(1100)
    assert.equal(await title(), name)
    assert((await level()) > 0.001, name + ' produced no audio')
    console.log(name, 'peak', await level())
  }
  await checkTrack('伊甸微光')
  await p.screenshot({ path: '.test/player.png' })
  await click('nextSong')
  await checkTrack('轨道脉冲')
  if (process.argv.includes('--auto')) {
    await p.waitForFunction(
      () => document.querySelector('.song b').textContent === '星门彼岸',
      null,
      { timeout: 120000 },
    )
    console.log('Automatic advance passed')
  } else await click('nextSong')
  await checkTrack('星门彼岸')
  await p.setViewportSize({ width: 375, height: 740 })
  await p.screenshot({ path: '.test/playerMobile.png' })
  await click('nextSong')
  await checkTrack('伊甸微光')
  await click('mute')
  await click('nextSong')
  await checkTrack('轨道脉冲')
  const slider = p.locator('#musicVolume')
  await slider.focus()
  await slider.press('Home')
  await p.waitForTimeout(400)
  assert.equal((await prefs()).volume, 0)
  assert.equal(
    await p.evaluate(() => window.meters[0].context.state),
    'suspended',
  )
  await slider.press('End')
  await slider.press('ArrowLeft')
  assert.equal((await prefs()).volume, 99)
  await click('bgm')
  assert.equal((await prefs()).enabled, false)
  await p.waitForTimeout(400)
  assert.equal(
    await p.evaluate(() => window.meters[0].context.state),
    'suspended',
  )
  await p.reload()
  await open()
  assert.equal(await title(), '轨道脉冲')
  assert.equal(await slider.inputValue(), '99')
  assert.equal(await p.innerText('[data-act=bgm]'), '已关闭')
  assert.equal(await p.evaluate(() => window.meters.length), 0)
  await click('bgm')
  await checkTrack('轨道脉冲')
  await click('close')
  await p.waitForTimeout(400)
  assert((await level()) > 0.001)
  assert.deepEqual(errors, [])
  console.log(
    'PASS',
    url,
    'playback, wrap, volume, independent mute, persistence',
  )
} finally {
  await browser.close()
}
