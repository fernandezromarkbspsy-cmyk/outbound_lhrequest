'use client'

import { createContext, useContext, useEffect, useRef, useCallback, type ReactNode } from 'react'
import { useAuth } from '@/components/auth/auth-provider'
import { usePendingCount } from '@/hooks/use-pending-count'

interface SoundContextType {
  playNotification: () => void
}

const SoundContext = createContext<SoundContextType | undefined>(undefined)

// Create a simple notification sound using Web Audio API
function createNotificationSound(): () => void {
  return () => {
    try {
      const audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
      
      // Create oscillator for notification tone
      const oscillator = audioContext.createOscillator()
      const gainNode = audioContext.createGain()
      
      oscillator.connect(gainNode)
      gainNode.connect(audioContext.destination)
      
      // Notification sound pattern (two quick beeps)
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(880, audioContext.currentTime) // A5 note
      
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime)
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1)
      
      oscillator.start(audioContext.currentTime)
      oscillator.stop(audioContext.currentTime + 0.1)
      
      // Second beep
      setTimeout(() => {
        const oscillator2 = audioContext.createOscillator()
        const gainNode2 = audioContext.createGain()
        
        oscillator2.connect(gainNode2)
        gainNode2.connect(audioContext.destination)
        
        oscillator2.type = 'sine'
        oscillator2.frequency.setValueAtTime(1046.5, audioContext.currentTime) // C6 note
        
        gainNode2.gain.setValueAtTime(0.3, audioContext.currentTime)
        gainNode2.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.15)
        
        oscillator2.start(audioContext.currentTime)
        oscillator2.stop(audioContext.currentTime + 0.15)
      }, 120)
    } catch (error) {
      console.error('Error playing notification sound:', error)
    }
  }
}

export function SoundProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { pendingOps, pendingMm } = usePendingCount()
  const prevPendingOps = useRef(pendingOps)
  const prevPendingMm = useRef(pendingMm)
  const playSound = useRef<(() => void) | null>(null)
  const isInitialized = useRef(false)

  // Initialize sound player on first user interaction
  useEffect(() => {
    const initSound = () => {
      if (!isInitialized.current) {
        playSound.current = createNotificationSound()
        isInitialized.current = true
      }
    }

    // Initialize on first click/touch
    document.addEventListener('click', initSound, { once: true })
    document.addEventListener('touchstart', initSound, { once: true })

    return () => {
      document.removeEventListener('click', initSound)
      document.removeEventListener('touchstart', initSound)
    }
  }, [])

  const playNotification = useCallback(() => {
    if (playSound.current) {
      playSound.current()
    }
  }, [])

  // Watch for new pending items and play sound
  useEffect(() => {
    if (!user || !isInitialized.current) return

    // FTE Ops: Alert for new pending ops requests
    if (user.role === 'FTE_OPS' && pendingOps > prevPendingOps.current) {
      playNotification()
    }

    // FTE MM: Alert for new pending mm requests
    if ((user.role === 'FTE_MM' || user.role === 'FTE_OPS') && pendingMm > prevPendingMm.current) {
      playNotification()
    }

    prevPendingOps.current = pendingOps
    prevPendingMm.current = pendingMm
  }, [user, pendingOps, pendingMm, playNotification])

  return (
    <SoundContext.Provider value={{ playNotification }}>
      {children}
    </SoundContext.Provider>
  )
}

export function useSound() {
  const context = useContext(SoundContext)
  if (context === undefined) {
    throw new Error('useSound must be used within a SoundProvider')
  }
  return context
}
