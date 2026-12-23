import { connectDatabase } from './config/db';
import { env } from './config/env';
import { createApiApp } from './app';

async function bootstrap(): Promise<void> {
  await connectDatabase();
  const app = createApiApp();
  app.listen(env.port, '0.0.0.0', () => {
    console.log(`FashionHub API server listening on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start FashionHub backend server:', err);
  process.exit(1);
});
