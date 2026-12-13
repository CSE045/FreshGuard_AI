// ─── Receipt Text Parser ──────────────────────────────────────────────────────
// Converts raw OCR text into structured receipt items.
// No external dependencies — pure TypeScript.

export interface ReceiptItem {
  id: string
  product: string
  quantity: number
  unit: string
  price: number | null
  unclear: boolean       // true when product name looks suspicious (OCR noise)
  rawLine: string
}

export interface ReceiptMeta {
  storeName: string | null
  purchaseDate: string | null   // ISO yyyy-MM-dd or null
}

export interface ParsedReceipt {
  items: ReceiptItem[]
  meta: ReceiptMeta
}

// ── Lines to skip (receipt summary / payment / header lines) ─────────────────
const SKIP_PATTERNS = [
  /^(sub\s*total|subtotal)/i,
  /^total/i,
  /^(tax|gst|vat|cgst|sgst|igst)/i,
  /^(discount|offer|savings)/i,
  /^(cash|card|upi|net\s*banking|payment|paid|change|balance|due)/i,
  /^(thank\s*you|thanks|visit\s*again|have\s*a\s*nice)/i,
  /^(bill\s*no|invoice|receipt\s*no|order\s*no|txn|transaction)/i,
  /^(cashier|operator|counter|terminal)/i,
  /^(phone|tel|fax|email|www|http|@)/i,
  /^[\-=*#_]{3,}$/,                    // separator lines
  /^\s*$/,                              // blank lines
  // Store / venue header words — no price, no item
  /^(supermarket|hypermarket|mart|store|shop|market|grocery|fresh|foods?|retail|outlet|bazaar|bazar|emporium|departmental)$/i,
]

// ── Unit aliases (same as voice parser for consistency) ───────────────────────
const UNIT_MAP: Record<string, string> = {
  kg: 'kg', kgs: 'kg', kilogram: 'kg', kilograms: 'kg', kilo: 'kg',
  g: 'g', gm: 'g', gms: 'g', gram: 'g', grams: 'g',
  l: 'L', lt: 'L', ltr: 'L', litre: 'L', litres: 'L', liter: 'L', liters: 'L',
  ml: 'ml', millilitre: 'ml', millilitres: 'ml',
  pcs: 'piece', pc: 'piece', nos: 'piece', no: 'piece',
  pkt: 'packet', packet: 'packet', packets: 'packet', pack: 'packet',
  box: 'box', boxes: 'box',
  btl: 'bottle', bottle: 'bottle', bottles: 'bottle',
  can: 'can', cans: 'can', tin: 'can', tins: 'can',
  bag: 'bag', bags: 'bag',
  doz: 'dozen', dozen: 'dozen',
  roll: 'roll', rolls: 'roll',
}

// ── Date patterns ─────────────────────────────────────────────────────────────
const DATE_PATTERNS = [
  // dd/mm/yyyy or dd-mm-yyyy or dd.mm.yyyy
  /\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})\b/,
  // yyyy-mm-dd
  /\b(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})\b/,
  // dd Mon yyyy  e.g. 12 Sep 2026
  /\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{4})\b/i,
]

const MONTH_MAP: Record<string, string> = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function uid(): string {
  return Math.random().toString(36).slice(2, 9)
}

function parseDate(text: string): string | null {
  for (const pat of DATE_PATTERNS) {
    const m = text.match(pat)
    if (!m) continue
    try {
      // Named-month pattern
      if (isNaN(Number(m[2]))) {
        const month = MONTH_MAP[m[2].toLowerCase().slice(0, 3)]
        if (!month) continue
        const day = m[1].padStart(2, '0')
        return `${m[3]}-${month}-${day}`
      }
      const a = parseInt(m[1]), b = parseInt(m[2]), c = parseInt(m[3])
      // yyyy-mm-dd
      if (a > 31) return `${a}-${String(b).padStart(2, '0')}-${String(c).padStart(2, '0')}`
      // dd/mm/yyyy
      return `${c}-${String(b).padStart(2, '0')}-${String(a).padStart(2, '0')}`
    } catch { continue }
  }
  return null
}

function parsePrice(token: string): number | null {
  // Strip currency symbols and commas
  const cleaned = token.replace(/[₹$€£¥,]/g, '').trim()
  const n = parseFloat(cleaned)
  return isNaN(n) ? null : n
}

function extractUnit(token: string): { unit: string; rest: string } | null {
  // e.g. "5KG" → unit=kg, rest="5"  |  "2L" → unit=L, rest="2"
  const m = token.match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)$/)
  if (m) {
    const u = UNIT_MAP[m[2].toLowerCase()]
    if (u) return { unit: u, rest: m[1] }
  }
  // standalone unit token
  const u = UNIT_MAP[token.toLowerCase()]
  if (u) return { unit: u, rest: '' }
  return null
}

