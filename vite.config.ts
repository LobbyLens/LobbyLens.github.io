import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
const basePath = process.env.PAGES_BASE_PATH?.replace(/^\/+|\/+$/g, '');
const base = basePath ? `/${basePath}/` : '/';
type MiddlewareServer = { middlewares: { use: (handler: (request: { url?: string }, response: unknown, next: () => void) => void) => void } };
function rewriteApplePath(server: MiddlewareServer) {
  server.middlewares.use((request, _response, next) => {
    const route = `${base}scan/apple-ocr`;
    if (request.url?.split('?')[0] === route) request.url = request.url.replace(route, `${route}/index.html`);
    next();
  });
}
const appleRoute = { name: 'apple-ocr-exact-path', configureServer: rewriteApplePath, configurePreviewServer: rewriteApplePath };
export default defineConfig({ base, plugins: [appleRoute, react(), tailwindcss()], server: { port: 5176, strictPort: true }, build: { manifest: 'asset-manifest.json', rollupOptions: { input: ['index.html', 'scan/apple-ocr/index.html'] } } });
