import assert from 'node:assert/strict'
import { fresh, tick, types, techs, invalid, grid } from '../src/sim.js'
import { tiles } from '../src/planet.js'
import {
  routes,
  assemble,
  gateCost,
  launchRoute,
  chapter,
  board,
  decode,
  hint,
  spend,
  available,
} from '../src/voyage.js'
const s = fresh()
function wait(check) {
  const start = s.time
  while (!check()) {
    tick(s, 0.1)
    if (s.time > start + 3000) throw Error('Stalled: ' + JSON.stringify(s))
    assert(
      s.alloy >= -1e-6 && s.copper >= -1e-6 && s.chip >= -1e-6 && s.fuel >= 0,
    )
  }
}
function build(type, kind) {
  const t = tiles.find(
    (t) => (!kind || t.kind === kind) && !invalid(t, type, s),
  )
  assert(t)
  wait(() => spend(s, [types[type].cost, types[type].chip || 0]))
  s.buildings[t.id] = { type, level: 1 }
}
function research(i) {
  wait(() => spend(s, techs[i].slice(2)))
  s.tech.push(i)
}
function puzzle(id) {
  let count = 0
  while (!decode(s, id, hint(board(s, id)))) assert(++count < 10)
}
function log(title) {
  console.log(title, Math.floor(s.time), 's', grid(s))
}
puzzle(-1)
assert(!decode(s, -1, 0))
assert(tiles.every((t) => invalid(t, 'tide', s)))
build('mine', 'iron')
build('mine', 'copper')
build('forge')
build('fab')
build('launch')
wait(() => s.sails === 36)
assert.equal(chapter(s), 1)
log('Ring')
build('tide')
build('port')
research(0)
research(2)
research(1)
build('mine', 'copper')
build('mine', 'iron')
build('forge')
build('fab')
build('wind')
assert(!available(s, 4))
assert(launchRoute(s, 4))
wait(() => !launchRoute(s, 1))
assert(launchRoute(s, 1))
build('port')
wait(() => !launchRoute(s, 0))
research(4)
for (let i of [1, 0, 4, 3, 2, 5]) {
  if (i > 1) wait(() => !launchRoute(s, i))
  wait(() => s.flights.some((f) => f.id === i && f.left === 0))
  puzzle(i)
  assert(s.found.includes(i))
  assert(launchRoute(s, i))
  log(routes[i].name)
  if (i === 0) {
    assert.equal(chapter(s), 2)
    research(5)
    build('mine', 'copper')
    build('mine', 'iron')
    build('forge')
    build('fab')
    build('tide')
    for (let i = 0; i < 6; i++) build('wind')
  }
}
assert.equal(chapter(s), 3)
for (let n = 0; n < 6; n++) {
  const cost = gateCost(s)
  wait(() => assemble(s))
  assert.equal(s.gate, n + 1)
  assert(cost[0] > 0)
}
assert(!assemble(s))
log('Gate')
wait(() => s.charge === 100)
log('Ready')
s.jumped = true
wait(() => s.alloy >= 240 && s.chip >= 130 && s.fuel >= 210)
puzzle(6)
assert.equal(s.contracts, 1)
