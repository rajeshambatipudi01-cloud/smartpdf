import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  base: '/smartpdf/',
  worker: {
    format: 'es',
  },
  optimizeDeps: {
    exclude: ['pdfjs-dist'],
  },
  server: {
    proxy: {
      '/api': {
        target: process.env.VITE_OFFICE_SERVER_URL || 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return

          if (/node_modules\/(react|react-dom|scheduler)\//.test(id))
            return 'react-vendor'

          if (id.includes('pdfjs-dist')) return 'pdfjs'
          if (id.includes('pdf-lib')) return 'pdf-lib'
          if (id.includes('fabric')) return 'fabric'
          if (id.includes('jspdf')) return 'jspdf'
          if (id.includes('html2pdf.js')) return 'html2pdf'
          if (id.includes('xlsx')) return 'xlsx'
          if (id.includes('mammoth')) return 'mammoth'
          if (id.includes('docx')) return 'docx'
          if (id.includes('lucide-react')) return 'icons'
        },
      },
    },
  },
})
