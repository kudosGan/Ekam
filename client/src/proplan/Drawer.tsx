import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import './Drawer.css';

interface Props {
  title: string;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}

/** Slide-in panel shared by the Pro tools. */
export default function Drawer({ title, onClose, wide, children }: Props) {
  return (
    <aside className={`pro-drawer ${wide ? 'pro-drawer--wide' : ''}`} role="dialog" aria-label={title}>
      <header className="pro-drawer__head">
        <h2 className="pro-drawer__title">{title}</h2>
        <button className="pro-drawer__close" onClick={onClose} aria-label="Close">
          <X size={18} />
        </button>
      </header>
      <div className="pro-drawer__body">{children}</div>
    </aside>
  );
}
