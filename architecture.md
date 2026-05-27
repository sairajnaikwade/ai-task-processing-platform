# Architecture Design Document: AI Task Processing Platform

This document describes the system architecture, scaling mechanics, security profile, and deployment strategies for the AI Task Processing Platform.

---

## 1. System Topology Overview

The platform uses a decoupled, event-driven architecture to process tasks asynchronously. The API Gateway (Express) acts as the ingest point, while Python Worker replicas process heavy payloads pulled from a Redis-backed queue.

```mermaid
graph TD
    %% Clients
    User([User Browser]) -->|HTTPS| Ingress[Kubernetes Ingress]

    %% Ingress routing
    Ingress -->|/| Frontend[Frontend Nginx Service]
    Ingress -->|/api| Backend[Backend API Service]

    %% Internal communication
    Backend -->|Push Job| Queue[(Redis Queue)]
    Backend -->|Read/Write User & Task| DB[(MongoDB Database)]

    %% Python Workers
    Queue -->|Pop Job - BRPOP| Worker1[Python Worker Pod 1]
    Queue -->|Pop Job - BRPOP| Worker2[Python Worker Pod 2]
    Queue -->|Pop Job - BRPOP| Worker3[Python Worker Pod 3]

    %% Worker Updates
    Worker1 -->|Write Logs & Result| DB
    Worker2 -->|Write Logs & Result| DB
    Worker3 -->|Write Logs & Result| DB

    %% Subsystems Styling
    style Ingress fill:#1e293b,stroke:#3b82f6,stroke-width:2px,color:#fff
    style Queue fill:#7f1d1d,stroke:#ef4444,stroke-width:2px,color:#fff
    style DB fill:#064e3b,stroke:#10b981,stroke-width:2px,color:#fff
    style Backend fill:#312e81,stroke:#6366f1,stroke-width:2px,color:#fff
    style Frontend fill:#172554,stroke:#06b6d4,stroke-width:2px,color:#fff
    style Worker1 fill:#3b0764,stroke:#a855f7,stroke-width:2px,color:#fff
    style Worker2 fill:#3b0764,stroke:#a855f7,stroke-width:2px,color:#fff
    style Worker3 fill:#3b0764,stroke:#a855f7,stroke-width:2px,color:#fff
```

### Components Summary

1. **Frontend Client**: React single-page app compiled into static assets and served via an unprivileged, non-root Nginx container on port `8080`.
2. **Backend API Gateway**: Node.js + Express server managing authentication, rate limiting, and task submission. It stores task metadata in MongoDB and enqueues job payloads into Redis.
3. **Queueing System**: Redis database managing task states inside an memory-based list.
4. **Worker Service**: Multi-replica Python background daemons popping tasks from Redis, executing operations, and recording telemetry traces directly back to MongoDB.
5. **Database**: MongoDB instance storing structured collections for user authentication and task tracking.

---

## 2. Worker Scaling Strategy

To maintain low latency under varying workloads, the worker service is designed to scale horizontally.

### Core Scaling Architecture

* **Stateless Processing**: The worker pods do not maintain local state. Each task payload contains all required information (`taskId`, `inputText`, and `operation`). This allows any worker pod instance to process any task.
* **Competing Consumer Pattern**: Multiple worker pods share the same Redis queue (`task_queue`). They pop tasks using the atomic blocking pop command `BRPOP`.
  * **No Double Processing**: Redis guarantees that a single enqueued job is popped by exactly one worker.
  * **Load Balancing**: The active worker with available capacity takes the next job immediately.
* **Kubernetes Horizontal Pod Autoscaler (HPA)**:
  * **Metric-Driven Autoscaling**: We scale worker pods dynamically using an HPA resource. While standard scaling relies on CPU/Memory utilization, the most effective metric for queue processing is **queue depth (lag)**.
  * **KEDA (Kubernetes Event-driven Autoscaling)**: In production, we deploy KEDA inside the cluster to monitor the Redis queue length. If `task_queue` depth exceeds 50 messages, KEDA scales worker replicas from 3 up to 10 instances. When the queue is drained, it scales back down to release cluster resources.

---

## 3. High Volume Performance Optimization (100k+ Tasks/Day)

Processing 100k tasks per day translates to:
* **Average Throughput**: $\approx 1.15 \text{ tasks/second}$
* **Peak Throughput**: $\approx 10 \text{ to } 30 \text{ tasks/second}$ during high-load periods.

### System Optimizations

#### A. Ingestion and Queue Performance
* **Non-Blocking Express Gateway**: Node.js's asynchronous event-loop easily handles 10,000+ concurrent requests. The task submission route only performs two fast $O(1)$ operations: writing a `pending` record to MongoDB and doing an `LPUSH` on Redis.
* **Sub-millisecond Queue Pop**: Redis operates in-memory. Popping a task (`BRPOP`) is an $O(1)$ operation completed in less than 0.5ms, ensuring no bottlenecks.

