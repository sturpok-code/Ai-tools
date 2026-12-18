FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY server.mjs handler.mjs history.mjs deployment.mjs policy.mjs catalog.mjs infrastructure-catalog.mjs ./
COPY calculations.mjs rows.mjs infrastructure.mjs prompts.mjs examples.mjs review.mjs ./
USER node
HEALTHCHECK --interval=15s --timeout=4s --start-period=5s --retries=3 CMD ["node","-e","require('node:net').connect(8080,'127.0.0.1').on('connect',function(){this.end()}).on('error',()=>process.exit(1))"]
CMD ["node", "server.mjs"]
