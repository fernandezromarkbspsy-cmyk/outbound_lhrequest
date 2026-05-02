import { NextRequest, NextResponse } from 'next/server'
import { updateRequest } from '@/lib/google-sheets'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()
    const { action, userName, remarks, plateNumber, lhTrip, hubCluster, region, dockNumber, backlogs, lhType } = body

    if (!action || !userName) {
      return NextResponse.json(
        { error: 'Action and user name are required' },
        { status: 400 }
      )
    }

    if (!['approve', 'reject_ops', 'edit', 'confirm', 'reject_mm'].includes(action)) {
      return NextResponse.json(
        { error: 'Invalid action' },
        { status: 400 }
      )
    }

    if (action === 'confirm' && !plateNumber) {
      return NextResponse.json(
        { error: 'Plate number is required for confirmation' },
        { status: 400 }
      )
    }

    if ((action === 'reject_ops' || action === 'reject_mm') && !remarks) {
      return NextResponse.json(
        { error: 'Remarks are required for rejection' },
        { status: 400 }
      )
    }

    const success = await updateRequest(id, {
      action,
      userName,
      remarks,
      plateNumber,
      lhTrip,
      hubCluster,
      region,
      dockNumber,
      backlogs,
      lhType,
    })

    if (success) {
      return NextResponse.json({ success: true })
    } else {
      return NextResponse.json(
        { error: 'Failed to update request' },
        { status: 500 }
      )
    }
  } catch (error) {
    console.error('Error updating request:', error)
    return NextResponse.json(
      { error: 'Failed to update request' },
      { status: 500 }
    )
  }
}
