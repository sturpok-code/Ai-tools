FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY limits.mjs preflight.mjs server.mjs handler.mjs microsoft.mjs history.mjs deployment.mjs policy.mjs catalog.mjs infrastructure-catalog.mjs ./
COPY calculations.mjs rows.mjs infrastructure.mjs prompts.mjs examples.mjs review.mjs privacy-policy.mjs ./
COPY authorization.mjs processing.mjs validation.mjs ./
COPY infra-values.mjs infra-operations.mjs infra-maintenance.mjs infra-compliance.mjs ./
USER node
HEALTHCHECK --interval=15s --timeout=4s --start-period=5s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:'+(process.env.MI_PORT||8080)+'/health/ready',{redirect:'error'}).then(r=>process.exit(r.status===200?0:1))"]
CMD ["node", "server.mjs"]
