# 🚀 Chatly — Distributed Real-Time Chat Platform

A **WhatsApp-inspired** full-stack chat application built with a microservices architecture, demonstrating production-grade distributed systems patterns.

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript" />
  <img src="https://img.shields.io/badge/Node.js-20-339933?logo=nodedotjs" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react" />
  <img src="https://img.shields.io/badge/gRPC-Service%20Mesh-244C5A" />
  <img src="https://img.shields.io/badge/Kafka-Event%20Streaming-231F20?logo=apachekafka" />
  <img src="https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker" />
</p>

---

## ✨ Key Features

- **Real-time messaging** with WebSocket + delivery receipts (✓ sent, ✓✓ delivered, ✓✓ read)
- **Typing indicators** and **online presence** with Redis TTL heartbeats
- **Group chats** with admin roles, member management, and CRDT conflict resolution
- **Full-text search** across messages using MongoDB text indexes
- **File uploads** with swappable storage (Cloudinary / Local) via Adapter pattern
- **Notification system** with Strategy pattern + Dead Letter Queue
- **JWT auth** with refresh token rotation and Google OAuth
- **CQRS + Event Sourcing** via Kafka event streams

## 🏗️ Architecture

```
Client (Next.js) → API Gateway (REST/WebSocket) → Microservices (gRPC)
                                                       ↓
                                              PostgreSQL / MongoDB / Redis
                                                       ↓
                                              Kafka + RabbitMQ (Events)
```

**8 independent services**: Auth, User, Message, Presence, Chat, Notification, Media, API Gateway

## 🚀 Quick Start

### Prerequisites

- Node.js 20+ & npm 9+
- Docker Desktop

### 1. Install dependencies

```bash
npm install
```

### 2. Start infrastructure

```bash
cd infra/docker && docker-compose up -d
```

### 3. Build & run

```bash
npm run build

# Option A: Run all services at once (monolith mode)
cd services/monolith && npm run dev

# Option B: Run services individually (see docs/GUIDE.md)
```

### 4. Start frontend

```bash
cd apps/web && npm run dev
# Open http://localhost:3000
```

## 📖 Documentation

- **[Complete Project Guide](docs/GUIDE.md)** — Architecture diagrams, API reference, deployment guide, testing instructions
- **[Deployment Guide](docs/deployment.md)** — Step-by-step Render + Vercel deployment

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js 16, React 19, Vanilla CSS (dark glassmorphism) |
| Gateway | Express, WebSocket (ws), JWT Auth |
| Services | gRPC, Protobuf, TypeScript |
| Databases | PostgreSQL 16, MongoDB 7, Redis 7 |
| Messaging | Apache Kafka, RabbitMQ |
| DevOps | Turborepo, Docker Compose, Kubernetes, k6 |

## 📐 Design Patterns

| Pattern | Service | Purpose |
|---|---|---|
| CQRS + Event Sourcing | Message | Separate reads/writes via Kafka |
| Strategy | Notification | Pluggable notification channels |
| Factory + Adapter | Media | Swappable storage backends |
| CRDT (Vector Clock + LWW) | Chat | Conflict-free concurrent edits |
| Observer / Pub-Sub | Gateway | Real-time event fan-out |
| Repository | All | Abstracted data access |

## 📁 Project Structure

```
├── apps/web/          → Next.js frontend
├── services/
│   ├── auth-service/  → JWT + bcrypt + OAuth
│   ├── user-service/  → Profiles + contacts + Redis cache
│   ├── message-service/ → CQRS + Kafka events
│   ├── presence-service/ → Redis heartbeats
│   ├── chat-service/  → Groups + CRDTs
│   ├── notification-service/ → Strategy + DLQ
│   ├── media-service/ → Factory + Adapter
│   ├── api-gateway/   → REST→gRPC + WebSocket hub
│   └── monolith/      → All services in 1 process
├── packages/
│   ├── proto/         → Protobuf definitions (5 .proto files)
│   └── shared/        → Error classes, CRDT, types, utils
├── infra/
│   ├── docker/        → Docker Compose (6 containers)
│   ├── k8s/           → Kubernetes manifests
│   └── scripts/       → k6 load tests
└── docs/              → Architecture guide + deployment docs
```

## 📜 License

MIT
