FROM docker.io/library/node:24.20.0-bookworm-slim@sha256:6642ef280aebc09c4541bee0b15c9f89f0f3f3c247ddee79ae1d37eddfdcbbaa
WORKDIR /srv/frontend
COPY . .
ARG FRONTEND_REVISION=development
ENV SFX_FRONTEND_REVISION=$FRONTEND_REVISION
USER node
EXPOSE 8080
CMD ["node", "deploy/frontend/gateway.mjs"]
