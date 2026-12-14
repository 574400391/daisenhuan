import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
const port = Number(process.env.PORT || 4173)
createServer(async (req, res) => {
  const name =
    new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html'
  if (!['index.html', 'style.css', 'game.js'].includes(name)) {
    res.writeHead(404)
    res.end()
    return
  }
  try {
    const data = await readFile(new URL(name, import.meta.url))
    res.writeHead(200, {
      'Content-Type':
        {
          '.html': 'text/html',
          '.js': 'application/javascript',
          '.css': 'text/css',
        }[extname(name)] + '; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end()
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
