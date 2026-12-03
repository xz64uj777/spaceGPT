import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

const hudCss = readFileSync(new URL('./src/style.css', import.meta.url), 'utf8')

// Keep the generated HTML self-contained for layout even if an old cache or
// interrupted mobile connection prevents the hashed CSS asset from loading.
const mobileLayout = {
  name: 'spacegpt-inline-hud',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      return html
        .replace('SHUTTLE SIMULATOR / 10', 'BUILD 11')
        .replace('</head>', '<style id="spacegpt-inline-hud">' + hudCss +
          '\n#scene{position:absolute;inset:0;width:100%;height:100%}' +
          '\n@media(max-width:700px){.brand small{display:block;font-size:7px;white-space:nowrap}}' +
          '</style>\n</head>')
    },
  },
}

export default defineConfig({ base: './', plugins: [mobileLayout], build: { target: 'es2022' } })
