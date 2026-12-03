import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const directory = fileURLToPath(new URL('../public/icons/', import.meta.url))
mkdirSync(directory, { recursive: true })
function crc32(buffer) { let crc = -1; for (const byte of buffer) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0) } return (crc ^ -1) >>> 0 }
function chunk(type, data) { const name = Buffer.from(type); const size = Buffer.alloc(4); size.writeUInt32BE(data.length); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([name, data]))); return Buffer.concat([size, name, data, crc]) }
for (const [name, size] of [['icon-192', 192], ['icon-512', 512], ['maskable-512', 512], ['apple-touch-icon', 180], ['shortcut-add-192', 192]]) {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const a = x / size * 512, b = y / size * 512
    const outer = (a >= 150 && a <= 270 && b >= 140 && b <= 372) || (a >= 270 && ((a - 270) / 116) ** 2 + ((b - 256) / 116) ** 2 <= 1)
    const inner = (a >= 218 && a <= 270 && b >= 204 && b <= 308) || (a >= 270 && ((a - 270) / 50) ** 2 + ((b - 256) / 52) ** 2 <= 1)
    const crossbar = a >= 106 && a <= 234 && b >= 230 && b <= 282
    const ink = name === 'shortcut-add-192' ? ((a >= 220 && a <= 292 && b >= 136 && b <= 376) || (a >= 136 && a <= 376 && b >= 220 && b <= 292)) : (outer && !inner) || crossbar
    const i = y * (size * 4 + 1) + x * 4 + 1
    raw[i] = ink ? 18 : 255; raw[i + 1] = ink ? 18 : 85; raw[i + 2] = ink ? 18 : 0; raw[i + 3] = 255
  }
  const header = Buffer.alloc(13); header.writeUInt32BE(size); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 6
  writeFileSync(`${directory}/${name}.png`, Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]))
}
console.log('Generated app icons and the Add Task shortcut icon.')