#### B. Database Write Tuning
* **Connection Pooling**: Mongoose (Backend) and PyMongo (Workers) use pre-warmed connection pools (defaulting to 10 connections per container) to minimize TCP handshake overhead.
* **Write Concerns**: Workers write logs using `w: 1` (acknowledge write on primary node) which balances speed and data safety.

#### C. Smart Front-End Polling
* **Reduced Server Load**: The React UI uses an adaptive polling engine. It only queries the backend if there are tasks marked as `pending` or `running` in the client view. Once all tasks are complete (`success` or `failed`), polling stops completely.

---

## 4. Database Indexing Strategy

Unindexed databases slow down exponentially as collections grow. For high volume task processing, we implement specific indexes in MongoDB.

### Index Specifications

#### 1. User Authentication
* **Index**: `{ email: 1 }` (Unique)
* **Rationale**: Speeds up login lookups to $O(1)$ and enforces email uniqueness at the database level.

#### 2. User Dashboard & Task List
* **Index**: `{ userId: 1, createdAt: -1 }` (Compound Index)
* **Rationale**: The main user dashboard queries tasks by user ID and orders them by date (`createdAt` descending). A compound index allows MongoDB to fulfill this query and sort operation in a single step, bypassing expensive in-memory sort stages.

#### 3. Task Status Tracking
* **Index**: `{ status: 1 }`
* **Rationale**: Used by internal system monitors, cleaning crons, and the polling engine to track tasks.

---

## 5. Resilient Redis Failure Handling

A critical aspect of production readiness is ensuring that a failure in the queueing system (Redis) does not crash the application or lose data.

### Fail-Safe Protocols

```text
[User clicks Run] 
       │
       ▼
[Save Task as 'pending' in MongoDB]
       │
       ▼
[Attempt LPUSH to Redis] ────► (Redis Down / Connection Timed Out)
       │                                     │
       ├─► (Success)                         ▼
       │                       [Update Task Status to 'failed' in MongoDB]
       ▼                       [Append Log: "Error: Redis queue unavailable"]
[Queue Task Successfully]      [Notify User of Temporary Network Disruption]
```

1. **Transaction-First Persistence**: We write the task to MongoDB in the `pending` state **before** pushing to Redis. If the Redis push fails:
   * The API catches the exception.
   * It updates the task state in MongoDB to `failed`.
   * It appends an error message to the task's `logs` array: `[Timestamp] Error: Failed to push task to execution queue (Redis unavailable)`.
   * This prevents tasks from getting permanently stuck in a `pending` state when they will never be processed.
2. **Exponential Backoff**: Both the Node.js API and the Python workers implement automatic reconnection logic with exponential backoff (starting at 100ms and capping at 3000ms) to recover gracefully once Redis comes back online.
3. **Dead-Letter Recovery Daemon**: A lightweight nightly cron job scans MongoDB for tasks created more than 1 hour ago that are still marked as `pending` (indicating they were lost during a Redis reboot). It re-queues them or marks them failed.

---

## 6. Multi-Environment Deployment (Staging vs. Production)

We use a GitOps methodology supported by **Argo CD** to deploy to separate environments inside a Kubernetes cluster.

### Environmental Segmentation

| Feature | Staging Environment | Production Environment |
| :--- | :--- | :--- |
| **Kubernetes Namespace** | `ai-task-platform-staging` | `ai-task-platform-production` |
| **Argo CD Branch** | `staging` | `main` |
| **Sync Policy** | Auto-Sync (Enabled) | Auto-Sync with Manual Pruning Approval |
| **MongoDB Configuration** | Ephemeral or Single-replica Pod | Multi-node replica set with Persistent Volumes |
| **Worker Scaling** | Fixed (3 Replicas) | HPA Autoscaling (3 to 10 Replicas) |
| **Ingress Host** | `staging.ai-tasks.io` | `ai-tasks.io` |

### Argo CD GitOps Sync Workflow

1. Manifests are stored in the `infra/` folder.
2. We create two Argo CD Application resources (`staging-app` and `prod-app`) pointing to the git repository.
3. When developers push code to the `staging` branch, the CI/CD pipeline builds a staging image, updates the staging manifest, and Argo CD automatically syncs the changes to the `ai-task-platform-staging` namespace.
4. For production releases, developers merge the staging branch into `main`. The CI/CD pipeline builds the production container, updates the production manifest, and Argo CD deploys the changes to the `ai-task-platform-production` namespace.
