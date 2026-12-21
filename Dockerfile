FROM node:24-bookworm-slim AS ui
WORKDIR /ui
RUN npm install -g pnpm@11.25.0
COPY frontend/package.json frontend/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY frontend/ ./
RUN pnpm exec vite build

FROM golang:1.27-bookworm AS server
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY backend/ backend/
RUN CGO_ENABLED=0 go test ./... && CGO_ENABLED=0 go build -trimpath -o /motorlist ./backend/cmd/server

FROM debian:bookworm-slim
WORKDIR /app
RUN mkdir -p .local/photos && chown -R 10001:10001 .local
COPY --from=ui /ui/dist frontend/dist/
COPY --from=server /motorlist /app/motorlist
ENV LISTEN_ADDR=:8086
USER 10001:10001
EXPOSE 8086
ENTRYPOINT ["/app/motorlist"]
