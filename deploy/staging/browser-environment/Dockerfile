ARG BROWSER_BASE
FROM ${BROWSER_BASE}
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/browsers
WORKDIR /opt/browser
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund \
    && ./node_modules/.bin/playwright install --with-deps --only-shell chromium \
    && npm cache clean --force \
    && rm -rf /var/lib/apt/lists/*
COPY client.mjs server.mjs ./
USER node
CMD ["node", "server.mjs"]
