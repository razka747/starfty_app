import { Home, Library, Search, User } from 'lucide-react';

interface MobileNavProps {
  activeTab: 'home' | 'search' | 'library' | 'account';
  onSelect: (tab: 'home' | 'search' | 'library' | 'account') => void;
}

export function MobileNav({ activeTab, onSelect }: MobileNavProps) {
  const items = [
    { id: 'home' as const, label: 'Home', Icon: Home },
    { id: 'search' as const, label: 'Search', Icon: Search },
    { id: 'library' as const, label: 'Library', Icon: Library },
    { id: 'account' as const, label: 'Account', Icon: User },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden min-h-[64px] pb-[env(safe-area-inset-bottom)] bg-[#040812]/95 backdrop-blur-xl border-t border-white/[0.08] grid grid-cols-4 shrink-0"
    >
      {items.map(({ id, label, Icon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelect(id)}
            className={`relative h-[64px] flex flex-col items-center justify-center gap-1 text-[11px] font-semibold leading-none tracking-tight transition-colors active:scale-95 ${
              active ? 'text-[#38BDF8]' : 'text-[#8FA8C8]'
            }`}
          >
            {active && (
              <span
                aria-hidden="true"
                className="absolute top-0 w-9 h-0.5 rounded-full bg-[#38BDF8]"
              />
            )}
            <Icon className={`w-[22px] h-[22px] ${active ? 'stroke-[2.3]' : ''}`} />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
