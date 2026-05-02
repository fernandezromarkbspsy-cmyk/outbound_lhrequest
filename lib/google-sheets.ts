import { google } from 'googleapis'
import { GOOGLE_SHEET_ID, SHEET_TABS } from './constants'
import type { User, Cluster, LineHaulRequest, RequestStatus, LHType } from './types'

function getAuth() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n')

  if (!email || !privateKey) {
    throw new Error('Google service account credentials not configured')
  }

  return new google.auth.GoogleAuth({
    credentials: {
      client_email: email,
      private_key: privateKey,
    },
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  })
}

async function getSheets() {
  const auth = getAuth()
  return google.sheets({ version: 'v4', auth })
}

// Validate user login
export async function validateUser(identifier: string, loginType: 'fte' | 'backroom'): Promise<User | null> {
  try {
    const sheets = await getSheets()
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: GOOGLE_SHEET_ID,
      range: `${SHEET_TABS.USERS}!A2:D`,
    })

    const rows = response.data.values || []
    
    for (const row of rows) {
      const [name, opsId, email, role] = row
      
      if (loginType === 'backroom') {
        // Ops PIC login with Ops ID
        if (opsId && opsId.toLowerCase() === identifier.toLowerCase()) {
          return {
            name: name || 'Unknown',
            opsId,
            email: email || null,
            role: 'OPS_PIC',
          }
        }
      } else {
        // FTE login with email
        if (email && email.toLowerCase() === identifier.toLowerCase()) {
          // Determine if FTE_OPS or FTE_MM based on role column
          const userRole = role?.toUpperCase() === 'FTE_MM' ? 'FTE_MM' : 'FTE_OPS'
          return {
            name: name || 'Unknown',
            opsId: opsId || null,
            email,
            role: userRole,
          }
        }
      }
    }

    return null
  } catch (error) {
    console.error('Error validating user:', error)
    throw error
  }
}

// Get clusters with regions
export async function getClusters(): Promise<Cluster[]> {
  try {
    const sheets = await getSheets()
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: GOOGLE_SHEET_ID,
      range: `${SHEET_TABS.CLUSTERS}!B2:C`,
    })

    const rows = response.data.values || []
    const clusters: Cluster[] = []
    const seen = new Set<string>()

    for (const row of rows) {
      const [name, region] = row
      if (name && !seen.has(name)) {
        seen.add(name)
        clusters.push({
          name,
          region: region || 'Unknown',
        })
      }
    }

    return clusters
  } catch (error) {
    console.error('Error fetching clusters:', error)
    throw error
  }
}

// Get all requests
export async function getRequests(filters?: {
  status?: RequestStatus
  dateFrom?: string
  dateTo?: string
  plateNumber?: string
}): Promise<LineHaulRequest[]> {
  try {
    const sheets = await getSheets()
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: GOOGLE_SHEET_ID,
      range: `${SHEET_TABS.REQUESTS}!A2:S`,
    })

    const rows = response.data.values || []
    let requests: LineHaulRequest[] = rows.map((row) => ({
      id: row[0] || '',
      requestTime: row[1] || '',
      hubCluster: row[2] || '',
      region: row[3] || '',
      dockNumber: row[4] || '',
      backlogs: parseInt(row[5] || '0', 10),
      lhType: (row[6] || '6W') as LHType,
      opsPicName: row[7] || '',
      opsPicId: row[8] || '',
      status: (row[9] || 'PENDING_OPS') as RequestStatus,
      fteOpsName: row[10] || undefined,
      fteOpsTimestamp: row[11] || undefined,
      fteOpsRemarks: row[12] || undefined,
      plateNumber: row[13] || undefined,
      fteMmName: row[14] || undefined,
      fteMmTimestamp: row[15] || undefined,
      fteMmRemarks: row[16] || undefined,
      lhTrip: row[17] || undefined,
      isDocked: row[18] === 'TRUE',
    }))

    // Apply filters
    if (filters) {
      if (filters.status) {
        requests = requests.filter(r => r.status === filters.status)
      }
      if (filters.dateFrom) {
        const fromDate = new Date(filters.dateFrom)
        requests = requests.filter(r => new Date(r.requestTime) >= fromDate)
      }
      if (filters.dateTo) {
        const toDate = new Date(filters.dateTo)
        toDate.setHours(23, 59, 59, 999)
        requests = requests.filter(r => new Date(r.requestTime) <= toDate)
      }
      if (filters.plateNumber) {
        const search = filters.plateNumber.toLowerCase()
        requests = requests.filter(r => 
          r.plateNumber?.toLowerCase().includes(search)
        )
      }
    }

    // Sort by request time descending
    requests.sort((a, b) => 
      new Date(b.requestTime).getTime() - new Date(a.requestTime).getTime()
    )

    return requests
  } catch (error) {
    console.error('Error fetching requests:', error)
    throw error
  }
}

