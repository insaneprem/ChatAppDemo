# 🚀 Chatly — Exhaustive Architectural & Codebase Guide

Welcome to the **Chatly** Complete Architecture & Technical Guide. This document is a comprehensive, production-grade manual designed for developers and architects. 

To ensure maximum readability across all platforms, **every architectural flow and high-level design (HLD) diagram is presented in two formats**:
1. Standard, highly compatible **Mermaid Diagrams** for viewers that support dynamic rendering.
2. Beautiful **ASCII/Unicode Box-Drawing Text Diagrams** that render perfectly in any text editor, terminal, or basic markdown reader.

---

## 🗺️ Table of Contents

1. [🏢 System-Wide High-Level Architecture (HLD)](#1-system-wide-high-level-architecture-hld)
2. [🔄 End-to-End System Lifecycles & Flow Dynamics](#2-end-to-end-system-lifecycles--flow-dynamics)
3. [⚙️ Microservices Deep Dives (Architectures, Files & Functions)](#3-microservices-deep-dives-architectures-files--functions)
    - [3.1 Auth Service (`services/auth-service`)](#31-auth-service-servicesauth-service)
    - [3.2 User Service (`services/user-service`)](#32-user-service-servicesuser-service)
    - [3.3 Message Service (`services/message-service`)](#33-message-service-servicesmessage-service)
    - [3.4 Presence Service (`services/presence-service`)](#34-presence-service-servicespresence-service)
    - [3.5 Chat Service (`services/chat-service`)](#35-chat-service-serviceschat-service)
    - [3.6 Notification Service (`services/notification-service`)](#36-notification-service-servicesnotification-service)
    - [3.7 Media Service (`services/media-service`)](#37-media-service-servicesmedia-service)
    - [3.8 API Gateway (`services/api-gateway`)](#38-api-gateway-servicesapi-gateway)
    - [3.9 Consolidated Monolith (`services/monolith`)](#39-consolidated-monolith-servicesmonolith)
4. [📡 Shared Packages & Core Distributed Utilities](#4-shared-packages--core-distributed-utilities)
5. [🌐 Next.js Frontend Client Deep Dive](#5-nextjs-frontend-client-deep-dive)
6. [💻 Localhost Setup & Automated/Manual Verification](#6-localhost-setup--automatedmanual-verification)
7. [☁️ Production Deployment on Free-Tier Services](#7-production-deployment-on-free-tier-services)

---

## 1. 🏢 System-Wide High-Level Architecture (HLD)

Chatly uses a **decoupled, event-driven microservices architecture**. Each microservice encapsulates a singular, distinct business domain with its own database or persistence layers, eliminating cross-domain database coupling. Synchronous communication is handled via **gRPC**, while asynchronous event dispatch and eventual consistency are driven by **Apache Kafka** and **RabbitMQ**.

### 1.1 Complete System Overview Topology (ASCII & Mermaid)

#### ASCII System Topology Diagram
```text
+─────────────────────────────────────────────────────────────────────────────+
|                                🌐 CLIENT LAYER                              |
|                          Next.js React Web Client                           |
+──────────────────────────────────────┬──────────────────────────────────────+
                                       │
                                       │ (REST HTTP / WebSocket Connections)
                                       ▼
+─────────────────────────────────────────────────────────────────────────────+
|                             🚪 BOUNDARY GATEWAY                             |
|                                 API Gateway                                 |
+──────┬───────────────┬───────────────┬───────────────┬───────────────┬──────+
       │               │               │               │               │
       ▼               ▼               ▼               ▼               ▼
 +───────────+   +───────────+   +───────────+   +───────────+   +───────────+
 |   Auth    |   |   User    |   |  Message  |   | Presence  |   |   Chat    |
 |  Service  |   |  Service  |   |  Service  |   |  Service  |   |  Service  |
 +─────┬─────+   +─────┬─────+   +─────┬─────+   +─────┬─────+   +─────┬─────+
       │               │               │               │               │
       ▼               ▼               ▼               ▼               ▼
 +───────────+   +───────────+   +───────────+   +───────────+   +───────────+
 |PostgreSQL |   |PostgreSQL |   |  MongoDB  |   |   Redis   |   |  MongoDB  |
 | Database  |   | Database  |   | Database  |   | Database  |   | Database  |
 +───────────+   +─────┬─────+   +─────┬─────+   +───────────+   +───────────+
                       │               │
         (Cache Aside) │               │ (Publish)
                       ▼               ▼
                +───────────+   +───────────+
                |   Redis   |   |  Apache   |
                |   Cache   |   |   Kafka   |
                +───────────+   +─────┬─────+
                                       │
                                       │ (Consume / Fan-out)
                                       ▼
                                +───────────+
                                |    API    |
                                |  Gateway  |
                                +─────┬─────+
                                       │ (WS event)
                                       ▼
                               Connected Client
```

#### Mermaid System Topology Diagram
```mermaid
graph TB
    subgraph "🌐 CLIENT LAYER"
        WEB["Next.js Web Client<br/>React + WebSockets<br/>Port 3000"]
    end

    subgraph "🚪 GATEWAY LAYER (Edge Boundary)"
        GW["API Gateway<br/>Express REST + WebSocket Server<br/>Rate Limiting + JWT Auth Middleware<br/>Port 5000"]
    end

    subgraph "⚙️ CORE SERVICES (Synchronous gRPC Core)"
        AUTH["Auth Service<br/>JWT + OAuth + Bcrypt<br/>Port 50051"]
        USER["User Service<br/>Profiles & Contacts<br/>Redis Cache Aside<br/>Port 50052"]
        MSG["Message Service<br/>Event Sourced Chat Core<br/>Port 50053"]
        PRES["Presence Service<br/>Multi-Device Heartbeats<br/>Port 50054"]
        CHAT["Chat Service<br/>Group Core & CRDTs<br/>Port 50055"]
    end

    subgraph "🔧 BACKING / SUPPORT SERVICES"
        NOTIF["Notification Service<br/>Strategy Pattern + DLQ Queue<br/>Port 50056"]
        MEDIA["Media Service<br/>Factory + Adapter Store<br/>Port 50057"]
    end

    subgraph "📡 EVENT & QUEUE LAYER (Async Bus)"
        KAFKA["Apache Kafka<br/>Message & Presence Event Log"]
        RMQ["RabbitMQ<br/>Notification Task Queue"]
    end

    subgraph "💾 DATA LAYER (Decoupled Persistence)"
        PG[("PostgreSQL 16<br/>Users, Credentials, Contacts")]
        MONGO[("MongoDB 7<br/>Messages, Conversations, Groups")]
        REDIS[("Redis 7<br/>Cache, Heartbeats, Active Devices")]
    end

    %% Boundary interactions
    WEB -->|"REST (HTTPS)"| GW
    WEB <-->|"WebSocket (WSS)"| GW

    %% gRPC links
    GW -->|"gRPC"| AUTH
    GW -->|"gRPC"| USER
    GW -->|"gRPC"| MSG
    GW -->|"gRPC"| PRES
    GW -->|"gRPC"| CHAT

    %% Support integrations
    GW -->|"REST"| NOTIF
    GW -->|"REST"| MEDIA

    %% Database connections
    AUTH --> PG
    USER --> PG
    USER -.->|"Cache Check/Store"| REDIS
    MSG --> MONGO
    PRES --> REDIS
    CHAT --> MONGO

    %% Kafka streaming
    MSG -->|"Publish: MESSAGE_SENT / READ / DELIVERED"| KAFKA
    PRES -->|"Publish: PRESENCE_CHANGED"| KAFKA

    %% Async Delivery
    KAFKA -->|"Consume & Fan-Out"| GW
    
    %% Notification tasks
    GW -->|"Enqueue"| RMQ
    MSG -->|"Enqueue"| RMQ
    RMQ --> NOTIF
```

---

## 2. 🔄 End-to-End System Lifecycles & Flow Dynamics

These flows trace exact system-wide interactions across synchronous (gRPC) and asynchronous (Kafka/RabbitMQ) boundaries.

### 2.1 Complete Authentication Flow & Session Initiation

This flow details how a user signs in, establishes their gRPC token context, sets up a persistent WebSocket channel, and goes online.

```mermaid
sequenceDiagram
    autonumber
    actor Alice as 👩 Web Client
    participant GW as 🚪 API Gateway
    participant Auth as 🔐 Auth Service
    participant User as 👤 User Service
    participant Pres as 📳 Presence Service
    participant PG as 🐘 PostgreSQL DB
    participant Redis as 🛑 Redis Store

    Note over Alice,PG: Part A: Synchronous Login & Token Issuance
    Alice->>GW: HTTP POST: /api/auth/login { phone, password }
    GW->>Auth: gRPC: LoginRequest(phone, password)
    Auth->>PG: SELECT credentials & user JOIN where phone = ?
    PG-->>Auth: Matches row (Id: 'usr_100', password_hash)
    Auth->>Auth: Verify password via Bcrypt (comparePassword)
    Auth->>Auth: Sign JWT Access Token (15m expiry)
    Auth->>Auth: Sign JWT Refresh Token (7d expiry)
    Auth->>PG: INSERT INTO refresh_tokens (usr_100, token_hash, expires_at)
    Auth-->>GW: LoginResponse(accessToken, refreshToken, userDetails)
    GW-->>Alice: HTTP 200 OK + Set HTTP-Only Cookie (Refresh Token)

    Note over Alice,Redis: Part B: Socket Establishment & Presence Initiation
    Alice->>GW: WS Connection Request (wss://.../ws?token=access_token)
    GW->>GW: Decode & Validate token locally via JWT_ACCESS_SECRET
    GW->>GW: Assign socket to activeConnections.get('usr_100')
    GW->>Pres: gRPC: SetOnlineRequest(userId: 'usr_100', clientId: 'web_99')
    Pres->>Redis: SADD user:devices:usr_100 'web_99'
    Pres->>Redis: SETEX user:presence:usr_100:web_99 TTL 45s 'online'
    Pres->>Redis: SET user:lastseen:usr_100 current_time
    Pres-->>GW: ACK: Success
    GW-->>Alice: WS Server ACK: 'CONNECTION_ESTABLISHED'
```

---

### 2.2 Core Message Delivery Flow (Send → Deliver → Read Receipts)

This flow illustrates the **WhatsApp-style dual checkmark lifecycle** from sender to receiver.

```mermaid
sequenceDiagram
    autonumber
    actor Alice as 👩 Alice (Active Tab)
    participant GW1 as 🚪 Gateway A (Alice's WS Node)
    participant MSG as 💬 Message Service
    participant K as 📡 Kafka Event Log
    participant GW2 as 🚪 Gateway B (Bob's WS Node)
    actor Bob as 👨 Bob (Active Tab)

    Note over Alice,Bob: Step 1: Alice Dispatches Message
    Alice->>GW1: WS event: SEND_MESSAGE { receiverId: "Bob", content: "Hi Bob!" }
    GW1->>MSG: gRPC: SendMessageRequest(sender: "Alice", receiver: "Bob", content)
    MSG->>MSG: Generate unique message uuid (e.g. 'msg_001')
    MSG->>MSG: MongoDB: Save Message document (status: SENT)
    MSG->>MSG: MongoDB: Upsert Conversation document (unreadCounts.Bob += 1, update lastMessage)
    MSG->>K: Publish MESSAGE_SENT event payload to topic 'chatly-message-events'
    MSG-->>GW1: gRPC ACK: SendMessageResponse('msg_001', status: SENT)
    GW1-->>Alice: WS event: MESSAGE_SENT_CONFIRMED ('msg_001')<br/>[✓ Grey Single Tick]

    Note over Alice,Bob: Step 2: Message Delivered to Bob
    K->>GW2: Kafka Consumer reads MESSAGE_SENT event
    GW2->>GW2: Checks local memory: Is Bob connected here? Yes (Active socket found)
    GW2->>Bob: WS event: NEW_MESSAGE { id: 'msg_001', sender: "Alice", content: "Hi Bob!" }
    Bob-->>GW2: WS Ack event: DELIVERY_ACK ('msg_001')
    GW2->>MSG: gRPC: UpdateStatusRequest('msg_001', status: DELIVERED, userId: "Bob")
    MSG->>MSG: MongoDB: Update Message status to DELIVERED
    MSG->>K: Publish MESSAGE_DELIVERED event payload to topic 'chatly-message-events'
    K->>GW1: Kafka Consumer reads MESSAGE_DELIVERED event
    GW1->>GW1: Checks local memory: Is Alice connected here? Yes
    GW1-->>Alice: WS event: MESSAGE_STATUS_UPDATED { id: 'msg_001', status: DELIVERED }<br/>[✓✓ Grey Double Tick]

    Note over Alice,Bob: Step 3: Bob Reads Message
    Bob->>GW2: HTTP POST: /api/messages/msg_001/read (Or open chat)
    GW2->>MSG: gRPC: UpdateStatusRequest('msg_001', status: READ, userId: "Bob")
    MSG->>MSG: MongoDB: Set Message status to READ
    MSG->>MSG: MongoDB: Reset Conversation unreadCounts.Bob = 0
    MSG->>K: Publish MESSAGE_READ event payload to topic 'chatly-message-events'
    K->>GW1: Kafka Consumer reads MESSAGE_READ event
    GW1->>GW1: Checks local memory: Is Alice connected? Yes
    GW1-->>Alice: WS event: MESSAGE_STATUS_UPDATED { id: 'msg_001', status: READ }<br/>[✓✓ Blue Double Tick]
```

---

## 3. ⚙️ Microservices Deep Dives (Architectures, Files & Functions)

This section provides a thorough explanation of each microservice, detailing their internal architectures, complete file list breakdowns, and **every single function and endpoint implementation**.

---

### 3.1 Auth Service (`services/auth-service`)

The **Auth Service** is the central gatekeeper for identities. It manages registration, hashes passwords, validates active sessions, exchanges Google OAuth credentials, and enforces Refresh Token Rotation (RTR) via transactions in PostgreSQL.

#### 3.1.1 Internal HLD Topology

##### ASCII Service Diagram
```text
        +──────────────────────────────────────────────────+
        |                 gRPC Port 50051                  |
        +────────────────────────┬─────────────────────────+
                                 │
                                 ▼
        +──────────────────────────────────────────────────+
        |             service.ts (RPC Handlers)            |
        +───────────┬──────────────────────────┬───────────+
                    │                          │
                    ▼                          ▼
        +───────────────────────+  +───────────────────────+
        |  utils/jwt.ts (JWTs)  |  |  utils/hash.ts (Hash) |
        +───────────────────────+  +───────────────────────+
                    │                          │
                    ▼                          ▼
        +──────────────────────────────────────────────────+
        |                 db.ts (Postgres)                 |
        +────────────────────────┬─────────────────────────+
                                 │
         ┌───────────────────────┼───────────────────────┐
         ▼                       ▼                       ▼
   [users table]        [credentials table]   [refresh_tokens table]
```

##### Mermaid Service Diagram
```mermaid
graph LR
    gRPC["gRPC Port 50051"] --> Handlers["service.ts<br/>gRPC Handlers"]
    Handlers --> JWT["utils/jwt.ts<br/>HS256 Signs"]
    Handlers --> Hash["utils/hash.ts<br/>Bcrypt"]
    Handlers --> PG["db.ts<br/>Postgres Pools"]
    PG --> CredentialsTable["credentials table"]
    PG --> UsersTable["users table"]
    PG --> RefreshTable["refresh_tokens table"]
```

#### 3.1.2 Folder & File-by-File Breakdown
*   `src/index.ts`: The main bootstrapper. It sets up environmental parameters, imports the compiled protobuf file using `@chatly/proto`, starts the `@grpc/grpc-js` server, and binds the handlers exported from `service.ts` to Port `50051`.
*   `src/config.ts`: Formulates the environmental configuration structure, including the `DATABASE_URL` for PostgreSQL, the `JWT_ACCESS_SECRET`, the `JWT_REFRESH_SECRET`, and the gRPC port.
*   `src/db.ts`: Sets up the PostgreSQL connection pool using `pg.Pool`. It automatically initiates schema migrations on startup, creating the `users`, `credentials`, and `refresh_tokens` tables.
*   `src/service.ts`: Implements the core gRPC business logic, containing the service handlers described below.
*   `src/utils/hash.ts`: Wraps the `bcrypt` library to provide `hashPassword` and `comparePassword` utilities.
*   `src/utils/jwt.ts`: Wraps `jsonwebtoken` to provide `generateAccessToken`, `generateRefreshToken`, `verifyAccessToken`, and `verifyRefreshToken` helpers.

#### 3.1.3 Complete Function-by-Function Reference

##### `register(call, callback)`
*   **Trigger**: Triggered via `POST /api/auth/register` through API Gateway translation.
*   **Inputs**: `phone` (string), `password` (string), `displayName` (string).
*   **Implementation Flow**:
    1. Validates inputs. Throws `GrpcError.InvalidArgument` if any are missing.
    2. Connects a client from the PostgreSQL pool and begins a transaction (`BEGIN`).
    3. Queries: `SELECT id FROM users WHERE phone = $1`. If a row is returned, throws `GrpcError.AlreadyExists` (ConflictError).
    4. Queries: `INSERT INTO users (phone, display_name) VALUES ($1, $2) RETURNING id, phone, display_name`.
    5. Hashes the password using `bcrypt` (12 rounds) and queries: `INSERT INTO credentials (user_id, password_hash) VALUES ($1, $2)`.
    6. Generates a 15-minute access token and a 7-day refresh token.
    7. Calculates expiration and queries: `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`.
    8. Commits the transaction (`COMMIT`) and releases the client.
*   **Outputs**: `AuthResponse` containing `accessToken`, `refreshToken`, and the `user` metadata.

##### `login(call, callback)`
*   **Trigger**: Triggered via `POST /api/auth/login`.
*   **Inputs**: `phone` (string), `password` (string).
*   **Implementation Flow**:
    1. Queries: `SELECT u.id, u.phone, u.display_name, u.email, u.avatar_url, c.password_hash FROM users u JOIN credentials c ON u.id = c.user_id WHERE u.phone = $1`.
    2. If no user is returned, throws `GrpcError.Unauthenticated` (UnauthorizedError).
    3. Compares the input password with the hashed password using `bcrypt.compare`.
    4. Generates an access token and a refresh token.
    5. Saves the refresh token to the database and returns the response.
*   **Outputs**: `AuthResponse` containing the session tokens.

##### `googleAuth(call, callback)`
*   **Trigger**: Triggered via `POST /api/auth/google`.
*   **Inputs**: `code` (string).
*   **Implementation Flow**:
    1. Simulates exchanging the authorization code for a Google profile.
    2. Connects a PostgreSQL client and starts a transaction.
    3. Queries: `SELECT id FROM users WHERE email = $1`.
    4. If found, logs in the user. If not, queries: `INSERT INTO users (phone, email, display_name) VALUES ($1, $2, $3) RETURNING *`.
    5. Hashes a default mock credential string and inserts it into the `credentials` table.
    6. Generates and stores tokens, then commits the transaction.
*   **Outputs**: `AuthResponse` containing the session tokens.

##### `validateToken(call, callback)`
*   **Trigger**: Called on WebSocket handshake upgrades and gateway route authorization checks.
*   **Inputs**: `token` (string).
*   **Implementation Flow**:
    1. Decodes and verifies the signature of the token against `JWT_ACCESS_SECRET`.
    2. If the signature is invalid or expired, catches the exception and returns `valid: false`.
    3. If valid, returns `valid: true` along with the decoded `userId` and `email`.
*   **Outputs**: `ValidateTokenResponse` (`valid`, `userId`, `email`).

##### `refreshToken(call, callback)`
*   **Trigger**: Triggered via `POST /api/auth/refresh`.
*   **Inputs**: `refreshToken` (string).
*   **Implementation Flow**:
    1. Decodes the token signature against `JWT_REFRESH_SECRET`.
    2. Connects a PostgreSQL client and starts a transaction.
    3. Queries: `SELECT id, revoked, expires_at FROM refresh_tokens WHERE user_id = $1 AND token_hash = $2`.
    4. **Security Check (RTR Violation)**: If the token's `revoked` flag is `TRUE`, it means this token has been reused (indicating a potential breach). The service immediately queries: `UPDATE refresh_tokens SET revoked = TRUE WHERE user_id = $1` to invalidate *all* active refresh tokens for the user, commits the transaction, and throws `GrpcError.Unauthenticated` (Session Compromised).
    5. If valid and not expired, updates the token: `UPDATE refresh_tokens SET revoked = TRUE WHERE id = $1` to mark the old token as used.
    6. Generates a new access/refresh token pair, inserts the new refresh token, commits the transaction, and returns the tokens.
*   **Outputs**: New `accessToken` and `refreshToken`.

---

### 3.2 User Service (`services/user-service`)

The **User Service** manages user profiles and contacts. It uses a **Cache-Aside Pattern** with Redis to handle profile queries efficiently.

#### 3.2.1 Internal HLD Topology

##### ASCII Service Diagram
```text
        +──────────────────────────────────────────────────+
        |                 gRPC Port 50052                  |
        +────────────────────────┬─────────────────────────+
                                 │
                                 ▼
        +──────────────────────────────────────────────────+
        |             service.ts (RPC Handlers)            |
        +───────────┬──────────────────────────┬───────────+
                    │ (Check Cache First)      │
                    ▼                          │
        +───────────────────────+              │
        |  Redis (user:profile) |              │
        +───────────┬───────────+              │
                    │                          │
          Cache Hit │                          │ Cache Miss
                    ▼                          ▼
        +───────────────────────+  +───────────────────────+
        |      Return JSON      |◄─┤   Postgres (users)    |
        +───────────────────────+  +───────────┬───────────+
                                               │
                                               ▼
                                   (Write back to Redis Cache)
```

##### Mermaid Service Diagram
```mermaid
graph LR
    gRPC["gRPC Port 50052"] --> Handlers["service.ts<br/>gRPC Handlers"]
    Handlers --> RedisCheck{"Check Redis<br/>user:profile:id"}
    RedisCheck -->|"Cache Hit"| Return["Return JSON"]
    RedisCheck -->|"Cache Miss"| PostgreSQL["db.ts<br/>Postgres Query"]
    PostgreSQL --> SetCache["Set Redis Cache<br/>TTL: 5m"]
    SetCache --> Return
```

#### 3.2.2 Folder & File-by-File Breakdown
*   `src/index.ts`: Boots the gRPC server on Port `50052`, loading the compiled Protobuf definition for the UserService.
*   `src/config.ts`: Sets up environment configurations for PostgreSQL, Redis, and cache expiration times.
*   `src/db.ts`: Manages PostgreSQL connection pools and schema migrations for the `contacts` table.
*   `src/redis.ts`: Connects to Redis and exports a configured client wrapper.
*   `src/service.ts`: Implements the 7 profile and relationship handlers.

#### 3.2.3 Complete Function-by-Function Reference

##### `getProfile(call, callback)`
*   **Trigger**: Triggered via `GET /api/users/profile` and `GET /api/users/profile/:userId`.
*   **Inputs**: `userId` (string).
*   **Implementation Flow**:
    1. Formulates the cache key: `user:profile:{userId}`.
    2. Checks Redis: `redisClient.get(cacheKey)`.
    3. If found, parses the cached JSON and returns it immediately.
    4. If not found in cache, queries PostgreSQL: `SELECT id, phone, email, display_name, avatar_url, bio FROM users WHERE id = $1`.
    5. If the database returns no row, throws `GrpcError.NotFound`.
    6. Caches the profile in Redis: `redisClient.setEx(cacheKey, 300, JSON.stringify(profile))` (5-minute TTL).
*   **Outputs**: `UserProfile` payload.

##### `updateProfile(call, callback)`
*   **Trigger**: Triggered via `PUT /api/users/profile`.
*   **Inputs**: `userId` (string), optional `displayName`, `avatarUrl`, `bio`.
*   **Implementation Flow**:
    1. Queries PostgreSQL for the current profile to support partial updates.
    2. Updates the row: `UPDATE users SET display_name = $1, avatar_url = $2, bio = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4`.
    3. Updates the Redis cache with the new profile data using a 5-minute TTL.
*   **Outputs**: The updated `UserProfile` payload.

##### `searchUsers(call, callback)`
*   **Trigger**: Triggered via `GET /api/users/search?q=query_string`.
*   **Inputs**: `query` (string).
*   **Implementation Flow**:
    1. Formulates a SQL search pattern: `%query%`.
    2. Queries: `SELECT id, phone, email, display_name FROM users WHERE display_name ILIKE $1 OR phone ILIKE $1 OR email ILIKE $1 LIMIT 20`.
*   **Outputs**: A list of matching user profiles.

##### `addContact(call, callback)`
*   **Trigger**: Triggered via `POST /api/users/contacts`.
*   **Inputs**: `userId` (string), `contactId` (string).
*   **Implementation Flow**:
    1. Checks if `userId` and `contactId` are identical (users cannot add themselves as contacts).
    2. Queries PostgreSQL to verify the contact user exists.
    3. Inserts the contact relationship: `INSERT INTO contacts (user_id, contact_id, status) VALUES ($1, $2, 'ACTIVE') ON CONFLICT (user_id, contact_id) DO UPDATE SET status = 'ACTIVE'`.
*   **Outputs**: `ContactResponse` indicating success.

##### `blockContact(call, callback)`
*   **Trigger**: Triggered via `POST /api/users/contacts/block`.
*   **Inputs**: `userId` (string), `contactId` (string).
*   **Implementation Flow**:
    1. Updates the contact status to blocked in the database: `INSERT INTO contacts (user_id, contact_id, status) VALUES ($1, $2, 'BLOCKED') ON CONFLICT (user_id, contact_id) DO UPDATE SET status = 'BLOCKED'`.
*   **Outputs**: `ContactResponse` indicating success.

##### `unblockContact(call, callback)`
*   **Trigger**: Triggered via `POST /api/users/contacts/unblock`.
*   **Inputs**: `userId` (string), `contactId` (string).
*   **Implementation Flow**:
    1. Deletes the blocked relationship record: `DELETE FROM contacts WHERE user_id = $1 AND contact_id = $2 AND status = 'BLOCKED'`.
    2. Throws an error if no rows were deleted (the contact was not blocked).
*   **Outputs**: `ContactResponse` indicating success.

##### `getContacts(call, callback)`
*   **Trigger**: Triggered via `GET /api/users/contacts`.
*   **Inputs**: `userId` (string).
*   **Implementation Flow**:
    1. Queries: `SELECT u.id, u.phone, u.email, u.display_name, u.avatar_url, u.bio FROM contacts c JOIN users u ON c.contact_id = u.id WHERE c.user_id = $1 AND c.status = 'ACTIVE'`.
*   **Outputs**: A list of active contact profiles.

---

### 3.3 Message Service (`services/message-service`)

The **Message Service** manages direct message (DM) history, status receipts, and conversations. It writes to MongoDB and streams events to Kafka.

#### 3.3.1 Internal HLD Topology

##### ASCII Service Diagram
```text
        +──────────────────────────────────────────────────+
        |                 gRPC Port 50053                  |
        +────────────────────────┬─────────────────────────+
                                 │
                                 ▼
        +──────────────────────────────────────────────────+
        |             service.ts (RPC Handlers)            |
        +───────────┬──────────────────────────┬───────────+
                    │                          │
                    ▼                          ▼
        +───────────────────────+  +───────────────────────+
        |  db.ts (Mongoose Ops) |  |   kafka.ts (Producer) |
        +───────────┬───────────+  +───────────┬───────────+
                    │                          │
         ┌──────────┴──────────┐               ▼
         ▼                     ▼       [chatly-message-events]
    [messages]          [conversations]
```

##### Mermaid Service Diagram
```mermaid
graph TB
    gRPC["gRPC Port 50053"] --> Handlers["service.ts<br/>gRPC Handlers"]
    Handlers --> Mongo["db.ts<br/>Mongoose Operations"]
    Mongo --> MessagesColl["messages collection"]
    Mongo --> ConversationsColl["conversations collection"]
    Handlers --> Kafka["kafka.ts<br/>Kafka Producer"]
    Kafka --> KafkaTopic["chatly-message-events topic"]
```

#### 3.3.2 Folder & File-by-File Breakdown
*   `src/index.ts`: Connects to MongoDB via Mongoose, initializes the Kafka producer, and starts the gRPC server on Port `50053`.
*   `src/config.ts`: Handles environment variables for MongoDB connection strings, Kafka brokers, and topics.
*   `src/db.ts`: Manages the MongoDB connection pool.
*   `src/kafka.ts`: Handles connections to Kafka brokers and falls back to an in-memory event bus if Kafka is unavailable.
*   `src/models/message.ts`: Mongoose schema for messages, including text indexing for full-text search.
*   `src/models/conversation.ts`: Mongoose schema for conversations.
*   `src/service.ts`: Implements the 7 message and conversation handlers.

#### 3.3.3 Complete Function-by-Function Reference

##### `sendMessage(call, callback)`
*   **Trigger**: Triggered by sending a message via WebSocket or REST (`POST /api/messages`).
*   **Inputs**: `senderId` (string), optional `receiverId`, `content` (string), `type` (enum), optional `replyToId`, `mediaUrl`, `conversationId`.
*   **Implementation Flow**:
    1. Validates input. Throws an error if `senderId` or `content` is missing.
    2. Resolves the conversation ID for direct messages if not provided by sorting user IDs: `[idA, idB].sort().join('_')`.
    3. Generates a message UUID and creates a MongoDB message document with status `SENT`.
    4. Updates the conversation document using `$set` to store the `lastMessage` metadata, and increments `unreadCounts.{receiverId}` by 1.
    5. Publishes a `MESSAGE_SENT` event payload to Kafka.
*   **Outputs**: The created message payload.

##### `getMessages(call, callback)`
*   **Trigger**: Triggered via `GET /api/messages/:conversationId`.
*   **Inputs**: `conversationId` (string), `limit` (number), `offset` (number), optional `query`.
*   **Implementation Flow**:
    1. Builds a query filter using the `conversationId`.
    2. If a search query is provided, applies MongoDB text search: `{ $text: { $search: query } }`.
    3. Queries MongoDB, sorting by `createdAt` in descending order, and applies pagination using `skip` and `limit`.
    4. Reverses the resulting array before returning it to display messages in chronological order.
*   **Outputs**: A list of chronologically ordered messages.

##### `getConversations(call, callback)`
*   **Trigger**: Triggered via `GET /api/messages/conversations`.
*   **Inputs**: `userId` (string), `limit` (number), `offset` (number).
*   **Implementation Flow**:
    1. Queries the `conversations` collection in MongoDB for documents where `memberIds` contains `userId`.
    2. Sorts the results by `updatedAt` in descending order and applies pagination.
*   **Outputs**: A list of conversation objects, including each conversation's unread count for the requesting user.

##### `updateMessageStatus(call, callback)`
*   **Trigger**: Triggered when a message is delivered or read.
*   **Inputs**: `messageId` (string), `status` (enum), `userId` (string).
*   **Implementation Flow**:
    1. Updates the message status in MongoDB to `DELIVERED` or `READ`.
    2. If status is `READ`, resets the conversation unread count for this user: `unreadCounts.{userId}: 0`.
    3. If the message is the latest one, updates `lastMessage.status` in the conversation document.
    4. Publishes a status update event (`MESSAGE_DELIVERED` or `MESSAGE_READ`) to Kafka.
*   **Outputs**: An acknowledgment indicating success.

##### `editMessage(call, callback)`
*   **Trigger**: Triggered via `PUT /api/messages/:messageId`.
*   **Inputs**: `messageId` (string), `senderId` (string), `newContent` (string).
*   **Implementation Flow**:
    1. Queries MongoDB for the message. Throws a `NotFoundError` if not found.
    2. Verifies the requesting user is the sender. Throws `ForbiddenError` if not.
    3. Updates the message content in MongoDB.
    4. If the message is the latest one in the conversation, updates the `lastMessage` reference in the conversation document.
    5. Publishes a `MESSAGE_EDITED` event to Kafka.
*   **Outputs**: The updated message object.

##### `deleteMessage(call, callback)`
*   **Trigger**: Triggered via `DELETE /api/messages/:messageId`.
*   **Inputs**: `messageId` (string), `senderId` (string).
*   **Implementation Flow**:
    1. Queries MongoDB for the message.
    2. Verifies the requesting user is the sender.
    3. Performs a soft delete by replacing the message content with `"This message was deleted"` in MongoDB.
    4. Updates the `lastMessage` reference in the conversation document if necessary.
    5. Publishes a `MESSAGE_DELETED` event to Kafka.
*   **Outputs**: The modified message object.

##### `reactMessage(call, callback)`
*   **Trigger**: Triggered via `POST /api/messages/:messageId/react`.
*   **Inputs**: `messageId` (string), `userId` (string), `emoji` (string), `action` (enum: `ADD`/`REMOVE`).
*   **Implementation Flow**:
    1. Queries MongoDB for the message.
    2. If the action is `ADD`, removes any existing reaction by this user from the message's `reactions` array, then pushes the new reaction.
    3. If the action is `REMOVE`, removes the user's reaction from the array.
    4. Saves the updated message in MongoDB and publishes a `MESSAGE_REACTED` event to Kafka.
*   **Outputs**: The updated message object.

---

### 3.4 Presence Service (`services/presence-service`)

The **Presence Service** tracks users' online/offline states and last-seen timestamps using Redis TTL keys and active connection sets.

#### 3.4.1 Internal HLD Topology

##### ASCII Service Diagram
```text
        +──────────────────────────────────────────────────+
        |                 gRPC Port 50054                  |
        +────────────────────────┬─────────────────────────+
                                 │
                                 ▼
        +──────────────────────────────────────────────────+
        |             service.ts (RPC Handlers)            |
        +───────────┬──────────────────────────┬───────────+
                    │                          │
                    ▼                          ▼
        +───────────────────────+  +───────────────────────+
        | redis.ts (Operations) |  |   kafka.ts (Producer) |
        +───────────┬───────────+  +───────────┬───────────+
                    │                          │
         ┌──────────┼──────────┐               ▼
         ▼          ▼          ▼       [chatly-presence-events]
    (Devices)   (Presence)  (LastSeen)
```

##### Mermaid Service Diagram
```mermaid
graph TD
    gRPC["gRPC Port 50054"] --> Handlers["service.ts<br/>gRPC Handlers"]
    Handlers --> Redis["redis.ts<br/>Redis Operations"]
    Redis --> DeviceSet["user:devices:id set"]
    Redis --> DeviceKey["user:presence:id:client key with TTL"]
    Redis --> LastSeen["user:lastseen:id key"]
    Handlers --> Kafka["kafka.ts<br/>Kafka Producer"]
    Kafka --> KafkaTopic["chatly-presence-events topic"]
```

#### 3.4.2 Folder & File-by-File Breakdown
*   `src/index.ts`: Connects to Redis and starts the gRPC server on Port `50054`.
*   `src/config.ts`: Handles environment variables for Redis URLs and heartbeat TTL thresholds (default: 45 seconds).
*   `src/redis.ts`: Manages connections to the Redis database.
*   `src/kafka.ts`: Manages connections to Kafka for streaming presence events.
*   `src/service.ts`: Implements the 4 core presence handlers.

#### 3.4.3 Complete Function-by-Function Reference

##### `setOnline(call, callback)`
*   **Trigger**: Triggered on WebSocket connection establishment and heartbeats.
*   **Inputs**: `userId` (string), `clientId` (string).
*   **Implementation Flow**:
    1. Checks the active device set in Redis: `SMEMBERS user:devices:{userId}`.
    2. If the set is empty, the user is transitioning from offline to online.
    3. Adds the device client ID to the Redis set: `SADD user:devices:{userId} {clientId}`.
    4. Sets an expiring key for the device: `SETEX user:presence:{userId}:{clientId} 45 online` (45-second TTL).
    5. Stores the current timestamp in Redis: `SET user:lastseen:{userId} current_time`.
    6. If the user was offline, publishes a `PRESENCE_CHANGED` event (`online: true`) to Kafka.
*   **Outputs**: An empty acknowledgment indicating success.

##### `setOffline(call, callback)`
*   **Trigger**: Triggered when a WebSocket connection closes.
*   **Inputs**: `userId` (string), `clientId` (string).
*   **Implementation Flow**:
    1. Removes the device client ID from the active set: `SREM user:devices:{userId} {clientId}`.
    2. Deletes the device's presence key: `DEL user:presence:{userId}:{clientId}`.
    3. Iterates through the remaining active devices in `user:devices:{userId}` to check for active keys. Expired keys are cleared from the set.
    4. If no active devices remain, the user is offline. Sets the last seen timestamp in Redis: `SET user:lastseen:{userId} current_time` and publishes a `PRESENCE_CHANGED` event (`online: false`) to Kafka.
*   **Outputs**: An empty acknowledgment indicating success.

##### `getPresence(call, callback)`
*   **Trigger**: Called when fetching user presence details.
*   **Inputs**: `userId` (string).
*   **Implementation Flow**:
    1. Retrieves the user's active devices from Redis: `SMEMBERS user:devices:{userId}`.
    2. Checks each device's presence key and filters out expired ones.
    3. If any active devices remain, the user is online.
    4. Retrieves the user's last-seen timestamp from Redis.
*   **Outputs**: A presence object containing the user's online status, active device list, and last-seen timestamp.

##### `getBulkPresence(call, callback)`
*   **Trigger**: Triggered when loading active contact sidebars.
*   **Inputs**: `userIds` (string[]).
*   **Implementation Flow**:
    1. Iterates through the list of user IDs.
    2. Performs the same lookup logic as `getPresence` for each user ID.
*   **Outputs**: A list of presence objects.

---

### 3.5 Chat Service (`services/chat-service`)

The **Chat Service** manages group chats, participants, and admin rights. It also supports **Conflict-Free Replicated Data Types (CRDTs)** like Vector Clocks and LWW-Registers for conflict resolution.

#### 3.5.1 Internal HLD Topology

##### ASCII Service Diagram
```text
        +──────────────────────────────────────────────────+
        |                 gRPC Port 50055                  |
        +────────────────────────┬─────────────────────────+
                                 │
                                 ▼
        +──────────────────────────────────────────────────+
        |             service.ts (RPC Handlers)            |
        +───────────┬──────────────────────────┬───────────+
                    │                          │
                    ▼                          ▼
        +───────────────────────+  +───────────────────────+
        |  Mongoose (MongoDB)   |  |   packages/shared     |
        +───────────┬───────────+  |  (Vector Clock/CRDT)  |
                    │              +───────────────────────+
                    ▼
          [groups collection]
```

##### Mermaid Service Diagram
```mermaid
graph TD
    gRPC["gRPC Port 50055"] --> Handlers["service.ts<br/>gRPC Handlers"]
    Handlers --> Mongo["db.ts<br/>Mongoose Operations"]
    Mongo --> GroupsColl["groups collection"]
    Handlers --> CRDT["packages/shared/src/crdt.ts<br/>CRDT Primitives"]
    Handlers --> Kafka["kafka.ts<br/>Kafka Producer"]
    Kafka --> KafkaTopic["chatly-message-events topic"]
```

#### 3.5.2 Folder & File-by-File Breakdown
*   `src/index.ts`: Connects to MongoDB, configures the Kafka event producer, and starts the gRPC server on Port `50055`.
*   `src/config.ts`: Handles environment variables for MongoDB connection strings and Kafka brokers.
*   `src/db.ts`: Manages MongoDB database connections.
*   `src/kafka.ts`: Handles connections to Kafka for streaming group events.
*   `src/models/group.ts`: Mongoose schema for groups.
*   `src/service.ts`: Implements the 6 core group management handlers.

#### 3.5.3 Complete Function-by-Function Reference

##### `createGroup(call, callback)`
*   **Trigger**: Triggered via `POST /api/groups`.
*   **Inputs**: `name` (string), `creatorId` (string), `memberIds` (string[]), optional `avatarUrl`, `description`.
*   **Implementation Flow**:
    1. Validates input. Throws an error if `name` or `creatorId` is missing.
    2. Builds a unique list of members, automatically including the creator.
    3. Creates a new group document in MongoDB, designating the creator as the administrator.
    4. Publishes a `GROUP_CREATED` event to Kafka.
*   **Outputs**: The created group object.

##### `updateGroup(call, callback)`
*   **Trigger**: Triggered via `PUT /api/groups/:groupId`.
*   **Inputs**: `groupId` (string), `userId` (string), optional `name`, `avatarUrl`, `description`.
*   **Implementation Flow**:
    1. Queries MongoDB for the group. Throws a `NotFoundError` if not found.
    2. Verifies the requesting user is in the group's `adminIds` list. Throws `ForbiddenError` if not.
    3. Updates the group details in MongoDB and publishes a `GROUP_UPDATED` event to Kafka.
*   **Outputs**: The updated group object.

##### `addMember(call, callback)`
*   **Trigger**: Triggered via `POST /api/groups/:groupId/members`.
*   **Inputs**: `groupId` (string), `adminId` (string), `memberId` (string).
*   **Implementation Flow**:
    1. Queries MongoDB for the group.
    2. Verifies the requesting user (`adminId`) is an administrator.
    3. If the user is not already a member, adds their ID to the group's `memberIds` array.
    4. Saves the updated group in MongoDB and publishes a `GROUP_MEMBER_ADDED` event.
*   **Outputs**: The updated group object.

##### `removeMember(call, callback)`
*   **Trigger**: Triggered via `DELETE /api/groups/:groupId/members/:memberId`.
*   **Inputs**: `groupId` (string), `adminId` (string), `memberId` (string).
*   **Implementation Flow**:
    1. Queries MongoDB for the group.
    2. Verifies the requesting user (`adminId`) is an administrator.
    3. Prevents the group creator from being removed. Throws `BadRequestError` if attempted.
    4. Removes the member from the group's `memberIds` and `adminIds` arrays.
    5. Saves the updated group in MongoDB and publishes a `GROUP_MEMBER_REMOVED` event.
*   **Outputs**: The updated group object.

##### `leaveGroup(call, callback)`
*   **Trigger**: Triggered via `POST /api/groups/:groupId/leave`.
*   **Inputs**: `groupId` (string), `memberId` (string).
*   **Implementation Flow**:
    1. Queries MongoDB for the group.
    2. Verifies the leaving user is a member of the group.
    3. Removes the user from the group's `memberIds` and `adminIds` arrays.
    4. **Empty Group Check**: If no members remain, deletes the group from MongoDB and publishes a `GROUP_DELETED` event.
    5. **Admin Assignment**: If the leaving user was the sole administrator but other members remain, assigns the first remaining member as a group administrator.
    6. Saves the updated group in MongoDB and publishes a `GROUP_MEMBER_LEFT` event.
*   **Outputs**: An empty acknowledgment indicating success.

##### `getGroup(call, callback)`
*   **Trigger**: Triggered via `GET /api/groups/:groupId`.
*   **Inputs**: `groupId` (string), `userId` (string).
*   **Implementation Flow**:
    1. Queries MongoDB for the group. Throws a `NotFoundError` if not found.
    2. Verifies the requesting user is a member of the group. Throws `ForbiddenError` if not.
*   **Outputs**: The group object.

---

### 3.6 Notification Service (`services/notification-service`)

The **Notification Service** consumes task queue messages from RabbitMQ and dispatches them via PUSH, Email, or SMS using the **Strategy Pattern**.

#### 3.6.1 Internal HLD Topology

##### ASCII Service Diagram
```text
        +──────────────────────────────────────────────────+
        |                  RabbitMQ Tasks                  |
        +────────────────────────┬─────────────────────────+
                                 │
                                 ▼
        +──────────────────────────────────────────────────+
        |                rabbitmq.ts Consumer              |
        +────────────────────────┬─────────────────────────+
                                 │
                                 ▼
        +──────────────────────────────────────────────────+
        |       strategies/index.ts (NotificationContext)  |
        +───────────┬──────────────────┬───────────┬───────+
                    │                  │           │
                    ▼                  ▼           ▼
        +───────────────────────+  +─────────+  +───────+
        |PushNotification(Push) |  |  Email  |  |  SMS  |
        +───────────┬───────────+  +────┬────+  +───┬───+
                    │                    │             │
                    ▼                    ▼             ▼
             [sse.ts stream]        (SMTP Net)     (Twilio)
```

##### Mermaid Service Diagram
```mermaid
graph TB
    RabbitMQ["RabbitMQ Tasks Queue"] --> Consumer["rabbitmq.ts Consumer"]
    Consumer --> Dispatcher["strategies/index.ts<br/>NotificationContext"]
    Dispatcher --> StrategyChoice{"Method?"}
    StrategyChoice -->|"PUSH"| PUSH["PushNotificationStrategy<br/>sse.ts manager push"]
    StrategyChoice -->|"EMAIL"| EMAIL["EmailNotificationStrategy<br/>SMTP network mock"]
    StrategyChoice -->|"SMS"| SMS["SmsNotificationStrategy<br/>Twilio network mock"]
    EMAIL -->|"Network Error"| Reject["NACK Task"]
    Reject --> DLX["Dead Letter Exchange"]
    DLX --> DLQ["notifications-dlq Queue"]
```

#### 3.6.2 Folder & File-by-File Breakdown
*   `src/index.ts`: Sets up an Express server on Port `50056` to handle Server-Sent Events (SSE) connections and REST-based notification dispatches, and initializes the RabbitMQ consumer.
*   `src/config.ts`: Handles environment variables for RabbitMQ connection strings and queues.
*   `src/rabbitmq.ts`: Establishes the RabbitMQ connection, asserts exchange topologies, configures the Dead Letter Queue (DLQ), and starts the consumer loop.
*   `src/sse.ts`: Manages active browser SSE response streams, mapping user IDs to active connections.
*   `src/strategies/index.ts`: Implements pluggable notification strategies (Push, Email, SMS) using the Strategy Pattern.

#### 3.6.3 Complete Function-by-Function Reference

##### `initRabbitMQConsumer()`
*   **Trigger**: Boots during service startup.
*   **Implementation Flow**:
    1. Connects to the RabbitMQ broker using `amqplib`.
    2. Asserts the main dead-letter exchange (`notifications-dlx`) and dead-letter queue (`notifications-dlq`).
    3. Asserts the main work exchange (`chatly-notifications`) and queue (`notification-tasks`), binding them to the dead-letter exchange.
    4. Configures a channel consumer using `channel.consume`.
    5. Parses each consumed message payload and calls `notificationContext.dispatch()` to send the notification.
    6. **Retries and Error Handling**: If dispatching the notification fails, catches the error and checks the message retry count. If it has failed fewer than 3 times, rejects the message with `requeue: true`. Once it has failed 3 times, rejects it with `requeue: false`, which routes the message to the Dead Letter Queue (DLQ) for auditing.

##### `sseConnectionManager.addConnection(userId, response)`
*   **Trigger**: Called when a client connects to `GET /api/notifications/subscribe/:userId`.
*   **Inputs**: `userId` (string), Express `Response` stream.
*   **Implementation Flow**:
    1. Sets the response headers to configure a persistent Server-Sent Events (SSE) connection:
       ```javascript
       'Content-Type': 'text/event-stream'
       'Cache-Control': 'no-cache'
       'Connection': 'keep-alive'
       ```
    2. Sends an initial keep-alive event down the stream.
    3. Adds the response stream to the active connections map: `connections.set(userId, [...])`.
    4. Sets up a 15-second heartbeat interval to write keep-alive comments to the stream.
    5. On client disconnect, clears the heartbeat interval and removes the response stream from the connections map.

##### `sseConnectionManager.sendToUser(userId, payload)`
*   **Trigger**: Called by the `PushNotificationStrategy` to send an active push notification.
*   **Inputs**: `userId` (string), `payload` (JSON).
*   **Implementation Flow**:
    1. Retrieves the active SSE response streams for the user.
    2. If found, formats the payload as an SSE data frame (`data: {json}\n\n`) and writes it to all active streams.
*   **Outputs**: Returns `true` if the notification was written to at least one active stream, `false` otherwise.

##### `PushNotificationStrategy.send(recipient, payload)`
*   **Trigger**: Called by the dispatcher context for push notifications.
*   **Inputs**: `recipient` (string), `payload` (JSON).
*   **Implementation Flow**: Calls `sseConnectionManager.sendToUser()` to send the notification to the user's active SSE streams.
*   **Outputs**: Logs the delivery status.

##### `EmailNotificationStrategy.send(recipient, payload)`
*   **Trigger**: Called by the dispatcher context for email notifications.
*   **Inputs**: `recipient` (string), `payload` (JSON).
*   **Implementation Flow**:
    1. Simulates sending an email via SMTP.
    2. **DLQ Testing Trigger**: If the recipient's address contains `fail_test`, throws an error to simulate a delivery failure. This triggers the RabbitMQ consumer's retry logic, routing the message to the DLQ after 3 failures.
*   **Outputs**: Logs the email delivery status.

##### `SmsNotificationStrategy.send(recipient, payload)`
*   **Trigger**: Called by the dispatcher context for SMS notifications.
*   **Inputs**: `recipient` (string), `payload` (JSON).
*   **Implementation Flow**: Simulates sending an SMS via Twilio.
*   **Outputs**: Logs the SMS delivery status.

---

### 3.7 Media Service (`services/media-service`)

The **Media Service** handles file uploads. It uses a **Factory Pattern** to dynamically select the storage provider (Cloudinary or local disk storage).

#### 3.7.1 Internal HLD Topology

##### ASCII Service Diagram
```text
        +──────────────────────────────────────────────────+
        |            POST /api/media/upload                |
        +────────────────────────┬─────────────────────────+
                                 │
                                 ▼
        +──────────────────────────────────────────────────+
        |             index.ts (Multer buffer)             |
        +────────────────────────┬─────────────────────────+
                                 │
                                 ▼
        +──────────────────────────────────────────────────+
        |            StorageFactory.getAdapter()           |
        +───────────┬──────────────────────────┬───────────+
                    │ (If credentials)         │ (Fallback)
                    ▼                          ▼
        +───────────────────────+  +───────────────────────+
        |  CloudinaryAdapter    |  |  LocalStorageAdapter  |
        +───────────────────────+  +───────────────────────+
```

##### Mermaid Service Diagram
```mermaid
graph LR
    REST["POST /api/media/upload"] --> Upload["multer handler"]
    Upload --> Factory["StorageFactory.getAdapter()"]
    Factory --> Choice{"Cloudinary<br/>Credentials?"}
    Choice -->|"Yes"| Cloudinary["CloudinaryStorageAdapter<br/>Stream upload"]
    Choice -->|"No"| LocalDisk["LocalStorageAdapter<br/>Write uploads/ directory"]
    Cloudinary --> ReturnURL["Return secure url"]
    LocalDisk --> ReturnURL
```

#### 3.7.2 Folder & File-by-File Breakdown
*   `src/index.ts`: Boots an Express server on Port `50057`, configures `multer` for memory buffer storage, and registers the file upload endpoints.
*   `src/config.ts`: Handles environment variables for Cloudinary credentials and local storage paths.
*   `src/adapters/index.ts`: Defines the `StorageAdapter` interface, concrete implementations (`LocalStorageAdapter`, `CloudinaryStorageAdapter`), and the `StorageFactory` factory class.

#### 3.7.3 Complete Function-by-Function Reference

##### `router.post('/upload')`
*   **Trigger**: Triggered via `POST /api/media/upload`.
*   **Inputs**: Multipart `file` buffer.
*   **Implementation Flow**:
    1. Processes the upload request using `multer` to store the file in memory.
    2. Calls `StorageFactory.getAdapter()` to retrieve the configured storage adapter.
    3. Calls the adapter's `.upload()` method with the file buffer, original name, and mime-type.
*   **Outputs**: The uploaded file's URL and metadata.

##### `StorageFactory.getAdapter()`
*   **Trigger**: Called when processing an upload.
*   **Implementation Flow**: Checks for Cloudinary credentials (`CLOUDINARY_CLOUD_NAME`, `API_KEY`, `API_SECRET`) in the environment variables. If present, returns a new instance of `CloudinaryStorageAdapter`. Otherwise, falls back to `LocalStorageAdapter`.
*   **Outputs**: An active `StorageAdapter` instance.

##### `CloudinaryStorageAdapter.upload(fileBuffer, fileName, mimeType)`
*   **Trigger**: Called when uploading files to Cloudinary.
*   **Inputs**: `fileBuffer` (Buffer), `fileName` (string), `mimeType` (string).
*   **Implementation Flow**:
    1. Initializes a Cloudinary streaming upload using `cloudinary.uploader.upload_stream`.
    2. Passes configuration options, including the folder (`chatly_media`) and filename.
    3. Writes the file buffer to the upload stream and returns the secure URL.
*   **Outputs**: The uploaded file's Cloudinary URL.

##### `LocalStorageAdapter.upload(fileBuffer, fileName, mimeType)`
*   **Trigger**: Called when uploading files to local disk storage.
*   **Inputs**: `fileBuffer` (Buffer), `fileName` (string), `mimeType` (string).
*   **Implementation Flow**:
    1. Verifies the upload directory (`/uploads`) exists, creating it if necessary.
    2. Generates a unique filename using a timestamp suffix to prevent overwrites.
    3. Writes the file buffer to the upload directory.
    4. Formulates a local URL: `http://localhost:5000/uploads/{unique_file_name}`.
*   **Outputs**: The local file URL.

---

### 3.8 API Gateway (`services/api-gateway`)

The **API Gateway** is the single entry point for all clients. It translates REST requests to gRPC calls, handles WebSockets, and consumes Kafka events to stream real-time updates to clients.

#### 3.8.1 Internal HLD Topology

##### ASCII Service Diagram
```text
   [Browser Client]          [gRPC Core Services]       [Kafka Broker]
          │                           ▲                       │
    (REST / WebSocket)                │ (gRPC calls)          │ (Message events)
          ▼                           │                       ▼
+──────────────────────────────────┴──────────────────────────────────+
|                             API Gateway                             |
|  +───────────────────────────────────────────────────────────────+  |
|  |             Express Engine / routes (Port 5000)               |  |
|  +───────────────────────────────┬───────────────────────────────+  |
|  |            WebSocket Server / websockets/index.ts             |  |
|  +───────────────────────────────┼───────────────────────────────+  |
|  |           Kafka Consumer / kafka-consumer.ts                 |  |
|  +───────────────────────────────┼───────────────────────────────+  |
+──────────────────────────────────┼──────────────────────────────────+
                                   │
                                   ▼
                          [Active WS Sockets]
```

##### Mermaid Service Diagram
```mermaid
graph TB
    Clients["Browser Clients"] --> REST["REST Routes<br/>Port 5000"]
    Clients <--> WebSockets["websockets/index.ts<br/>WS connections map"]
    REST --> Middleware["middleware/auth.ts<br/>JWT validations"]
    Middleware --> gRPC["grpc-clients.ts<br/>Promisified gRPC callers"]
    gRPC --> Microservices["Core gRPC Services"]
    
    KafkaConsumer["kafka-consumer.ts<br/>Kafka/Redis Subscriber"] --> WSDispatcher["websockets/index.ts<br/>sendToUser()"]
    WSDispatcher --> Clients
```

#### 3.8.2 Folder & File-by-File Breakdown
*   `src/index.ts`: Boots the Express server on Port `5000`, configures CORS and JSON parsing, registers public REST routes, and initializes the WebSocket server.
*   `src/config.ts`: Handles environment variables for services, ports, and Kafka brokers.
*   `src/grpc-clients.ts`: Configures and exports gRPC client pools connecting to core microservices.
*   `src/utils.ts`: Formulates gRPC helpers and Express error handlers.
*   `src/middleware/auth.ts`: Middleware to validate JWT access tokens on HTTP requests.
*   `src/routes/auth.ts`: Forwarding routes for registration, login, and token refreshing.
*   `src/routes/user.ts`: Forwarding routes for profile and contact management.
*   `src/routes/message.ts`: Forwarding routes for message and conversation management.
*   `src/routes/group.ts`: Forwarding routes for group management.
*   `src/websockets/index.ts`: Manages active WebSocket connections, heartbeats, and typing indicators.
*   `src/kafka-consumer.ts`: Consumes Kafka events and pushes real-time WebSocket updates to connected clients.

#### 3.8.3 Complete Function-by-Function Reference

##### `initWebSocketServer(server)`
*   **Trigger**: Boots during API Gateway startup.
*   **Implementation Flow**:
    1. Intercepts HTTP upgrade requests.
    2. Retrieves the JWT token from the upgrade request query parameters (`?token={token}`).
    3. Verifies the token against the JWT secret. Refuses the connection with a `410 Unauthorized` response if invalid.
    4. Generates a client ID for the socket connection.
    5. Adds the socket connection to the active connections map: `activeConnections.set(userId, [...])`.
    6. Calls the Presence Service `setOnline` method via gRPC to mark the user online.
    7. Registers connection event listeners (`message`, `close`, `error`).
    8. Establishes a 30-second keepalive interval to send ping-pong heartbeats to the client.

##### `ws.on('message')` Handlers
*   **Trigger**: Triggered when the gateway receives a WebSocket message from a client.
*   **Supported Events**:
    *   `SEND_MESSAGE`: Extends the payload and calls the Message Service `sendMessage` method via gRPC. Once acknowledged, echoes a confirmation event (`MESSAGE_SENT_CONFIRMED`) back to the sender's device.
    *   `HEARTBEAT`: Refreshes the client's presence state by calling the Presence Service `setOnline` method via gRPC.
    *   `TYPING_STARTED` & `TYPING_STOPPED`: Broadcasts a typing indicator event to the recipient's active WebSocket connection.

##### `ws.on('close')` Handler
*   **Trigger**: Triggered when a WebSocket connection closes.
*   **Implementation Flow**:
    1. Removes the socket connection from the active connections map.
    2. Calls the Presence Service `setOffline` method via gRPC to mark the user offline.
    3. Clears the connection's keepalive heartbeat interval.

##### `initEventConsumer()`
*   **Trigger**: Boots during API Gateway startup.
*   **Implementation Flow**:
    1. **Kafka Check**: Attempts to connect a Kafka consumer using `kafkajs`.
    2. If successful, subscribes to the message and presence event topics, and registers `handleGlobalEvent` to process consumed messages.
    3. **Redis Pub/Sub Fallback**: If Kafka is unavailable, connects a Redis subscriber client to listen for events on the `chatly:events` channel.
    4. Sets up `handleGlobalEvent` to process consumed Redis events.

##### `handleGlobalEvent(event)`
*   **Trigger**: Triggered when the Kafka consumer or Redis subscriber receives an event.
*   **Event Handling Logic**:
    *   `MESSAGE_SENT`: Routes the message to the recipient's active WebSocket connection using `sendToUser`.
    *   `MESSAGE_DELIVERED` & `MESSAGE_READ`: Sends message status updates to the sender's active WebSocket connection.
    *   `MESSAGE_EDITED`: Sends the updated message details to the recipient.
    *   `MESSAGE_DELETED`: Sends message deletion events to the recipient.
    *   `PRESENCE_CHANGED`: Calls `broadcastGlobalPresence` to broadcast the user's online state to all active WebSocket connections so clients can update their UI instantly.

##### `sendToUser(userId, payload)`
*   **Trigger**: Called when sending a real-time event to a user.
*   **Inputs**: `userId` (string), `payload` (JSON).
*   **Implementation Flow**: Retrieves the active WebSocket connections for the user from the `activeConnections` map and writes the JSON payload to each active socket.

---

### 3.9 Consolidated Monolith (`services/monolith`)

The **Consolidated Monolith** boots all microservices concurrently in a single Node.js runtime process, allowing the entire application to run within free-tier cloud limits.

#### 3.9.1 Internal HLD Topology

##### ASCII Service Diagram
```text
        +──────────────────────────────────────────────────+
        |                monolith/src/index                |
        +────────────────────────┬─────────────────────────+
                                 │
                                 ▼
        +──────────────────────────────────────────────────+
        |             Bootstrapper: startAll()             |
        +───────────┬──────────────────────────┬───────────+
                    │                          │
                    ▼                          ▼
        +───────────────────────+  +───────────────────────+
        | Load unified root .env|  |  process.listeners=30 |
        +───────────────────────+  +───────────────────────+
                    │
                    ▼
          [Sequentially Import Service dist/index.js Files]
          - Auth Service       - User Service       - Message Service
          - Presence Service   - Chat Service       - Notification Service
          - Media Service      - API Gateway (Port 5000)
```

##### Mermaid Service Diagram
```mermaid
graph TB
    Launch["monolith/src/index.ts"] --> Config["Load global .env"]
    Config --> S1["Import auth-service"]
    Config --> S2["Import user-service"]
    Config --> S3["Import message-service"]
    Config --> S4["Import presence-service"]
    Config --> S5["Import chat-service"]
    Config --> S6["Import notification-service"]
    Config --> S7["Import media-service"]
    Config --> S8["Import api-gateway (Port 5000 exposed)"]
```

#### 3.9.2 Complete Function-by-Function Reference

##### `startAll()`
*   **Trigger**: Executed when starting the monolith using `npm start`.
*   **Implementation Flow**:
    1. Sets the global max event listeners limit to 30 to prevent memory leak warnings when services register shutdown hooks: `process.setMaxListeners(30)`.
    2. Loads environment variables from the root `.env` file.
    3. Sequentially imports the compiled distribution files for all microservices:
       ```javascript
       await import('../../auth-service/dist/index.js');
       await import('../../user-service/dist/index.js');
       await import('../../message-service/dist/index.js');
       await import('../../presence-service/dist/index.js');
       await import('../../chat-service/dist/index.js');
       await import('../../notification-service/dist/index.js');
       await import('../../media-service/dist/index.js');
       await import('../../api-gateway/dist/index.js');
       ```

---

## 4. 📡 Shared Packages & Core Distributed Utilities

The codebase includes shared packages to enforce design patterns and logical structures across workspaces.

### 4.1 Shared Utilities (`packages/shared`)

*   `src/index.ts`: Exports shared types, errors, and utilities.
*   `src/errors.ts`: Defines custom application errors (`BadRequestError`, `NotFoundError`, `UnauthorizedError`, `ConflictError`, `InternalError`) and maps gRPC status codes to HTTP status codes.
*   `src/types.ts`: Defines shared types, including `MessageStatus` (`SENT`, `DELIVERED`, `READ`) and `MessageType` (`TEXT`, `IMAGE`, `VIDEO`, `DOCUMENT`).
*   `src/utils.ts`: Provides utility functions, including a correlation ID generator for tracing requests and an exponential backoff retry wrapper.
*   `src/crdt.ts`: Provides **Vector Clock** and **LWW-Register** implementations for conflict-free concurrent editing.

### 4.2 Protobuf Schema Package (`packages/proto`)

*   `protos/`: Contains protobuf schemas defining service interfaces and message types.
*   `src/index.ts`: Compiles Protobuf schemas and exports loaders using `@grpc/proto-loader`.

---

## 5. 🌐 Next.js Frontend Client Deep Dive

The Next.js client is a real-time single-page application built in `apps/web/app/page.tsx`.

### 5.1 Client Architecture & React Lifecycle Topology

##### ASCII Client Diagram
```text
        +──────────────────────────────────────────────────+
        |                 Home React Client                |
        +────────────────────────┬─────────────────────────+
                                 │
                                 ▼
        +──────────────────────────────────────────────────+
        |             Check Auth (localStorage)            |
        +───────────┬──────────────────────────┬───────────+
                    │ (If Authorized)          │ (If Missing)
                    ▼                          ▼
        +───────────────────────+  +───────────────────────+
        |   initWebSocket()     |  |   Show Login/Reg UI   |
        +───────────┬───────────+  +───────────────────────+
                    │
                    ▼
      [WebSocket Listeners Engine]
      - NEW_MESSAGE             => Add to list / Mark read
      - MESSAGE_STATUS_UPDATED  => Change checkmarks
      - USER_PRESENCE_UPDATED   => Update online/offline dot
      - TYPING_STARTED/STOPPED  => Toggle typing text
```

##### Mermaid Client Diagram
```mermaid
graph TB
    Mount["page.tsx mount"] --> CheckAuth["Check localStorage tokens"]
    CheckAuth -->|"Tokens Found"| RunInit["Initialize Session"]
    CheckAuth -->|"No Tokens"| ShowAuth["Show Login/Register UI"]
    
    RunInit --> API1["Fetch conversations"]
    RunInit --> API2["Fetch contacts list"]
    RunInit --> WS["initWebSocket() Connection"]
    
    WS --> WSListeners["Socket Event Listeners"]
    WSListeners -->|"NEW_MESSAGE"| AppendMsg["Append message & mark read"]
    WSListeners -->|"MESSAGE_STATUS_UPDATED"| UpdateTick["Update message checkmarks"]
    WSListeners -->|"USER_PRESENCE_UPDATED"| ToggleIndicator["Toggle green/grey status indicator"]
    WSListeners -->|"TYPING_STARTED"| ShowTyping["Display 'is typing...'"]
```

### 5.2 Key Client-Side Functions & State Triggers

*   **`initWebSocket(token, currentUserId)`**:
    *   *Trigger*: Called when the application mounts or the user successfully signs in.
    *   *Logic*:
        1. Closes any existing WebSocket connection.
        2. Opens a new WebSocket connection: `new WebSocket('ws://localhost:5000?token={token}')`.
        3. Registers message handlers to process real-time events (`NEW_MESSAGE`, `MESSAGE_STATUS_UPDATED`, `USER_PRESENCE_UPDATED`, `TYPING_STARTED`, `TYPING_STOPPED`).
        4. If the socket connection closes, attempts to reconnect every 3 seconds.
*   **`sendMessage()`**:
    *   *Trigger*: Called when clicking the **Send** button or pressing **Enter**.
    *   *Logic*:
        1. Builds a temporary message object to update the UI instantly (optimistic updates).
        2. Sends a `SEND_MESSAGE` event payload down the WebSocket connection:
           ```json
           {
             "event": "SEND_MESSAGE",
             "data": {
               "receiverId": "receiver_uuid",
               "content": "message_text",
               "type": "TEXT",
               "conversationId": "active_conversation_id"
             }
           }
           ```
        3. Clears the message input field.
*   **`handleInputChange()`**:
    *   *Trigger*: Called when typing in the message input field.
    *   *Logic*:
        1. If the user was not previously typing, sends a `TYPING_STARTED` event down the WebSocket connection.
        2. Sets a 3-second typing timeout.
        3. If the user stops typing, the timeout fires and sends a `TYPING_STOPPED` event down the WebSocket connection.

---

## 6. 💻 Localhost Setup & Automated/Manual Verification

This section guides you through launching and verifying Chatly in your local environment.

### 6.1 Spin Up Backend Backing Infrastructure

Ensure you have **Node.js 20+** and **Docker Desktop** installed.

```bash
# 1. Clone the project and navigate to the directory
cd "Google Chat Project"

# 2. Spin up PostgreSQL, MongoDB, Redis, Kafka, and RabbitMQ via Docker Compose
cd infra/docker
docker-compose up -d
```

This command spins up the following services:
*   **PostgreSQL**: `localhost:5432` (Username: `chatly`, Database: `chatly_db`)
*   **MongoDB**: `localhost:27017` (Initialized replica set `rs0` for Mongoose transactions)
*   **Redis**: `localhost:6379`
*   **Zookeeper & Apache Kafka**: `localhost:9092`
*   **RabbitMQ**: `localhost:5672` (Management Console Dashboard on `http://localhost:15672`)

---

### 6.2 Boot Options: Monolith vs. Microservice Workspace Modalities

#### Option A: Microservice Mode (Separate Terminals)
Useful for viewing logs from each service independently. From the project root, run `npm install` and `npm run build` to compile the TypeScript dependencies. Then open separate terminals to start the services:

```bash
# Terminal 1: Core User Service
cd services/user-service && npm run dev

# Terminal 2: Core Auth Service
cd services/auth-service && npm run dev

# Terminal 3: Core Message Service
cd services/message-service && npm run dev

# Terminal 4: Core Presence Service
cd services/presence-service && npm run dev

# Terminal 5: Core Chat Service
cd services/chat-service && npm run dev

# Terminal 6: Backing Notification Service
cd services/notification-service && npm run dev

# Terminal 7: Backing Media Service
cd services/media-service && npm run dev

# Terminal 8: API Gateway (Start this last)
cd services/api-gateway && npm run dev
```

#### Option B: Consolidated Monolith Mode (Recommended)
This runs the entire backend in a single terminal session:

```bash
# Start all microservices in-process from a single runtime:
cd services/monolith
npm run dev
```

#### Start the Next.js Frontend Client:
```bash
cd apps/web
npm run dev
```
Open `http://localhost:3000` to interact with the UI.

---

### 6.3 Manual E2E Testing Plan

To verify that all services are working, follow this test plan:

| Test Case | Steps to Execute | Expected Verification |
|---|---|---|
| **E2E Registration** | 1. Open two separate browser tabs. <br/> 2. Register User A (`+1111`) and User B (`+2222`). | A profile is successfully created in PostgreSQL, and the user is redirected to the main dashboard. |
| **Contact Search** | 1. In User A's tab, click the search bar. <br/> 2. Search for User B (`+2222`). <br/> 3. Click **Add Contact**. | The user profile is returned, and User B is added to User A's contacts sidebar via the `user-service`. |
| **Real-time Messaging** | 1. Select the chat window between User A and User B. <br/> 2. Send "Hi Bob!". | The message is displayed in Bob's tab instantly via the WebSocket connection without a page reload. |
| **WhatsApp-style Ticks** | 1. Send a message from User A to User B. <br/> 2. Verify the tick marks. | 1. `✓` (Grey Single Tick) appears when User A receives the server acknowledgment. <br/> 2. `✓✓` (Grey Double Tick) appears when Bob's tab acknowledges delivery. |
| **Read Receipts** | 1. Open the conversation in Bob's tab. <br/> 2. Verify ticks in Alice's tab. | The tick marks in Alice's tab turn blue (`✓✓`), indicating the message has been read. |
| **Presence Indicators** | 1. Close Bob's browser tab. <br/> 2. Wait 45 seconds or refresh. | Bob's status indicator changes from Green (Online) to Grey (Offline) with a "Last Seen" timestamp. |

---

### 6.4 Automated Performance Testing via k6

The codebase includes a performance test script in `infra/scripts/load-test.js`.

```bash
# Execute load tests using k6
k6 run infra/scripts/load-test.js
```

The script performs the following validations:
1. Simulates 100 concurrent users accessing REST endpoints (`/api/auth/login`, `/api/messages/conversations`, `/api/users/profile`).
2. Simulates 50 persistent WebSocket connections sending heartbeat events, typing events, and chat messages.

---

## 7. ☁️ Production Deployment on Free-Tier Services

This section details how to deploy Chatly to production for free, using **Render** for the backend monolith and **Vercel** for the Next.js frontend.

```
                           🌐 PRODUCTION DEPLOYMENT
                           
     ┌────────────────────────┐                  ┌────────────────────────┐
     │   Vercel (Frontend)    │                  │    Render (Backend)    │
     ├────────────────────────┤                  ├────────────────────────┤
     │  - Next.js Web App     │                  │  - Consolidated Monolith│
     │  - Port 443 (Edge WSS) │                  │  - In-Process gRPC     │
     └───────────┬────────────┘                  └───────────┬────────────┘
                 │                                           │
                 │              (HTTPS / WSS)                │
                 └───────────────────────────────────────────┘
                                     │
                                     ▼
                      ┌──────────────────────────────┐
                      │    Serverless Cloud DBs      │
                      ├──────────────────────────────┤
                      │  - PostgreSQL: Neon          │
                      │  - MongoDB: Atlas M0         │
                      │  - Redis: Upstash Serverless │
                      │  - Kafka: Upstash Serverless │
                      │  - RabbitMQ: CloudAMQP       │
                      │  - Media: Cloudinary         │
                      └──────────────────────────────┘
```

### 7.1 Provision Free-Tier Cloud Databases & Brokers

First, set up your accounts and provision these free instances:

1.  **PostgreSQL (Neon)**:
    *   Create a project on [Neon.tech](https://neon.tech/).
    *   Copy your PostgreSQL connection string: `postgresql://{user}:{pass}@{host}/chatly?sslmode=require`.
2.  **MongoDB Atlas (Atlas M0)**:
    *   Create an M0 Free Shared cluster on [MongoDB Atlas](https://www.mongodb.com/).
    *   Under Network Access, whitelist `0.0.0.0/0` to allow Render's dynamic IPs to connect.
    *   Copy the connection string: `mongodb+srv://{user}:{pass}@{host}/chatly_db?retryWrites=true&w=majority`.
3.  **Redis Cache (Upstash)**:
    *   Create a Redis database on [Upstash](https://upstash.com/).
    *   Copy the Redis URL: `redis://default:{token}@{host}:{port}`.
4.  **Apache Kafka (Upstash)**:
    *   Create a Serverless Kafka cluster on [Upstash](https://upstash.com/).
    *   Create two topics: `chatly-message-events` and `chatly-presence-events`.
    *   Copy your bootstrap broker address, mechanism, username, and password.
5.  **RabbitMQ (CloudAMQP)**:
    *   Create an instance on the free **Lemur Plan** on [CloudAMQP](https://www.cloudamqp.com/).
    *   Copy the AMQP URL: `amqps://{user}:{pass}@{host}/{vhost}`.
6.  **Media Cloud Storage (Cloudinary)**:
    *   Create a free account on [Cloudinary](https://cloudinary.com/).
    *   Copy your **Cloud Name**, **API Key**, and **API Secret**.

---

### 7.2 Deploy the Monolith Backend to Render

Deploying the microservices independently on Render's free tier would result in cold starts and exceed instance limits. To solve this, we deploy the **Chatly Monolith** as a single service.

1.  Log in to [Render](https://render.com/) and create a new **Web Service**.
2.  Connect your GitHub repository.
3.  Configure these settings:
    *   **Root Directory**: Leave blank.
    *   **Build Command**: `npm install && npm run build`
    *   **Start Command**: `npm start --workspace=@chatly/monolith`
    *   **Plan**: **Free** ($0/month, 512 MB RAM).
4. Add these **Environment Variables** in Render's dashboard:

```env
NODE_ENV=production
PORT=10000

# Relational Data
DATABASE_URL=postgresql://neondb_owner:pass@ep-cool.aws.neon.tech/chatly?sslmode=require

# Document Message Store
MONGO_URI=mongodb+srv://chatly:pass@cluster.mongodb.net/chatly_db?retryWrites=true&w=majority

# Ephemeral States Cache
REDIS_URL=redis://default:token@cool-monkey.upstash.io:6379

# Notification Tasks Queue
RABBITMQ_URL=amqps://user:pass@rabbitmq.cloudamqp.com/vhost

# Serverless Kafka Streams
KAFKA_BROKERS=cool-monkey-kafka.upstash.io:9092
KAFKA_SASL_USERNAME=upstash_username
KAFKA_SASL_PASSWORD=upstash_password
KAFKA_SASL_MECHANISM=SCRAM-SHA-256
KAFKA_SECURITY_PROTOCOL=SASL_SSL

# JWT Keys
JWT_ACCESS_SECRET=production_access_key_xyz_777_888_999
JWT_REFRESH_SECRET=production_refresh_key_abc_123_456_789

# Storage Settings
STORAGE_PROVIDER=CLOUDINARY
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

Once deployed, Render provides a public URL for your backend (e.g. `https://chatly-backend.onrender.com`).

---

### 7.3 Deploy the Frontend Client to Vercel

1.  Log in to [Vercel](https://vercel.com/) and import your project repository.
2.  Set the **Root Directory** to `apps/web`.
3.  Vercel automatically detects Next.js. Keep the default Build and Output settings.
4. Add these **Environment Variables**:
    *   `NEXT_PUBLIC_API_URL`: `https://chatly-backend.onrender.com`
    *   `NEXT_PUBLIC_WS_URL`: `wss://chatly-backend.onrender.com`
5. Click **Deploy**. Vercel will build the frontend and provide a live URL (e.g. `https://chatly.vercel.app`).

### 7.4 Production Security & CORS

*   **Cookie Security**: The API Gateway automatically flags session cookies as `HttpOnly`, `Secure`, and sets `SameSite: None` in production, allowing Vercel to transmit them to Render securely.
*   **Secure WebSockets (WSS)**: All real-time WebSocket communication is encrypted over SSL (`wss://`), protecting user communications from interception.
