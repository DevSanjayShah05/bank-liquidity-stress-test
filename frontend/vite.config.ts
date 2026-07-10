import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Run Rate frontend. In dev, VITE_API_BASE (see .env.example) points at
// the FastAPI backend (uvicorn on :8011).
export default defineConfig({
  plugins: [react()],
})
