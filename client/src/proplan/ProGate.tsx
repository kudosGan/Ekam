import type { ReactNode } from 'react';
import { PRO_PLAN_ENABLED } from './config';

/** Renders its children only when the Pro plan is switched on (see config.ts). */
export default function ProGate({ children }: { children: ReactNode }) {
  return PRO_PLAN_ENABLED ? <>{children}</> : null;
}
