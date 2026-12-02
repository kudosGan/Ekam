import type { ReactNode } from 'react';
import { X } from 'lucide-react';

interface Props {
  title: ReactNode;
  onClose: () => void;
  actions?: ReactNode;
  children: ReactNode;
}

export default function PanelShell({ title, onClose, actions, children }: Props) {
  return (
    <aside className="fixed inset-0 z-40 flex flex-col bg-surface pt-[env(safe-area-inset-top)] md:static md:z-auto md:h-full md:w-80 md:shrink-0 md:border-l md:border-surface-border md:pt-0 lg:w-96">
      <header className="flex items-center justify-between gap-2 border-b border-surface-border px-4 py-3">
        <h2 className="truncate text-sm font-semibold">{title}</h2>
        <div className="flex items-center gap-1">
          {actions}
          <button onClick={onClose} aria-label="Close panel" className="rounded p-1 text-neutral-400 hover:bg-neutral-700 hover:text-white">
            <X size={16} />
          </button>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
    </aside>
  );
}
