import { BookOpen, Bookmark, Compass, FileCheck2, SlidersHorizontal } from 'lucide-react';

export type NavTab = 'home' | 'notes' | 'quizzes' | 'review' | 'settings';

interface BottomNavProps {
  active: NavTab;
  onChange: (tab: NavTab) => void;
}

const ITEMS: { id: NavTab; label: string; Icon: typeof Compass }[] = [
  { id: 'home', label: '研习', Icon: Compass },
  { id: 'notes', label: '讲义', Icon: BookOpen },
  { id: 'quizzes', label: '周测', Icon: FileCheck2 },
  { id: 'review', label: '回顾', Icon: Bookmark },
  { id: 'settings', label: '设置', Icon: SlidersHorizontal },
];

export function BottomNav({ active, onChange }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="主导航">
      <div className="bottom-nav-inner">
        {ITEMS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={`nav-item${active === id ? ' active' : ''}`}
            onClick={() => onChange(id)}
          >
            <Icon size={19} strokeWidth={active === id ? 2 : 1.6} />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
