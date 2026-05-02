'use client'

import { Header } from '@/components/layout/header'
import { useAuth } from '@/components/auth/auth-provider'
import { usePendingCount } from '@/hooks/use-pending-count'
import { useRequests } from '@/hooks/use-requests'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { 
  Truck, 
  Clock, 
  CheckCircle2, 
  XCircle,
  PackageOpen,
  TrendingUp,
  AlertCircle
} from 'lucide-react'
import { REQUEST_STATUS_LABELS, REQUEST_STATUS_COLORS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'
import type { LineHaulRequest } from '@/lib/types'

export default function DashboardPage() {
  const { user } = useAuth()
  const { pendingOps, pendingMm, isLoading: countLoading } = usePendingCount()
  const { requests, isLoading: requestsLoading } = useRequests()

  // Calculate stats
  const todayRequests = requests?.filter(r => {
    const today = new Date()
    const requestDate = new Date(r.requestTime)
    return requestDate.toDateString() === today.toDateString()
  }) || []

  const confirmedToday = todayRequests.filter(r => r.status === 'CONFIRMED').length
  const rejectedToday = todayRequests.filter(r => r.status === 'REJECTED_OPS' || r.status === 'REJECTED_MM').length

  // Recent activity
  const recentRequests = requests?.slice(0, 5) || []

  const stats = [
    {
      title: 'Total Today',
      value: todayRequests.length,
      icon: PackageOpen,
      color: 'text-primary',
      bgColor: 'bg-primary/10',
    },
    {
      title: 'Pending Approval',
      value: pendingOps,
      icon: Clock,
      color: 'text-amber-400',
      bgColor: 'bg-amber-500/10',
      show: user?.role === 'FTE_OPS',
    },
    {
      title: 'Pending Confirmation',
      value: pendingMm,
      icon: AlertCircle,
      color: 'text-blue-400',
      bgColor: 'bg-blue-500/10',
      show: user?.role === 'FTE_MM' || user?.role === 'FTE_OPS',
    },
    {
      title: 'Confirmed Today',
      value: confirmedToday,
      icon: CheckCircle2,
      color: 'text-green-400',
      bgColor: 'bg-green-500/10',
    },
    {
      title: 'Rejected Today',
      value: rejectedToday,
      icon: XCircle,
      color: 'text-red-400',
      bgColor: 'bg-red-500/10',
    },
  ].filter(stat => stat.show !== false)

  return (
    <>
      <Header title="Dashboard" />
      <main className="flex-1 overflow-auto p-4 md:p-6">
        {/* Welcome Banner */}
        <div className="mb-6 p-6 rounded-2xl bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border border-primary/20">
          <h2 className="text-2xl font-bold text-foreground">
            Welcome back, {user?.name}
          </h2>
          <p className="text-muted-foreground mt-1">
            {user?.role === 'OPS_PIC' && 'Create and track your linehaul requests'}
            {user?.role === 'FTE_OPS' && 'Review and approve pending linehaul requests'}
            {user?.role === 'FTE_MM' && 'Confirm trucks and assign plate numbers'}
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4 mb-6">
          {countLoading || requestsLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="bg-card border-border">
                <CardContent className="p-4">
                  <Skeleton className="h-8 w-8 rounded-lg mb-3" />
                  <Skeleton className="h-8 w-16 mb-1" />
                  <Skeleton className="h-4 w-24" />
                </CardContent>
              </Card>
            ))
          ) : (
            stats.map((stat, index) => (
              <Card key={index} className="bg-card border-border hover:border-primary/30 transition-colors">
                <CardContent className="p-4">
                  <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center mb-3', stat.bgColor)}>
                    <stat.icon className={cn('w-5 h-5', stat.color)} />
                  </div>
                  <p className="text-2xl font-bold text-foreground">{stat.value}</p>
                  <p className="text-sm text-muted-foreground">{stat.title}</p>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Recent Activity */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-foreground">
              <TrendingUp className="w-5 h-5 text-primary" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {requestsLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-4 p-3 rounded-lg bg-muted/30">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <div className="flex-1">
                      <Skeleton className="h-4 w-32 mb-2" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                    <Skeleton className="h-6 w-20" />
                  </div>
                ))}
              </div>
            ) : recentRequests.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Truck className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No recent requests</p>
              </div>
            ) : (
              <div className="space-y-2">
                {recentRequests.map((request) => (
                  <RecentRequestItem key={request.id} request={request} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </>
  )
}

function RecentRequestItem({ request }: { request: LineHaulRequest }) {
  return (
    <div className="flex items-center gap-4 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
      <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
        <Truck className="w-5 h-5 text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-foreground truncate">{request.hubCluster}</p>
        <p className="text-sm text-muted-foreground">
          {format(new Date(request.requestTime), 'MMM d, h:mm a')} • {request.lhType}
        </p>
      </div>
      <div className={cn(
        'px-2.5 py-1 text-xs font-medium rounded-full border',
        REQUEST_STATUS_COLORS[request.status]
      )}>
        {REQUEST_STATUS_LABELS[request.status]}
      </div>
    </div>
  )
}
