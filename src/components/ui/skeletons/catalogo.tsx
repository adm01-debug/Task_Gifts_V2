import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { Skeleton, type SkeletonProps } from "../skeleton";

// Skeleton for Social Feed activity
export function SkeletonActivity({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("flex items-start gap-3 py-3 px-2", className)} {...props}>
      {/* Avatar with icon */}
      <div className="relative">
        <Skeleton variant="shimmer" shape="circle" className="w-10 h-10" />
        <Skeleton variant="glow" shape="circle" className="absolute -bottom-1 -right-1 w-5 h-5" />
      </div>
      {/* Content */}
      <div className="flex-1 space-y-2">
        <div className="flex items-center gap-2">
          <Skeleton variant="shimmer" className="h-4 w-24" />
          <Skeleton variant="default" className="h-3 w-40" />
        </div>
        <Skeleton variant="default" className="h-3 w-20" />
        {/* Reactions */}
        <div className="flex items-center gap-2 mt-2">
          <Skeleton variant="subtle" shape="pill" className="w-12 h-6" />
          <Skeleton variant="subtle" shape="pill" className="w-12 h-6" />
          <Skeleton variant="subtle" shape="pill" className="w-16 h-6" />
        </div>
      </div>
      {/* XP Badge */}
      <Skeleton variant="glow" shape="pill" className="w-16 h-6" />
    </div>
  );
}

// List of activity skeletons
export const SkeletonActivityList = forwardRef<HTMLDivElement, SkeletonProps & { count?: number }>(
  function SkeletonActivityList({ count = 5, className, ...props }, ref) {
    return (
      <div ref={ref} className={cn("space-y-1", className)} {...props}>
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} style={{ animationDelay: `${i * 75}ms` }}>
            <SkeletonActivity />
          </div>
        ))}
      </div>
    );
  }
);

// Skeleton for Widget header
export function SkeletonWidgetHeader({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("flex items-center justify-between p-4 border-b border-border", className)} {...props}>
      <div className="flex items-center gap-2">
        <Skeleton variant="shimmer" className="h-5 w-32" />
      </div>
      <Skeleton variant="shimmer" shape="pill" className="h-6 w-20" />
    </div>
  );
}

export function SkeletonShopCard({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("h-[400px] rounded-[2.5rem] bg-[#0d0e14] border border-white/5 p-6 flex flex-col relative overflow-hidden", className)} {...props}>
      <div className="absolute top-4 left-4 right-4 flex justify-between">
        <Skeleton variant="subtle" className="h-5 w-16 rounded-full" />
        <Skeleton variant="subtle" className="h-5 w-20 rounded-full" />
      </div>
      
      <div className="flex-1 flex flex-col items-center justify-center pt-10">
        <Skeleton variant="tactic" shape="module" className="h-24 w-24 mb-8" />
        <Skeleton variant="shimmer" className="h-4 w-24 mb-2" />
        <Skeleton variant="shimmer" className="h-7 w-48 mb-4" />
        <Skeleton variant="shimmer" className="h-3 w-40" />
      </div>

      <div className="mt-auto space-y-3">
        <Skeleton variant="subtle" className="h-14 w-full rounded-2xl" />
        <Skeleton variant="elite" className="h-14 w-full rounded-2xl" />
      </div>
    </div>
  );
}

