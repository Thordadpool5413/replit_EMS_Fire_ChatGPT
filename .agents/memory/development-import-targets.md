---
name: Development import target verification
description: Replit runtime environment labels do not identify the application's database environment.
---

Do not use `REPLIT_ENVIRONMENT` as proof that application data is development or production.

**Why:** Replit's official documentation identifies it as the platform environment. It rejected a legitimate development import when interpreted as the app environment.

**How to apply:** Before administrative database writes, independently establish the development target with the development database tool and compare the connection's non-secret database identity. Also reject deployment runtimes. Never override a runtime flag merely to make an import pass.
