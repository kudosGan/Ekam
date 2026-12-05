# Ekam (एकम्) – One platform. Everyone connected.

*Ekam means "one" in Sanskrit.* Small-room video meetings with a local Llama assistant.

Peer-to-peer WebRTC (full mesh, max 12 people per room) + Socket.io signaling + Ollama-powered AI side panel.

**Live demo: https://ekam-w7od.onrender.com** — create a meeting with a name and password, then use the Invite button to
send the invitation. (Free hosting: if nobody has used it for ~15 minutes the first load takes about a minute to wake up.)

```
ekam/
├── server/                      # Socket.io signaling (Node >= 18); also serves client/dist if built
│   └── src/ index.js, rooms.js, static.js
├── client/                      # React + Vite + TS + Tailwind
│   └── src/
│       ├── components/          # Lobby, Room, VideoGrid, VideoTile, ControlBar, DeviceMenu,
│       │                        # ParticipantsPanel, ChatPanel, AiPanel, SettingsModal, ...
│       ├── hooks/               # useMeeting (media+socket+WebRTC+reconnect), useSpeechRecognition,
│       │                        # useSpeaking, useOllama
│       └── lib/                 # ollama client (streaming), prompts/context, config, types
├── Dockerfile  docker-compose.yml  Caddyfile  .env.example
```

## Run it (development)

```powershell
cd server; npm install; npm start          # signaling on :3001
cd client; npm install; npm run dev        # http://localhost:5173  (proxies /socket.io to :3001)

ollama pull llama3.2
$env:OLLAMA_ORIGINS="*"; ollama serve      # bash: OLLAMA_ORIGINS="*" ollama serve
```
If Ollama already runs as a background service/tray app, quit it first (or set `OLLAMA_ORIGINS` as a system
environment variable and restart it).

### Try it from a phone / another PC on your network
Browsers only allow camera/mic on `localhost` or HTTPS, so use:
```powershell
cd client; npm run dev:https               # https://<your-LAN-IP>:5173  (self-signed cert: click through the warning)
```
Signaling goes through the same HTTPS origin, so nothing else to configure. Note the Llama panel talks to
`localhost:11434` from the *viewer's* browser, so it only works on machines that run Ollama themselves.

## Deploy (HTTPS, one command)
```bash
cp .env.example .env            # set DOMAIN=meet.example.com (DNS pointing at the host, ports 80/443 open)
docker compose up -d --build    # Caddy gets a Let's Encrypt cert and proxies to the Node app
```
Every push to `main` also publishes an image to GitHub Container Registry (tags `latest`, the short commit SHA,
and `vX.Y.Z` for version tags). Run it without building anything:
```bash
docker run -p 3001:3001 ghcr.io/kudosgan/ekam:latest      # http://localhost:3001 (put TLS in front for other devices)
```
The published image has no TURN relay baked in; build it yourself with the `VITE_TURN_*` build args if you need one.
The first publish creates the package as private: on GitHub open *Packages → ekam → Package settings* and change the
visibility to public if you want others to pull it.

With `DOMAIN=localhost` you get `https://localhost` using Caddy's internal CA. Without Docker:
`cd client && npm run build`, then `cd server && npm start` serves the app and signaling on one port (put your own
TLS proxy in front).

### Run it on GitHub (Codespaces, no other service)
1. On the repo page click **Code → Codespaces → Create codespace on main**.
2. Wait for setup (installs and builds, a couple of minutes). The server starts by itself and the app opens in a browser tab.
3. Open the **Ports** tab, right-click port **3001 → Port Visibility → Public**. The address in that row
   (`https://<name>-3001.app.github.dev`) works on any device; share it to invite others.

It runs only while the codespace is running (it stops itself after an idle period), and the address changes if you
make a new codespace. Free accounts get a monthly allowance of codespace hours.

### One-click hosting on Render (free, public HTTPS link)
1. Sign in at https://render.com with your GitHub account.
2. **New → Blueprint**, pick the `Ekam` repo, and click **Apply**. Render reads [render.yaml](render.yaml), builds the
   Dockerfile and gives you `https://ekam-xxxx.onrender.com`.
3. Share that link; anyone can create or join a meeting from it.

The free plan sleeps after ~15 minutes without traffic (first visit then takes about a minute to wake) and keeps
everything in memory, so rooms reset on a restart. For calls between strict networks add a TURN server (below).
The Llama panel still talks to Ollama on each viewer's own machine.

### TURN (for strict NATs / corporate / some mobile networks)
STUN alone fails for a minority of network pairs. Run a TURN server (e.g. coturn) and set, before building the
client: `VITE_TURN_URL`, `VITE_TURN_USERNAME`, `VITE_TURN_CREDENTIAL` (see `.env.example`).

