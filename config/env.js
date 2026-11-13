import 'dotenv/config';

// Keep deployment-specific values outside source control; defaults make local development painless.
export const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  sessionSecret: process.env.SESSION_SECRET || 'development-only-change-me',
  databaseHost: process.env.DB_HOST || 'localhost',
  databasePort: Number(process.env.DB_PORT || 3306),
  databaseUser: process.env.DB_USER || 'lfg_user',
  databasePassword: process.env.DB_PASSWORD || 'webdev',
  databaseName: process.env.DB_NAME || 'lfg_app',
  demoPassword: process.env.DEMO_PASSWORD || 'PlayTogether123!',
};
