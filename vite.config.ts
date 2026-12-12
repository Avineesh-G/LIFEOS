import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function gymVideoDevBackendPlugin() {
  return {
    name: 'lifeos-gym-video-dev-backend',
    configureServer(server: any) {
      server.middlewares.use((req: any, res: any, next: () => void) => {
        const url = String(req.url || '');
        if (url.startsWith('/api/gym-video?') || url === '/api/gym-video') {
          void server
            .ssrLoadModule('/shared/gym/gymVideoServerHandler.ts')
            .then((m: any) => m.handleGymVideoRequest(req, res))
            .catch((err: any) => {
              res.statusCode = 500;
              res.end(String(err?.message || err));
            });
          return;
        }
        if (url === '/api/gym-videos' || url.startsWith('/api/gym-videos?')) {
          void server
            .ssrLoadModule('/shared/gym/gymVideoServerHandler.ts')
            .then((m: any) => m.handleGymVideosManifestRequest(req, res))
            .catch((err: any) => {
              res.statusCode = 500;
              res.end(String(err?.message || err));
            });
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), gymVideoDevBackendPlugin()],
  base: '/',
  resolve: {
    dedupe: ['react', 'react-dom', 'framer-motion', 'react-router-dom'],
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-router-dom',
      'framer-motion',
      'firebase/app',
      'firebase/auth',
      'firebase/firestore',
      'lucide-react',
      'date-fns',
      '@material/material-color-utilities',
      '@capacitor/camera',
      'recharts',
      '@phosphor-icons/react',
    ],
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router-dom')) {
              return 'vendor-react';
            }
            if (id.includes('framer-motion')) {
              return 'vendor-motion';
            }
            if (id.includes('firebase')) {
              return 'vendor-firebase';
            }
            if (id.includes('recharts') || id.includes('d3-')) {
              return 'vendor-charts';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            if (id.includes('@material/material-color-utilities')) {
              return 'vendor-material';
            }
          }
        },
      },
    },
  },
  server: {
    warmup: {
      clientFiles: [
        './src/main.tsx',
        './src/App.tsx',
        './src/components/Layout.tsx',
        './src/pages/Home.tsx',
      ],
    },
    watch: {
      usePolling: true,
      interval: 100,
    },
    hmr: {
      overlay: true,
    },
  },
});

