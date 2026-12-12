FROM node:24-alpine

# Install ffmpeg for audio loudness normalization (-16 LUFS) and silence trimming
RUN apk add --no-cache ffmpeg

WORKDIR /app
COPY package.json yarn.lock* ./
RUN yarn install --frozen-lockfile || yarn install

COPY . .
ENV PORT=3000
EXPOSE 3000
CMD ["yarn", "start"]
