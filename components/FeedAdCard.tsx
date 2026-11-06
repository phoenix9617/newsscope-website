'use client';

import React from 'react';

interface FeedAdCardProps {
  index: number;
}

export const FeedAdCard: React.FC<FeedAdCardProps> = ({ index }) => {
  return (
    <div className="w-full bg-[#0d111a] border border-gray-800/80 rounded-2xl p-4 shadow-sm transition hover:border-gray-700/80">
      {/* Top Header Badge */}
      <div className="flex items-center justify-between mb-3 text-xs text-gray-500">
        <div className="flex items-center gap-2">
          <span className="bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-bold px-2 py-0.5 rounded tracking-wide uppercase">
            Promoted
          </span>
          <span className="text-gray-400 font-medium">Google AdMob</span>
        </div>
        <span className="text-[10px] text-gray-600">Ad #{Math.floor(index / 4) + 1}</span>
      </div>

      {/* Ad Creative Frame */}
      <div className="w-full bg-[#07090e] border border-dashed border-gray-800 rounded-xl p-4 flex flex-col items-center justify-center text-center min-h-[120px]">
        {/* Placeholder script / iframe container for inline ads */}
        <p className="text-sm font-semibold text-gray-300">Sponsored Content</p>
        <p className="text-xs text-gray-500 mt-1 max-w-sm">
          Relevant updates, products, and services matching your feed preferences.
        </p>
      </div>
    </div>
  );
};