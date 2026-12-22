// Bundle Vite's output as a double-clickable, offline game.
import { dirname, join } from 'node:path'

const dir = 'dist/'
let page = await Bun.file(dir + 'index.html').text()
const inline = async (url: string) => {
  const file = Bun.file(dir + url)
  return 'data:' + file.type + ';base64,' + Buffer.from(await file.arrayBuffer()).toString('base64')
}
const script = page.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/)!
const style = page.match(/<link rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/)!
for (const [, url] of page.matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]+href="([^"]+)"/g)) {
  page = page.replace(url, await inline(url))
}
let js = await Bun.file(dir + script[1]).text()
let css = await Bun.file(dir + style[1]).text()
for (const path of ['hero.png', 'motion.png', 'foes.png', 'roof.jpg', 'tengu.png', 'neon.jpg']) {
  const uri = await inline(path)
  if (!js.includes(path)) throw Error(path)
  js = js.replace(path, () => uri)
}
for (const match of css.matchAll(/url\(["']?(\.\.?\/[^)"']+)["']?\)/g)) {
  const uri = await inline(join(dirname(style[1]), match[1]))
  css = css.replace(match[0], () => 'url("' + uri + '")')
}
page = page
  .replace(style[0], () => '<style>' + css + '</style>')
  .replace(script[0], () => '<script type="module">' + js + '</script>')
for (const font of ['anton', 'barlow-condensed']) {
  const license = await Bun.file('node_modules/@fontsource/' + font + '/LICENSE').text()
  await Bun.write(dir + 'assets/' + font + '-LICENSE.txt', license)
  page += '\n<!-- ' + license + ' -->'
}
await Bun.write(dir + 'Overdrive.html', page)
