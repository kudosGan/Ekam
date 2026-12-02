# Zoomie – small-room video meetings with a local Llama assistant

Peer-to-peer WebRTC (full mesh, max 6 people per room) + Socket.io signaling + Ollama-powered AI side panel.

```
zoomie/
├── server/                      # Socket.io signaling (Node >= 18)
│   └── src/
│       ├── index.js             # socket events, relay, chat/transcript fan-out
│       └── rooms.js             # room state + 6-user cap (atomic check)
└── client/                      # React + Vite + TS + Tailwind
    └── src/
        ├── App.tsx              # lobby <-> room switch
        ├── components/          # Lobby, Room, VideoGrid, VideoTile, ControlBar,
        │                        # ParticipantsPanel, ChatPanel, AiPanel, SettingsModal, ...
        ├── hooks/
        │   ├── useMeeting.ts        # media + socket + RTCPeerConnections + cleanup
        │   ├── useSpeechRecognition.ts  # Web Speech API -> transcript
        │   ├── useSpeaking.ts       # active-speaker detection (AudioContext)
        │   └── useOllama.ts         # endpoint/model settings + health polling
        └── lib/                 # ollama client (streaming), prompts/context, config, types
```

## Run it

```powershell
# 1. Signaling server  (http://localhost:3001)
cd server
npm install
npm start

# 2. Frontend  (http://localhost:5173)   -- new terminal
cd client
npm install
npm run dev

# 3. Local Llama  -- new terminal
ollama pull llama3.2
$env:OLLAMA_ORIGINS="*"; ollama serve          # PowerShell
# OLLAMA_ORIGINS="*" ollama serve              # macOS / Linux
```

If Ollama already runs as a background service/tray app, quit it first (or set `OLLAMA_ORIGINS` as a
system environment variable and restart it), otherwise the CORS setting is not applied.

Open http://localhost:5173 in two or more tabs/browsers, create a meeting, and share the invite link.

### Config
| Variable | Where | Default |
|---|---|---|
| `VITE_SERVER_URL` | client (`.env`) | `http(s)://<page-host>:3001` |
| `PORT` | server | `3001` |
| `CLIENT_ORIGIN` | server (comma list) | any origin (dev) |

Ollama endpoint and model tag are changed in the app (AI panel → gear icon) and stored in `localStorage`.

## Notes / limits
- **Camera & mic require HTTPS or `localhost`.** For other devices on your LAN, serve both client and server over HTTPS.
- **STUN only.** Peers behind strict NATs/firewalls need a TURN server; add it to `ICE_SERVERS` in `client/src/lib/config.ts`.
- **Speech-to-text** uses the Web Speech API: works in Chrome/Edge; in Chrome the audio is sent to the browser vendor's
  speech service (not fully offline). Each browser transcribes only its own mic and the server relays the text, so
  everyone shares one speaker-labeled transcript. Muting stops transcription.
- Llama prompts run entirely against your local Ollama; the "Ask Llama" thread is private to you. The meeting log
  sent to Llama is the last ~14k characters of transcript + chat.
- The server keeps the last 500 chat/transcript items per room in memory only; empty rooms are deleted.
- Cleanup: on leave/unmount all tracks are `stop()`ped (camera light off), peer connections closed, socket listeners removed
  and disconnected, audio contexts closed, speech recognition aborted, in-flight Llama requests aborted.
