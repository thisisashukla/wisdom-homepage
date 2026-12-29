/*
 * Google Fonts sometimes answers with font addresses that have no file extension (/l/font?kit=...).
 * Next 14 reads the extension without checking and the whole build fails with
 * "Cannot read properties of null (reading '1')" (vercel/next.js#99114, fixed upstream only in Next 16.4.3).
 * Google serves woff2 to Next's build, so fall back to that. Runs before every build. Delete after moving to Next 16.4.3+.
 */
const fs = require('fs')
const path = require('path')

const file = path.join(__dirname, '..', 'node_modules/next/dist/compiled/@next/font/dist/google/loader.js')
const broken = "/\\.(woff|woff2|eot|ttf|otf)$/.exec(googleFontFileUrl)[1]"
const fixed = "(/\\.(woff|woff2|eot|ttf|otf)$/.exec(googleFontFileUrl) || [, 'woff2'])[1]"

const src = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
if (src.includes(fixed)) console.log('[patch-next-font] already in place')
else if (src.includes(broken)) {
  fs.writeFileSync(file, src.replace(broken, fixed))
  console.log('[patch-next-font] Google Fonts addresses without an extension now load as woff2')
} else console.warn('[patch-next-font] nothing to patch: Next has changed, check whether this script is still needed')
