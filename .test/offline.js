import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } })
  let errors = []
  p.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  p.on('console', (e) => {
    if (e.type() === 'error') {
      console.error(e.text())
      errors.push(e.text())
    }
  })
  await p.goto(new URL('../星环纪元.html', import.meta.url).href)
  const act = (k) => p.click('[data-act="' + k + '"]')
  const state = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('stellar-forge.1'))?.state)
  await act('tech')
  await act('research0')
  await act('close')
  assert.equal((await state()).tech[0], 0)
  await p.click('#mission')
  await p.waitForTimeout(1500)
  await p.mouse.click(683, 348)
  console.log('after guide', await state())
  assert.equal(Object.keys((await state()).buildings).length, 4)
  await p.keyboard.press('Escape')
  await p.mouse.click(683, 348)
  await p.locator('[data-act^=upgrade]').click()
  assert(Object.values((await state()).buildings).some((b) => b.level === 2))
  await p.reload()
  await p.click('[data-act="star"]')
  await p.waitForTimeout(1000)
  await p.screenshot({ path: '.test/sun.png' })
  await p.click('#back')
  await act('settings')
  await act('reset')
  await act('restart')
  assert.equal((await state()).alloy, 80)
  await p.waitForTimeout(700)
  await p.screenshot({ path: '.test/desktop.png' })
  assert.equal(errors.length, 0)
  console.log('offline test passed')
} finally {
  await b.close()
}
