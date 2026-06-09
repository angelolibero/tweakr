import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { visualControlLayer } from './vcl/build/plugin';

export default defineConfig({
  plugins: [react(), tailwindcss(), visualControlLayer()],
  // Pin the dev port so the panel WebSocket, the verify script, and the docs
  // all agree on http://localhost:5174.
  server: { port: 5174 },
});
