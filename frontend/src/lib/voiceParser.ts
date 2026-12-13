// ─── Voice Grocery Parser ────────────────────────────────────────────────────
// Converts a raw speech transcript into structured grocery items.
// No external dependencies — pure TypeScript.

export interface ParsedItem {
  id: string
  product: string
  quantity: number
  unit: string
  unclear: boolean       // true when product name could not be confidently extracted
  rawFragment: string    // the original text fragment this came from
}

// ── Word-number map ───────────────────────────────────────────────────────────
const WORD_NUMBERS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  thirty: 30, forty: 40, fifty: 50, hundred: 100,
  a: 1, an: 1, half: 0.5,
}

// ── Unit normalisation map ────────────────────────────────────────────────────
const UNIT_MAP: Record<string, string> = {
  // weight
  kg: 'kg', kgs: 'kg', kilogram: 'kg', kilograms: 'kg', kilo: 'kg', kilos: 'kg',
  g: 'g', gram: 'g', grams: 'g', gm: 'g', gms: 'g',
  // volume
  l: 'L', litre: 'L', litres: 'L', liter: 'L', liters: 'L', lt: 'L', lts: 'L',
  ml: 'ml', millilitre: 'ml', millilitres: 'ml', milliliter: 'ml', milliliters: 'ml',
  // count
  piece: 'piece', pieces: 'piece', pc: 'piece', pcs: 'piece',
  number: 'piece', nos: 'piece', no: 'piece',
  // packaging
  packet: 'packet', packets: 'packet', pack: 'packet', packs: 'packet',
  box: 'box', boxes: 'box',
  bottle: 'bottle', bottles: 'bottle',
  can: 'can', cans: 'can', tin: 'can', tins: 'can',
  bag: 'bag', bags: 'bag',
  bunch: 'bunch', bunches: 'bunch',
  dozen: 'dozen', dozens: 'dozen',
  loaf: 'loaf', loaves: 'loaf',
  jar: 'jar', jars: 'jar',
  sachet: 'sachet', sachets: 'sachet',
  roll: 'roll', rolls: 'roll',
  tray: 'tray', trays: 'tray',
}

// Words to strip that are not product names
const FILLER_WORDS = new Set([
  'of', 'and', 'the', 'some', 'few', 'little', 'big', 'large', 'small',
  'fresh', 'organic', 'please', 'add', 'get', 'buy', 'need', 'want',
])

// ── Helpers ───────────────────────────────────────────────────────────────────

function uid(): string {
  return Math.random().toString(36).slice(2, 9)
}

function parseNumber(token: string): number | null {
  const n = parseFloat(token)
  if (!isNaN(n)) return n
  return WORD_NUMBERS[token.toLowerCase()] ?? null
}

function normaliseUnit(token: string): string | null {
  return UNIT_MAP[token.toLowerCase()] ?? null
}

// Split transcript into per-item fragments on commas, "and", semicolons, full stops
function splitIntoFragments(transcript: string): string[] {
  return transcript
    .replace(/[.;]/g, ',')
    .split(/,|\band\b/i)
    .map(s => s.trim())
    .filter(s => s.length > 0)
}

// ── Core parser ───────────────────────────────────────────────────────────────

function parseFragment(fragment: string): ParsedItem {
  const tokens = fragment.trim().toLowerCase().split(/\s+/)
  let quantity: number | null = null
  let unit: string | null = null
  const productTokens: string[] = []

  let i = 0
  while (i < tokens.length) {
    const tok = tokens[i]

    // Try to parse a number (digit or word)
    const num = parseNumber(tok)
    if (num !== null && quantity === null) {
      quantity = num
      i++
      // Check if next token is also a number (e.g. "twenty five")
      if (i < tokens.length) {
        const next = parseNumber(tokens[i])
        if (next !== null && WORD_NUMBERS[tokens[i]] !== undefined) {
          quantity = quantity + next
          i++
        }
      }
      continue
    }

    // Try to parse a unit
    const u = normaliseUnit(tok)
    if (u !== null && unit === null) {
      unit = u
      i++
      continue
    }

    // Skip filler words
    if (FILLER_WORDS.has(tok)) {
      i++
      continue
    }

    productTokens.push(tok)
    i++
  }

  // Capitalise product name
  const rawProduct = productTokens.join(' ').trim()
  const product = rawProduct
    .split(' ')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')

  const unclear = product.length === 0

  return {
    id: uid(),
    product: unclear ? '?' : product,
    quantity: quantity ?? 1,
    unit: unit ?? 'piece',
    unclear,
    rawFragment: fragment,
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

export function parseTranscript(transcript: string): ParsedItem[] {
  if (!transcript.trim()) return []
  const fragments = splitIntoFragments(transcript)
  return fragments.map(parseFragment)
}

export interface DuplicateGroup {
  product: string          // normalised product name
  indices: number[]        // indices in the items array
}

export function findDuplicates(items: ParsedItem[]): DuplicateGroup[] {
  const groups: Record<string, number[]> = {}
  items.forEach((item, idx) => {
    const key = item.product.toLowerCase().trim()
    if (key === '?') return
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
