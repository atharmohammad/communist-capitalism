// A small picture maker with no dependencies: a canvas of palette colours, a 5x7 dot font, and a PNG writer.
// It draws the receipt picture a shared call shows on X.

const GLYPHS: Record<string, string> = {
  A: "01110 10001 10001 11111 10001 10001 10001",
  B: "11110 10001 10001 11110 10001 10001 11110",
  C: "01110 10001 10000 10000 10000 10001 01110",
  D: "11110 10001 10001 10001 10001 10001 11110",
  E: "11111 10000 10000 11110 10000 10000 11111",
  F: "11111 10000 10000 11110 10000 10000 10000",
  G: "01110 10001 10000 10111 10001 10001 01111",
  H: "10001 10001 10001 11111 10001 10001 10001",
  I: "01110 00100 00100 00100 00100 00100 01110",
  J: "00111 00010 00010 00010 00010 10010 01100",
  K: "10001 10010 10100 11000 10100 10010 10001",
  L: "10000 10000 10000 10000 10000 10000 11111",
  M: "10001 11011 10101 10101 10001 10001 10001",
  N: "10001 11001 10101 10011 10001 10001 10001",
  O: "01110 10001 10001 10001 10001 10001 01110",
  P: "11110 10001 10001 11110 10000 10000 10000",
  Q: "01110 10001 10001 10001 10101 10010 01101",
  R: "11110 10001 10001 11110 10100 10010 10001",
  S: "01111 10000 10000 01110 00001 00001 11110",
  T: "11111 00100 00100 00100 00100 00100 00100",
  U: "10001 10001 10001 10001 10001 10001 01110",
  V: "10001 10001 10001 10001 10001 01010 00100",
  W: "10001 10001 10001 10101 10101 11011 10001",
  X: "10001 10001 01010 00100 01010 10001 10001",
  Y: "10001 10001 01010 00100 00100 00100 00100",
  Z: "11111 00001 00010 00100 01000 10000 11111",
  "0": "01110 10001 10011 10101 11001 10001 01110",
  "1": "00100 01100 00100 00100 00100 00100 01110",
  "2": "01110 10001 00001 00010 00100 01000 11111",
  "3": "11110 00001 00001 01110 00001 00001 11110",
  "4": "00010 00110 01010 10010 11111 00010 00010",
  "5": "11111 10000 11110 00001 00001 10001 01110",
  "6": "00110 01000 10000 11110 10001 10001 01110",
  "7": "11111 00001 00010 00100 01000 01000 01000",
  "8": "01110 10001 10001 01110 10001 10001 01110",
  "9": "01110 10001 10001 01111 00001 00010 01100",
  $: "00100 01111 10100 01110 00101 11110 00100",
  "@": "01110 10001 10111 10101 10111 10000 01110",
  "%": "11001 11010 00010 00100 01000 01011 10011",
  ".": "00000 00000 00000 00000 00000 01100 01100",
  ",": "00000 00000 00000 00000 01100 00100 01000",
  ":": "00000 01100 01100 00000 01100 01100 00000",
  "-": "00000 00000 00000 11111 00000 00000 00000",
  "+": "00000 00100 00100 11111 00100 00100 00000",
  _: "00000 00000 00000 00000 00000 00000 11111",
  "/": "00001 00001 00010 00100 01000 10000 10000",
  "!": "00100 00100 00100 00100 00100 00000 00100",
  "'": "00100 00100 01000 00000 00000 00000 00000",
  "#": "01010 01010 11111 01010 11111 01010 01010",
  "?": "01110 10001 00001 00010 00100 00000 00100",
  " ": "00000 00000 00000 00000 00000 00000 00000",
}

export type Rgb = [number, number, number]

export class Canvas {
  readonly width: number
  readonly height: number
  readonly palette: Rgb[]
  readonly px: Uint8Array

  constructor(width: number, height: number, palette: Rgb[], background = 0) {
    this.width = width
    this.height = height
    this.palette = palette
    this.px = new Uint8Array(width * height).fill(background)
  }

  rect(x: number, y: number, w: number, h: number, colour: number) {
    const x0 = Math.max(0, Math.round(x))
    const y0 = Math.max(0, Math.round(y))
    const x1 = Math.min(this.width, Math.round(x + w))
    const y1 = Math.min(this.height, Math.round(y + h))
    for (let row = y0; row < y1; row++) this.px.fill(colour, row * this.width + x0, row * this.width + x1)
  }

