import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  p.setDefaultTimeout(12000)
  let errors = []
  p.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  p.on('console', (e) => {
    if (e.type() === 'error') console.log(e.text())
  })
  await p.goto('http://127.0.0.1:4173')
  const act = (k) => p.click('[data-act="' + k + '"]')
  const tool = (k) => p.click('[data-type="' + k + '"]')
  const click = (x, y) => p.mouse.click(x, y)
  const state = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('stellar-forge.2'))?.state)
  const shot = async (k) => {
    await p.waitForTimeout(540)
    await p.screenshot({ path: '.test/' + k + '.png' })
  }
  await p.click('[data-speed="4"]')
  await tool('mine')
  await click(552, 340)
  await click(727, 304)
  console.log('mined', (await state()).buildings)
  await tool('forge')
  await click(612, 340)
  await tool('fab')
  await click(668, 340)
  console.log('factory', (await state()).buildings)
  await p.waitForFunction(
    () =>
      parseInt(document.querySelector('#alloy b').textContent) >= 31 &&
      parseInt(document.querySelector('#chip b').textContent) >= 6,
    null,
    { timeout: 40000 },
  )
  await tool('launch')
  await click(640, 390)
  console.log(await state())
  await p.waitForTimeout(1700)
  await shot('factory')
  await act('star')
  await shot('ring')
  await p.click('#back')
  await act('settings')
  await act('save')
  await p.reload()
  await p.waitForSelector('#dock button')
  console.log('restored', await state())
  assert.equal(Object.keys((await state()).buildings).length, 8)
  await p.click('[data-speed="4"]')
  await tool('wind')
  await click(640, 233)
  await tool('remove')
  await click(640, 233)
  await p.keyboard.press('Escape')
  assert.equal(Object.keys((await state()).buildings).length, 8)
  await act('stats')
  await act('close')
  await act('tech')
  await act('research0')
  await act('close')
  await p.mouse.move(640, 350)
  await p.mouse.down()
  await p.mouse.move(770, 365, { steps: 4 })
  await p.mouse.up()
  await p.mouse.wheel(0, -200)
  await act('focus')
  await act('star')
  await p.waitForSelector('#dialog [data-act="visit"]', { timeout: 110000 })
  await act('visit')
  await shot('complete')
  console.log('winner', await state())
  assert.equal((await state()).sails, 36)
  assert.equal(errors.length, 0)
} finally {
  await b.close()
}
