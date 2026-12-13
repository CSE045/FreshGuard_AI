import { useState, useCallback } from 'react'
import {
  Mic, MicOff, Square, RotateCcw, CheckCircle, AlertCircle,
  Loader2, Plus, Trash2, Edit2, Check, X, AlertTriangle,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useSpeechRecognition } from '../hooks/useSpeechRecognition'
import {
  parseTranscript, findDuplicates, UNIT_OPTIONS,
  type ParsedItem,
} from '../lib/voiceParser'
import { itemService } from '../services/itemService'
import { useAuth } from '../context/AuthContext'

// ── Types ─────────────────────────────────────────────────────────────────────

type PageState = 'idle' | 'recording' | 'review' | 'clarify' | 'adding' | 'done'

interface ReviewItem extends ParsedItem {
  selected: boolean
  editing: boolean
  // pantry-specific (user must fill)
  purchaseDate: string
  expiryDate: string
}

const today = () => new Date().toISOString().split('T')[0]

// ── Component ─────────────────────────────────────────────────────────────────

function Voice() {
  const { user } = useAuth()
  const speech = useSpeechRecognition()

  const [pageState, setPageState] = useState<PageState>('idle')
  const [items, setItems] = useState<ReviewItem[]>([])
  const [clarifyIndex, setClarifyIndex] = useState<number | null>(null)
  const [successMsg, setSuccessMsg] = useState('')
  const [addError, setAddError] = useState('')
  const [mergeWarnings, setMergeWarnings] = useState<string[]>([])
  const [dismissedWarnings, setDismissedWarnings] = useState<Set<string>>(new Set())

  // ── Recording controls ────────────────────────────────────────────────────

  const startRecording = () => {
    setSuccessMsg('')
    setAddError('')
    setPageState('recording')
    speech.start()
  }

  const stopRecording = useCallback(() => {
    speech.stop()
    const transcript = (speech.finalTranscript + ' ' + speech.interimTranscript).trim()
    if (!transcript) {
      speech.reset()
      setPageState('idle')
      return
    }
    buildReviewList(transcript)
  }, [speech])

  const buildReviewList = (transcript: string) => {
    const parsed = parseTranscript(transcript)
    if (parsed.length === 0) {
      speech.reset()
      setPageState('idle')
      return
    }
    const reviewItems: ReviewItem[] = parsed.map(p => ({
      ...p,
      selected: true,
      editing: false,
      purchaseDate: today(),
      expiryDate: '',
    }))
    setItems(reviewItems)

    // Compute duplicate warnings
    const dups = findDuplicates(parsed)
    setMergeWarnings(dups.map(d => `"${d.product}" appears more than once. Would you like to combine the quantities?`))
    setDismissedWarnings(new Set())

    setPageState('review')
  }

  // ── Clarify unclear item ──────────────────────────────────────────────────

  const startClarify = (idx: number) => {
    setClarifyIndex(idx)
    setPageState('clarify')
    speech.reset()
    speech.start()
  }

  const stopClarify = useCallback(() => {
    speech.stop()
    const transcript = (speech.finalTranscript + ' ' + speech.interimTranscript).trim()
    if (!transcript || clarifyIndex === null) {
      speech.reset()
      setPageState('review')
      return
    }
    const parsed = parseTranscript(transcript)
    if (parsed.length > 0 && !parsed[0].unclear) {
      setItems(prev => prev.map((item, i) =>
        i === clarifyIndex
          ? { ...item, product: parsed[0].product, quantity: parsed[0].quantity, unit: parsed[0].unit, unclear: false }
          : item
      ))
    }
    speech.reset()
    setClarifyIndex(null)
    setPageState('review')
  }, [speech, clarifyIndex])

  // ── Review item editing ───────────────────────────────────────────────────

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
      unclear: false,
      rawFragment: '',
      selected: true,
      editing: true,
      purchaseDate: today(),
      expiryDate: '',
    }
    setItems(prev => [...prev, newItem])
  }

  const mergeItem = (product: string) => {
    const key = product.toLowerCase()
    const matching = items.filter(it => it.product.toLowerCase() === key)
    if (matching.length < 2) return
    const totalQty = matching.reduce((sum, it) => sum + it.quantity, 0)
    const [first, ...rest] = matching
    setItems(prev => {
      const withoutRest = prev.filter(it => !rest.find(r => r.id === it.id))
      return withoutRest.map(it => it.id === first.id ? { ...it, quantity: totalQty } : it)
    })
    setMergeWarnings(prev => prev.filter(w => !w.includes(`"${product}"`)))
  }

  // ── Add to pantry ─────────────────────────────────────────────────────────

  const addToPantry = async () => {
    if (!user?.id) return
    const selected = items.filter(it => it.selected && !it.unclear && it.product.trim())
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
          purchaseDate: item.purchaseDate,
          expiryDate: item.expiryDate,
          userId: user.id,
        })
      } catch {
        failed++
      }
    }

    if (failed === 0) {
      setSuccessMsg(`${selected.length} item${selected.length > 1 ? 's' : ''} added to your pantry!`)
    } else {
      setSuccessMsg(`${selected.length - failed} item(s) added. ${failed} failed — please try again.`)
    }
    setPageState('done')
  }

  const resetAll = () => {
    speech.reset()
    setItems([])
    setPageState('idle')
    setAddError('')
    setMergeWarnings([])
    setDismissedWarnings(new Set())
  }

  // ── Render helpers ────────────────────────────────────────────────────────

  const unclearItems = items.filter(it => it.unclear)
  const selectedCount = items.filter(it => it.selected && !it.unclear && it.product.trim()).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-green-900 mb-2">Voice Grocery Entry</h1>
        <p className="text-green-600">Speak your grocery list and we'll add it to your pantry</p>
      </div>

      {/* Success banner */}
      {successMsg && (
        <div className="flex items-center gap-2 p-4 bg-green-50 border border-green-300 rounded-lg text-green-800">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span>{successMsg}</span>
          <button onClick={() => setSuccessMsg('')} className="ml-auto"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Unsupported browser */}
      {!speech.isSupported && (
        <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-300 rounded-lg text-amber-800">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Voice input is not supported in this browser.</p>
            <p className="text-sm mt-1">Please use Chrome or Edge, or use the manual entry option below.</p>
          </div>
        </div>
      )}

      {/* ── IDLE / RECORDING card ── */}
      {(pageState === 'idle' || pageState === 'recording') && (
        <Card className="border-green-200">
          <CardHeader>
            <CardTitle className="text-green-900">Voice Recording</CardTitle>
            <CardDescription>
              {pageState === 'idle'
                ? 'Please speak slowly and clearly. You can say multiple items at once.'
                : 'Listening… speak your grocery items, then click Stop.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Mic visualiser */}
            <div className={`flex items-center justify-center rounded-lg py-10 transition-colors ${
              pageState === 'recording' ? 'bg-red-50 border-2 border-red-200' : 'bg-green-50 border-2 border-dashed border-green-300'
            }`}>
              <div className="text-center space-y-3">
                {pageState === 'recording' ? (
                  <>
                    <div className="relative inline-flex">
                      <Mic className="w-16 h-16 text-red-500" />
                      <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full animate-ping" />
                    </div>
                    <p className="text-red-600 font-medium">Listening…</p>
                    {speech.interimTranscript && (
                      <p className="text-sm text-gray-500 italic max-w-xs">{speech.interimTranscript}</p>
                    )}
                  </>
                ) : (
                  <>
                    <Mic className="w-16 h-16 text-green-400 mx-auto" />
                    <p className="text-green-600">Tap to start recording</p>
                  </>
                )}
              </div>
            </div>

            {/* Interim transcript */}
            {pageState === 'recording' && speech.finalTranscript && (
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                <p className="text-xs text-gray-500 mb-1">Recognized so far:</p>
                <p className="text-sm text-gray-800">{speech.finalTranscript}</p>
              </div>
            )}

            {/* Error from speech hook */}
            {speech.errorMessage && (
              <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{speech.errorMessage}</span>
              </div>
            )}

            {/* Buttons */}
            <div className="flex gap-3">
              {pageState === 'idle' && speech.isSupported && (
                <Button onClick={startRecording} className="flex-1 bg-green-600 hover:bg-green-700">
                  <Mic className="w-4 h-4 mr-2" /> Start Speaking
                </Button>
              )}
              {pageState === 'recording' && (
                <Button onClick={stopRecording} variant="destructive" className="flex-1">
                  <Square className="w-4 h-4 mr-2" /> Stop
                </Button>
              )}
            </div>

            {/* Example hint */}
            {pageState === 'idle' && (
              <p className="text-xs text-green-600 text-center">
                Example: <span className="italic">"Milk 2 litres, rice 5 kg, sugar 1 kg, eggs 12"</span>
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── CLARIFY card ── */}
      {pageState === 'clarify' && clarifyIndex !== null && (
        <Card className="border-amber-200">
          <CardHeader>
            <CardTitle className="text-amber-800">Please Repeat the Unclear Item</CardTitle>
            <CardDescription>
              Say only the item that wasn't understood clearly.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-center rounded-lg py-8 bg-amber-50 border-2 border-amber-200">
              <div className="text-center space-y-2">
                <div className="relative inline-flex">
                  <Mic className="w-12 h-12 text-amber-500" />
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-amber-500 rounded-full animate-ping" />
                </div>
                <p className="text-amber-700 font-medium">Listening for one item…</p>
                {speech.interimTranscript && (
                  <p className="text-sm text-gray-500 italic">{speech.interimTranscript}</p>
                )}
              </div>
            </div>
            <Button onClick={stopClarify} variant="outline" className="w-full border-amber-400 text-amber-700">
              <Square className="w-4 h-4 mr-2" /> Done
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── REVIEW card ── */}
      {(pageState === 'review' || pageState === 'adding') && (
        <>
          {/* Transcript */}
          {speech.finalTranscript && (
            <Card className="border-green-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-green-900 text-base">Recognized Text</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-700 italic">"{speech.finalTranscript}"</p>
                {speech.confidence > 0 && (
                  <p className="text-xs text-gray-400 mt-1">
                    Confidence: {Math.round(speech.confidence * 100)}%
                    {speech.confidence < 0.6 && (
                      <span className="text-amber-600 ml-2">— Some words may be inaccurate. Please review below.</span>
                    )}
                  </p>
                )}
              </CardContent>
            </Card>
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
                      Combine Quantities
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

          {/* Unclear items banner */}
          {unclearItems.length > 0 && (
            <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-300 rounded-lg text-amber-800">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <p className="text-sm">
                {unclearItems.length === 1
                  ? "I couldn't clearly understand one item. Please repeat only that item."
                  : `I couldn't understand ${unclearItems.length} items. Please repeat each one.`}
              </p>
            </div>
          )}

          {/* Items review list */}
          <Card className="border-green-200">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-green-900">Detected Groceries</CardTitle>
                <Button size="sm" variant="outline" className="border-green-300 text-green-700 h-8 text-xs"
                  onClick={addManualItem}>
                  <Plus className="w-3 h-3 mr-1" /> Add Item
                </Button>
              </div>
              <CardDescription>{items.length} item{items.length !== 1 ? 's' : ''} detected</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {items.map((item, idx) => (
                <div key={item.id} className={`rounded-lg border p-3 ${
                  item.unclear ? 'border-amber-300 bg-amber-50' : 'border-green-200 bg-white'
                }`}>
                  {item.editing ? (
                    /* ── Edit mode ── */
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">Product Name *</label>
                          <input
                            type="text"
                            value={item.product === '?' ? '' : item.product}
                            onChange={e => updateField(item.id, 'product', e.target.value)}
                            placeholder="Product name"
                            className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-green-500"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">Quantity</label>
                          <input
                            type="number"
                            min={0.1}
                            step={0.1}
                            value={item.quantity}
                            onChange={e => updateField(item.id, 'quantity', parseFloat(e.target.value) || 1)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-green-500"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">Unit</label>
                          <select
                            value={item.unit}
                            onChange={e => updateField(item.id, 'unit', e.target.value)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-green-500"
                          >
                            {UNIT_OPTIONS.map(u => <option key={u} value={u}>{u}</option>)}
                          </select>
                        </div>
                      </div>
                      {/* Pantry dates */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">Purchase Date *</label>
                          <input type="date" value={item.purchaseDate}
                            onChange={e => updateField(item.id, 'purchaseDate', e.target.value)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-green-500" />
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">
                            Expiry Date * <span className="text-amber-600">(check label)</span>
                          </label>
                          <input type="date" value={item.expiryDate}
                            onChange={e => updateField(item.id, 'expiryDate', e.target.value)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-green-500" />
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
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={() => toggleSelect(item.id)}
                        className="w-4 h-4 accent-green-600 flex-shrink-0"
                        disabled={item.unclear}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          {item.unclear ? (
                            <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                          ) : (
                            <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                          )}
                          <span className={`font-medium text-sm ${item.unclear ? 'text-amber-700' : 'text-gray-800'}`}>
                            {item.unclear ? 'Unclear item' : item.product}
                          </span>
                          <span className="text-sm text-gray-500">
                            {item.quantity} {item.unit}
                          </span>
                          {item.expiryDate && (
                            <span className="text-xs text-gray-400">exp: {item.expiryDate}</span>
                          )}
                          {!item.expiryDate && !item.unclear && (
                            <span className="text-xs text-amber-600">⚠ expiry needed</span>
                          )}
                        </div>
                        {item.unclear && (
                          <p className="text-xs text-amber-600 mt-0.5">
                            Original: "{item.rawFragment}"
                          </p>
                        )}
                      </div>
                      <div className="flex gap-1 flex-shrink-0">
                        {item.unclear && (
                          <Button size="sm" variant="outline"
                            className="h-7 text-xs border-amber-400 text-amber-700"
                            onClick={() => startClarify(idx)}>
                            <Mic className="w-3 h-3 mr-1" /> Repeat
                          </Button>
                        )}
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

      {/* ── DONE state ── */}
      {pageState === 'done' && (
        <Card className="border-green-200">
          <CardContent className="py-10 text-center space-y-4">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto" />
            <p className="text-green-800 font-medium text-lg">{successMsg}</p>
            <div className="flex gap-3 justify-center">
              <Button onClick={resetAll} className="bg-green-600 hover:bg-green-700">
                <Mic className="w-4 h-4 mr-2" /> Add More Items
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── How it works (idle only) ── */}
      {pageState === 'idle' && (
        <Card className="border-green-200">
          <CardHeader>
            <CardTitle className="text-green-900">How it works</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              'Click "Start Speaking" and allow microphone access',
              'Say your grocery items naturally — e.g. "Milk 2 litres, rice 5 kg, eggs 12"',
              'Click Stop when done speaking',
              'Review the detected items, edit if needed, and enter expiry dates',
              'Click "Add Selected to Pantry" to save',
            ].map((step, i) => (
              <div key={i} className="flex items-start space-x-3">
                <div className="w-6 h-6 bg-green-200 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-green-800 text-xs font-bold">{i + 1}</span>
                </div>
                <p className="text-sm text-green-700">{step}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* ── Manual entry fallback ── */}
      {(pageState === 'idle' || !speech.isSupported) && (
        <Card className="border-green-200">
          <CardHeader>
            <CardTitle className="text-green-900 text-base flex items-center gap-2">
              <MicOff className="w-4 h-4" /> Manual Entry Fallback
            </CardTitle>
            <CardDescription>
              Prefer typing? Use the Add Grocery page for full manual entry.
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

export default Voice
