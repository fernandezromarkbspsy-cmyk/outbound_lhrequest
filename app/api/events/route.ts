import { NextRequest } from 'next/server'
import { getPendingCounts } from '@/lib/google-sheets'

// Store for connected clients - in production, use Redis pub/sub
const clients = new Set<ReadableStreamDefaultController>()

// Broadcast to all connected clients
export function broadcastUpdate(data: { type: string; payload: unknown }) {
  const message = `data: ${JSON.stringify(data)}\n\n`
  clients.forEach(controller => {
    try {
      controller.enqueue(new TextEncoder().encode(message))
    } catch {
      clients.delete(controller)
    }
  })
}

export async function GET(request: NextRequest) {
  const encoder = new TextEncoder()
  
  // Check for SSE support
  const accept = request.headers.get('accept')
  if (!accept?.includes('text/event-stream')) {
    return new Response('SSE not supported', { status: 400 })
  }

  let controller: ReadableStreamDefaultController
  let heartbeatInterval: NodeJS.Timeout
  let pollingInterval: NodeJS.Timeout
  let lastCounts = { pendingOps: 0, pendingMm: 0 }

  const stream = new ReadableStream({
    start(ctrl) {
      controller = ctrl
      clients.add(controller)

      // Send initial connection message
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'connected' })}\n\n`))

      // Heartbeat every 30 seconds to keep connection alive
      heartbeatInterval = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: heartbeat\n\n`))
        } catch {
          clearInterval(heartbeatInterval)
          clearInterval(pollingInterval)
          clients.delete(controller)
        }
      }, 30000)

      // Poll for changes and push updates (server-side polling with push to clients)
      // This is more efficient than each client polling individually
      pollingInterval = setInterval(async () => {
        try {
          const counts = await getPendingCounts()
          
          // Only send if counts changed
          if (counts.pendingOps !== lastCounts.pendingOps || counts.pendingMm !== lastCounts.pendingMm) {
            const hasNewOps = counts.pendingOps > lastCounts.pendingOps
            const hasNewMm = counts.pendingMm > lastCounts.pendingMm
            
            lastCounts = counts
            
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({
              type: 'counts_update',
              payload: { 
                ...counts, 
                hasNewOps, 
                hasNewMm,
                timestamp: new Date().toISOString()
              }
            })}\n\n`))
          }
        } catch (error) {
          console.error('SSE polling error:', error)
        }
      }, 5000) // Server polls every 5 seconds, only pushes on change

      // Fetch initial counts
      getPendingCounts().then(counts => {
        lastCounts = counts
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'counts_update',
          payload: { ...counts, hasNewOps: false, hasNewMm: false, timestamp: new Date().toISOString() }
        })}\n\n`))
      }).catch(console.error)
    },
    cancel() {
      clearInterval(heartbeatInterval)
      clearInterval(pollingInterval)
      clients.delete(controller)
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no', // Disable nginx buffering
    },
  })
}

// Endpoint to trigger immediate broadcast (call after creating/updating request)
export async function POST() {
  try {
    const counts = await getPendingCounts()
    broadcastUpdate({
      type: 'counts_update',
      payload: { 
        ...counts, 
        hasNewOps: true, 
        hasNewMm: true,
        timestamp: new Date().toISOString()
      }
    })
    return Response.json({ success: true })
  } catch (error) {
    console.error('Broadcast error:', error)
    return Response.json({ error: 'Failed to broadcast' }, { status: 500 })
  }
}
