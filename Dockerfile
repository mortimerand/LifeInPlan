FROM node:20-bookworm-slim AS build
WORKDIR /app
ARG BASE_PATH=
ENV BASE_PATH=${BASE_PATH}
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
RUN npm run build

FROM node:20-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ARG BASE_PATH=
ENV BASE_PATH=${BASE_PATH}
COPY package.json ./
COPY --from=build /app/dist ./dist
COPY --from=build /app/db/migrations ./db/migrations
EXPOSE 3000
CMD ["node", "dist/boot.js"]
