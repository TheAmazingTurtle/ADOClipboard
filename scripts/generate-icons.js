import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const SIZES = [16, 32, 48, 128];

function makeCrcTable() {
  const table = [];
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
}

const CRC_TABLE = makeCrcTable();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) {
    c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type);
  const output = Buffer.alloc(12 + data.length);
  output.writeUInt32BE(data.length, 0);
  typeBuffer.copy(output, 4);
  data.copy(output, 8);
  output.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 8 + data.length);
  return output;
}

function roundedRectDistance(x, y, cx, cy, halfWidth, halfHeight, radius) {
  const px = Math.abs(x - cx) - halfWidth + radius;
  const py = Math.abs(y - cy) - halfHeight + radius;
  return Math.hypot(Math.max(px, 0), Math.max(py, 0)) + Math.min(Math.max(px, py), 0) - radius;
}

function circleDistance(x, y, cx, cy, radius) {
  return Math.hypot(x - cx, y - cy) - radius;
}

function segmentDistance(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lengthSquared = vx * vx + vy * vy;
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / lengthSquared));
  const cx = ax + t * vx;
  const cy = ay + t * vy;
  return Math.hypot(px - cx, py - cy);
}

function blend(base, paint) {
  const alpha = paint[3] / 255;
  const inverse = 1 - alpha;
  return [
    Math.round(paint[0] * alpha + base[0] * inverse),
    Math.round(paint[1] * alpha + base[1] * inverse),
    Math.round(paint[2] * alpha + base[2] * inverse),
    255
  ];
}

function paintLogo(x, y) {
  let color = [11, 18, 32, 255];

  if (roundedRectDistance(x, y, 64, 72, 40, 47, 11) <= 0) {
    color = [239, 246, 255, 255];
  }

  if (roundedRectDistance(x, y, 64, 31, 23, 12, 5) <= 0) {
    color = [148, 163, 184, 255];
  }

  if (roundedRectDistance(x, y, 64, 22, 15, 7, 5) <= 0) {
    color = [203, 213, 225, 255];
  }

  const nodes = [
    [45, 78],
    [62, 48],
    [83, 60],
    [67, 90]
  ];

  const lines = [
    [45, 78, 62, 48],
    [62, 48, 83, 60],
    [83, 60, 67, 90],
    [67, 90, 45, 78]
  ];

  for (const [ax, ay, bx, by] of lines) {
    if (segmentDistance(x, y, ax, ay, bx, by) <= 7) {
      color = [15, 108, 189, 255];
    }
  }

  for (const [cx, cy] of nodes) {
    if (circleDistance(x, y, cx, cy, 8) <= 0) {
      color = [255, 255, 255, 255];
    }
    if (circleDistance(x, y, cx, cy, 5) <= 0) {
      color = blend(color, [56, 189, 248, 255]);
    }
  }

  if (segmentDistance(x, y, 47, 105, 81, 105) <= 3) {
    color = [148, 163, 184, 255];
  }

  return color;
}

function makePng(size) {
  const scale = 128 / size;
  const rows = [];

  for (let y = 0; y < size; y += 1) {
    const row = Buffer.alloc(1 + size * 4);
    row[0] = 0;

    for (let x = 0; x < size; x += 1) {
      const sourceX = (x + 0.5) * scale;
      const sourceY = (y + 0.5) * scale;
      const [r, g, b, a] = paintLogo(sourceX, sourceY);
      const index = 1 + x * 4;
      row[index] = r;
      row[index + 1] = g;
      row[index + 2] = b;
      row[index + 3] = a;
    }

    rows.push(row);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(Buffer.concat(rows))),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

for (const size of SIZES) {
  writeFileSync(new URL(`../icons/icon${size}.png`, import.meta.url), makePng(size));
}
