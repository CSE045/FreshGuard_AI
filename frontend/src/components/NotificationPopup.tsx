import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { AlertTriangle, Bell, CalendarX, Clock, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/context/AuthContext"
import { notificationService } from "@/services/notificationService"
import { Notification } from "@/types"

const POLL_INTERVAL_MS = 45000
const SOUND_SETTING_KEY = "freshguard-notification-sound"

type NotificationTone = {
  label: string
  icon: typeof AlertTriangle
  iconClassName: string
  panelClassName: string
}

const notificationTones: Record<Notification["notificationType"], NotificationTone> = {
  EXPIRED: {
    label: "Food Expired",
    icon: AlertTriangle,
    iconClassName: "text-red-600",
    panelClassName: "border-red-300 bg-red-50",
  },
  EXPIRING_TODAY: {
    label: "Expires Today",
    icon: CalendarX,
    iconClassName: "text-orange-600",
    panelClassName: "border-orange-300 bg-orange-50",
  },
  EXPIRING_SOON: {
    label: "Expiring Soon",
    icon: Clock,
    iconClassName: "text-yellow-700",
    panelClassName: "border-yellow-300 bg-yellow-50",
  },
}

function playNotificationSound() {
  try {
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return

    const context = new AudioContextClass()
    if (context.state === "suspended") {
      void context.resume().catch(() => undefined)
    }

    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = "sine"
    oscillator.frequency.setValueAtTime(880, context.currentTime)
    gain.gain.setValueAtTime(0.08, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.18)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start()
    oscillator.stop(context.currentTime + 0.18)
    oscillator.addEventListener("ended", () => {
      void context.close().catch(() => undefined)
    })
  } catch {
    // The popup remains available when sound is unsupported or blocked.
  }
}

function NotificationPopup() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [pending, setPending] = useState<Notification[]>([])
  const [activeNotification, setActiveNotification] = useState<Notification | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem(SOUND_SETTING_KEY) !== "off")
  const seenNotificationIds = useRef<Set<number>>(new Set())
  const userHasInteracted = useRef(false)

  const enqueueUnreadNotifications = async () => {
    if (!user?.id) return

    try {
      const unreadNotifications = await notificationService.getUnreadNotifications()
      const newNotifications = unreadNotifications.filter(notification => {
        const isExpiryNotification = notification.notificationType in notificationTones
        const isNew = !seenNotificationIds.current.has(notification.id)
        if (isNew) seenNotificationIds.current.add(notification.id)
        return isExpiryNotification && isNew
      })

      if (newNotifications.length > 0) {
        setPending(current => [...current, ...newNotifications])
      }
      window.dispatchEvent(new Event("freshguard:notifications-updated"))
    } catch {
      // Notification polling is non-blocking for the rest of the application.
    }
  }

  useEffect(() => {
    if (!user?.id) {
      setPending([])
      setActiveNotification(null)
      seenNotificationIds.current.clear()
      return
    }

    void enqueueUnreadNotifications()
    const intervalId = window.setInterval(() => {
      void enqueueUnreadNotifications()
    }, POLL_INTERVAL_MS)
    const refreshNotifications = () => void enqueueUnreadNotifications()
    window.addEventListener("freshguard:notifications-refresh", refreshNotifications)

    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener("freshguard:notifications-refresh", refreshNotifications)
    }
  }, [user?.id])

  useEffect(() => {
    if (!activeNotification && pending.length > 0) {
      setActiveNotification(pending[0])
      setPending(current => current.slice(1))
    }
  }, [activeNotification, pending])

  useEffect(() => {
    const markInteraction = () => {
      userHasInteracted.current = true
    }
    window.addEventListener("pointerdown", markInteraction)
    window.addEventListener("keydown", markInteraction)
    return () => {
      window.removeEventListener("pointerdown", markInteraction)
      window.removeEventListener("keydown", markInteraction)
    }
  }, [])

  useEffect(() => {
    if (activeNotification && soundEnabled && userHasInteracted.current) {
      playNotificationSound()
    }
  }, [activeNotification, soundEnabled])

  const dismiss = () => setActiveNotification(null)

  const viewNotifications = () => {
    setActiveNotification(null)
    navigate("/notifications")
  }

  const updateSoundSetting = (enabled: boolean) => {
    setSoundEnabled(enabled)
    localStorage.setItem(SOUND_SETTING_KEY, enabled ? "on" : "off")
  }

  if (!activeNotification) return null

  const tone = notificationTones[activeNotification.notificationType]
  const Icon = tone.icon

  return (
    <div
      className={`fixed top-20 right-4 z-40 w-[calc(100%-2rem)] max-w-sm rounded-lg border p-4 shadow-lg ${tone.panelClassName}`}
      role="alertdialog"
      aria-modal="false"
      aria-labelledby="notification-popup-title"
      aria-describedby="notification-popup-message"
    >
      <div className="flex items-start gap-3">
        <Icon className={`mt-0.5 h-5 w-5 flex-shrink-0 ${tone.iconClassName}`} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p id="notification-popup-title" className="font-semibold text-green-950">
            {tone.label}
          </p>
          <p id="notification-popup-message" className="mt-1 text-sm text-green-800">
            {activeNotification.message}
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="rounded p-1 text-green-700 hover:bg-white/70 focus:outline-none focus:ring-2 focus:ring-green-600"
          aria-label="Dismiss notification"
          title="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" onClick={viewNotifications}>
          <Bell className="mr-2 h-4 w-4" />
          View Notifications
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={dismiss}>
          Dismiss
        </Button>
      </div>

      <label className="mt-3 flex items-center gap-2 text-xs text-green-800">
        <input
          type="checkbox"
          checked={soundEnabled}
          onChange={(event) => updateSoundSetting(event.target.checked)}
          className="rounded border-green-300 text-green-600 focus:ring-green-500"
        />
        Notification Sound: {soundEnabled ? "ON" : "OFF"}
      </label>
    </div>
  )
}

export default NotificationPopup
