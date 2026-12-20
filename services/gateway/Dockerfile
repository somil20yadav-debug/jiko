# JIKO gateway — multi-stage: build with Go, ship a tiny static binary.
FROM golang:1.27-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY *.go ./
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /jiko-gateway .

FROM alpine:3.21
RUN apk add --no-cache ca-certificates \
 && adduser -D -u 10001 gateway
USER gateway
COPY --from=build /jiko-gateway /usr/local/bin/jiko-gateway
ENV PORT=8080
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" >/dev/null || exit 1
ENTRYPOINT ["/usr/local/bin/jiko-gateway"]
