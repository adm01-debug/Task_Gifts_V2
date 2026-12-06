import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { Skeleton, type SkeletonProps } from "../skeleton";

export function SkeletonLeaderboard({ items = 5, className, ...props }: SkeletonProps & { items?: number }) {
  return (
    <div className={cn("space-y-3", className)} {...props}>
      {Array.from({ length: items }).map((_, i) => (
        <div 
          key={i} 
          className="flex items-center gap-4 p-4 rounded-2xl border border-white/5 bg-white/5 backdrop-blur-sm"
          style={{ animationDelay: `${i * 80}ms` }}
        >
          <Skeleton 
            variant="subtle" 
            className="h-4 w-6" 
          />
          <Skeleton 
            variant="tactic" 
            shape="circle" 
            className="h-12 w-12" 
          />
          <div className="flex-1 space-y-2">
            <Skeleton variant="shimmer" className="h-4 w-32" />
            <Skeleton variant="subtle" className="h-3 w-20" />
          </div>
          <div className="text-right space-y-2">
            <Skeleton variant="glow" className="h-5 w-20 ml-auto" />
            <Skeleton variant="subtle" className="h-3 w-14 ml-auto" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonMission({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("p-4 rounded-xl border border-border bg-card", className)} {...props}>
      <div className="flex items-start gap-4">
        {/* Icon */}
        <Skeleton variant="glow" shape="card" className="h-12 w-12 shrink-0" />
        
        {/* Content */}
        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-2">
            <Skeleton variant="shimmer" className="h-5 w-40" />
            <Skeleton variant="shimmer" shape="pill" className="h-5 w-16" />
          </div>
          <Skeleton variant="shimmer" className="h-4 w-3/4" />
          
          {/* Progress */}
          <div className="space-y-1.5">
            <div className="flex justify-between">
              <Skeleton variant="shimmer" className="h-3 w-16" />
              <Skeleton variant="shimmer" className="h-3 w-12" />
            </div>
            <Skeleton variant="shimmer" className="h-2 w-full" />
          </div>
        </div>
        
        {/* Rewards */}
        <div className="flex flex-col items-end gap-2 shrink-0">
          <div className="flex gap-2">
            <Skeleton variant="shimmer" shape="pill" className="h-6 w-14" />
            <Skeleton variant="shimmer" shape="pill" className="h-6 w-12" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function SkeletonMissionList({ items = 3, className, ...props }: SkeletonProps & { items?: number }) {
  return (
    <div className={cn("space-y-3", className)} {...props}>
      {Array.from({ length: items }).map((_, i) => (
        <div key={i} style={{ animationDelay: `${i * 100}ms` }}>
          <SkeletonMission />
        </div>
      ))}
    </div>
  );
}

export function SkeletonQuest({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("p-4 border-b border-border last:border-b-0", className)} {...props}>
      <div className="flex items-start gap-3">
        {/* Status */}
        <Skeleton variant="shimmer" shape="circle" className="h-5 w-5 mt-0.5 shrink-0" />
        
        {/* Content */}
        <div className="flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton variant="glow" className="h-6 w-6" />
            <Skeleton variant="shimmer" className="h-4 w-32" />
          </div>
          <Skeleton variant="shimmer" className="h-3 w-2/3" />
          
          {/* Progress */}
          <div className="space-y-1">
            <div className="flex justify-between">
              <Skeleton variant="shimmer" className="h-3 w-14" />
              <Skeleton variant="shimmer" className="h-3 w-10" />
            </div>
            <Skeleton variant="shimmer" className="h-1.5 w-full" />
          </div>
          
          {/* Rewards */}
          <div className="flex gap-3">
            <Skeleton variant="shimmer" className="h-4 w-16" />
            <Skeleton variant="shimmer" className="h-4 w-12" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function SkeletonQuestList({ items = 3, className, ...props }: SkeletonProps & { items?: number }) {
  return (
    <div className={cn("divide-y divide-border", className)} {...props}>
      {Array.from({ length: items }).map((_, i) => (
        <div key={i} style={{ animationDelay: `${i * 80}ms` }}>
          <SkeletonQuest />
        </div>
      ))}
    </div>
  );
}

export function SkeletonDuel({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("p-4", className)} {...props}>
      {/* Title */}
      <div className="flex items-center justify-between mb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Skeleton variant="shimmer" className="h-4 w-24" />
            <Skeleton variant="glow" shape="pill" className="h-4 w-14" />
          </div>
          <Skeleton variant="shimmer" className="h-3 w-36" />
        </div>
        <Skeleton variant="shimmer" className="h-4 w-4" />
      </div>
      
      {/* VS Battle */}
      <div className="space-y-2 mb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Skeleton variant="glow" shape="circle" className="h-8 w-8" />
            <div className="space-y-1">
              <Skeleton variant="shimmer" className="h-4 w-16" />
              <Skeleton variant="shimmer" className="h-3 w-12" />
            </div>
          </div>
          <Skeleton variant="shimmer" className="h-5 w-8" />
          <div className="flex items-center gap-2">
            <div className="space-y-1 text-right">
              <Skeleton variant="shimmer" className="h-4 w-16 ml-auto" />
              <Skeleton variant="shimmer" className="h-3 w-12 ml-auto" />
            </div>
            <Skeleton variant="glow" shape="circle" className="h-8 w-8" />
          </div>
        </div>
        
        {/* Progress Bar */}
        <Skeleton variant="shimmer" className="h-3 w-full" />
      </div>
      
      {/* Footer */}
      <div className="flex items-center justify-between">
        <Skeleton variant="shimmer" className="h-3 w-20" />
        <Skeleton variant="glow" className="h-4 w-16" />
      </div>
    </div>
  );
}

export function SkeletonDuelList({ items = 2, className, ...props }: SkeletonProps & { items?: number }) {
  return (
    <div className={cn("divide-y divide-border", className)} {...props}>
      {Array.from({ length: items }).map((_, i) => (
        <div key={i} style={{ animationDelay: `${i * 120}ms` }}>
          <SkeletonDuel />
        </div>
      ))}
    </div>
  );
}

// Skeleton for Kudos item
export function SkeletonKudos({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("flex items-start gap-3 p-3", className)} {...props}>
      {/* Overlapping avatars */}
      <div className="flex -space-x-2">
        <Skeleton variant="shimmer" shape="circle" className="w-8 h-8 border-2 border-card" />
        <Skeleton variant="shimmer" shape="circle" className="w-8 h-8 border-2 border-card" />
      </div>
      {/* Content */}
      <div className="flex-1 space-y-2">
        <Skeleton variant="shimmer" className="h-3 w-32" />
        <Skeleton variant="default" className="h-4 w-full" />
        <Skeleton variant="default" className="h-3 w-20" />
      </div>
      {/* Badge */}
      <Skeleton variant="glow" shape="square" className="w-8 h-8 rounded-lg" />
    </div>
  );
}

// List of kudos skeletons
export function SkeletonKudosList({ count = 5, className, ...props }: SkeletonProps & { count?: number }) {
  return (
    <div className={cn("divide-y divide-border", className)} {...props}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} style={{ animationDelay: `${i * 75}ms` }}>
          <SkeletonKudos />
        </div>
      ))}
    </div>
  );
}

// Skeleton for Ranking item
export function SkeletonRankingItem({ className, ...props }: SkeletonProps) {
  return (
    <div className={cn("flex items-center gap-3 p-3 rounded-xl border border-border", className)} {...props}>
      {/* Rank */}
      <Skeleton variant="glow" shape="circle" className="w-6 h-6" />
      {/* Avatar */}
      <Skeleton variant="shimmer" shape="circle" className="w-10 h-10" />
      {/* Info */}
      <div className="flex-1 space-y-1.5">
        <Skeleton variant="shimmer" className="h-4 w-28" />
        <Skeleton variant="default" className="h-3 w-20" />
      </div>
      {/* Count badge */}
      <Skeleton variant="glow" shape="pill" className="w-10 h-6" />
    </div>
  );
}

// List of ranking skeletons
export function SkeletonRankingList({ count = 5, className, ...props }: SkeletonProps & { count?: number }) {
  return (
    <div className={cn("space-y-2", className)} {...props}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} style={{ animationDelay: `${i * 100}ms` }}>
          <SkeletonRankingItem />
        </div>
      ))}
    </div>
  );
}
