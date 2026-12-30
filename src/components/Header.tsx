import { Download, Loader2 } from 'lucide-react';
import type { ActiveNavView } from '../types';

interface HeaderProps {
  activeView: ActiveNavView;
  onSelectView: (view: ActiveNavView) => void;
  onExportClick: () => void;
  isExporting: boolean;
  canExport: boolean;
}

export function Header({
  activeView,
  onSelectView,
  onExportClick,
  isExporting,
  canExport,
}: HeaderProps) {
  const navItems: Array<{ id: ActiveNavView; label: string }> = [
    { id: 'editor', label: 'Editor' },
    { id: 'voices', label: 'Voices' },
    { id: 'guide', label: 'Guide' },
  ];

  return (
    <header className="h-14 border-b border-white/[0.08] bg-[#0B0D11] px-4 md:px-6 flex items-center justify-between gap-8 shrink-0">
      {/* Zone 1: Single-element brand wordmark */}
      <button
        type="button"
        onClick={() => onSelectView('editor')}
        className="font-display text-lg font-semibold tracking-tight text-[#F1F3F5] whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E87B24] rounded"
      >
        SwarCut
      </button>

      {/* Zone 2: Clean single-line navigation links */}
      <nav aria-label="Primary navigation" className="flex items-center gap-6">
        {navItems.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E87B24] rounded ${
                active ? 'text-[#F1F3F5]' : 'text-[#8B93A3] hover:text-[#D1D5DE]'
              }`}
            >
              {item.label}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#E87B24]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <button
        type="button"
        onClick={onExportClick}
        disabled={isExporting}
        className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E87B24] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0D11] disabled:opacity-60 ${
          canExport
            ? 'bg-[#E87B24] text-[#0B0D11] hover:bg-[#F08A38]'
            : 'bg-white/[0.08] text-[#E2E5EC] hover:bg-white/[0.14]'
        }`}
      >
        {isExporting ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            <span>Exporting</span>
          </>
        ) : (
          <>
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Video</span>
          </>
        )}
      </button>
    </header>
  );
}