// Heuristic: does this look like OCR noise rather than a product name?
function looksUnclear(name: string): boolean {
  if (name.length < 2) return true
  // More than 30% non-alpha characters (excluding spaces)
  const nonAlpha = (name.match(/[^a-zA-Z0-9\s\-'&.]/g) || []).length
  return nonAlpha / name.length > 0.3
}

// Capitalise first letter of each word
function titleCase(s: string): string {
  return s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
}

// ── Store name detection ──────────────────────────────────────────────────────
// Look at the first 5 non-empty lines for something that looks like a store name:
// all-caps, no price, reasonably short
function detectStoreName(lines: string[]): string | null {
  const candidates = lines.slice(0, 8).filter(l => l.trim().length > 2)
  for (const line of candidates) {
    const t = line.trim()
    // Skip lines with prices or dates
    if (/\d{2}[\/\-\.]\d{2}/.test(t)) continue
    if (/\d+\.\d{2}/.test(t)) continue
    // Prefer all-caps short lines (typical store header)
    if (/^[A-Z][A-Z\s&'.\-]{2,40}$/.test(t)) return titleCase(t)
  }
  return null
}

// ── Line parser ───────────────────────────────────────────────────────────────

function parseLine(line: string): ReceiptItem | null {
  const raw = line.trim()
  if (!raw) return null

  // Skip summary/metadata lines
  if (SKIP_PATTERNS.some(p => p.test(raw))) return null

  // Tokenise
  const tokens = raw.split(/\s+/)
  if (tokens.length === 0) return null

  let price: number | null = null
  let quantity = 1
  let unit = 'piece'
  const productTokens: string[] = []

  // Scan tokens right-to-left: last numeric-looking token is likely the price
  let priceFound = false
  const reversed = [...tokens].reverse()
  const remaining: string[] = []

  for (const tok of reversed) {
    if (!priceFound) {
      const p = parsePrice(tok)
      if (p !== null && p > 0) {
        price = p
        priceFound = true
        continue
      }
    }
    remaining.unshift(tok)
  }

  // Now scan remaining tokens left-to-right for qty/unit/product
  for (const tok of remaining) {
    // Pure number at start → quantity
    const num = parseFloat(tok)
    if (!isNaN(num) && productTokens.length === 0) {
      quantity = num
      continue
    }

    // Token like "5KG", "2L", "500G"
    const unitMatch = extractUnit(tok)
    if (unitMatch) {
      if (unitMatch.rest) {
        const q = parseFloat(unitMatch.rest)
        if (!isNaN(q)) quantity = q
      }
      unit = unitMatch.unit
      continue
    }

    // Standalone unit token
    const u = UNIT_MAP[tok.toLowerCase()]
    if (u) { unit = u; continue }

    productTokens.push(tok)
  }

  if (productTokens.length === 0) return null

  const rawProduct = productTokens.join(' ')
  const product = titleCase(rawProduct)

  // Skip lines that are clearly not products (only digits/symbols)
  if (/^[\d\s\.\,\-\+\*\/\(\)]+$/.test(rawProduct)) return null

  // Require a price — header/store-name lines never have one
  if (price === null) return null

  return {
    id: uid(),
    product,
    quantity,
    unit,
    price,
    unclear: looksUnclear(product),
    rawLine: raw,
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

export function parseReceiptText(ocrText: string): ParsedReceipt {
  const lines = ocrText.split('\n')

  const storeName = detectStoreName(lines)
  let purchaseDate: string | null = null

  // Find purchase date anywhere in the receipt
  for (const line of lines) {
    const d = parseDate(line)
    if (d) { purchaseDate = d; break }
  }

  const items: ReceiptItem[] = []
  for (const line of lines) {
    const item = parseLine(line)
    if (item) items.push(item)
  }

  return { items, meta: { storeName, purchaseDate } }
}

export interface DuplicateGroup {
  product: string
  indices: number[]
}

export function findReceiptDuplicates(items: ReceiptItem[]): DuplicateGroup[] {
  const groups: Record<string, number[]> = {}
  items.forEach((item, idx) => {
    const key = item.product.toLowerCase().trim()
    if (!groups[key]) groups[key] = []
    groups[key].push(idx)
  })
  return Object.entries(groups)
    .filter(([, idxs]) => idxs.length > 1)
    .map(([product, indices]) => ({ product, indices }))
}

export const UNIT_OPTIONS = [
  'piece', 'kg', 'g', 'L', 'ml',
  'packet', 'box', 'bottle', 'can', 'bag',
  'bunch', 'dozen', 'loaf', 'jar', 'sachet', 'roll', 'tray',
]
