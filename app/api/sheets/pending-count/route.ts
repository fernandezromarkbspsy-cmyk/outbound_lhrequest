import { NextResponse } from 'next/server'
import { getPendingCounts } from '@/lib/google-sheets'

export async function GET() {
  try {
    const counts = await getPendingCounts()
    return NextResponse.json(counts)
  } catch (error) {
    console.error('Error fetching pending counts:', error)
    return NextResponse.json(
      { error: 'Failed to fetch pending counts' },
      { status: 500 }
    )
  }
}
