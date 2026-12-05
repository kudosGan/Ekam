/**
 * Pro plan switch. Everything in this folder is hidden unless it is on.
 *
 * Activate for development with the developer command (from the repo root):
 *   npm run dev:pro
 * which sets VITE_PRO_PLAN=1 for the client and PRO_PLAN=1 for the server.
 * For a production build set the same variables (VITE_PRO_PLAN at build time, PRO_PLAN on the server).
 */
export const PRO_PLAN_ENABLED: boolean = import.meta.env.VITE_PRO_PLAN === '1';
