import { chromium } from 'playwright-core'
const b = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const p = await b.newPage({
  viewport: {
    width: +process.argv[2] || 1440,
    height: +process.argv[3] || 900,
  },
})
p.on('pageerror', console.error)
p.on('console', (e) => console.log(e.text()))
await p.goto('http://127.0.0.1:4173')
await p.waitForTimeout(900)
await p.screenshot({ path: '.test/look.png' })
await b.close()
