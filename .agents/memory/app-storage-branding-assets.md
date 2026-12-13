---
name: App Storage branding assets
description: Public branding media access and managed-sidecar SDK compatibility.
---

Keep public branding files in App Storage and expose only intended objects through the Replit backend rather than changing bucket access policy.

**Why:** This project's bucket enforces public access prevention, so making individual GCS objects anonymously public is rejected. The managed-sidecar client template worked with the 7.x Storage SDK; 9.x required project detection that failed with the supplied configuration.

**How to apply:** Use a narrowly scoped public asset route with media content type, cache headers, and byte-range support. Preserve the managed authentication configuration; never expose private objects or log sidecar credentials. Verify compatibility before upgrading the Storage SDK.
