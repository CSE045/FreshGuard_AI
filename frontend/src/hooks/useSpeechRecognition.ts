import { useCallback, useEffect, useRef, useState } from 'react'

export type RecognitionState =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'done'
  | 'error'
  | 'unsupported'

interface UseSpeechRecognitionReturn {
  state: RecognitionState
  interimTranscript: string
  finalTranscript: string
  confidence: number
  errorMessage: string
  isSupported: boolean
  start: () => void
  stop: () => void
  reset: () => void
}

// Lazily resolved inside the hook — never at module load time
function getSpeechRecognitionAPI(): any {
  if (typeof window === 'undefined') return null
  return (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition ||
    null
}

export function useSpeechRecognition(): UseSpeechRecognitionReturn {
  const isSupported = getSpeechRecognitionAPI() !== null

  const [state, setState] = useState<RecognitionState>(
    isSupported ? 'idle' : 'unsupported'
  )
  const [interimTranscript, setInterimTranscript] = useState('')
  const [finalTranscript, setFinalTranscript] = useState('')
  const [confidence, setConfidence] = useState(0)
  const [errorMessage, setErrorMessage] = useState('')

  const recognitionRef = useRef<any>(null)
  const confidenceSamplesRef = useRef<number[]>([])

  const buildRecognition = useCallback(() => {
    const SpeechRecognitionAPI = getSpeechRecognitionAPI()
    if (!SpeechRecognitionAPI) return null

    const rec = new SpeechRecognitionAPI()
    rec.continuous = true
    rec.interimResults = true
    rec.lang = 'en-US'
    rec.maxAlternatives = 1

    rec.onstart = () => {
      setState('listening')
      setErrorMessage('')
    }

    rec.onresult = (event: any) => {
      let interim = ''
      let final = ''
      const samples: number[] = []

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const text = result[0].transcript
        const conf: number = result[0].confidence ?? 0.8

        if (result.isFinal) {
          final += text
          if (conf > 0) samples.push(conf)
        } else {
          interim += text
        }
      }

      if (interim) setInterimTranscript(interim)
      if (final) {
        setFinalTranscript(prev => (prev ? prev + ' ' + final : final).trim())
        confidenceSamplesRef.current.push(...samples)
        const all = confidenceSamplesRef.current
        if (all.length > 0) {
          setConfidence(all.reduce((a, b) => a + b, 0) / all.length)
        }
        setInterimTranscript('')
      }
    }

    rec.onerror = (event: any) => {
      const code: string = event.error
      if (code === 'aborted') return
      let msg = 'Speech recognition error. Please try again.'
      if (code === 'not-allowed' || code === 'permission-denied') {
        msg = 'Microphone access denied. Please allow microphone access in your browser settings.'
      } else if (code === 'no-speech') {
        msg = 'No speech detected. Please try again.'
      } else if (code === 'audio-capture') {
        msg = 'Microphone not available. Please check your microphone connection.'
      } else if (code === 'network') {
        msg = 'Network error during recognition. Please check your connection.'
      }
      setState('error')
      setErrorMessage(msg)
    }

    rec.onend = () => {
      setState(prev =>
        prev === 'listening' || prev === 'processing' ? 'done' : prev
      )
    }

    return rec
  }, [isSupported])

  const start = useCallback(() => {
    if (!isSupported) return
    setInterimTranscript('')
    setFinalTranscript('')
    setConfidence(0)
    setErrorMessage('')
    confidenceSamplesRef.current = []

    const rec = buildRecognition()
    if (!rec) return
    recognitionRef.current = rec
    setState('processing')
    try {
      rec.start()
    } catch {
      setState('error')
      setErrorMessage('Could not start microphone. Please try again.')
    }
  }, [isSupported, buildRecognition])

  const stop = useCallback(() => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch { /* ignore */ }
    }
  }, [])

  const reset = useCallback(() => {
    stop()
    setInterimTranscript('')
    setFinalTranscript('')
    setConfidence(0)
    setErrorMessage('')
    confidenceSamplesRef.current = []
    setState(isSupported ? 'idle' : 'unsupported')
  }, [stop, isSupported])

  useEffect(() => () => stop(), [stop])

  return {
    state,
    interimTranscript,
    finalTranscript,
    confidence,
    errorMessage,
    isSupported,
    start,
    stop,
    reset,
  }
}
