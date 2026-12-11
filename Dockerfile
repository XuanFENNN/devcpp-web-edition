# Build the site locally first. The deployed image contains no Node or source tree.
ARG NGINX_BASE=nginx@sha256:bb8f722b4be005fcd7827816a136ab779fd40185d85b5171be915cc7fc0575c7
FROM ${NGINX_BASE}
COPY deploy/default.conf /etc/nginx/conf.d/default.conf
COPY dist/ /usr/share/nginx/html/