  /** A dashed line across, like a receipt's perforation. */
  dashes(x: number, y: number, w: number, thickness: number, dash: number, gap: number, colour: number) {
    for (let at = x; at < x + w; at += dash + gap) this.rect(at, y, Math.min(dash, x + w - at), thickness, colour)
  }

  /** A torn edge: a row of teeth cut in `colour` along the line `y`, pointing down (or up). */
  teeth(x: number, y: number, w: number, size: number, colour: number, up = false) {
    for (let at = x; at < x + w; at += size * 2) {
      for (let i = 0; i < size; i++) {
        const half = up ? i + 1 : size - i
        this.rect(at + size - half, y + i, half * 2, 1, colour)
      }
    }
  }

  static textWidth(text: string, scale: number): number {
    return text.length ? text.length * 6 * scale - scale : 0
  }

  /** Draws upper-case dot text; `align` places it left of, around or right of `x`. Unknown characters print as a blank. */
  text(text: string, x: number, y: number, scale: number, colour: number, align: "left" | "center" | "right" = "left") {
    const line = text.toUpperCase()
    const width = Canvas.textWidth(line, scale)
    let at = Math.round(align === "center" ? x - width / 2 : align === "right" ? x - width : x)
    for (const ch of line) {
      const rows = (GLYPHS[ch] ?? GLYPHS[" "]).split(" ")
      for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (rows[r][c] === "1") this.rect(at + c * scale, y + r * scale, scale, scale, colour)
      at += 6 * scale
    }
  }

  /** The largest scale, at most `max`, at which the text fits in `width`. */
  static fit(text: string, width: number, max: number, min = 2): number {
    let scale = max
    while (scale > min && Canvas.textWidth(text, scale) > width) scale--
    return scale
  }

  async png(): Promise<Uint8Array> {
    return encodePng(this.width, this.height, this.palette, this.px)
  }
}

const CRC = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function adler32(bytes: Uint8Array): number {
  let a = 1
  let b = 0
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % 65521
    b = (b + a) % 65521
  }
  return ((b << 16) | a) >>> 0
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(data, 8)
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)))
  return out
}

/** zlib data: squeezed when the runtime can, stored as is when it cannot. Both are valid for a PNG. */
async function zlib(raw: Uint8Array): Promise<Uint8Array> {
  try {
    const Stream = (globalThis as any).CompressionStream
    if (Stream) {
      const stream = new Blob([raw as any]).stream().pipeThrough(new Stream("deflate"))
      return new Uint8Array(await new Response(stream).arrayBuffer())
    }
  } catch {
    // fall through to stored blocks
  }
  const blocks = Math.ceil(raw.length / 65535) || 1
  const out = new Uint8Array(2 + raw.length + blocks * 5 + 4)
  out[0] = 0x78
  out[1] = 0x01
  let at = 2
  for (let i = 0; i < blocks; i++) {
    const part = raw.subarray(i * 65535, Math.min(raw.length, (i + 1) * 65535))
    out[at++] = i === blocks - 1 ? 1 : 0
    out[at++] = part.length & 0xff
    out[at++] = part.length >>> 8
    out[at++] = ~part.length & 0xff
    out[at++] = (~part.length >>> 8) & 0xff
    out.set(part, at)
    at += part.length
  }
  new DataView(out.buffer).setUint32(at, adler32(raw))
  return out
}

/** An indexed PNG, four bits a pixel: up to 16 colours. */
export async function encodePng(width: number, height: number, palette: Rgb[], px: Uint8Array): Promise<Uint8Array> {
  const stride = Math.ceil(width / 2) + 1
  const raw = new Uint8Array(stride * height)
  for (let y = 0; y < height; y++) {
    const row = y * stride + 1
    for (let x = 0; x < width; x++) raw[row + (x >> 1)] |= (px[y * width + x] & 15) << (x & 1 ? 0 : 4)
  }
  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  header[8] = 4 // bits per pixel
  header[9] = 3 // palette
  const colours = new Uint8Array(palette.length * 3)
  palette.forEach((rgb, i) => colours.set(rgb, i * 3))
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("PLTE", colours),
    chunk("IDAT", await zlib(raw)),
    chunk("IEND", new Uint8Array(0)),
  ]
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}
