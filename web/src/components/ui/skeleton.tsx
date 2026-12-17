import React from 'react'
import { cn } from '../../lib/utils'

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  shimmer?: boolean
}

/**
 * Base atomic Skeleton component with optional shimmer animation
 */
export function Skeleton({ className, shimmer = true, ...props }: SkeletonProps) {
  return (
    <div
      className={cn(
        'rounded-md bg-slate-200/70',
        shimmer ? 'animate-shimmer' : 'animate-pulse',
        className
      )}
      {...props}
    />
  )
}

export interface DocumentSkeletonProps {
  hasCover?: boolean
  className?: string
}

/**
 * Document-level skeleton loading animation matching Notion/Weave editor layout
 */
export function DocumentSkeleton({ hasCover = false, className }: DocumentSkeletonProps) {
  return (
    <div className={cn('mx-auto max-w-4xl px-4 sm:px-6 py-8 select-none', className)}>
      {/* Cover Skeleton */}
      {hasCover && (
        <div className="w-full h-44 rounded-2xl bg-slate-200/60 animate-shimmer mb-8" />
      )}

      {/* Document Icon & Title Container */}
      <div className="flex flex-col gap-4 mb-8">
        <Skeleton className="w-14 h-14 rounded-2xl" />
        <Skeleton className="h-10 w-3/5 rounded-xl" />
        <div className="flex items-center gap-2 pt-1">
          <Skeleton className="h-4 w-24 rounded-full" />
          <div className="w-1 h-1 rounded-full bg-slate-300" />
          <Skeleton className="h-4 w-32 rounded-full" />
        </div>
      </div>

      {/* Document Body Lines */}
      <div className="space-y-4 pt-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-[94%]" />
        <Skeleton className="h-4 w-[88%]" />
        <Skeleton className="h-4 w-[60%]" />

        {/* Section Heading */}
        <div className="pt-6 pb-2">
          <Skeleton className="h-7 w-2/5 rounded-lg" />
        </div>

        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-[92%]" />
        <Skeleton className="h-4 w-[76%]" />

        {/* Callout box block */}
        <div className="my-6 p-4 rounded-xl border border-slate-200/80 bg-slate-50 flex items-start gap-3">
          <Skeleton className="w-6 h-6 rounded-md shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-4/5" />
            <Skeleton className="h-3.5 w-2/3" />
          </div>
        </div>

        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-[96%]" />
        <Skeleton className="h-4 w-[82%]" />
        <Skeleton className="h-4 w-[45%]" />
      </div>
    </div>
  )
}

export interface DocListSkeletonProps {
  count?: number
  className?: string
}

/**
 * Card grid skeleton loading animation matching the DocListPage / Homepage
 */
export function DocListSkeleton({ count = 6, className }: DocListSkeletonProps) {
  return (
    <div
      className={cn(
        'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 select-none',
        className
      )}
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white p-5 rounded-2xl border border-slate-200/80 flex flex-col justify-between h-44 shadow-xs"
        >
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <Skeleton className="w-7 h-7 rounded-lg shrink-0" />
              <Skeleton className="h-4.5 w-3/5 rounded-md" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-full rounded" />
              <Skeleton className="h-3.5 w-4/5 rounded" />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <Skeleton className="h-3 w-20 rounded" />
            <Skeleton className="w-5 h-5 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  )
}

export interface PageSkeletonProps {
  variant?: 'document' | 'doc-list' | 'list'
  hasCover?: boolean
  count?: number
  className?: string
}

/**
 * Shared page-level skeleton component with variant switching
 */
export function PageSkeleton({
  variant = 'document',
  hasCover,
  count,
  className,
}: PageSkeletonProps) {
  if (variant === 'doc-list' || variant === 'list') {
    return <DocListSkeleton count={count} className={className} />
  }
  return <DocumentSkeleton hasCover={hasCover} className={className} />
}
