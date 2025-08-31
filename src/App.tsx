import { useEffect, useMemo, useRef, useState } from 'react'

type Phase = 'focus' | 'short' | 'long'

type Settings = {
  focusMinutes: number
  shortMinutes: number
  longMinutes: number
  longInterval: number
  autoStartBreaks: boolean
  autoStartFocus: boolean
  tickSound: boolean
  volume: number
}

const DEFAULTS: Settings = {
  focusMinutes: 25,
  shortMinutes: 5,
  longMinutes: 15,
  longInterval: 4,
  autoStartBreaks: true,
  autoStartFocus: false,
  tickSound: false,
  volume: 0.5,
}

function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {}
  }, [key, value])
  return [value, setValue] as const
}

function pad(n: number) {
  return n.toString().padStart(2, '0')
}

function useSound() {
  const ctxRef = useRef<AudioContext | null>(null)
  function ensureCtx() {
    if (!ctxRef.current) ctxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)()
    return ctxRef.current!
  }
  const beep = (freq = 880, ms = 180, volume = 0.5) => {
    const ctx = ensureCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.value = volume
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + ms / 1000)
  }
  const chime = (volume = 0.5) => {
    beep(660, 120, volume)
    setTimeout(() => beep(880, 180, volume * 0.9), 130)
  }
  const tick = (volume = 0.2) => {
    beep(440, 30, volume)
  }
  return { chime, tick }
}

