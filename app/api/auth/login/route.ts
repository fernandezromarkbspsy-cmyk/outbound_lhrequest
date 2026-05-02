import { NextRequest, NextResponse } from 'next/server'
import { validateUser } from '@/lib/google-sheets'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { identifier, loginType } = body

    if (!identifier || !loginType) {
      return NextResponse.json(
        { error: 'Identifier and login type are required' },
        { status: 400 }
      )
    }

    if (!['fte', 'backroom'].includes(loginType)) {
      return NextResponse.json(
        { error: 'Invalid login type' },
        { status: 400 }
      )
    }

    const user = await validateUser(identifier, loginType)

    if (!user) {
      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      )
    }

    return NextResponse.json({ user })
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { error: 'Failed to authenticate' },
      { status: 500 }
    )
  }
}
