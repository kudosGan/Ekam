import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// `npm run dev`        -> http://localhost:5173
// `npm run dev:https`  -> https://<your-lan-ip>:5173 (self-signed cert) so phones / other PCs can use camera & mic
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'https' ? [basicSsl()] : [])],
  server: {
    port: 5173,
    host: true,
    // Same-origin signaling: works over HTTPS too (no mixed-content blocking).
    proxy: { '/socket.io': { target: 'http://localhost:3001', ws: true } },
  },
}));