export function SkeletonPurchaseHistory({ items = 3, className, ...props }: SkeletonProps & { items?: number }) {
  return (
    <div className={cn("space-y-4", className)} {...props}>
      <Skeleton variant="shimmer" className="h-14 w-full rounded-2xl mb-6" />
      {Array.from({ length: items }).map((_, i) => (
        <div key={i} className="h-24 bg-[#0d0e14] border border-white/5 rounded-2xl p-5 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Skeleton variant="subtle" className="h-14 w-14 rounded-2xl" />
            <div className="space-y-2">
              <Skeleton variant="shimmer" className="h-5 w-40" />
              <Skeleton variant="subtle" className="h-3 w-32" />
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-right space-y-1">
              <Skeleton variant="subtle" className="h-2 w-16 ml-auto" />
              <Skeleton variant="shimmer" className="h-6 w-20" />
            </div>
            <Skeleton variant="subtle" className="h-10 w-24 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

// Skeleton for Achievement item
export function SkeletonAchievementItem({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("flex items-center justify-between p-3 rounded-xl border border-border", className)} {...props}>
      <div className="flex items-center gap-3">
        <Skeleton variant="glow" className="w-8 h-8 rounded-lg" />
        <div className="space-y-1">
          <Skeleton variant="shimmer" className="h-4 w-24" />
          <Skeleton variant="shimmer" className="h-3 w-16" />
        </div>
      </div>
      <Skeleton variant="shimmer" shape="pill" className="h-6 w-16" />
    </div>
  );
}


// Complete Widget Skeleton
export function SkeletonWidget({ 
  className,
  headerTitle = true,
  items = 3,
  ...props 
}: SkeletonProps & { headerTitle?: boolean; items?: number }) {
  return (
    <div className={cn("bg-card rounded-2xl border border-border overflow-hidden", className)} {...props}>
      {headerTitle && <SkeletonWidgetHeader />}
      <div className="p-4 space-y-3">
        {Array.from({ length: items }).map((_, i) => (
          <div key={i} className="flex items-center gap-3" style={{ animationDelay: `${i * 100}ms` }}>
            <Skeleton variant="shimmer" shape="circle" className="w-10 h-10" />
            <div className="flex-1 space-y-1.5">
              <Skeleton variant="shimmer" className="h-4 w-3/4" />
              <Skeleton variant="shimmer" className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Skeleton for Certification card
export function SkeletonCertification({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("p-4 rounded-xl border border-border bg-card/50", className)} {...props}>
      <div className="flex items-start gap-4">
        <Skeleton variant="glow" className="w-12 h-12 rounded-lg shrink-0" />
        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-2">
            <Skeleton variant="shimmer" className="h-5 w-32" />
            <Skeleton variant="shimmer" shape="pill" className="h-5 w-16" />
          </div>
          <Skeleton variant="shimmer" className="h-4 w-full" />
          <div className="flex items-center gap-3">
            <Skeleton variant="shimmer" shape="pill" className="h-5 w-20" />
            <Skeleton variant="shimmer" className="h-4 w-24" />
            <Skeleton variant="shimmer" className="h-4 w-28" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function SkeletonCertificationList({ items = 3, className, ...props }: SkeletonProps & { items?: number }) {
  return (
    <div className={cn("space-y-3", className)} {...props}>
      {Array.from({ length: items }).map((_, i) => (
        <div key={i} style={{ animationDelay: `${i * 100}ms` }}>
          <SkeletonCertification />
        </div>
      ))}
    </div>
  );
}

// Skeleton for Notification item
export function SkeletonNotification({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("flex items-start gap-3 p-3", className)} {...props}>
      <Skeleton variant="shimmer" shape="circle" className="w-8 h-8 shrink-0" />
      <div className="flex-1 space-y-1.5">
        <Skeleton variant="shimmer" className="h-4 w-3/4" />
        <Skeleton variant="shimmer" className="h-3 w-full" />
        <Skeleton variant="shimmer" className="h-3 w-16" />
      </div>
    </div>
  );
}

export function SkeletonNotificationList({ items = 5, className, ...props }: SkeletonProps & { items?: number }) {
  return (
    <div className={cn("divide-y divide-border", className)} {...props}>
      {Array.from({ length: items }).map((_, i) => (
        <div key={i} style={{ animationDelay: `${i * 50}ms` }}>
          <SkeletonNotification />
        </div>
      ))}
    </div>
  );
}

// Skeleton for Shop/Reward item
export function SkeletonReward({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("p-3 rounded-xl border border-border", className)} {...props}>
      <div className="flex justify-between items-start mb-2">
        <Skeleton variant="shimmer" shape="pill" className="h-4 w-14" />
        <Skeleton variant="glow" className="h-4 w-4" />
      </div>
      <Skeleton variant="shimmer" className="h-10 w-10 mx-auto mb-2" />
      <Skeleton variant="shimmer" className="h-4 w-full mb-1" />
      <Skeleton variant="shimmer" className="h-3 w-3/4 mx-auto mb-3" />
      <Skeleton variant="shimmer" className="h-7 w-full rounded-lg" />
    </div>
  );
}

export function SkeletonRewardGrid({ items = 4, className, ...props }: SkeletonProps & { items?: number }) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 p-4", className)} {...props}>
      {Array.from({ length: items }).map((_, i) => (
        <div key={i} style={{ animationDelay: `${i * 75}ms` }}>
          <SkeletonReward />
        </div>
      ))}
    </div>
  );
}

// Skeleton for Profile header
export function SkeletonProfileHeader({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("flex items-center gap-4 p-4", className)} {...props}>
      <Skeleton variant="glow" shape="circle" className="w-16 h-16" />
      <div className="flex-1 space-y-2">
        <Skeleton variant="shimmer" className="h-6 w-40" />
        <Skeleton variant="shimmer" className="h-4 w-24" />
        <div className="flex gap-2">
          <Skeleton variant="shimmer" shape="pill" className="h-5 w-16" />
          <Skeleton variant="shimmer" shape="pill" className="h-5 w-20" />
        </div>
      </div>
    </div>
  );
}
