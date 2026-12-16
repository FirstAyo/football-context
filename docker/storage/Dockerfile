FROM dxflrs/garage:v2.6.0@sha256:4b5a318fc9fe2fbec5d3af590eeafe05d83492e6411266fa0b9e215c20264013 AS garage
FROM node:24.24.0-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8
COPY --from=garage /garage /usr/local/bin/garage
COPY docker/storage/start.mjs /opt/storage/start.mjs
RUN mkdir -p /var/lib/garage/meta /var/lib/garage/data /run/garage && chown -R node:node /var/lib/garage /run/garage
USER node
ENTRYPOINT ["node", "/opt/storage/start.mjs"]
