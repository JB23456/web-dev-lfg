// server.js is deliberately small: app.js owns configuration and routing so it can be tested independently.
import app from './app.js';
import { env } from './config/env.js';

app.listen(env.port, () => {
  console.log(`LFG App listening on http://localhost:${env.port}`);
});
