import { Storage } from '@google-cloud/storage';

const endpoint = 'http://127.0.0.1:1106';
export const brandingStorage = new Storage({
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

export function splashObject(variant: 'desktop' | 'mobile' = 'desktop') {
  const root = process.env.PUBLIC_OBJECT_SEARCH_PATHS?.split(',')[0]?.trim();
  if (!root) throw new Error('Public branding storage is not configured');
  const [bucket, ...prefix] = root.replace(/^\/+/, '').split('/');
  const filename = variant === 'mobile' ? 'opening-splash-mobile-v1.mp4' : 'opening-splash-v1.mp4';
  return brandingStorage.bucket(bucket).file([...prefix, `branding/${filename}`].filter(Boolean).join('/'));
}
