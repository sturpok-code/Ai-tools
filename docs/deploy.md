# API container pilot

This is a fictional-data pilot. Passing CI does not certify the service for production.

1. Build from the repository root with `docker build -t mi-tools-api:pilot .`. The image contains the API and locked production dependencies. It runs under the non-root Node account. Build arguments and the image must never contain credentials.
2. Follow the [API configuration](../README.md) for tenant, application, roles, SKU, identity, task selection and optional AI controls. The service manager supplies runtime configuration and mounts secrets such as the delegated certificate read-only outside the image. Verify readability by the container user. Validate managed identity availability separately. Leave optional history disabled unless private persistence has been approved.
3. The server binds to loopback only. MI_PORT defaults to 8080 and accepts ports 1024–65535. Share a private network namespace with the HTTPS gateway, for example by running both containers in one pod. Route only POST /access and /review to that loopback address. Do not publish the API port. The container uses GET /health/ready. Keep both health routes private. See the [operator guide](operations.md) for checks and recovery.
4. The gateway terminates HTTPS, enforces request size, timeouts and upstream rate limits, and forwards Retry-After. The gateway and service manager control logging, access and retention. Disable request bodies, authorization headers and identifying fields in their logs. Optional [API audit events](../README.md#traffic-limits-and-audit) go to stdout. Never enable verbose credential or document tracing.

Check an anonymous request returns 401, then test allowed and denied fictional accounts in a sandbox tenant before any rollout.
