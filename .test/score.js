import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const js = await build({
  stdin: {
    contents: "export * from './src/music.js';export * from './src/score.js'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'score',
})
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage()
  await p.addScriptTag({ content: js.outputFiles[0].text })
  const tracks = await p.evaluate(() => score.tracks.length)
  for (let i = 0; i < tracks; i++) {
    const { name, duration, rms, peak, quietest, pcm } = await p.evaluate(
      async ({ i, preview }) => {
        const { tracks, playBar, lengthOf, orchestra } = score
        const track = tracks[i],
          duration = lengthOf(track),
          rate = 32000
        const ctx = new OfflineAudioContext(2, duration * rate, rate)
        const inst = orchestra(ctx, ctx.destination, i)
        inst.master.gain.setValueAtTime(0, 0)
        inst.master.gain.linearRampToValueAtTime(1, 0.48)
        inst.master.gain.setValueAtTime(1, duration - 1.7)
        inst.master.gain.linearRampToValueAtTime(0, duration)
        for (let bar = 0; bar < track.parts.length * 8; bar++)
          playBar(inst, i, bar, (bar * track.beats * 60) / track.tempo)
        const mix = await ctx.startRendering()
        const left = mix.getChannelData(0),
          right = mix.getChannelData(1)
        let peak = 0,
          total = 0,
          sec = 0,
          quietest = 1
        for (let j = 0; j < left.length; j++) {
          peak = Math.max(peak, Math.abs(left[j]), Math.abs(right[j]))
          const energy = (left[j] ** 2 + right[j] ** 2) / 2
          total += energy
          sec += energy
          if (j % rate === rate - 1) {
            if (j < left.length - rate)
              quietest = Math.min(quietest, Math.sqrt(sec / rate))
            sec = 0
          }
        }
        let pcm = []
        if (preview) {
          const start = Math.floor(
            ((8 * track.beats * 60) / track.tempo) * rate,
          )
          for (let j = start; j < start + 8 * rate; j += 2)
            pcm.push(
              Math.round(
                (left[j] + right[j] + left[j + 1] + right[j + 1]) * 14000,
              ),
            )
        }
        return {
          name: track.name,
          duration,
          peak,
          rms: Math.sqrt(total / left.length),
          quietest,
          pcm,
        }
      },
      { i, preview: process.argv.includes('--preview') },
    )
    console.log({ name, duration, rms, peak, quietest })
    assert(peak < 0.98 && rms > 0.03 && quietest > 0.005)
    if (pcm.length) {
      const data = Buffer.from(Int16Array.from(pcm).buffer)
      const wav = Buffer.alloc(44)
      wav.write('RIFF')
      wav.writeUInt32LE(36 + data.length, 4)
      wav.write('WAVEfmt ', 8)
      wav.writeUInt32LE(16, 16)
      wav.writeUInt16LE(1, 20)
      wav.writeUInt16LE(1, 22)
      wav.writeUInt32LE(16000, 24)
      wav.writeUInt32LE(32000, 28)
      wav.writeUInt16LE(2, 32)
      wav.writeUInt16LE(16, 34)
      wav.write('data', 36)
      wav.writeUInt32LE(data.length, 40)
      await writeFile('.test/song' + i + '.wav', Buffer.concat([wav, data]))
    }
  }
} finally {
  await b.close()
}
