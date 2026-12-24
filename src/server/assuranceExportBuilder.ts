import crypto from 'crypto';
import zlib from 'zlib';

/**
 * Pure Node.js zero-dependency export builders for Phase 9 Evidence Packs:
 * - RFC 4180 CSV with spreadsheet formula-injection neutralization
 * - Deterministic PDF 1.4 report (no HTML rendering, no script execution, no headless browser)
 * - Standards-compliant PKZIP archive (DEFLATE via node:zlib + CRC-32) containing manifest,
 *   reports, and unmodified original evidence artifacts
 */

export function sha256HexBuffer(buf: Buffer | string): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) by prefixing leading
 * formula triggers (=, +, -, @, tab, CR) with a single quote inside CSV cells.
 */
export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(raw);
  const guarded = needsFormulaGuard ? `'${raw}` : raw;
  const escaped = guarded.replace(/"/g, '""');
  return /[",\r\n]/.test(escaped) ? `"${escaped}"` : escaped;
}

export function buildCsvDocument(headers: readonly string[], rows: readonly (readonly unknown[])[]): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(',');
  const bodyLines = rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(','));
  return [headerLine, ...bodyLines].join('\r\n') + '\r\n';
}

function escapePdfText(raw: string): string {
  // Restrict to safe printable ASCII for base PDF Type1 Helvetica/Courier streams
  const ascii = raw.replace(/[^\x20-\x7E]/g, '?');
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapLine(text: string, maxChars: number): string[] {
  const clean = text.replace(/\r?\n/g, ' ').trim();
  if (!clean) return [''];
  if (clean.length <= maxChars) return [clean];
  const out: string[] = [];
  let remaining = clean;
  while (remaining.length > maxChars) {
    let splitIdx = remaining.lastIndexOf(' ', maxChars);
    if (splitIdx < Math.floor(maxChars * 0.45)) splitIdx = maxChars;
    out.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }
  if (remaining) out.push(remaining);
  return out;
}

export interface PdfReportSection {
  heading: string;
  lines: string[];
}

export interface PdfReportInput {
  title: string;
  subtitle: string;
  disclaimer: string;
  metaLines: string[];
  sections: PdfReportSection[];
}

/**
 * Generates a valid multi-page PDF 1.4 binary buffer using standard Type1 Helvetica
 * and Courier fonts without external rendering dependencies or HTML sinks.
 */
export function buildPdfReport(input: PdfReportInput): Buffer {
  const PAGE_WIDTH = 612; // US Letter pt
  const PAGE_HEIGHT = 792;
  const MARGIN_X = 42;
  const MARGIN_TOP = 748;
  const MARGIN_BOTTOM = 48;
  const LINE_HEIGHT = 13;

  const pages: string[][] = [];
  let currentCmds: string[] = [];
  let y = MARGIN_TOP;

  const startNewPage = () => {
    if (currentCmds.length > 0) {
      pages.push(currentCmds);
    }
    currentCmds = [];
    y = MARGIN_TOP;
  };

  const ensureSpace = (needed: number) => {
    if (y - needed < MARGIN_BOTTOM) {
      startNewPage();
    }
  };

  const drawText = (text: string, font: 'F1' | 'F2', size: number, xOffset = 0) => {
    ensureSpace(LINE_HEIGHT);
    currentCmds.push(
      `BT /${font} ${size} Tf ${MARGIN_X + xOffset} ${y.toFixed(1)} Td (${escapePdfText(text)}) Tj ET`,
    );
    y -= size <= 9 ? 11.5 : size >= 14 ? 19 : LINE_HEIGHT;
  };

  const drawRule = () => {
    ensureSpace(10);
    currentCmds.push(`0.75 w 0.78 0.82 0.87 RG ${MARGIN_X} ${y.toFixed(1)} m ${PAGE_WIDTH - MARGIN_X} ${y.toFixed(1)} l S 0 0 0 RG`);
    y -= 10;
  };

  // Header block
  drawText(input.title, 'F1', 15);
  drawText(input.subtitle, 'F1', 9.5);
  drawRule();

  // Disclaimer banner
  for (const w of wrapLine(`NOTICE: ${input.disclaimer}`, 92)) {
    drawText(w, 'F2', 8);
  }
  y -= 4;

  // Metadata lines
  for (const meta of input.metaLines) {
    for (const w of wrapLine(meta, 94)) {
      drawText(w, 'F2', 8);
    }
  }
  drawRule();

  // Sections
  for (const section of input.sections) {
    ensureSpace(34);
    y -= 4;
    drawText(section.heading, 'F1', 11.5);
    y -= 2;
    for (const rawLine of section.lines) {
      for (const wrapped of wrapLine(rawLine, 92)) {
        drawText(wrapped, 'F2', 8);
      }
    }
    y -= 4;
  }

  if (currentCmds.length > 0) {
    pages.push(currentCmds);
  }

  // Footer page numbering on each page
  pages.forEach((cmds, idx) => {
    const footer = `GovShield AI Assurance Evidence Pack  |  Page ${idx + 1} of ${pages.length}`;
    cmds.push(`BT /F1 8 Tf ${MARGIN_X} 26 Td (${escapePdfText(footer)}) Tj ET`);
  });

  // PDF Object Table:
  // 1: Catalog
  // 2: Pages
  // 3: Font F1 (Helvetica)
  // 4: Font F2 (Courier)
  // For each page i: content stream object + page object
  const objects: string[] = [];
  const addObj = (body: string): number => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj(''); // placeholder 1
  const pagesId = addObj(''); // placeholder 2
  const fontF1Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontF2Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');

  const pageIds: number[] = [];
  for (const cmds of pages) {
    const streamData = cmds.join('\n') + '\n';
    const contentId = addObj(
      `<< /Length ${Buffer.byteLength(streamData, 'utf8')} >>\nstream\n${streamData}endstream`,
    );
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 ${fontF1Id} 0 R /F2 ${fontF2Id} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  const chunks: Buffer[] = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'binary')];
  const offsets: number[] = [0];
  let byteOffset = chunks[0].byteLength;

  objects.forEach((body, idx) => {
    offsets.push(byteOffset);
    const entry = Buffer.from(`${idx + 1} 0 obj\n${body}\nendobj\n`, 'binary');
    chunks.push(entry);
    byteOffset += entry.byteLength;
  });

  const xrefOffset = byteOffset;
  const xrefLines = [`xref`, `0 ${objects.length + 1}`, `0000000000 65535 f `];
  for (let i = 1; i <= objects.length; i++) {
    xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n `);
  }
  const trailer =
    `${xrefLines.join('\n')}\n` +
    `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\n` +
    `startxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(Buffer.from(trailer, 'binary'));

  return Buffer.concat(chunks);
}

// Precomputed CRC-32 lookup table (IEEE 802.3 polynomial)
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function crc32Uint32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipEntryInput {
  name: string;
  content: Buffer | string;
}

/**
 * Sanitizes archive entry names to prevent Zip Slip path traversal.
 */
function sanitizeZipEntryName(raw: string): string {
  const normalized = raw.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+/g, '/');
  if (!normalized || normalized.includes('..') || /^[a-zA-Z]:/.test(normalized)) {
    throw new Error(`Unsafe ZIP entry name rejected: '${raw}'`);
  }
  return normalized.slice(0, 220);
}

