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
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-surface-border bg-surface">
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
