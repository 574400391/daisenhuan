import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
const license = await readFile('node_modules/three/LICENSE', 'utf8')
await build({
  entryPoints: ['src/game.js'],
  outfile: 'game.js',
  bundle: true,
  minify: true,
  legalComments: 'none',
  banner: { js: '/*!\n' + license + '\n*/' },
})
const [html, css, js] = await Promise.all(
  ['index.html', 'style.css', 'game.js'].map((path) => readFile(path, 'utf8')),
)
await writeFile(
  '星环纪元.html',
  html
    .replace(
      '<link rel="stylesheet" href="style.css?v=2.1" />',
      () => '<style>' + css + '</style>',
    )
    .replace(
      '<script src="game.js?v=2.1"></script>',
      () => '<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script>',
    ),
)
