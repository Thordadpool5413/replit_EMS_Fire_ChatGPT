import { Router } from 'express';
import { splashObject } from '../lib/branding-storage';
import { videoRange } from '../lib/video-range';

const router = Router();

// Deliberately fixed path: this is not a general-purpose public object proxy.
router.get(['/branding/opening-splash-v1.mp4', '/branding/opening-splash-mobile-v1.mp4'], async (req, res) => {
  try {
    const file = splashObject(req.path === '/branding/opening-splash-mobile-v1.mp4' ? 'mobile' : 'desktop');
    const [metadata] = await file.getMetadata();
    const size = Number(metadata.size);
    if (!Number.isSafeInteger(size) || size <= 0) throw new Error('Invalid branding asset');
    const range = req.headers.range ? videoRange(req.headers.range, size) : undefined;
    if (range === null) {
      res.set('Content-Range', `bytes */${size}`).status(416).end();
      return;
    }
    res.set({
      'Content-Type': 'video/mp4',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Accept-Ranges': 'bytes',
      'X-Content-Type-Options': 'nosniff',
      'Content-Length': String(range ? range.end - range.start + 1 : size),
    });
    if (range) res.status(206).set('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
    if (req.method === 'HEAD') { res.end(); return; }
    const stream = file.createReadStream(range ? { start: range.start, end: range.end } : {});
    res.on('close', () => stream.destroy());
    stream.on('error', () => {
      req.log.warn('Opening splash stream failed');
      if (!res.headersSent) {
        res.removeHeader('Content-Length');
        res.removeHeader('Content-Range');
        res.set('Cache-Control', 'no-store').status(503).end();
      } else res.destroy();
    });
    stream.pipe(res);
  } catch {
    req.log.warn('Opening splash asset unavailable');
    res.set('Cache-Control', 'no-store').status(503).end();
  }
});

export default router;
