import { NextRequest, NextResponse } from 'next/server'
import { getRequests, createRequest } from '@/lib/google-sheets'
import type { RequestStatus, LHType } from '@/lib/types'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const status = searchParams.get('status') as RequestStatus | null
    const dateFrom = searchParams.get('dateFrom')
    const dateTo = searchParams.get('dateTo')
    const plateNumber = searchParams.get('plateNumber')

    const filters: {
      status?: RequestStatus
      dateFrom?: string
      dateTo?: string
      plateNumber?: string
    } = {}

    if (status) filters.status = status
    if (dateFrom) filters.dateFrom = dateFrom
    if (dateTo) filters.dateTo = dateTo
    if (plateNumber) filters.plateNumber = plateNumber

    const requests = await getRequests(Object.keys(filters).length > 0 ? filters : undefined)
    return NextResponse.json({ requests })
  } catch (error) {
    console.error('Error fetching requests:', error)
    return NextResponse.json(
      { error: 'Failed to fetch requests' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { hubCluster, region, dockNumber, backlogs, lhType, opsPicName, opsPicId } = body

    if (!hubCluster || !region || !dockNumber || backlogs === undefined || !lhType || !opsPicName || !opsPicId) {
      return NextResponse.json(
        { error: 'All fields are required' },
        { status: 400 }
      )
    }

    const newRequest = await createRequest({
      hubCluster,
      region,
      dockNumber,
      backlogs: parseInt(backlogs, 10),
      lhType: lhType as LHType,
      opsPicName,
      opsPicId,
    })

    return NextResponse.json({ request: newRequest }, { status: 201 })
  } catch (error) {
    console.error('Error creating request:', error)
    return NextResponse.json(
      { error: 'Failed to create request' },
      { status: 500 }
    )
  }
}
