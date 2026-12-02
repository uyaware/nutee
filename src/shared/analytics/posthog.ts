import posthog from 'posthog-js'

let initialized = false
let initializing = false

declare global {
   interface Window {
      /** The application's SDK instance, exposed only during local development. */
      posthog?: typeof posthog
   }
}

export function initPostHog(): void {
   if (initialized || initializing || !import.meta.env.DEV) return

   const key = import.meta.env.VITE_POSTHOG_KEY
   const host = import.meta.env.VITE_POSTHOG_HOST
   const enabled = import.meta.env.VITE_POSTHOG_ENABLED === 'true'

   if (!enabled || !key || !host) {
      console.warn('[PostHog] Tracking is not configured')
      return
   }

   initializing = true
   try {
      posthog.init(key, {
         api_host: host,
         autocapture: false,
         capture_pageview: false,
         capture_pageleave: false,
         disable_session_recording: true,
         capture_exceptions: false,
         loaded: (client) => {
            initialized = true
            initializing = false
            // Use this exact instance in DevTools instead of importing Vite's cache URL.
            window.posthog = posthog
            console.debug('[PostHog] Ready', { distinctId: client.get_distinct_id() })
         },
      })
   } catch (error) {
      initializing = false
      console.warn('[PostHog] Initialization failed', error)
   }
}

export function sendTrackingDemoSession(productId: string): string {
   if (!initialized)
      throw new Error('PostHog is not initialized. Check the tracking configuration.')
   const sessionId = posthog.get_session_id()
   const steps = [
      { name: 'search', data: { query: 'demo laptop', result_count: 1, page: 'search' } },
      {
         name: 'product_impression',
         data: { product_id: productId, list_id: 'demo-list', position: 1, page: 'catalog' },
      },
      {
         name: 'product_click',
         data: { product_id: productId, list_id: 'demo-list', position: 1, page: 'catalog' },
      },
      { name: 'product_view', data: { product_id: productId, page: 'product_detail' } },
      { name: 'add_to_cart', data: { product_id: productId, page: 'product_detail' } },
   ] as const

   for (const step of steps) {
      const eventId = crypto.randomUUID()
      posthog.capture(step.name, {
         ...step.data,
         event_id: eventId,
         $insert_id: eventId,
         session_id: sessionId,
         app: 'nutee',
         environment: 'dev',
         source: 'website',
         synthetic: true,
         schema_version: 1,
      })
   }
   return sessionId
}

type TrackingEvent =
   | 'product_impression'
   | 'product_click'
   | 'product_view'
   | 'search'
   | 'add_to_cart'
   | 'remove_from_cart'
   | 'cart_quantity_changed'
   | 'checkout_started'

type EventProperties = Record<string, string | number | boolean | null>

export function trackEvent(eventName: TrackingEvent, properties: EventProperties = {}): void {
   if (!initialized) return

   try {
      const eventId = crypto.randomUUID()

      posthog.capture(eventName, {
         ...properties,
         event_id: eventId,
         $insert_id: eventId,
         session_id: posthog.get_session_id(),
         app: 'nutee',
         source: 'website',
         environment: 'dev',
         synthetic: false,
         schema_version: 1,
      })

      if (import.meta.env.DEV) {
         console.debug('[NUTEE Tracking]', eventName, eventId)
      }
   } catch (error) {
      // Analytics must not interrupt navigation or a successful cart mutation.
      if (import.meta.env.DEV) console.warn('[NUTEE Tracking] Capture failed', error)
   }
}

export function identifyTrackingUser(userId: string): void {
   console.log('[Identity] identify called:', {
      initialized,
      userId,
      before: posthog.get_distinct_id(),
   })

   if (!initialized || !userId?.trim()) return

   posthog.identify(userId.trim())

   console.log('[Identity] after:', posthog.get_distinct_id())
}

export function resetTrackingOnLogout(): void {
   console.log('[Identity] reset called:', initialized)

   if (!initialized) return

   posthog.reset()

   console.log('[Identity] after reset:', posthog.get_distinct_id())
}
