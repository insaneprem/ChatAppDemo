# Chatly — Complete Project Guide

> A WhatsApp-inspired distributed real-time chat platform built with microservices, event streaming, and modern DevOps. This guide is written so that **a complete beginner can read it and understand every service, function, flow, and deployment step**.

---

## Table of Contents

1. [High-Level Architecture (HLD)](#1-high-level-architecture)
2. [Technology Stack](#2-technology-stack)
3. [Service-by-Service Deep Dive](#3-service-deep-dive)
4. [Data Flow Diagrams](#4-data-flow-diagrams)
5. [How Services Communicate](#5-how-services-communicate)
6. [Database Design](#6-database-design)
7. [API Reference — Every REST Endpoint](#7-api-reference)
8. [WebSocket Events](#8-websocket-events)
9. [Design Patterns Used](#9-design-patterns)
10. [Local Development Setup](#10-local-development-setup)
11. [Testing](#11-testing)
12. [Production Deployment](#12-production-deployment)
13. [Folder Structure](#13-folder-structure)

---

## 1. High-Level Architecture

Chatly follows a **microservices architecture** where each service owns a single domain (auth, users, messages, etc.) and communicates via **gRPC** (synchronous) and **Kafka/RabbitMQ** (asynchronous).

### System Overview Diagram

```mermaid
graph TB
    subgraph "🌐 CLIENT LAYER"
        WEB["Next.js Web App<br/>(React + TypeScript + WebSocket)"]
    end

    subgraph "🚪 GATEWAY LAYER"
        GW["API Gateway<br/>Express REST → gRPC Translation<br/>WebSocket Hub<br/>Rate Limiter"]
    end

    subgraph "⚙️ CORE SERVICES (gRPC)"
        AUTH["Auth Service<br/>JWT + OAuth + Bcrypt<br/>Port 50051"]
        USER["User Service<br/>Profiles + Contacts + Cache<br/>Port 50052"]
        MSG["Message Service<br/>CQRS + Event Sourcing<br/>Port 50053"]
        PRES["Presence Service<br/>Online/Typing/Heartbeat<br/>Port 50054"]
        CHAT["Chat Service<br/>Groups + CRDTs<br/>Port 50055"]
    end

    subgraph "🔧 SUPPORT SERVICES"
        NOTIF["Notification Service<br/>Strategy Pattern + DLQ<br/>Port 50056"]
        MEDIA["Media Service<br/>Factory + Adapter<br/>Port 50057"]
    end

    subgraph "💾 DATA LAYER"
        PG[("PostgreSQL<br/>Users, Auth, Contacts")]
        MONGO[("MongoDB<br/>Messages, Groups, Media")]
        REDIS[("Redis<br/>Cache, Presence, Pub/Sub")]
    end

    subgraph "📡 EVENT LAYER"
        KAFKA["Apache Kafka<br/>Message Events Stream"]
        RMQ["RabbitMQ<br/>Notification Task Queue"]
    end

    WEB -->|"REST/HTTP"| GW
    WEB <-->|"WebSocket"| GW

    GW -->|"gRPC"| AUTH
    GW -->|"gRPC"| USER
    GW -->|"gRPC"| MSG
    GW -->|"gRPC"| PRES
    GW -->|"gRPC"| CHAT

    AUTH --> PG
    USER --> PG
    USER --> REDIS
    MSG --> MONGO
    MSG --> KAFKA
    PRES --> REDIS
    CHAT --> MONGO
    NOTIF --> RMQ
    MEDIA --> MONGO

    KAFKA --> GW

    style WEB fill:#1a1a2e,stroke:#00d4ff,color:#e0e0e0
    style GW fill:#16213e,stroke:#ff6b6b,color:#e0e0e0
    style AUTH fill:#0f3460,stroke:#00ff88,color:#e0e0e0
    style USER fill:#0f3460,stroke:#00ff88,color:#e0e0e0
    style MSG fill:#0f3460,stroke:#00ff88,color:#e0e0e0
    style PRES fill:#0f3460,stroke:#00ff88,color:#e0e0e0
    style CHAT fill:#0f3460,stroke:#00ff88,color:#e0e0e0
    style NOTIF fill:#1a1a2e,stroke:#a855f7,color:#e0e0e0
    style MEDIA fill:#1a1a2e,stroke:#a855f7,color:#e0e0e0
```

### What This Means (For Beginners)

- **Client Layer**: The Next.js web app running in the browser. It makes REST API calls and maintains a WebSocket connection for real-time features.
- **Gateway Layer**: The single entry point for all clients. It receives HTTP requests, validates JWT tokens, and forwards them to the correct microservice via gRPC.
- **Core Services**: Backend services, each responsible for one domain. They speak gRPC (a fast binary protocol) to each other.
- **Data Layer**: Three databases, each chosen for what it does best — PostgreSQL for relational data, MongoDB for flexible document storage, Redis for ephemeral/real-time data.
- **Event Layer**: Kafka streams message events, RabbitMQ handles notification task queues.

---

## 2. Technology Stack

| Category | Technology | Purpose |
|---|---|---|
| **Language** | TypeScript 5.x | Type safety across entire stack |
| **Runtime** | Node.js 20 LTS | Non-blocking I/O, ideal for chat |
| **Frontend** | Next.js + React | SSR, App Router, modern React |
| **Styling** | Vanilla CSS | Custom dark theme, glassmorphism |
| **Backend Framework** | Express.js | REST API server in Gateway |
| **RPC Framework** | gRPC + Protobuf | Inter-service communication |
| **Relational DB** | PostgreSQL 16 | Users, auth, contacts |
| **Document DB** | MongoDB 7 | Messages, groups, media metadata |
| **Cache/Pub-Sub** | Redis 7 | Presence, caching, fan-out |
| **Event Streaming** | Apache Kafka | CQRS event store, ordered events |
| **Task Queue** | RabbitMQ | Notification delivery + DLQ |
| **Monorepo** | Turborepo | Parallel builds, workspace caching |
| **Containerization** | Docker Compose | Local infrastructure stack |
| **Orchestration** | Kubernetes | Production deployment manifests |
| **Load Testing** | k6 | Stress testing HTTP + WebSocket |

---

## 3. Service Deep Dive

### 3.1 Auth Service (`services/auth-service` — Port 50051)

**What it does**: Handles user registration, login, JWT token creation, and refresh token rotation.

```mermaid
flowchart LR
    Client -->|"POST /api/auth/register"| Gateway
    Client -->|"POST /api/auth/login"| Gateway
    Client -->|"POST /api/auth/refresh"| Gateway
    Client -->|"POST /api/auth/google"| Gateway
    Gateway -->|"gRPC"| AuthService
    AuthService -->|"SQL"| PostgreSQL

    subgraph "Auth Service Internals"
        AuthService --> Bcrypt["bcrypt hash<br/>cost factor 12"]
        AuthService --> JWT["JWT Sign<br/>Access: 15min<br/>Refresh: 7 days"]
        AuthService --> RTR["Refresh Token<br/>Rotation"]
    end
```

**Key Files**:
| File | Purpose |
|---|---|
| `src/index.ts` | Boots gRPC server, loads proto, binds handlers |
| `src/config.ts` | Database URL, JWT secrets, port configuration |
| `src/db.ts` | PostgreSQL connection pool + auto-migration |
| `src/service.ts` | RPC handlers: `register`, `login`, `googleAuth`, `validateToken`, `refreshToken` |

**How Registration Works (Step by Step)**:
1. Client sends `{ phone, password, displayName }` to `POST /api/auth/register`
2. API Gateway receives the request and calls `AuthService.Register()` via gRPC
3. Auth Service checks if phone number already exists in PostgreSQL
4. If not, it hashes the password with bcrypt (cost factor 12)
5. Inserts the new user row into the `users` table
6. Generates a JWT access token (15-minute expiry) and a refresh token (7-day expiry)
7. Stores the refresh token in the `refresh_tokens` table
8. Returns `{ accessToken, refreshToken, user }` back through the gateway

**Refresh Token Rotation (RTR)**:
- When a refresh token is used, the old one is **invalidated** and a new one is issued
- If someone tries to reuse an old refresh token, **all tokens for that user are revoked** (security breach detection)

---

### 3.2 User Service (`services/user-service` — Port 50052)

**What it does**: Manages user profiles and contact relationships, with Redis caching for fast lookups.

```mermaid
flowchart LR
    Gateway -->|"gRPC"| UserService
    UserService -->|"Check Cache"| Redis
    Redis -->|"Cache Miss"| PostgreSQL
    PostgreSQL -->|"Result"| UserService
    UserService -->|"Populate Cache<br/>TTL: 5 min"| Redis

    subgraph "User Service RPCs"
        GetProfile
        UpdateProfile
        SearchUsers
        AddContact
        BlockContact
        UnblockContact
        GetContacts
    end
```

**Key Files**:
| File | Purpose |
|---|---|
| `src/service.ts` | All 7 gRPC RPC handlers |
| `src/redis.ts` | Redis client + cache helper functions |
| `src/db.ts` | PostgreSQL pool + user/contact table migrations |

**Cache Strategy** — Cache-Aside Pattern:
1. **Read**: Check Redis first → if found, return cached data → if not, query PostgreSQL → store result in Redis with 5-minute TTL
2. **Write**: Update PostgreSQL → **delete** the Redis cache key → next read will repopulate the cache

---

### 3.3 Message Service (`services/message-service` — Port 50053)

**What it does**: The **core of the chat system**. Stores messages in MongoDB, publishes events to Kafka, manages conversations, and supports text search.

```mermaid
flowchart TB
    subgraph "WRITE PATH"
        SendMsg["SendMessage RPC"] --> Validate["Validate Input"]
        Validate --> SaveMongo["Save to MongoDB"]
        SaveMongo --> UpdateConv["Update/Create<br/>Conversation Doc"]
        UpdateConv --> PublishKafka["Publish to Kafka<br/>MESSAGE_SENT event"]
        PublishKafka --> ReturnACK["Return message<br/>to caller"]
    end

    subgraph "READ PATH"
        GetMsgs["GetMessages RPC"] --> QueryMongo["Query MongoDB<br/>(with text search)"]
        GetConvs["GetConversations RPC"] --> QueryConvs["Query Conversation<br/>Collection"]
    end

    subgraph "STATUS UPDATES"
        UpdateStatus["UpdateMessageStatus<br/>SENT → DELIVERED → READ"] --> UpdateMongo["Update message<br/>status in MongoDB"]
        UpdateMongo --> PublishStatus["Publish to Kafka<br/>STATUS_UPDATED event"]
    end
```

**Key Files**:
| File | Purpose |
|---|---|
| `src/service.ts` | 8 RPC handlers including `sendMessage`, `getMessages`, `getConversations`, `editMessage`, `deleteMessage`, `reactMessage`, `searchMessages` |
| `src/models/message.ts` | Mongoose schema for messages with text index for full-text search |
| `src/models/conversation.ts` | Mongoose schema for conversation headers (last message, unread count) |
| `src/kafka.ts` | Kafka producer with in-memory fallback |
| `src/db.ts` | MongoDB connection |

**Kafka Event Types Published**:
| Event | When |
|---|---|
| `MESSAGE_SENT` | New message created |
| `MESSAGE_DELIVERED` | Recipient received the message |
| `MESSAGE_READ` | Recipient opened the conversation |
| `MESSAGE_EDITED` | Sender edited message content |
| `MESSAGE_DELETED` | Sender soft-deleted a message |
| `MESSAGE_REACTED` | User added/removed an emoji reaction |

---

### 3.4 Presence Service (`services/presence-service` — Port 50054)

**What it does**: Tracks which users are online/offline using Redis TTL keys and heartbeats.

```mermaid
flowchart LR
    subgraph "Heartbeat Cycle"
        Client -->|"Every 30s<br/>HEARTBEAT event"| Gateway
        Gateway -->|"SetOnline RPC"| PresenceService
        PresenceService -->|"SETEX key<br/>TTL: 45s"| Redis
    end

    subgraph "If No Heartbeat"
        Redis -->|"Key Expires<br/>after 45s"| Offline["User = OFFLINE"]
    end

    subgraph "Multi-Device"
        PresenceService -->|"SADD devices"| RedisSet["Redis SET<br/>presence:{userId}:devices"]
        note1["User is ONLINE if<br/>ANY device has active key"]
    end
```

**Redis Key Design**:
```
presence:{userId}           → "online" (TTL: 45s, refreshed by heartbeat)
presence:{userId}:lastSeen  → ISO timestamp (set when TTL expires)
presence:{userId}:devices   → SET { "web_abc123", "mobile_xyz789" }
```

---

### 3.5 Chat Service (`services/chat-service` — Port 50055)

**What it does**: Manages group chat creation, membership, and admin roles. Also implements CRDTs for conflict-free concurrent edits.

```mermaid
flowchart TB
    subgraph "Group Lifecycle"
        CreateGroup["CreateGroup<br/>name, members, creator"] --> SaveGroup["Save to MongoDB"]
        AddMember["AddMember<br/>admin adds user"] --> CheckAdmin["Verify admin role"]
        RemoveMember["RemoveMember"] --> CheckAdmin2["Verify admin role"]
        LeaveGroup["LeaveGroup"] --> RemoveFromMembers["Remove from members list"]
        UpdateGroup["UpdateGroup<br/>name, description"] --> CRDT["Check VectorClocks<br/>for concurrent edits"]
    end

    subgraph "CRDT Conflict Resolution"
        CRDT --> Compare["Compare Vector Clocks"]
        Compare -->|"CONCURRENT"| LWW["Apply LWW-Register<br/>(Latest timestamp wins)"]
        Compare -->|"CAUSAL"| Apply["Apply update directly"]
        LWW --> Merge["Merge clocks<br/>(element-wise max)"]
    end
```

---

### 3.6 Notification Service (`services/notification-service` — Port 50056)

**What it does**: Consumes notification tasks from RabbitMQ and dispatches them through pluggable channels using the **Strategy Pattern**.

```mermaid
flowchart TB
    subgraph "Producer Side"
        AnyService["Any Service"] -->|"Enqueue task"| Exchange["RabbitMQ Exchange<br/>chatly-notifications"]
    end

    subgraph "Consumer Side"
        Exchange --> Queue["notification-tasks<br/>Queue"]
        Queue --> Dispatcher["NotificationDispatcher"]
        Dispatcher -->|"Strategy: PUSH"| SSE["SSE Browser Stream"]
        Dispatcher -->|"Strategy: EMAIL"| SMTP["Email via SMTP"]
        Dispatcher -->|"Strategy: SMS"| Twilio["SMS via Twilio"]
    end

    subgraph "Failure Handling"
        Queue -->|"Failed 3 times"| DLX["Dead Letter Exchange"]
        DLX --> DLQ["Dead Letter Queue<br/>(permanent audit log)"]
    end
```

**Strategy Pattern**:
```
interface NotificationStrategy {
  send(userId, notification): Promise<void>
}

class PushNotificationStrategy implements NotificationStrategy { ... }
class EmailNotificationStrategy implements NotificationStrategy { ... }
class SMSNotificationStrategy implements NotificationStrategy { ... }
```
Adding a new channel (e.g., Slack) = creating one new class. Zero changes to existing code.

---

### 3.7 Media Service (`services/media-service` — Port 50057)

**What it does**: Handles file uploads using the **Adapter Pattern** to swap between Cloudinary (cloud) and local filesystem storage.

```mermaid
flowchart LR
    Client -->|"POST /api/media/upload<br/>multipart/form-data"| MediaService
    MediaService --> Factory["StorageFactory.getAdapter()"]
    Factory -->|"CLOUDINARY env"| Cloudinary["CloudinaryStorageAdapter<br/>Stream to cloud"]
    Factory -->|"LOCAL env"| LocalDisk["LocalStorageAdapter<br/>Save to /uploads"]
    Cloudinary --> ReturnURL["Return media URL"]
    LocalDisk --> ReturnURL
```

---

### 3.8 API Gateway (`services/api-gateway` — Port 5000)

**What it does**: The **single entry point** for all clients. Translates REST to gRPC, handles WebSocket connections, and consumes Kafka events for real-time fan-out.

```mermaid
flowchart TB
    subgraph "Inbound Traffic"
        REST["REST Requests<br/>/api/auth, /api/users,<br/>/api/messages, /api/groups"]
        WS["WebSocket<br/>Persistent Connection"]
    end

    subgraph "Gateway Internals"
        AUTH_MW["JWT Auth Middleware<br/>Validates token"]
        REST --> AUTH_MW
        AUTH_MW --> GRPC_CALL["Translate to gRPC<br/>Call correct service"]
        
        WS --> WS_HANDLER["WebSocket Handler<br/>Parse events, route to gRPC"]
        
        KAFKA_CONSUMER["Kafka Consumer<br/>Subscribes to message<br/>and presence events"]
        KAFKA_CONSUMER --> FANOUT["Fan-out to connected<br/>WebSocket clients"]
    end

    subgraph "Outbound"
        GRPC_CALL --> Services["Auth / User / Message<br/>Presence / Chat"]
        FANOUT --> WS
    end
```

---

## 4. Data Flow Diagrams

### 4.1 Complete Message Lifecycle: Send → Deliver → Read

```mermaid
sequenceDiagram
    participant Alice as 👩 Alice (Browser)
    participant GW as 🚪 API Gateway
    participant MSG as 💬 Message Service
    participant K as 📡 Kafka
    participant MONGO as 🍃 MongoDB
    participant GW2 as 🚪 Gateway (Fan-out)
    participant Bob as 👨 Bob (Browser)

    Note over Alice,Bob: === ALICE SENDS A MESSAGE ===
    
    Alice->>GW: WebSocket: SEND_MESSAGE<br/>{"content": "Hey Bob!"}
    GW->>MSG: gRPC: SendMessage()
    MSG->>MONGO: Insert message doc<br/>status: SENT
    MSG->>MONGO: Upsert conversation<br/>(lastMessage, unreadCount++)
    MSG->>K: Publish: MESSAGE_SENT event
    MSG-->>GW: ACK: {messageId, status: SENT}
    GW-->>Alice: WS: MESSAGE_SENT_CONFIRMED<br/>✓ Single tick

    Note over Alice,Bob: === MESSAGE DELIVERED TO BOB ===

    K->>GW2: Consumer receives<br/>MESSAGE_SENT event
    GW2->>GW2: Lookup Bob's active<br/>WebSocket connections
    GW2->>Bob: WS: NEW_MESSAGE<br/>{"content": "Hey Bob!"}
    Bob->>GW2: WS: DeliveryACK
    GW2->>MSG: gRPC: UpdateStatus(DELIVERED)
    MSG->>MONGO: Update status → DELIVERED
    MSG->>K: Publish: MESSAGE_DELIVERED
    K->>GW: Consumer receives event
    GW->>Alice: WS: MESSAGE_STATUS_UPDATED<br/>✓✓ Double tick (grey)

    Note over Alice,Bob: === BOB READS THE MESSAGE ===

    Bob->>GW2: POST /messages/{id}/read
    GW2->>MSG: gRPC: UpdateStatus(READ)
    MSG->>MONGO: Update status → READ
    MSG->>K: Publish: MESSAGE_READ
    K->>GW: Consumer receives event
    GW->>Alice: WS: MESSAGE_STATUS_UPDATED<br/>✓✓ Double tick (blue)
```

### 4.2 Authentication Flow

```mermaid
sequenceDiagram
    participant User as 👤 User
    participant Web as 🌐 Frontend
    participant GW as 🚪 API Gateway
    participant Auth as 🔐 Auth Service
    participant DB as 🐘 PostgreSQL

    User->>Web: Enter phone + password
    Web->>GW: POST /api/auth/login
    GW->>Auth: gRPC: Login()
    Auth->>DB: SELECT user WHERE phone = ?
    DB-->>Auth: User row
    Auth->>Auth: bcrypt.compare(password, hash)
    Auth->>Auth: Generate JWT (15min expiry)
    Auth->>Auth: Generate Refresh Token (7d)
    Auth->>DB: INSERT refresh_tokens
    Auth-->>GW: {accessToken, refreshToken, user}
    GW-->>Web: 200 OK + tokens
    Web->>Web: Store in localStorage
    Web->>GW: WS Connect with token
    GW->>Auth: gRPC: ValidateToken()
    Auth-->>GW: Valid ✅
    GW->>GW: Add to activeConnections map
```

### 4.3 Group Message Fan-out

```mermaid
sequenceDiagram
    participant Sender as 👩 Alice
    participant GW as 🚪 Gateway
    participant MSG as 💬 Message Svc
    participant K as 📡 Kafka
    participant GW2 as 🚪 Gateway Consumer
    participant Bob as 👨 Bob
    participant Charlie as 🧑 Charlie
    participant Dave as 🧔 Dave

    Sender->>GW: WS: SEND_MESSAGE<br/>conversationId: "group_123"
    GW->>MSG: gRPC: SendMessage()
    MSG->>K: Publish: MESSAGE_SENT<br/>(group message)
    MSG-->>GW: ACK
    GW-->>Sender: ✓ Confirmed

    K->>GW2: Consumer receives event
    GW2->>GW2: Lookup group members<br/>from conversationId
    
    par Parallel Fan-out
        GW2->>Bob: WS: NEW_MESSAGE
        GW2->>Charlie: WS: NEW_MESSAGE  
        GW2->>Dave: WS: NEW_MESSAGE
    end
```

---

## 5. How Services Communicate

### Communication Matrix

| From → To | Protocol | When Used |
|---|---|---|
| **Client → Gateway** | REST (HTTP) | All API calls (auth, profile, messages) |
| **Client ↔ Gateway** | WebSocket | Real-time messaging, typing, presence |
| **Gateway → Auth** | gRPC | Token validation, login, register |
| **Gateway → User** | gRPC | Profile CRUD, contacts, search |
| **Gateway → Message** | gRPC | Send/edit/delete messages, conversations |
| **Gateway → Presence** | gRPC | Set online/offline, get presence |
| **Gateway → Chat** | gRPC | Group CRUD, member management |
| **Message → Kafka** | Kafka Producer | Publish message events |
| **Kafka → Gateway** | Kafka Consumer | Real-time delivery via WebSocket |
| **Any → RabbitMQ** | AMQP | Enqueue notification tasks |
| **RabbitMQ → Notification** | AMQP | Consume and dispatch notifications |
| **User → Redis** | Redis Client | Cache profiles, presence state |

### gRPC vs REST vs WebSocket — When Each Is Used

```mermaid
flowchart LR
    subgraph "REST (Request-Response)"
        A1["Login/Register"]
        A2["Get Profile"]
        A3["Search Users"]
        A4["Get Message History"]
        A5["Create Group"]
    end

    subgraph "gRPC (Service-to-Service)"
        B1["Gateway → Auth"]
        B2["Gateway → User"]
        B3["Gateway → Message"]
        B4["Gateway → Presence"]
        B5["Gateway → Chat"]
    end

    subgraph "WebSocket (Real-time)"
        C1["Send Message"]
        C2["Receive Message"]
        C3["Typing Indicators"]
        C4["Presence Updates"]
        C5["Delivery Receipts"]
    end
```

---

## 6. Database Design

### PostgreSQL (Auth + User Service)

```mermaid
erDiagram
    USERS {
        uuid id PK
        varchar phone UK
        varchar email
        varchar display_name
        varchar avatar_url
        varchar bio
        varchar password_hash
        timestamp created_at
        timestamp updated_at
    }

    REFRESH_TOKENS {
        uuid id PK
        uuid user_id FK
        varchar token UK
        boolean revoked
        timestamp expires_at
        timestamp created_at
    }

    CONTACTS {
        uuid id PK
        uuid user_id FK
        uuid contact_id FK
        varchar status "ACTIVE, BLOCKED, PENDING"
        timestamp created_at
    }

    USERS ||--o{ REFRESH_TOKENS : "has many"
    USERS ||--o{ CONTACTS : "has many"
```

### MongoDB (Message + Chat Service)

```javascript
// Messages Collection
{
  _id: "uuid-string",           // Client-generated for idempotency
  senderId: "user-uuid",
  receiverId: "user-uuid",
  conversationId: "user1_user2", // DM format or group ID
  content: "Hello!",
  type: "TEXT",                  // TEXT, IMAGE, VIDEO, DOCUMENT
  status: "DELIVERED",           // SENT → DELIVERED → READ
  replyToId: null,               // For reply threads
  mediaUrl: null,                // Cloudinary URL
  reactions: [                   // Emoji reactions
    { userId: "uuid", emoji: "❤️", createdAt: Date }
  ],
  createdAt: Date,
  updatedAt: Date
}

// Conversations Collection
{
  _id: "user1_user2",           // Deterministic ID
  type: "DIRECT",               // DIRECT or GROUP
  participants: ["user1", "user2"],
  lastMessage: {
    senderId: "user1",
    content: "Hello!",
    type: "TEXT",
    status: "DELIVERED",
    createdAt: Date
  },
  unreadCounts: {               // Per-user unread tracking
    "user2": 3
  },
  createdAt: Date,
  updatedAt: Date
}

// Groups Collection
{
  _id: "group-uuid",
  name: "Engineering Team",
  description: "Team chat",
  avatarUrl: "https://...",
  creatorId: "user-uuid",
  adminIds: ["user-uuid"],
  memberIds: ["user1", "user2", "user3"],
  createdAt: Date,
  updatedAt: Date
}
```

### Redis (Presence + Cache)

```
# Presence Keys
presence:{userId}             → "online"    (TTL: 45s)
presence:{userId}:lastSeen    → "2024-01-15T10:30:00Z"
presence:{userId}:devices     → SET {"web_123", "mobile_456"}

# Profile Cache Keys
user:profile:{userId}         → JSON string  (TTL: 5min)

# Typing Keys  
typing:{conversationId}       → SET {userId1, userId2} (TTL: 5s)
```

---

## 7. API Reference

### Authentication (`/api/auth`)

| Method | Endpoint | Body | Response | Auth? |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | `{ phone, password, displayName }` | `{ accessToken, refreshToken, user }` | ❌ |
| `POST` | `/api/auth/login` | `{ phone, password }` | `{ accessToken, refreshToken, user }` | ❌ |
| `POST` | `/api/auth/google` | `{ code }` | `{ accessToken, refreshToken, user }` | ❌ |
| `POST` | `/api/auth/refresh` | `{ refreshToken }` | `{ accessToken, refreshToken, user }` | ❌ |

### Users (`/api/users`)

| Method | Endpoint | Body/Query | Response | Auth? |
|---|---|---|---|---|
| `GET` | `/api/users/profile` | — | `{ user }` | ✅ |
| `GET` | `/api/users/profile/:userId` | — | `{ user }` | ✅ |
| `PUT` | `/api/users/profile` | `{ displayName, avatarUrl, bio }` | `{ user }` | ✅ |
| `GET` | `/api/users/search?q=john` | Query: `q` | `{ users[] }` | ✅ |
| `GET` | `/api/users/contacts` | — | `{ contacts[] }` | ✅ |
| `POST` | `/api/users/contacts` | `{ contactId }` | `{ success }` | ✅ |
| `POST` | `/api/users/contacts/block` | `{ contactId }` | `{ success }` | ✅ |
| `POST` | `/api/users/contacts/unblock` | `{ contactId }` | `{ success }` | ✅ |

### Messages (`/api/messages`)

| Method | Endpoint | Body/Query | Response | Auth? |
|---|---|---|---|---|
| `GET` | `/api/messages/search?q=hello` | Query: `q`, `limit`, `offset` | `{ messages[] }` | ✅ |
| `GET` | `/api/messages/conversations` | Query: `limit`, `offset` | `{ conversations[] }` | ✅ |
| `GET` | `/api/messages/:conversationId` | Query: `limit`, `offset`, `q` | `{ messages[] }` | ✅ |
| `POST` | `/api/messages` | `{ receiverId, content, type, conversationId }` | `{ message }` | ✅ |
| `PUT` | `/api/messages/:messageId` | `{ content }` | `{ message }` | ✅ |
| `DELETE` | `/api/messages/:messageId` | — | `{ message }` | ✅ |
| `POST` | `/api/messages/:messageId/read` | — | `{ success }` | ✅ |
| `POST` | `/api/messages/:messageId/react` | `{ emoji, action: "ADD"/"REMOVE" }` | `{ message }` | ✅ |

### Groups (`/api/groups`)

| Method | Endpoint | Body | Response | Auth? |
|---|---|---|---|---|
| `POST` | `/api/groups` | `{ name, memberIds[], description, avatarUrl }` | `{ group }` | ✅ |
| `GET` | `/api/groups/:groupId` | — | `{ group }` | ✅ |
| `PUT` | `/api/groups/:groupId` | `{ name, description, avatarUrl }` | `{ group }` | ✅ |
| `POST` | `/api/groups/:groupId/members` | `{ memberId }` | `{ group }` | ✅ |
| `DELETE` | `/api/groups/:groupId/members/:memberId` | — | `{ group }` | ✅ |
| `POST` | `/api/groups/:groupId/leave` | — | `{ success }` | ✅ |

### Media (`/api/media`)

| Method | Endpoint | Body | Response | Auth? |
|---|---|---|---|---|
| `POST` | `/api/media/upload` | `file` (multipart) | `{ url, fileName, mimeType, size }` | ❌ |

### Notifications (`/api/notifications`)

| Method | Endpoint | Body | Response | Auth? |
|---|---|---|---|---|
| `POST` | `/api/notifications` | `{ method, recipient, payload }` | `{ success }` | ❌ |
| `GET` | `/api/notifications/subscribe/:userId` | — | SSE stream | ❌ |

---

## 8. WebSocket Events

### Client → Server Events

| Event | Data | Description |
|---|---|---|
| `SEND_MESSAGE` | `{ receiverId, content, type, conversationId }` | Send a chat message |
| `HEARTBEAT` | `{}` | Keep presence alive (every 30s) |
| `TYPING_STARTED` | `{ conversationId }` | User started typing |
| `TYPING_STOPPED` | `{ conversationId }` | User stopped typing |

### Server → Client Events

| Event | Data | Description |
|---|---|---|
| `NEW_MESSAGE` | Full message object | New message received |
| `MESSAGE_SENT_CONFIRMED` | Message with server ID | Sent message acknowledged |
| `MESSAGE_STATUS_UPDATED` | `{ messageId, status }` | Delivery/read status change |
| `USER_PRESENCE_UPDATED` | `{ userId, online, lastSeen }` | Contact came online/offline |
| `TYPING_STARTED` | `{ conversationId, userId }` | Someone started typing |
| `TYPING_STOPPED` | `{ conversationId, userId }` | Someone stopped typing |

---

## 9. Design Patterns

| Pattern | Where | Why |
|---|---|---|
| **CQRS** | Message Service | Separate write path (Kafka events) from read path (MongoDB queries) |
| **Event Sourcing** | Message Service | Every state change is an immutable Kafka event |
| **Strategy** | Notification Service | Pluggable notification channels (Push, Email, SMS) |
| **Factory** | Media Service | `StorageFactory.getAdapter()` creates correct storage backend |
| **Adapter** | Media Service | `StorageAdapter` interface — swap Cloudinary/Local with zero code changes |
| **Observer/Pub-Sub** | API Gateway | Redis Pub/Sub + Kafka for real-time event fan-out |
| **Repository** | All services | Data access abstracted behind service handlers |
| **CRDT** | Chat Service | Vector Clocks + LWW-Register for conflict-free concurrent edits |

---

## 10. Local Development Setup

### Prerequisites

- **Node.js** 20+ and **npm** 9+
- **Docker Desktop** (for databases and brokers)

### Step 1: Clone and Install

```bash
git clone <repository-url>
cd "Google Chat Project"
npm install
```

### Step 2: Start Infrastructure (Databases + Brokers)

```bash
cd infra/docker
docker-compose up -d
```

This starts:
- PostgreSQL on `localhost:5432`
- MongoDB on `localhost:27017` (with replica set)
- Redis on `localhost:6379`
- Kafka on `localhost:9092` (with Zookeeper on 2181)
- RabbitMQ on `localhost:5672` (management UI on `localhost:15672`)

### Step 3: Build All Services

```bash
# From project root
npm run build
```

This uses Turborepo to build all 16 workspaces in dependency order.

### Step 4: Start Services (Development Mode)

Open **separate terminals** for each service:

```bash
# Terminal 1: Auth Service
cd services/auth-service && npm run dev

# Terminal 2: User Service
cd services/user-service && npm run dev

# Terminal 3: Message Service
cd services/message-service && npm run dev

# Terminal 4: Presence Service
cd services/presence-service && npm run dev

# Terminal 5: Chat Service
cd services/chat-service && npm run dev

# Terminal 6: Notification Service
cd services/notification-service && npm run dev

# Terminal 7: Media Service
cd services/media-service && npm run dev

# Terminal 8: API Gateway (start this LAST)
cd services/api-gateway && npm run dev
```

Or use the **monolith** to start everything in one process:

```bash
cd services/monolith && npm run dev
```

### Step 5: Start Frontend

```bash
cd apps/web && npm run dev
```

Open `http://localhost:3000` in your browser.

### Step 6: Test the Application

1. **Register**: Create two user accounts in separate browser tabs
2. **Add Contact**: Use phone number to find and add the other user
3. **Chat**: Click on the contact to start a conversation
4. **Real-time**: Type in one tab, see typing indicator in the other
5. **Delivery Ticks**: Watch ✓ (sent) → ✓✓ (delivered) → ✓✓ blue (read)

---

## 11. Testing

### Load Testing with k6

```bash
# Install k6: https://k6.io/docs/get-started/installation/
k6 run infra/scripts/load-test.js
```

The script simulates:
- **100 concurrent HTTP users** — login, fetch conversations, search messages
- **50 concurrent WebSocket connections** — send heartbeats, typing events, messages

### Manual Test Scenarios

| Test | Steps | Expected |
|---|---|---|
| **Real-time Chat** | Open 2 tabs, register 2 users, send message | Message appears instantly in other tab |
| **Typing Indicator** | Type in one tab | "is typing..." appears in other tab |
| **Delivery Status** | Send message to online user | ✓ → ✓✓ transition |
| **Read Receipts** | Open conversation in recipient tab | ✓✓ turns blue in sender tab |
| **Offline Queue** | Close recipient tab, send message, reopen | Messages sync on reconnect |
| **Search** | Type in search bar on sidebar | Matching users/contacts appear |

---

## 12. Production Deployment

### Architecture: Free-Tier Deployment

```mermaid
flowchart LR
    subgraph "Vercel (Free)"
        Frontend["Next.js Web App<br/>Global Edge Network"]
    end

    subgraph "Render (Free)"
        Backend["Monolith Backend<br/>All services in 1 process<br/>512MB RAM"]
    end

    subgraph "Serverless DBs (Free)"
        Neon["Neon PostgreSQL<br/>0.5 GiB"]
        Atlas["MongoDB Atlas M0<br/>512 MB"]
        Upstash["Upstash Redis<br/>10K cmd/day"]
        UpKafka["Upstash Kafka<br/>10K msg/day"]
        CloudAMQP["CloudAMQP Lemur<br/>1M msg/month"]
    end

    Frontend <-->|"HTTPS/WSS"| Backend
    Backend --> Neon
    Backend --> Atlas
    Backend --> Upstash
    Backend --> UpKafka
    Backend --> CloudAMQP
```

### Deployment Steps

1. **Provision free-tier databases** (Neon, Atlas, Upstash, CloudAMQP) — see `docs/deployment.md`
2. **Deploy backend to Render**: Connect GitHub repo, set `npm start --workspace=@chatly/monolith` as start command
3. **Deploy frontend to Vercel**: Import repo, set root directory to `apps/web`, add `NEXT_PUBLIC_API_URL` env var
4. **Set environment variables** on Render with all database connection strings and secrets

---

## 13. Folder Structure

```
Google Chat Project/
├── apps/
│   └── web/                          # Next.js frontend
│       ├── app/
│       │   ├── page.tsx              # Main chat UI (1000+ lines)
│       │   ├── layout.tsx            # Root layout
│       │   └── globals.css           # Dark theme + glassmorphism
│       └── package.json
│
├── services/
│   ├── auth-service/                 # JWT + bcrypt + Google OAuth
│   │   └── src/
│   │       ├── index.ts              # gRPC server boot
│   │       ├── service.ts            # 5 RPC handlers
│   │       ├── db.ts                 # PostgreSQL + migrations
│   │       └── config.ts             # Environment config
│   │
│   ├── user-service/                 # Profiles + contacts + Redis cache
│   │   └── src/
│   │       ├── index.ts, service.ts, db.ts, redis.ts, config.ts
│   │
│   ├── message-service/              # CQRS + Event Sourcing
│   │   └── src/
│   │       ├── index.ts, service.ts, kafka.ts, db.ts, config.ts
│   │       └── models/
│   │           ├── message.ts        # Mongoose schema + text index
│   │           └── conversation.ts   # Conversation headers
│   │
│   ├── presence-service/             # Redis heartbeats
│   │   └── src/
│   │       ├── index.ts, service.ts, redis.ts, kafka.ts, config.ts
│   │
│   ├── chat-service/                 # Groups + CRDTs
│   │   └── src/
│   │       ├── index.ts, service.ts, db.ts, kafka.ts, config.ts
│   │       └── models/group.ts       # Mongoose group schema
│   │
│   ├── notification-service/         # Strategy Pattern + RabbitMQ + SSE
│   │   └── src/
│   │       ├── index.ts, config.ts, rabbitmq.ts, sse.ts
│   │       └── strategies/           # Push, Email, SMS strategies
│   │
│   ├── media-service/                # Factory + Adapter Pattern
│   │   └── src/
│   │       ├── index.ts, config.ts
│   │       └── adapters/             # Cloudinary + Local adapters
│   │
│   ├── api-gateway/                  # REST → gRPC + WebSocket + Kafka consumer
│   │   └── src/
│   │       ├── index.ts              # Express server boot
│   │       ├── grpc-clients.ts       # All gRPC client connections
│   │       ├── kafka-consumer.ts     # Event consumption + WS fan-out
│   │       ├── routes/
│   │       │   ├── auth.ts           # /api/auth/*
│   │       │   ├── user.ts           # /api/users/*
│   │       │   ├── message.ts        # /api/messages/*
│   │       │   └── group.ts          # /api/groups/*
│   │       ├── websockets/
│   │       │   └── index.ts          # WebSocket handler + connection map
│   │       └── middleware/
│   │           └── auth.ts           # JWT verification middleware
│   │
│   └── monolith/                     # Consolidated single-process backend
│       └── src/index.ts              # Boots all services concurrently
│
├── packages/
│   ├── proto/                        # Protobuf definitions
│   │   ├── protos/
│   │   │   ├── auth.proto
│   │   │   ├── user.proto
│   │   │   ├── message.proto
│   │   │   ├── presence.proto
│   │   │   └── chat.proto
│   │   └── src/index.ts              # Proto loader + path exports
│   │
│   └── shared/                       # Shared utilities
│       └── src/
│           ├── errors.ts             # AppError, NotFoundError, etc.
│           ├── types.ts              # Enums (MessageStatus, MessageType)
│           ├── crdt.ts               # VectorClock + LWW-Register
│           └── utils.ts              # correlationId, retry, sleep
│
├── infra/
│   ├── docker/
│   │   └── docker-compose.yml        # PostgreSQL, MongoDB, Redis, Kafka, RabbitMQ
│   ├── k8s/                          # Kubernetes manifests
│   │   ├── configmap.yaml            # Namespace + ConfigMap + Secrets
│   │   ├── databases.yaml            # StatefulSet deployments
│   │   ├── auth-service.yaml         # Per-service deployment + HPA
│   │   └── ...
│   └── scripts/
│       └── load-test.js              # k6 stress testing script
│
├── docs/
│   └── deployment.md                 # Free-tier deployment guide
│
├── turbo.json                        # Turborepo task configuration
├── package.json                      # Workspace root + scripts
└── README.md                         # Project overview
```

---

> **You now have a complete understanding of every service, every function, every data flow, and every deployment step in Chatly.** The architecture demonstrates microservices, event-driven design, CQRS, CRDTs, and production-grade DevOps — all in a single cohesive project.
