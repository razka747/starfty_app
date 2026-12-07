import { DatabaseZap, ShieldCheck, X } from 'lucide-react';
import type { TokenStats } from '../types/music';

interface TokenStatsModalProps {
  open: boolean;
  stats: TokenStats | null;
  onClose: () => void;
  onRefresh: () => void;
}

export function TokenStatsModal({ open, stats, onClose, onRefresh }: TokenStatsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#03060E]/80 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="YouTube Music Token Saver"
    >
      <div className="w-full max-w-md rounded-3xl lunar-glass p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <DatabaseZap className="w-5 h-5 text-[#38BDF8]" />
            <h2 className="font-display font-bold text-lg text-[#F0F6FF]">
              YouTube Music Token Saver
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close token saver dialog"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#8FA8C8] hover:text-[#F0F6FF] hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#8FA8C8] leading-relaxed">
          All songs, albums, artists, playlists, radio queues, and lyrics are fetched directly from
          YouTube Music&apos;s InnerTube API with multi-tier TTL caching and request deduplication —
          consuming <strong className="text-[#F0F6FF]">0 YouTube Data API v3 quota tokens</strong>.
        </p>

        {stats ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-[#050B18]/80 border border-white/[0.08]">
              <p className="text-xs text-[#8FA8C8]">API Quota Tokens Used</p>
              <p className="font-mono-tabular font-bold text-2xl text-[#38BDF8] mt-1">
                {stats.dataApiTokensUsed}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#050B18]/80 border border-white/[0.08]">
              <p className="text-xs text-[#8FA8C8]">Cache Hit Rate</p>
              <p className="font-mono-tabular font-bold text-2xl text-[#F0F6FF] mt-1">
                {stats.hitRatePercent}%
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#050B18]/80 border border-white/[0.08]">
              <p className="text-xs text-[#8FA8C8]">Cache Hits / Entries</p>
              <p className="font-mono-tabular font-semibold text-base text-[#F0F6FF] mt-1">
                {stats.cacheHits} / {stats.cacheEntries}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#050B18]/80 border border-white/[0.08]">
              <p className="text-xs text-[#8FA8C8]">Deduped Calls</p>
              <p className="font-mono-tabular font-semibold text-base text-[#F0F6FF] mt-1">
                {stats.dedupedRequests}
              </p>
            </div>
          </div>
        ) : (
          <div className="h-28 rounded-2xl bg-white/[0.05] animate-pulse" />
        )}

        <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
          <span className="flex items-center gap-1.5 text-xs text-[#93C5FD]">
            <ShieldCheck className="w-4 h-4 text-[#38BDF8]" />
            <span>Debounced search · 15m–24h TTL</span>
          </span>
          <button
            type="button"
            onClick={onRefresh}
            className="px-4 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-xs font-semibold text-[#F0F6FF] transition-colors"
          >
            Refresh
          </button>
        </div>
      </div>
    </div>
  );
}
