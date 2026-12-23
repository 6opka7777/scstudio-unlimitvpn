FROM node:24-alpine
WORKDIR /app
RUN mkdir /data && chown node /data
COPY index.html qr.js vault.js bot.mjs server.mjs issue.mjs ./
USER node
CMD ["node","server.mjs"]
