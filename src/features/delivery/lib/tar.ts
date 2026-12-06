/**
 * 最小 USTAR tar 打包器（无外部依赖）。
 * 仅处理常规文件，字段用 ASCII/UTF-8 写入，校验和按 POSIX 规则计算。
 */

export type Tar = Readonly<{
  name: string
  data: Uint8Array<ArrayBuffer>
  type?: 'file' | 'json' | 'png'
}>

function octal(value: number, length: number) {
  const text = value.toString(8).padStart(length - 1, '0') + '\0'
  return new TextEncoder().encode(text)
}

function writeString(view: Uint8Array<ArrayBuffer>, offset: number, text: string, length: number) {
  const bytes = new TextEncoder().encode(text)
  view.set(bytes.subarray(0, length), offset)
}

function header(name: string, size: number): ArrayBuffer {
  const block = new Uint8Array(512)
  writeString(block, 0, name, 100)
  block.set(octal(0o644, 8), 100)   // mode
  block.set(octal(0, 8), 108)       // uid
  block.set(octal(0, 8), 116)       // gid
  block.set(octal(size, 12), 124)   // size
  block.set(octal(Math.floor(Date.now() / 1000), 12), 136) // mtime
  block[156] = '0'.charCodeAt(0)    // regular file
  writeString(block, 257, 'ustar', 5)
  block[263] = '0'.charCodeAt(0)
  block[264] = '0'.charCodeAt(0)
  // 校验和：先以空格填充 checksum 字段
  for (let i = 148; i < 156; i++) block[i] = 32
  let checksum = 0
  for (const byte of block) checksum += byte
  const sum = checksum.toString(8).padStart(6, '0') + '\0 '
  writeString(block, 148, sum, 8)
  return block.buffer as ArrayBuffer
}

export function buildTar(files: readonly Tar[]): Blob {
  const chunks: BlobPart[] = []
  for (const file of files) {
    chunks.push(header(file.name, file.data.length))
    chunks.push(file.data.buffer as ArrayBuffer)
    const padding = (512 - (file.data.length % 512)) % 512
    if (padding) chunks.push(new ArrayBuffer(padding))
  }
  const tail = new Uint8Array(1024)
  chunks.push(tail.buffer as ArrayBuffer) // 两个全零结束块
  return new Blob(chunks, { type: 'application/x-tar' })
}

export function jsonFile(name: string, value: unknown): Tar {
  return { name, data: new TextEncoder().encode(JSON.stringify(value, null, 2)), type: 'json' }
}
