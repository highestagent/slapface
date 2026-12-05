import { Blocks, Database, FolderArchive, Shapes, Sparkles } from 'lucide-react';
import type { RailTab } from '../state/useStudioStore';

interface LeftRailProps {
  activeTab: RailTab;
  packCount: number;
  onSelectTab: (tab: RailTab) => void;
}

const RAIL_ITEMS: Array<{ id: RailTab; label: string; icon: typeof Database }> = [
  { id: 'data', label: 'DATA', icon: Database },
  { id: 'blocks', label: 'BLOCKS', icon: Blocks },
  { id: 'shell', label: 'SHELL', icon: Shapes },
  { id: 'recipes', label: 'RECIPES', icon: Sparkles },
  { id: 'pack', label: 'PACK', icon: FolderArchive },
];

export function LeftRail({ activeTab, packCount, onSelectTab }: LeftRailProps) {
  return (
    <nav className="left-rail" aria-label="Studio tools">
      {RAIL_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`rail-tab ${isActive ? 'active' : ''}`}
            onClick={() => onSelectTab(item.id)}
            aria-current={isActive ? 'page' : undefined}
          >
            <Icon size={18} strokeWidth={2} />
            <span className="rail-tab-label">{item.label}</span>
            {item.id === 'pack' && packCount > 0 && <span className="rail-badge">{packCount}</span>}
          </button>
        );
      })}
    </nav>
  );
}
