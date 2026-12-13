import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode'
import { Camera, Scan, Package, AlertCircle, CheckCircle, Loader2, X } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { productService } from '../services/productService'
import { itemService } from '../services/itemService'
import { useAuth } from '../context/AuthContext'
import { ProductLookupResponse, Item } from '../types'

type ScanState = 'idle' | 'scanning' | 'loading' | 'found' | 'not_found' | 'error'

const today = () => new Date().toISOString().split('T')[0]

function Barcode() {
  const { user } = useAuth()
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const [scanState, setScanState] = useState<ScanState>('idle')
  const [detectedBarcode, setDetectedBarcode] = useState('')
  const [product, setProduct] = useState<ProductLookupResponse | null>(null)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [addingToPantry, setAddingToPantry] = useState(false)

  // Editable pantry fields (not from barcode)
  const [pantryFields, setPantryFields] = useState({
    quantity: 1,
    unit: '',
    purchaseDate: today(),
    expiryDate: '',
    price: '',
    location: '',
  })

  // Editable product fields (pre-filled from lookup, user can correct)
  const [editFields, setEditFields] = useState({
    productName: '',
    brand: '',
    category: '',
  })

  const isProcessingRef = useRef(false)
  const lastDetectedBarcodeRef = useRef('')
  const lastDetectionTimeRef = useRef(0)
  const DUPLICATE_COOLDOWN_MS = 3000 // 3 seconds cooldown for same barcode

  const startScanner = async () => {
    setErrorMsg('')
    setSuccessMsg('')
    setProduct(null)
    setDetectedBarcode('')
    isProcessingRef.current = false
    lastDetectedBarcodeRef.current = ''
    lastDetectionTimeRef.current = 0
    // Set state first so the #qr-reader div becomes visible before we attach
    setScanState('scanning')

    // Defer scanner init one tick so React has rendered the visible div
    setTimeout(async () => {
      try {
        const scanner = new Html5Qrcode('qr-reader', {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.ITF,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
          verbose: false,
        })
        scannerRef.current = scanner

        // Calculate responsive qrbox dimensions
        const viewportWidth = window.innerWidth
        const qrboxWidth = Math.min(400, Math.max(280, viewportWidth * 0.8))
        const qrboxHeight = Math.floor(qrboxWidth * 0.4) // 2.5:1 aspect ratio suitable for barcodes

        await scanner.start(
          {
            facingMode: 'environment',
            // Request reasonable resolution for better detection
            width: { ideal: 1280 },
            height: { ideal: 720 }
          },
          {
            fps: 10, // Slightly lower FPS for more stable detection
            qrbox: { width: qrboxWidth, height: qrboxHeight },
          },
          (decodedText) => {
            const now = Date.now()
            const timeSinceLastDetection = now - lastDetectionTimeRef.current
            const isDuplicate = decodedText === lastDetectedBarcodeRef.current && timeSinceLastDetection < DUPLICATE_COOLDOWN_MS

            if (!isProcessingRef.current && !isDuplicate) {
              isProcessingRef.current = true
              lastDetectedBarcodeRef.current = decodedText
              lastDetectionTimeRef.current = now
              handleBarcodeDetected(decodedText)
            }
          },
          () => { /* ignore per-frame scan errors */ }
        )
      } catch (err) {
        console.error('Scanner start error:', err)
        setScanState('error')
        if (err instanceof Error) {
          if (err.message.includes('Permission denied')) {
            setErrorMsg('Camera permission was denied. Please allow camera access or enter the barcode manually.')
          } else if (err.message.includes('not found') || err.message.includes('NotFoundError')) {
            setErrorMsg('No camera was detected. Please enter the barcode manually.')
          } else {
            setErrorMsg('Camera access denied or not available. Enter a barcode manually below.')
          }
        } else {
          setErrorMsg('Camera access denied or not available. Enter a barcode manually below.')
        }
      }
    }, 100)
  }

  const stopScanner = async () => {
    if (scannerRef.current) {
      try { await scannerRef.current.stop() } catch { /* ignore */ }
      scannerRef.current = null
    }
  }

  const handleBarcodeDetected = async (barcode: string) => {
    await stopScanner()
    setDetectedBarcode(barcode)
    setScanState('loading')

    try {
      const result = await productService.lookupBarcode(barcode)
      setProduct(result)
      if (result.productName) {
        setScanState('found')
        setSuccessMsg('Barcode detected successfully.')
        setEditFields({
          productName: result.productName ?? '',
          brand: result.brand ?? '',
          category: result.category ?? '',
        })
      } else {
        setScanState('not_found')
        setSuccessMsg('Barcode detected, but product details were not found.')
        setEditFields({ productName: '', brand: '', category: '' })
      }
    } catch (err: any) {
      const msg = err.response?.data?.message ?? 'Barcode detected, but the product service is temporarily unavailable.'
      setScanState('not_found')
      setSuccessMsg('Barcode detected, but product details were not found.')
      setProduct({ barcode, productName: null, brand: null, category: null, quantity: null, imageUrl: null, foundInCache: false, message: msg })
      setEditFields({ productName: '', brand: '', category: '' })
    }
  }

  const handleManualBarcode = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const input = (e.currentTarget.elements.namedItem('manualBarcode') as HTMLInputElement).value.trim()
    if (!input) {
      setErrorMsg('Please enter a valid barcode.')
      return
    }
    handleBarcodeDetected(input)
  }

  const handleAddToPantry = async () => {
    if (!user?.id) return
    if (!editFields.productName.trim()) { setErrorMsg('Product name is required.'); return }
    if (!pantryFields.expiryDate) { setErrorMsg('Expiry date is required.'); return }

    setAddingToPantry(true)
    setErrorMsg('')
    try {
      const item: Item = {
        name: editFields.productName.trim(),
        brand: editFields.brand || undefined,
        category: editFields.category || undefined,
        barcode: detectedBarcode || undefined,
        quantity: pantryFields.quantity,
        unit: pantryFields.unit || undefined,
        purchaseDate: pantryFields.purchaseDate,
        expiryDate: pantryFields.expiryDate,
        price: pantryFields.price ? parseFloat(pantryFields.price) : undefined,
        location: pantryFields.location || undefined,
        userId: user.id,
      }
      await itemService.createItem(item)
      setSuccessMsg(`"${item.name}" added to your pantry!`)
      setScanState('idle')
      setProduct(null)
      setDetectedBarcode('')
      setPantryFields({ quantity: 1, unit: '', purchaseDate: today(), expiryDate: '', price: '', location: '' })
    } catch {
      setErrorMsg('Failed to add item. Please try again.')
    } finally {
      setAddingToPantry(false)
    }
  }

  const reset = async () => {
    await stopScanner()
    setScanState('idle')
    setProduct(null)
    setDetectedBarcode('')
    setErrorMsg('')
    setSuccessMsg('')
  }

  // Stop scanner on unmount
  useEffect(() => { return () => { stopScanner() } }, [])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-green-900 mb-2">Barcode Scanner</h1>
        <p className="text-green-600">Scan a product barcode to quickly add items to your pantry</p>
      </div>

      {successMsg && (
        <div className="flex items-center gap-2 p-4 bg-green-50 border border-green-300 rounded-lg text-green-800">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span>{successMsg}</span>
          <button onClick={() => setSuccessMsg('')} className="ml-auto"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* ── Scanner card ── */}
      <Card className="border-green-200">
        <CardHeader>
          <CardTitle className="text-green-900">Scan Barcode</CardTitle>
          <CardDescription className="text-green-600">
            Point your camera at a product barcode or enter it manually
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">

          {/* Camera viewport — always rendered so html5-qrcode can attach */}
          <div className="relative">
            <div
              id="qr-reader"
              className={`w-full rounded-lg overflow-hidden border-2 border-dashed border-green-300 bg-green-50 ${scanState === 'scanning' ? 'min-h-[240px]' : 'hidden'}`}
            />
            {scanState === 'scanning' && (
              <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center bg-black/20">
                <div className="text-center text-white bg-black/50 px-4 py-2 rounded-lg mb-2">
                  <p className="text-sm font-medium">Point your camera at the barcode</p>
                </div>
                <div className="text-center text-white bg-black/50 px-4 py-2 rounded-lg">
                  <p className="text-xs">Keep the barcode inside the box and hold the camera steady.</p>
                  <p className="text-xs mt-1">Move closer if the barcode is too small.</p>
                </div>
              </div>
            )}
          </div>

          {scanState === 'idle' && (
            <div className="aspect-video bg-green-50 border-2 border-dashed border-green-300 rounded-lg flex items-center justify-center">
              <div className="text-center">
                <Camera className="w-16 h-16 text-green-400 mx-auto mb-4" />
                <p className="text-green-600">Camera preview will appear here</p>
              </div>
            </div>
          )}

          {scanState === 'loading' && (
            <div className="flex flex-col items-center justify-center py-10 gap-3 text-green-700">
              <Loader2 className="w-10 h-10 animate-spin" />
              <p>Looking up barcode <span className="font-mono font-semibold">{detectedBarcode}</span>…</p>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex gap-3 flex-wrap">
            {scanState === 'idle' && (
              <Button onClick={startScanner} className="flex-1 bg-green-600 hover:bg-green-700">
                <Scan className="w-4 h-4 mr-2" /> Start Scanning
              </Button>
            )}
            {scanState === 'scanning' && (
              <Button onClick={stopScanner} variant="outline" className="flex-1 border-green-300 text-green-700">
                <X className="w-4 h-4 mr-2" /> Stop Camera
              </Button>
            )}
            {(scanState === 'found' || scanState === 'not_found' || scanState === 'error') && (
              <Button onClick={reset} variant="outline" className="border-green-300 text-green-700">
                <Scan className="w-4 h-4 mr-2" /> Scan Again
              </Button>
            )}
          </div>

          {/* Manual barcode entry */}
          {(scanState === 'idle' || scanState === 'error') && (
            <form onSubmit={handleManualBarcode} className="flex gap-2">
              <input
                name="manualBarcode"
                type="text"
                placeholder="Or enter barcode manually…"
                className="flex-1 px-3 py-2 border border-green-300 rounded-md text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
              />
              <Button type="submit" variant="outline" className="border-green-400 text-green-700">
                Look Up
              </Button>
            </form>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-300 rounded-lg text-red-700 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Product details + pantry form ── */}
      {(scanState === 'found' || scanState === 'not_found') && (
        <Card className="border-green-200">
          <CardHeader>
            <CardTitle className="text-green-900 flex items-center gap-2">
              <Package className="w-5 h-5" />
              {scanState === 'found' ? 'Product Found' : 'Product Not Found — Enter Manually'}
            </CardTitle>
            {product?.message && (
              <CardDescription className="text-green-600">{product.message}</CardDescription>
            )}
          </CardHeader>
          <CardContent className="space-y-5">

            {/* Product image */}
            {product?.imageUrl && (
              <img
                src={product.imageUrl}
                alt={product.productName ?? 'Product'}
                className="h-32 object-contain rounded-lg border border-green-100 bg-white p-2"
              />
            )}

            {/* Detected barcode */}
            {detectedBarcode && (
              <p className="text-xs text-green-600 font-mono">Barcode: {detectedBarcode}</p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

              {/* ── Editable product fields ── */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Product Name *</label>
                <input
                  type="text"
                  value={editFields.productName}
                  onChange={e => setEditFields({ ...editFields, productName: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Brand</label>
                <input
                  type="text"
                  value={editFields.brand}
                  onChange={e => setEditFields({ ...editFields, brand: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                <input
                  type="text"
                  value={editFields.category}
                  onChange={e => setEditFields({ ...editFields, category: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                />
              </div>

              {/* ── Pantry-specific fields (user must enter) ── */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Quantity *</label>
                <input
                  type="number"
                  min={1}
                  value={pantryFields.quantity}
                  onChange={e => setPantryFields({ ...pantryFields, quantity: parseInt(e.target.value) || 1 })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Unit</label>
                <select
                  value={pantryFields.unit}
                  onChange={e => setPantryFields({ ...pantryFields, unit: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                >
                  <option value="">Select unit</option>
                  <option value="pieces">Pieces</option>
                  <option value="kg">Kilograms</option>
                  <option value="g">Grams</option>
                  <option value="L">Liters</option>
                  <option value="ml">Milliliters</option>
                  <option value="packs">Packs</option>
                  <option value="boxes">Boxes</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Purchase Date *</label>
                <input
                  type="date"
                  value={pantryFields.purchaseDate}
                  onChange={e => setPantryFields({ ...pantryFields, purchaseDate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Expiry Date * <span className="text-xs text-amber-600 font-normal">(check the product label)</span>
                </label>
                <input
                  type="date"
                  value={pantryFields.expiryDate}
                  onChange={e => setPantryFields({ ...pantryFields, expiryDate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Price</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={pantryFields.price}
                  onChange={e => setPantryFields({ ...pantryFields, price: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Storage Location</label>
                <input
                  type="text"
                  value={pantryFields.location}
                  onChange={e => setPantryFields({ ...pantryFields, location: e.target.value })}
                  placeholder="e.g. Refrigerator, Pantry, Freezer"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                />
              </div>
            </div>

            <Button
              onClick={handleAddToPantry}
              disabled={addingToPantry}
              className="w-full bg-green-600 hover:bg-green-700"
            >
              {addingToPantry
                ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Adding…</>
                : <><CheckCircle className="w-4 h-4 mr-2" /> Add to Pantry</>}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── How it works ── */}
      {scanState === 'idle' && (
        <Card className="border-green-200">
          <CardHeader>
            <CardTitle className="text-green-900">How it works</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              'Click "Start Scanning" to activate your camera',
              'Point at a product barcode — it will be detected automatically',
              'Product details are fetched from Open Food Facts',
              'Enter the quantity, purchase date, and expiry date from the product label',
              'Click "Add to Pantry" to save the item',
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
    </div>
  )
}

export default Barcode
