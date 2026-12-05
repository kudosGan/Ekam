# Pro plan

Everything here is hidden unless the Pro plan is switched on.

| Feature | Where (client) | Server |
|---|---|---|
| Recording (host / co-host, opt-in each time, everyone is notified) | `RecordControl`, `RecordingBanner`, `useRecorder` | `recording` event in `server/src/index.js` |
| Polls and Q&A | `PollsPanel` | `server/src/proplan/index.js` |
| Private messages and file sharing (up to 2 MB, relayed, never stored) | `PrivateChatPanel` | same |
| Whiteboard (everyone draws, host / co-host clears) | `Whiteboard` | same |
| Breakout rooms (people only see and hear their own group) | `Breakouts`, `useBreakoutFilter`, `BreakoutBanner` | same |
| MurphyGAN assistant | `lib/config.ts` (`AI_ENABLED` follows the Pro switch); its icon is always in the control bar | none |

`ProTools.tsx` is the set of control-bar buttons; `store.ts` holds the shared state fed by the `pro:*` socket events.

## Activate later

From the repo root:

    npm run dev:pro

That sets `VITE_PRO_PLAN=1` (client) and `PRO_PLAN=1` (server). For a production build set `VITE_PRO_PLAN=1`
when building the client and `PRO_PLAN=1` on the server. Without them every Pro button, banner and the server's
`pro:*` handlers are off, and MurphyGAN shows its "coming soon" panel.

Add new Pro features as components in this folder and wrap them in `<ProGate>`.

## Known limits

- Breakout rooms separate people on screen and in audio on each client; the underlying connections stay open
  (a modified client could still receive another room's stream). Treat them as a convenience, not a security boundary.
- Recordings are made in the host's browser from the shared tab, so they match what that person sees.
