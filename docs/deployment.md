# Chatly — Free-Tier Production Deployment Guide

This guide details how to deploy the entire **Chatly** distributed platform on free-tier hosting platforms (**Render** + **Vercel**) using serverless databases and brokers.

---

## 1. Free-Tier Cloud Infrastructure Provisioning

To deploy Chatly to production without incurring any costs, provision the following free-tier services:

### 🐘 PostgreSQL — Neon DB
*   **Provider**: [Neon](https://neon.tech/)
*   **Tier**: Free Tier (0.5 GiB storage, serverless autoscaling, auto-suspend when idle)
*   **Steps**:
    1. Sign up on Neon.tech.
    2. Create a project named `chatly`.
    3. Copy the connection string (`postgresql://...`).
    4. Save this as your `DATABASE_URL`.

### 🍃 MongoDB — MongoDB Atlas
*   **Provider**: [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database)
*   **Tier**: M0 Sandbox (512 MB storage, shared RAM, replica-set support enabled)
*   **Steps**:
    1. Sign up on MongoDB Atlas.
    2. Create a free shared cluster (M0) in your preferred region.
    3. Add a database user (e.g., username `chatly`, password `secure_pass`).
    4. Whitelist `0.0.0.0/9` in Network Access (required for Render to connect).
    5. Copy the connection URI (`mongodb+srv://...`).
    6. Save this as your `MONGO_URI`.

### ⚡ Redis — Upstash Redis
*   **Provider**: [Upstash](https://upstash.com/)
*   **Tier**: Serverless Redis Free (10,000 commands/day, SSL-enabled)
*   **Steps**:
    1. Sign up on Upstash.
    2. Create a Redis Database named `chatly-presence`.
    3. Copy the URL/URI (`redis://...`) and tokens.
    4. Save this as your `REDIS_URL`.

### 🦫 Apache Kafka — Upstash Kafka
*   **Provider**: [Upstash](https://upstash.com/)
*   **Tier**: Serverless Kafka Free (10,000 messages/day)
*   **Steps**:
    1. In the same Upstash console, go to **Kafka**.
    2. Create a Cluster named `chatly-events`.
    3. Create two topics: `chatly-message-events` and `chatly-presence-events` (with 1 partition each for free tier).
    4. Go to **Credentials**, copy the SASL/SSL credentials and brokers list.
    5. Save these broker addresses as `KAFKA_BROKERS`.

### 🐇 RabbitMQ — CloudAMQP
*   **Provider**: [CloudAMQP](https://www.cloudamqp.com/)
*   **Tier**: Lemur plan (1,000,000 free queue messages/month, 10 max concurrent connections)
*   **Steps**:
    1. Sign up on CloudAMQP.
    2. Create a new instance named `chatly-notifications` on the Lemur plan.
    3. Copy the AMQP connection URL (`amqp://...`).
    4. Save this as your `RABBITMQ_URL`.

### ☁️ Media Cloud Storage — Cloudinary
*   **Provider**: [Cloudinary](https://cloudinary.com/)
*   **Tier**: Free plan (25 credits/month, up to 25,000 transformations or 25GB storage)
*   **Steps**:
    1. Sign up on Cloudinary.
    2. Go to your Dashboard and copy your **Cloud Name**, **API Key**, and **API Secret**.
    3. Set `STORAGE_PROVIDER=CLOUDINARY` in your env.

---

## 2. Deploying Backend Monolith on Render

Render limits free-tier deployments to a single publicly exposed port. The **Chatly Monolith** boots all microservices concurrently in-process, exposing the Express REST + WebSocket API Gateway on the main port, while running gRPC services on localhost internally.

### Configuration Steps
1.  **Sign up** on [Render](https://render.com/).
2.  **Create a New Web Service**:
    *   Connect your GitHub repository.
    *   **Root Directory**: Leave blank (monorepo root).
    *   **Build Command**: `npm install && npm run build`
    *   **Start Command**: `npm start --workspace=@chatly/monolith`
    *   **Plan**: **Free** ($0/month, 512 MB RAM, 0.1 CPU).
3.  **Environment Variables**:
    Mount the following environment variables in Render's dashboard:
    
    ```env
    # Server configuration
    NODE_ENV=production
    PORT=10000
    
    # Database connections
    DATABASE_URL=postgresql://neondb_owner:...@ep-cool-snowflake.aws.neon.tech/chatly?sslmode=require
    MONGO_URI=mongodb+srv://chatly:secure_pass@chatly-cluster.mongodb.net/chatly_db?retryWrites=true&w=majority
    REDIS_URL=redis://default:token@cool-monkey-32521.upstash.io:6379
    RABBITMQ_URL=amqps://user:pass@rabbitmq.rmq.cloudamqp.com/user
    
    # Kafka event configurations
    KAFKA_BROKERS=cool-monkey-kafka.upstash.io:9092
    KAFKA_SASL_USERNAME=upstash_username
    KAFKA_SASL_PASSWORD=upstash_password
    KAFKA_SASL_MECHANISM=SCRAM-SHA-256
    KAFKA_SECURITY_PROTOCOL=SASL_SSL
    
    # Secrets
    JWT_ACCESS_SECRET=your_production_secure_access_secret_999
    JWT_REFRESH_SECRET=your_production_secure_refresh_secret_888
    
    # Media Storage
    STORAGE_PROVIDER=CLOUDINARY
    CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
    CLOUDINARY_API_KEY=your_api_key
    CLOUDINARY_API_SECRET=your_api_secret
    ```

---

## 3. Deploying Frontend Web Client on Vercel

Vercel is the ideal host for the Next.js web application, offering serverless page pre-rendering and edge delivery.

### Configuration Steps
1.  **Sign up** on [Vercel](https://vercel.com/).
2.  **Import your GitHub repository**:
    *   Vercel will detect the monorepo workspace.
    *   Select **Root Directory**: `apps/web`.
    *   **Framework Preset**: **Next.js**.
    *   **Build Command**: `npm run build` (orchestrated by the root workspace or local configuration).
    *   **Output Directory**: `.next`.
3.  **Environment Variables**:
    Mount the following environment variable in Vercel's console:
    
    ```env
    NEXT_PUBLIC_API_URL=https://chatly-backend.onrender.com
    NEXT_PUBLIC_WS_URL=wss://chatly-backend.onrender.com
    ```
4.  Click **Deploy**. Once completed, Vercel will provide a live public URL (e.g., `https://chatly-web.vercel.app`).

---

## 4. Production Security & CORS

*   **Cookie Transport**: Refresh tokens are stored in `HttpOnly`, secure cookies. The API Gateway automatically flags them with `sameSite: 'none'` and `secure: true` in production, allowing Vercel to transmit them to Render securely.
*   **WebSocket Upgrade**: Sockets are upgraded over SSL (`wss://`), securing chat messages, typing events, and active heartbeats.