### Config
| Variable | Where | Default |
|---|---|---|
| `VITE_SERVER_URL` | client build | same origin |
| `VITE_TURN_*` | client build | none |
| `PORT` | server | `3001` |
| `CLIENT_ORIGIN` | server (comma list) | any origin (set it when client and server are on different origins) |
| `STATIC_DIR` | server | `../client/dist` if present |
| `MEETING_LIMIT_FREE_MIN` | server | `120` (free plan: 2 hours per meeting) |
| `MEETING_LIMIT_PRO_MIN` | server | `240` (Pro plan: 4 hours per meeting) |
| `MONTHLY_LIMIT_HOURS` | server | `0` = off. Not enforced yet, see below |

### Meeting time limits
Each meeting is limited to 2 hours on the free plan and 4 hours on the Pro plan (`PRO_PLAN=1`). Only time with at least
one person in the meeting counts. Everyone sees a countdown in the last 15 minutes (warnings at 15, 5 and 1 minute), then
the server ends the meeting and closes it. The logic is in `server/src/limits.js`.

A **monthly limit** (hours of meetings per account per month) is left for the developer: it needs accounts and stored
usage, which the app does not have yet. `monthlyQuotaExceeded()` in `server/src/limits.js` is the hook (it always allows
for now) and the join handler already calls it when a meeting is created. The comments there explain how to switch it on.

Ollama endpoint and model tag are changed in the app (AI panel → gear icon) and stored in `localStorage`.

## Features
- **Layouts**: pick how the meeting is shown from the layout icon (top-right of the video area). The host can also tick
  *For everyone* to push their layout to all participants.

  ![Meeting layouts](docs/layouts.png)

- Lobby with preview and device pickers. **New meeting** takes a meeting name and a password (a random 6-digit one is
  suggested; clear it for an open meeting). **Join meeting** takes the meeting ID or a pasted invite link plus the password.
- **Invite** button (opens automatically for the creator): copies a ready-to-send invitation with the meeting name, ID,
  password and a one-click link, e.g. `https://…/?room=abc123xyz#pwd=482913`. The password sits in the URL fragment, which
  browsers never send to the server, so it stays out of server logs.
- Passwords are stored only as salted scrypt hashes in memory; five wrong attempts lock that client out of that room for
  a minute. Wrong password, unknown meeting and lockout send you back to the lobby with a clear message.
- 12-person cap with a clean "meeting is full" screen. Video quality steps down automatically as the room fills
  (full quality up to 4 people, then lower bitrate, and half resolution from 7+), so big rooms stay usable.
- Responsive grid, active-speaker ring, pin/spotlight (screen shares auto-spotlight), screen share, chat.
- Raise hand, emoji reactions, switch mic/camera mid-call.
- Host (first in the room, transfers when they leave): mute one / mute all / remove — enforced on the server.
- Auto-reconnect: if the connection drops, the call is rebuilt automatically; failed ICE paths restart themselves.
- Llama panel: live speaker-labeled transcript, Summarize, Action Items, private Ask Llama, reachability status + settings.
- Share any Llama result (or answer) to the meeting chat with one click; download meeting notes (summary, transcript, chat) as Markdown.
- When you leave a meeting that had speech or chat, an end screen auto-generates a summary + action items (if Ollama is up) and offers the notes download.

## Notes / limits
- **Speech-to-text** uses the Web Speech API: Chrome/Edge only; Chrome sends audio to its vendor's speech service
  (not fully offline). Each browser transcribes only its own mic; the server relays the text so everyone shares one
  transcript. Muting stops transcription.
- Llama prompts go only to your local Ollama; the "Ask Llama" thread is private. Context = last ~14k chars of transcript + chat.
- The server keeps the last 500 chat/transcript items per room in memory only; empty rooms are deleted.
- Mesh topology: each person uploads their video to every other person (11 streams at 12 people), which is why rooms
  are capped. Quality is best up to ~6 people; 7–12 works but needs decent upload bandwidth and a reasonably modern
  computer (phones and slow networks may struggle). To go much bigger you would need an SFU server (e.g. LiveKit or
  mediasoup) instead of a mesh. To change the cap, edit `MAX_PARTICIPANTS` in `server/src/rooms.js` and
  `client/src/lib/config.ts` (keep them equal).
- Cleanup: on leave/unmount all tracks are stopped (camera light off), peer connections closed, socket listeners
  removed, audio contexts closed, speech recognition aborted, reaction timers cleared and Llama requests aborted.
