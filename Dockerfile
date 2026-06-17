FROM node:20-alpine

RUN apk add --no-cache openssl

WORKDIR /app

RUN addgroup -S app && adduser -S app -G app

COPY package*.json ./
RUN npm install

COPY . .
RUN npx prisma generate

RUN chown -R app:app /app

USER app

EXPOSE 3000

CMD ["sh", "-c", "npx prisma migrate deploy && npm run dev"]