/**
 * Builds a valid PKZIP archive buffer with DEFLATE compression via node:zlib.
 */
export function buildZipArchive(entries: readonly ZipEntryInput[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  // Fixed DOS timestamp for reproducible archive builds (2026-12-24 00:00:00)
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (12 << 5) | 24;

  for (const entry of entries) {
    const safeName = sanitizeZipEntryName(entry.name);
    const nameBuf = Buffer.from(safeName, 'utf8');
    const rawBuf = Buffer.isBuffer(entry.content) ? entry.content : Buffer.from(entry.content, 'utf8');
    const crc = crc32Uint32(rawBuf);
    const compressed = zlib.deflateRawSync(rawBuf, { level: 6 });

    // Local File Header (30 bytes + name)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // compression method: DEFLATE
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra len

    localParts.push(localHeader, nameBuf, compressed);

    // Central Directory Header (46 bytes + name)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10); // DEFLATE
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(rawBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra len
    centralHeader.writeUInt16LE(0, 32); // comment len
    centralHeader.writeUInt16LE(0, 34); // disk number
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset, 42); // relative offset of local header

    centralParts.push(centralHeader, nameBuf);

    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // End of central directory signature
  eocd.writeUInt16LE(0, 4); // disk number
  eocd.writeUInt16LE(0, 6); // start disk
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20); // comment len

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}
