import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { createApiApp } from './backend/app';
import { connectDatabase } from './backend/config/db';
import { env } from './backend/config/env';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer(): Promise<void> {
  await connectDatabase();

  const app = createApiApp();
  const isProd = env.nodeEnv === 'production' && fs.existsSync(path.resolve(__dirname, 'dist/index.html'));

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`FashionHub full-stack server running on http://localhost:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FashionHub server:', err);
  process.exit(1);
});
