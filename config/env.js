import 'dotenv/config';

// Keep deployment-specific values outside source control; defaults make local development painless.
export const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  sessionSecret: process.env.SESSION_SECRET || 'development-only-change-me',
  databaseFile: process.env.DATABASE_FILE || './db/lfg.sqlite',
  demoPassword: process.env.DEMO_PASSWORD || 'PlayTogether123!'
};
