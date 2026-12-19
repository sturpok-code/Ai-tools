FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY preflight.mjs server.mjs ./
COPY backend/ ./backend/
USER node
HEALTHCHECK --interval=15s --timeout=4s --start-period=5s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:'+(process.env.MI_PORT||8080)+'/health/ready',{redirect:'error'}).then(r=>process.exit(r.status===200?0:1))"]
CMD ["node", "server.mjs"]
