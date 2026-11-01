# Static asset origin for the frontend gateway. No application credentials or API runtime.
FROM docker.io/nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03
COPY default.conf /etc/nginx/conf.d/default.conf
COPY public/ /srv/frontend/
EXPOSE 8080
