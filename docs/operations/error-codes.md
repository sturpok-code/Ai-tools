# HTTP status guide

401: authentication required. 403: access denied. 422: input or policy rejected. 429: capacity or rate limit. 503: dependency or service unavailable. Consult handler.mjs for exact branches; never expose raw provider errors.