// Create a new request
export async function createRequest(data: {
  hubCluster: string
  region: string
  dockNumber: string
  backlogs: number
  lhType: LHType
  opsPicName: string
  opsPicId: string
}): Promise<LineHaulRequest> {
  try {
    const sheets = await getSheets()
    
    // Generate ID
    const id = `LH-${Date.now()}`
    const requestTime = new Date().toISOString()
    
    const newRow = [
      id,
      requestTime,
      data.hubCluster,
      data.region,
      data.dockNumber,
      data.backlogs.toString(),
      data.lhType,
      data.opsPicName,
      data.opsPicId,
      'PENDING_OPS',
      '', // fteOpsName
      '', // fteOpsTimestamp
      '', // fteOpsRemarks
      '', // plateNumber
      '', // fteMmName
      '', // fteMmTimestamp
      '', // fteMmRemarks
      '', // lhTrip
      'FALSE', // isDocked
    ]

    await sheets.spreadsheets.values.append({
      spreadsheetId: GOOGLE_SHEET_ID,
      range: `${SHEET_TABS.REQUESTS}!A:S`,
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [newRow],
      },
    })

    return {
      id,
      requestTime,
      hubCluster: data.hubCluster,
      region: data.region,
      dockNumber: data.dockNumber,
      backlogs: data.backlogs,
      lhType: data.lhType,
      opsPicName: data.opsPicName,
      opsPicId: data.opsPicId,
      status: 'PENDING_OPS',
      isDocked: false,
    }
  } catch (error) {
    console.error('Error creating request:', error)
    throw error
  }
}

// Update a request
export async function updateRequest(
  id: string, 
  updates: {
    action: 'approve' | 'reject_ops' | 'edit' | 'confirm' | 'reject_mm'
    userName: string
    remarks?: string
    plateNumber?: string
    lhTrip?: string
    hubCluster?: string
    region?: string
    dockNumber?: string
    backlogs?: number
    lhType?: LHType
  }
): Promise<boolean> {
  try {
    const sheets = await getSheets()
    
    // Find the row with this ID
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: GOOGLE_SHEET_ID,
      range: `${SHEET_TABS.REQUESTS}!A:S`,
    })

    const rows = response.data.values || []
    let rowIndex = -1
    
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === id) {
        rowIndex = i
        break
      }
    }

    if (rowIndex === -1) {
      throw new Error('Request not found')
    }

    const timestamp = new Date().toISOString()
    const currentRow = rows[rowIndex]
    const updatedRow = [...currentRow]

    // Ensure row has all columns
    while (updatedRow.length < 19) {
      updatedRow.push('')
    }

    switch (updates.action) {
      case 'approve':
        updatedRow[9] = 'PENDING_MM'
        updatedRow[10] = updates.userName
        updatedRow[11] = timestamp
        updatedRow[12] = updates.remarks || ''
        break
      case 'reject_ops':
        updatedRow[9] = 'REJECTED_OPS'
        updatedRow[10] = updates.userName
        updatedRow[11] = timestamp
        updatedRow[12] = updates.remarks || ''
        break
      case 'edit':
        if (updates.hubCluster) updatedRow[2] = updates.hubCluster
        if (updates.region) updatedRow[3] = updates.region
        if (updates.dockNumber) updatedRow[4] = updates.dockNumber
        if (updates.backlogs !== undefined) updatedRow[5] = updates.backlogs.toString()
        if (updates.lhType) updatedRow[6] = updates.lhType
        break
      case 'confirm':
        updatedRow[9] = 'CONFIRMED'
        updatedRow[13] = updates.plateNumber || ''
        updatedRow[14] = updates.userName
        updatedRow[15] = timestamp
        updatedRow[16] = updates.remarks || ''
        updatedRow[17] = updates.lhTrip || ''
        break
      case 'reject_mm':
        updatedRow[9] = 'REJECTED_MM'
        updatedRow[14] = updates.userName
        updatedRow[15] = timestamp
        updatedRow[16] = updates.remarks || ''
        break
    }

    await sheets.spreadsheets.values.update({
      spreadsheetId: GOOGLE_SHEET_ID,
      range: `${SHEET_TABS.REQUESTS}!A${rowIndex + 1}:S${rowIndex + 1}`,
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [updatedRow],
      },
    })

    return true
  } catch (error) {
    console.error('Error updating request:', error)
    throw error
  }
}

// Get pending counts
export async function getPendingCounts(): Promise<{ pendingOps: number; pendingMm: number }> {
  try {
    const sheets = await getSheets()
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: GOOGLE_SHEET_ID,
      range: `${SHEET_TABS.REQUESTS}!J2:J`,
    })

    const rows = response.data.values || []
    let pendingOps = 0
    let pendingMm = 0

    for (const row of rows) {
      const status = row[0]
      if (status === 'PENDING_OPS') pendingOps++
      if (status === 'PENDING_MM') pendingMm++
    }

    return { pendingOps, pendingMm }
  } catch (error) {
    console.error('Error fetching pending counts:', error)
    throw error
  }
}