export default function App() {
  const [settings, setSettings] = useLocalStorage<Settings>('pomodoro:settings', DEFAULTS)
  const [phase, setPhase] = useLocalStorage<Phase>('pomodoro:phase', 'focus')
  const [isRunning, setIsRunning] = useLocalStorage<boolean>('pomodoro:running', false)
  const [cycle, setCycle] = useLocalStorage<number>('pomodoro:cycle', 0)
  const [remaining, setRemaining] = useState<number>(0)
  const [showSettings, setShowSettings] = useState(false)

  const { chime, tick } = useSound()

  const totalSeconds = useMemo(() => {
    const m = phase === 'focus' ? settings.focusMinutes : phase === 'short' ? settings.shortMinutes : settings.longMinutes
    return Math.max(1, Math.round(m * 60))
  }, [phase, settings])

  useEffect(() => {
    setRemaining(totalSeconds)
  }, [totalSeconds])

  useEffect(() => {
    if (!isRunning) return
    const id = setInterval(() => {
      setRemaining((s) => {
        const next = s - 1
        if (settings.tickSound && next > 0 && next % 1 === 0) tick(settings.volume * 0.25)
        if (next <= 0) {
          clearInterval(id)
          chime(settings.volume)
          advancePhase()
          return 0
        }
        return next
      })
    }, 1000)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, phase, settings.tickSound, settings.volume])

  useEffect(() => {
    const mm = Math.floor(remaining / 60)
    const ss = remaining % 60
    const label = phase === 'focus' ? 'Focus' : phase === 'short' ? 'Break' : 'Long Break'
    document.title = `${pad(mm)}:${pad(ss)} — ${label}`
  }, [remaining, phase])

  function requestNotification() {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission()
    }
  }

  function notify(msg: string) {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(msg)
    }
  }

  function resetTimer(toPhase: Phase) {
    setPhase(toPhase)
    setIsRunning(false)
    setRemaining(0)
  }

  function advancePhase() {
    if (phase === 'focus') {
      const nextCycle = cycle + 1
      const isLong = nextCycle % settings.longInterval === 0
      setCycle(nextCycle)
      setPhase(isLong ? 'long' : 'short')
      setIsRunning(isLong || settings.autoStartBreaks)
      notify(isLong ? 'Long break time ✨' : 'Break time 🌿')
    } else {
      setPhase('focus')
      setIsRunning(settings.autoStartFocus)
      notify('Back to focus 💪')
    }
  }

  const color = phase === 'focus' ? 'focus' : phase === 'short' ? 'short' : 'long'
  const colorClasses = {
    focus: { dot: 'bg-focus-500', cta: 'bg-focus-600 hover:bg-focus-500', tabActive: 'bg-focus-600 text-white' },
    short: { dot: 'bg-short-500', cta: 'bg-short-600 hover:bg-short-500', tabActive: 'bg-short-600 text-white' },
    long: { dot: 'bg-long-500', cta: 'bg-long-600 hover:bg-long-500', tabActive: 'bg-long-600 text-white' },
  } as const

  const minutes = Math.floor(remaining / 60)
  const seconds = remaining % 60
  const progress = Math.max(0, Math.min(1, 1 - remaining / totalSeconds))

  function handleStartPause() {
    if (remaining <= 0) setRemaining(totalSeconds)
    setIsRunning((v) => !v)
    requestNotification()
  }

  function handleSkip() {
    chime(settings.volume)
    advancePhase()
  }

  function handlePhaseSelect(p: Phase) {
    resetTimer(p)
  }

  return (
    <div className="min-h-screen w-full bg-[radial-gradient(1200px_600px_at_50%_-200px,rgba(255,255,255,0.06),transparent)]">
      <div className="mx-auto max-w-3xl px-6 py-10">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`size-3 rounded-full ${colorClasses[color].dot}`} />
            <h1 className="text-lg font-semibold tracking-tight">Tasteful Pomodoro</h1>
          </div>
          <div className="flex items-center gap-2">
            <button className="btn-ghost" onClick={() => setShowSettings(true)}>Settings</button>
            <a
              className="btn-ghost"
              href="https://en.wikipedia.org/wiki/Pomodoro_Technique" target="_blank" rel="noreferrer"
            >What is this?</a>
          </div>
        </header>

        <nav className="mt-8 flex items-center justify-center gap-2">
          {(['focus','short','long'] as Phase[]).map((p) => (
            <button
              key={p}
              onClick={() => handlePhaseSelect(p)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                phase === p ? colorClasses[color].tabActive : 'bg-white/5 text-neutral-300 hover:bg-white/10'
              }`}
            >
              {p === 'focus' ? 'Focus' : p === 'short' ? 'Short Break' : 'Long Break'}
            </button>
          ))}
        </nav>

        <main className="mt-10 flex flex-col items-center">
          <div className="relative">
            <svg viewBox="0 0 120 120" className="size-[320px]">
              <defs>
                <linearGradient id="grad" x1="0" x2="1">
                  <stop offset="0%" stopColor="white" stopOpacity="0.6" />
                  <stop offset="100%" stopColor="white" stopOpacity="0.2" />
                </linearGradient>
              </defs>
              <circle cx="60" cy="60" r="52" stroke="rgba(255,255,255,0.08)" strokeWidth="8" fill="none" />
              <circle
                cx="60" cy="60" r="52"
                stroke={`url(#grad)`}
                strokeLinecap="round"
                strokeWidth="8"
                fill="none"
                strokeDasharray={`${Math.PI * 2 * 52}`}
                strokeDashoffset={`${(1 - progress) * Math.PI * 2 * 52}`}
                style={{ transform: 'rotate(-90deg)', transformOrigin: '60px 60px' }}
              />
            </svg>
            <div className="absolute inset-0 grid place-items-center">
              <div className="text-center">
                <div className="text-[72px] leading-none font-semibold tabular-nums tracking-tight">
                  {pad(minutes)}:{pad(seconds)}
                </div>
                <div className="mt-2 text-sm text-neutral-400">
                  {phase === 'focus' ? `${settings.focusMinutes} min focus` : phase === 'short' ? `${settings.shortMinutes} min break` : `${settings.longMinutes} min break`}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex items-center gap-3">
            <button
              onClick={handleStartPause}
              className={`btn-primary shadow-glow ${colorClasses[color].cta}`}
            >{isRunning ? 'Pause' : remaining > 0 ? 'Resume' : 'Start'}</button>
            <button className="btn-ghost" onClick={() => resetTimer(phase)}>Reset</button>
            <button className="btn-ghost" onClick={handleSkip}>Skip</button>
          </div>

          <div className="mt-8 text-sm text-neutral-400">
            Cycle {cycle % settings.longInterval}/{settings.longInterval} until long break
          </div>
        </main>
      </div>

      {showSettings && (
        <SettingsModal
          settings={settings}
          onClose={() => setShowSettings(false)}
          onChange={setSettings}
        />
      )}
    </div>
  )
}

function NumberField({ label, value, min = 1, max = 120, step = 1, onChange }: {
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  onChange: (v: number) => void
}) {
  return (
    <label className="grid items-center gap-1">
      <span className="text-sm text-neutral-300">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full rounded-lg bg-white/5 px-3 py-2 text-neutral-100 outline-none ring-1 ring-white/10 focus:ring-white/20"
      />
    </label>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-4">
      <span className="text-sm text-neutral-300">{label}</span>
      <button
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
          checked ? 'bg-emerald-500' : 'bg-white/10'
        }`}
        aria-pressed={checked}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </button>
    </label>
  )
}

function SettingsModal({ settings, onChange, onClose }: {
  settings: Settings
  onChange: (s: Settings) => void
  onClose: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-6" onClick={onClose}>
      <div
        className="w-full max-w-xl rounded-2xl border border-white/10 bg-neutral-900/90 backdrop-blur p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Settings</h2>
          <button className="btn-ghost" onClick={onClose}>Close</button>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4">
          <NumberField label="Focus (minutes)" value={settings.focusMinutes} onChange={(v) => onChange({ ...settings, focusMinutes: v })} />
          <NumberField label="Short Break (minutes)" value={settings.shortMinutes} onChange={(v) => onChange({ ...settings, shortMinutes: v })} />
          <NumberField label="Long Break (minutes)" value={settings.longMinutes} onChange={(v) => onChange({ ...settings, longMinutes: v })} />
          <NumberField label="Long Break Interval" value={settings.longInterval} min={2} max={12} onChange={(v) => onChange({ ...settings, longInterval: v })} />
        </div>
        <div className="mt-6 grid gap-3">
          <Toggle label="Auto-start breaks" checked={settings.autoStartBreaks} onChange={(v) => onChange({ ...settings, autoStartBreaks: v })} />
          <Toggle label="Auto-start focus" checked={settings.autoStartFocus} onChange={(v) => onChange({ ...settings, autoStartFocus: v })} />
          <Toggle label="Tick sound" checked={settings.tickSound} onChange={(v) => onChange({ ...settings, tickSound: v })} />
        </div>
        <div className="mt-6">
          <label className="grid items-center gap-1">
            <span className="text-sm text-neutral-300">Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              onChange={(e) => onChange({ ...settings, volume: Number(e.target.value) })}
              className="w-full"
            />
          </label>
        </div>
        <div className="mt-6 text-sm text-neutral-400">
          Notifications are shown when a phase completes. Grant permission when prompted.
        </div>
      </div>
    </div>
  )
}
