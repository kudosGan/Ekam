import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // host: true lets other devices on your LAN open the app (getUserMedia still needs HTTPS or localhost).
  server: { port: 5173, host: true },
});
