FROM node:22-alpine

WORKDIR /workspace/frontend

RUN npm install -g pnpm

COPY .npmrc package.json pnpm-lock.yaml* ./

RUN pnpm config set minimum-release-age 0 && pnpm install

COPY . .

ENV PORT=3000 \
    NODE_ENV=development

EXPOSE 3000

CMD ["pnpm", "dev"]
