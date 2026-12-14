// Vercel function entry point: serves every /api/* request (see the rewrite in vercel.json).
// Configuration comes from the Vercel project's environment variables: MONGODB_URI, JWT_SECRET.
import { createApp } from '../backend/src/app.js';
import { env } from '../backend/src/config/env.js';
import { createServerlessHandler } from '../backend/src/serverless.js';

export default createServerlessHandler({ app: createApp(), mongoUri: env.mongoUri });
