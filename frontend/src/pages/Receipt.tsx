import { useRef, useState, useCallback } from 'react'
import Tesseract from 'tesseract.js'
import {
  Upload, Camera, FileText, Loader2, CheckCircle, AlertCircle,
  AlertTriangle, Edit2, Trash2, Check, X, Plus, RotateCcw,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  parseReceiptText, findReceiptDuplicates, UNIT_OPTIONS,
  type ReceiptItem,
} from '../lib/receiptParser'
import { itemService } from '../services/itemService'
import { useAuth } from '../context/AuthContext'

// ── Types ─────────────────────────────────────────────────────────────────────

type PageState = 'idle' | 'ocr' | 'review' | 'adding' | 'done'

interface ReviewItem extends ReceiptItem {
  selected: boolean
  editing: boolean
  expiryDate: string
  purchaseDateOverride: string   // per-item override; defaults to receipt-level date
}

const today = () => new Date().toISOString().split('T')[0]

const MAX_FILE_BYTES = 10 * 1024 * 1024   // 10 MB
const ACCEPTED = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']

// ── Component ─────────────────────────────────────────────────────────────────

function Receipt() {
  const { user } = useAuth()

  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  const [pageState, setPageState] = useState<PageState>('idle')
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [ocrProgress, setOcrProgress] = useState(0)
  const [ocrText, setOcrText] = useState('')
  const [storeName, setStoreName] = useState<string | null>(null)
  const [receiptDate, setReceiptDate] = useState<string | null>(null)
  const [items, setItems] = useState<ReviewItem[]>([])
  const [mergeWarnings, setMergeWarnings] = useState<string[]>([])
  const [dismissedWarnings, setDismissedWarnings] = useState<Set<string>>(new Set())
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [addError, setAddError] = useState('')

  // ── Image selection ───────────────────────────────────────────────────────

  const handleFile = useCallback((file: File) => {
    setErrorMsg('')
    setSuccessMsg('')

    if (!ACCEPTED.includes(file.type)) {
      setErrorMsg('Unsupported file format. Please upload a JPG, PNG, or WebP image.')
      return
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg('File is too large. Please use an image under 10 MB.')
      return
    }

    const url = URL.createObjectURL(file)
    setImageUrl(url)
    setPageState('idle')
    setItems([])
    setOcrText('')
  }, [])

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''
  }

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  // ── OCR ───────────────────────────────────────────────────────────────────

  const runOcr = async () => {
    if (!imageUrl) { setErrorMsg('Please select a receipt image first.'); return }
    setPageState('ocr')
    setErrorMsg('')
    setOcrProgress(0)

    try {
      const result = await Tesseract.recognize(imageUrl, 'eng', {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setOcrProgress(Math.round((m.progress ?? 0) * 100))
          }
        },
      })

      const text = result.data.text.trim()
      setOcrText(text)

      if (!text) {
        setErrorMsg("We couldn't read this receipt. Please try a clearer image or enter items manually.")
        setPageState('idle')
        return
      }

      const parsed = parseReceiptText(text)
      setStoreName(parsed.meta.storeName)
      setReceiptDate(parsed.meta.purchaseDate)

      if (parsed.items.length === 0) {
        setErrorMsg("No grocery items could be detected. Please review the raw text below or enter items manually.")
        setPageState('idle')
        return
      }

      const defaultDate = parsed.meta.purchaseDate ?? today()
      const reviewItems: ReviewItem[] = parsed.items.map(item => ({
        ...item,
        selected: true,
        editing: false,
        expiryDate: '',
        purchaseDateOverride: defaultDate,
      }))

      setItems(reviewItems)

      const dups = findReceiptDuplicates(parsed.items)
      setMergeWarnings(dups.map(d => `"${d.product}" appears more than once on this receipt.`))
      setDismissedWarnings(new Set())

      setPageState('review')
    } catch {
      setErrorMsg("OCR failed. Please try a clearer image or enter items manually.")
      setPageState('idle')
    }
  }

  // ── Review actions ────────────────────────────────────────────────────────

  const toggleSelect = (id: string) =>
    setItems(prev => prev.map(it => it.id === id ? { ...it, selected: !it.selected } : it))

  const removeItem = (id: string) =>
    setItems(prev => prev.filter(it => it.id !== id))

  const toggleEdit = (id: string) =>
    setItems(prev => prev.map(it => it.id === id ? { ...it, editing: !it.editing } : it))

  const updateField = (id: string, field: keyof ReviewItem, value: any) =>
    setItems(prev => prev.map(it => it.id === id ? { ...it, [field]: value } : it))

  const addManualItem = () => {
    const newItem: ReviewItem = {
      id: Math.random().toString(36).slice(2, 9),
      product: '',
      quantity: 1,
      unit: 'piece',
      price: null,
      unclear: false,
      rawLine: '',
      selected: true,
      editing: true,
      expiryDate: '',
      purchaseDateOverride: receiptDate ?? today(),
    }
    setItems(prev => [...prev, newItem])
  }

  const mergeItem = (product: string) => {
    const key = product.toLowerCase()
    const matching = items.filter(it => it.product.toLowerCase() === key)
    if (matching.length < 2) return
    const totalQty = matching.reduce((sum, it) => sum + it.quantity, 0)
    const totalPrice = matching.reduce((sum, it) => sum + (it.price ?? 0), 0)
    const [first, ...rest] = matching
    setItems(prev => {
      const withoutRest = prev.filter(it => !rest.find(r => r.id === it.id))
      return withoutRest.map(it =>
        it.id === first.id ? { ...it, quantity: totalQty, price: totalPrice || null } : it
      )
    })
    setMergeWarnings(prev => prev.filter(w => !w.includes(`"${product}"`)))
  }

  // ── Add to pantry ─────────────────────────────────────────────────────────

  const addToPantry = async () => {
    if (!user?.id) return
    const selected = items.filter(it => it.selected && it.product.trim())
    if (selected.length === 0) { setAddError('No valid items selected.'); return }

    const missingExpiry = selected.filter(it => !it.expiryDate)
    if (missingExpiry.length > 0) {
      setAddError(`Please enter an expiry date for: ${missingExpiry.map(i => i.product).join(', ')}`)
      return
    }

    setPageState('adding')
    setAddError('')
    let failed = 0

    for (const item of selected) {
      try {
        await itemService.createItem({
          name: item.product,
          quantity: item.quantity,
          unit: item.unit,
          price: item.price ?? undefined,
          purchaseDate: item.purchaseDateOverride || today(),
          expiryDate: item.expiryDate,
          userId: user.id,
        })
      } catch { failed++ }
    }

    if (failed === 0) {
      setSuccessMsg(`${selected.length} item${selected.length > 1 ? 's' : ''} added to your pantry!`)
    } else {
      setSuccessMsg(`${selected.length - failed} item(s) added. ${failed} failed — please try again.`)
    }
    setPageState('done')
  }

  const resetAll = () => {
    setPageState('idle')
    setImageUrl(null)
    setItems([])
    setOcrText('')
    setStoreName(null)
    setReceiptDate(null)
    setErrorMsg('')
    setSuccessMsg('')
    setAddError('')
    setMergeWarnings([])
    setDismissedWarnings(new Set())
    setOcrProgress(0)
  }

  const selectedCount = items.filter(it => it.selected && it.product.trim()).length
  const unclearCount = items.filter(it => it.unclear).length

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-green-900 mb-2">Receipt Scanner</h1>
        <p className="text-green-600">Upload or capture your grocery receipt to add items automatically</p>
      </div>

      {/* Success banner */}
      {successMsg && (
        <div className="flex items-center gap-2 p-4 bg-green-50 border border-green-300 rounded-lg text-green-800">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span>{successMsg}</span>
          <button onClick={() => setSuccessMsg('')} className="ml-auto"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* ── UPLOAD card (idle / ocr) ── */}
      {(pageState === 'idle' || pageState === 'ocr') && (
        <Card className="border-green-200">
          <CardHeader>
            <CardTitle className="text-green-900">Upload Receipt</CardTitle>
            <CardDescription>JPG, PNG, or WebP — max 10 MB</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">

            {/* Drop zone */}
            <div
              onDrop={onDrop}
              onDragOver={e => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-green-300 rounded-lg p-8 text-center cursor-pointer hover:bg-green-50 transition-colors"
            >
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Receipt preview"
                  className="max-h-64 mx-auto rounded object-contain"
                />
              ) : (
                <>
                  <FileText className="w-14 h-14 text-green-400 mx-auto mb-3" />
                  <p className="text-green-700 font-medium">Drag & drop receipt here</p>
                  <p className="text-sm text-green-500 mt-1">or click to browse</p>
                </>
              )}
            </div>

            {/* Hidden file inputs */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              className="hidden"
              onChange={onFileChange}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={onFileChange}
            />

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1 border-green-400 text-green-700"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="w-4 h-4 mr-2" /> Upload Receipt
              </Button>
              <Button
                variant="outline"
                className="flex-1 border-green-400 text-green-700"
                onClick={() => cameraInputRef.current?.click()}
              >
                <Camera className="w-4 h-4 mr-2" /> Use Camera
              </Button>
            </div>

            {/* Error */}
            {errorMsg && (
              <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* OCR progress */}
            {pageState === 'ocr' && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-green-700">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">Reading receipt… {ocrProgress}%</span>
                </div>
                <div className="w-full bg-green-100 rounded-full h-2">
                  <div
                    className="bg-green-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${ocrProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Scan button */}
            {pageState === 'idle' && (
              <Button
                onClick={runOcr}
                disabled={!imageUrl}
                className="w-full bg-green-600 hover:bg-green-700"
              >
                <FileText className="w-4 h-4 mr-2" />
                {imageUrl ? 'Scan Receipt' : 'Select an image first'}
              </Button>
            )}

            {/* Raw OCR text (debug / fallback) */}
            {ocrText && pageState === 'idle' && (
              <details className="text-xs text-gray-400">
                <summary className="cursor-pointer hover:text-gray-600">Raw OCR text</summary>
                <pre className="mt-2 p-2 bg-gray-50 rounded overflow-auto max-h-40 whitespace-pre-wrap">{ocrText}</pre>
              </details>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── REVIEW / ADDING ── */}
      {(pageState === 'review' || pageState === 'adding') && (
        <>
          {/* Receipt metadata */}
          {(storeName || receiptDate) && (
            <Card className="border-green-200">
              <CardContent className="py-4 flex flex-wrap gap-4 text-sm text-green-800">
                {storeName && <span>🏪 <strong>Store:</strong> {storeName}</span>}
                {receiptDate && <span>📅 <strong>Date:</strong> {receiptDate}</span>}
              </CardContent>
            </Card>
          )}

          {/* Unclear items warning */}
          {unclearCount > 0 && (
            <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-300 rounded-lg text-amber-800">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <p className="text-sm">
                Some receipt text may be unclear. Please review the highlighted items.
              </p>
            </div>
          )}

          {/* Duplicate warnings */}
          {mergeWarnings.filter(w => !dismissedWarnings.has(w)).map(warning => {
            const match = warning.match(/"(.+)"/)
            const product = match ? match[1] : ''
            return (
              <div key={warning} className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-300 rounded-lg text-amber-800">
                <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm">{warning}</p>
                  <div className="flex gap-2 mt-2">
                    <Button size="sm" variant="outline" className="border-amber-400 text-amber-700 h-7 text-xs"
                      onClick={() => mergeItem(product)}>
                      Combine
                    </Button>
                    <Button size="sm" variant="ghost" className="text-amber-600 h-7 text-xs"
                      onClick={() => setDismissedWarnings(prev => new Set([...prev, warning]))}>
                      Keep Separate
                    </Button>
                  </div>
                </div>
              </div>
            )
          })}

          {/* Items list */}
          <Card className="border-green-200">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-green-900">Extracted Items</CardTitle>
                <Button size="sm" variant="outline" className="border-green-300 text-green-700 h-8 text-xs"
                  onClick={addManualItem}>
                  <Plus className="w-3 h-3 mr-1" /> Add Item
                </Button>
              </div>
              <CardDescription>{items.length} item{items.length !== 1 ? 's' : ''} detected</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {items.map(item => (
                <div key={item.id} className={`rounded-lg border p-3 ${
                  item.unclear ? 'border-amber-300 bg-amber-50' : 'border-green-200 bg-white'
                }`}>
                  {item.editing ? (
                    /* ── Edit mode ── */
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">Product Name *</label>
                          <input type="text"
                            value={item.product}
                            onChange={e => updateField(item.id, 'product', e.target.value)}
                            placeholder="Product name"
                            className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-green-500"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">Quantity</label>
                          <input type="number" min={0.1} step={0.1}
                            value={item.quantity}
                            onChange={e => updateField(item.id, 'quantity', parseFloat(e.target.value) || 1)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-green-500"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">Unit</label>
                          <select value={item.unit}
                            onChange={e => updateField(item.id, 'unit', e.target.value)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-green-500">
                            {UNIT_OPTIONS.map(u => <option key={u} value={u}>{u}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">Price</label>
                          <input type="number" min={0} step={0.01}
                            value={item.price ?? ''}
                            onChange={e => updateField(item.id, 'price', parseFloat(e.target.value) || null)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-green-500"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">Purchase Date *</label>
                          <input type="date"
                            value={item.purchaseDateOverride}
                            onChange={e => updateField(item.id, 'purchaseDateOverride', e.target.value)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-green-500"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">
                            Expiry Date * <span className="text-amber-600">(check label)</span>
                          </label>
                          <input type="date"
                            value={item.expiryDate}
                            onChange={e => updateField(item.id, 'expiryDate', e.target.value)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-green-500"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="ghost" className="h-7 text-xs text-gray-500"
                          onClick={() => toggleEdit(item.id)}>
                          <X className="w-3 h-3 mr-1" /> Cancel
                        </Button>
                        <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700"
                          onClick={() => toggleEdit(item.id)}>
                          <Check className="w-3 h-3 mr-1" /> Done
                        </Button>
                      </div>
                    </div>
                  ) : (
                    /* ── Display mode ── */
                    <div className="flex items-start gap-3">
                      <input type="checkbox"
                        checked={item.selected}
                        onChange={() => toggleSelect(item.id)}
                        className="w-4 h-4 accent-green-600 flex-shrink-0 mt-1"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          {item.unclear
                            ? <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                            : <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />}
                          <span className={`font-medium text-sm ${item.unclear ? 'text-amber-700' : 'text-gray-800'}`}>
                            {item.product || <em className="text-gray-400">unnamed</em>}
                          </span>
                          <span className="text-sm text-gray-500">{item.quantity} {item.unit}</span>
                          {item.price !== null && (
                            <span className="text-sm text-gray-500">₹{item.price.toFixed(2)}</span>
                          )}
                        </div>
                        <div className="flex gap-3 mt-0.5 text-xs text-gray-400 flex-wrap">
                          {item.purchaseDateOverride && <span>purchased: {item.purchaseDateOverride}</span>}
                          {item.expiryDate
                            ? <span className="text-green-600">exp: {item.expiryDate}</span>
                            : <span className="text-amber-600">⚠ expiry needed</span>}
                        </div>
                        {item.unclear && (
                          <p className="text-xs text-amber-600 mt-0.5">Original: "{item.rawLine}"</p>
                        )}
                      </div>
                      <div className="flex gap-1 flex-shrink-0">
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-gray-400 hover:text-green-700"
                          onClick={() => toggleEdit(item.id)}>
                          <Edit2 className="w-3 h-3" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-gray-400 hover:text-red-600"
                          onClick={() => removeItem(item.id)}>
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {items.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-4">No items. Add one manually.</p>
              )}
            </CardContent>
          </Card>

          {/* Add error */}
          {addError && (
            <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-300 rounded-lg text-red-700 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{addError}</span>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex gap-3 flex-wrap">
            <Button
              onClick={addToPantry}
              disabled={pageState === 'adding' || selectedCount === 0}
              className="flex-1 bg-green-600 hover:bg-green-700"
            >
              {pageState === 'adding'
                ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Adding…</>
                : <><CheckCircle className="w-4 h-4 mr-2" /> Add {selectedCount > 0 ? selectedCount : ''} Selected to Pantry</>}
            </Button>
            <Button variant="outline" className="border-green-300 text-green-700" onClick={resetAll}>
              <RotateCcw className="w-4 h-4 mr-2" /> Start Over
            </Button>
          </div>
        </>
      )}

      {/* ── DONE ── */}
      {pageState === 'done' && (
        <Card className="border-green-200">
          <CardContent className="py-10 text-center space-y-4">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto" />
            <p className="text-green-800 font-medium text-lg">{successMsg}</p>
            <Button onClick={resetAll} className="bg-green-600 hover:bg-green-700">
              <Upload className="w-4 h-4 mr-2" /> Scan Another Receipt
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── Tips (idle only) ── */}
      {pageState === 'idle' && (
        <Card className="border-green-200">
          <CardHeader>
            <CardTitle className="text-green-900">Tips for best results</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              'Use good lighting — avoid shadows across the receipt',
              'Hold the camera steady and ensure all text is in focus',
              'Flatten the receipt before scanning',
              'Crop out background clutter if possible',
              'Expiry dates are not on receipts — you will enter them during review',
            ].map((tip, i) => (
              <div key={i} className="flex items-start space-x-3">
                <div className="w-6 h-6 bg-green-200 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-green-800 text-xs font-bold">{i + 1}</span>
                </div>
                <p className="text-sm text-green-700">{tip}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* ── Manual entry fallback ── */}
      {pageState === 'idle' && (
        <Card className="border-green-200">
          <CardHeader>
            <CardTitle className="text-green-900 text-base">Manual Entry Fallback</CardTitle>
            <CardDescription>
              Receipt unreadable? Enter items manually instead.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="border-green-400 text-green-700"
              onClick={() => window.location.href = '/add-grocery'}>
              <Plus className="w-4 h-4 mr-2" /> Go to Manual Entry
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default Receipt
