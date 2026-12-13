import { Storage } from '@google-cloud/storage';
import { fileURLToPath } from 'node:url';

// Uses Replit's managed sidecar identity; no account keys are read or logged.
const endpoint = 'http://127.0.0.1:1106';
const storage = new Storage({
  credentials: {
    audience: 'replit',
    subject_token_type: 'access_token',
    token_url: `${endpoint}/token`,
    type: 'external_account',
    credential_source: {
      url: `${endpoint}/credential`,
      format: { type: 'json', subject_token_field_name: 'access_token' },
    },
    universe_domain: 'googleapis.com',
  },
  projectId: '',
});

const publicRoot = process.env.PUBLIC_OBJECT_SEARCH_PATHS?.split(',')[0]?.trim();
if (!publicRoot) throw new Error('App Storage public asset path is not configured.');
const [bucket, ...prefix] = publicRoot.replace(/^\/+/, '').split('/');
if (!bucket) throw new Error('App Storage public bucket is missing.');
const variant = process.argv[2] ?? 'desktop';
if (variant !== 'desktop' && variant !== 'mobile') throw new Error('Use desktop or mobile.');
const filename = variant === 'mobile' ? 'opening-splash-mobile-v1.mp4' : 'opening-splash-v1.mp4';
const destination = [...prefix, `branding/${filename}`].filter(Boolean).join('/');
const [file] = await storage.bucket(bucket).upload(
  fileURLToPath(new URL(`../../generated-artifacts/${filename}`, import.meta.url)),
  {
    destination,
    resumable: false,
    metadata: { contentType: 'video/mp4', cacheControl: 'public, max-age=31536000, immutable' },
  },
);
// The bucket intentionally disallows public ACLs. Only the fixed branding asset
// is exposed by the application's read-only /api/branding route.
console.log(`Uploaded splash video (${(await file.getMetadata())[0].size} bytes).`);
