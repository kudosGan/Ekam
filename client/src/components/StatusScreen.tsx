import type { ReactNode } from 'react';

export default function StatusScreen({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex h-full items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-surface-border bg-surface p-8 text-center">
        <h1 className="text-xl font-semibold">{title}</h1>
        <div className="text-sm text-neutral-400">{children}</div>
        {action}
      </div>
    </div>
  );
}
