# 🔮 AI Task Processing Platform (MERN + Python + K8s + GitOps)

[![Stack](https://img.shields.io/badge/MERN-Full%20Stack-indigo?style=for-the-badge)](https://react.dev/)
[![Queue](https://img.shields.io/badge/Redis-Queueing-crimson?style=for-the-badge)](https://redis.io/)
[![Worker](https://img.shields.io/badge/Python-Background%20Worker-blue?style=for-the-badge)](https://python.org/)
[![Containers](https://img.shields.io/badge/Docker-Multi--Stage%20Builds-cyan?style=for-the-badge)](https://docker.com/)
[![Orchestration](https://img.shields.io/badge/Kubernetes-k3s%20%2F%20Minikube-blueviolet?style=for-the-badge)](https://kubernetes.io/)
[![GitOps](https://img.shields.io/badge/Argo%20CD-GitOps-orange?style=for-the-badge)](https://argoproj.github.io/argo-cd/)

A production-ready, highly secure, and horizontally scalable **AI Task Processing Platform** designed to ingest text payloads, queue them in memory, process them asynchronously using multi-replica Python background workers, and monitor telemetry logs in real-time. 

This platform represents a complete, cloud-native GitOps deployment cycle.

---

## 🔮 System Capabilities

* **User Authentication**: Secure developer onboarding using **JSON Web Tokens (JWT)** with salt-hashed password storage utilizing **bcrypt** (10 rounds).
* **Asynchronous Execution**: Express API pushes compute-heavy workloads to an in-memory **Redis list** (`task_queue`), decoupling ingestion from heavy processing.
* **Text Operations Engine**: Python workers execute string manipulations:
  - `uppercase`: Converts payload sequence to uppercase.
  - `lowercase`: Converts payload sequence to lowercase.
  - `reverse`: Reverses characters from end-to-start.
  - `word_count`: Computes total words by parsing split sequences.
* **Live Telemetry Terminal**: A glassmorphic console-style CLI overlay in the React UI displaying real-time worker operations, exact execution timestamps, and replica IDs.
* **Auto-Recovery & Non-Blocking Design**: If Redis goes offline, the backend leverages an instant connectivity check (`isReady`) to reject new queue entries, mark status as `failed` inside MongoDB immediately, and return instant user feedback without blocking or buffering commands.
* **Horizontally Scalable Workers**: Multi-replica daemon structure processing jobs atomically using blocking pop (`BRPOP`) commands, guaranteeing single-consumption of tasks.

---

## 📐 System Topology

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

---

## ⚡ Local Development Setup

### ⚙️ Prerequisites
Ensure you have **Node.js (v18+)** and **Python (3.10+)** installed on your system.

### Option A: Single-Command Native Startup (Recommended)
You can launch both the **Express Backend** and the **Vite React Frontend** side-by-side inside a single terminal using the root orchestrator script:

1. **Install dependencies for the entire workspace**:
   ```bash
   npm run install:all
   ```
2. **Launch all services in development mode**:
   ```bash
   npm run dev
   ```
   * *React Frontend is served on: [http://localhost:3000](http://localhost:3000)*
   * *Backend API Gateway runs on: [http://localhost:5000](http://localhost:5000)*
   * *MongoDB must be running locally on `localhost:27017`.*

---

### Option B: Unified Containerization (Docker Compose)
To spin up all services—including database servers and backend workers—inside containerized runtimes:

1. **Configure local configurations**:
   ```bash
   cp .env.example .env
   ```
2. **Compile and run the docker network**:
   ```bash
   docker-compose up --build
   ```
   This orchestrates:
   - **MongoDB** (`localhost:27017`)
   - **Redis** (`localhost:6379`)
   - **Backend API Gateway** (`localhost:5000`)
   - **Python Worker** (Daemon processing jobs)
   - **Nginx Frontend** (`localhost:3000` mapped to internal `8080`)

---

## ☸️ Production Kubernetes Deployment

These manifests are structured for standard clusters like **k3s**, **Minikube**, or managed cloud offerings (EKS, GKE).

### Manual Manifest Application

Deploy the entire stack in the correct dependency sequence:

```bash
# 1. Initialize namespace
kubectl apply -f infra/namespace.yaml

# 2. Bind environment configurations and credentials
kubectl apply -f infra/configmap.yaml
kubectl apply -f infra/secrets.yaml

# 3. Spin up Database Clusters
kubectl apply -f infra/mongodb-deployment.yaml -f infra/mongodb-service.yaml
kubectl apply -f infra/redis-deployment.yaml -f infra/redis-service.yaml

# 4. Deploy Core Workloads & Controllers
kubectl apply -f infra/backend-deployment.yaml -f infra/backend-service.yaml
kubectl apply -f infra/worker-deployment.yaml
kubectl apply -f infra/frontend-deployment.yaml -f infra/frontend-service.yaml

# 5. Attach Nginx Ingress routing
kubectl apply -f infra/ingress.yaml
```

---

## 🐙 GitOps Deployment with Argo CD

To set up continuous GitOps reconciliation using Argo CD:

1. **Install Argo CD on your cluster**:
   ```bash
   kubectl create namespace argocd
   kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
   ```
2. **Expose the Argo CD dashboard**:
   ```bash
   kubectl port-forward svc/argocd-server -n argocd 8080:443
   ```
   *Retrieved admin credential via:*
   ```bash
   kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath="{.data.password}" | base64 -d
   ```
3. **Declare the Argo CD sync application**:
   Create a manifest `argocd-app.yaml` with the following configuration:
   ```yaml
   apiVersion: argoproj.io/v1alpha1
   kind: Application
   metadata:
     name: ai-task-platform
     namespace: argocd
   spec:
     project: default
     source:
       repoURL: 'https://github.com/<your-username>/<your-repo-name>.git' # Replace with your repo
       targetRevision: HEAD
       path: infra
     destination:
       server: 'https://kubernetes.default.svc'
       namespace: ai-task-platform
     syncPolicy:
       automated:
         prune: true
         selfHeal: true
       syncOptions:
         - CreateNamespace=true
   ```
   Apply the sync manifest:
   ```bash
   kubectl apply -f argocd-app.yaml
   ```

---

## 🔒 Security & Resilience Highlight

1. **Helmet & Security Headers**: Fully manages response configurations to prevent clickjacking, MIME sniffing, and cross-site scripting (XSS).
2. **Advanced Rate Limiting**:
   - API endpoints: 100 requests per 15 minutes.
   - Authentication actions (Register/Login): 15 attempts per 15 minutes.
   - Task execution creations: 10 creations per minute.
3. **Non-Blocking Connectivity Safeguard**:
   Our Node.js API checks **both** `redisClient.isOpen` and `redisClient.isReady` before publishing. When Redis is disconnected or reconnecting:
   - Command buffering is bypassed.
   - The queue execution fails immediately without locking the event loop.
   - The task is immediately marked as `failed` inside MongoDB with detailed logs, allowing the client to receive instant error telemetry.
4. **Secure Container Runtimes**: All Dockerfiles implement multi-stage building techniques and restrict process runtime contexts to unprivileged accounts (`node`, `nginx`, and a custom `workeruser` system user).
