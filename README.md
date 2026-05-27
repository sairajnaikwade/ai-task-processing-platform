# AI Task Processing Platform

A production-ready, highly secure, and horizontally scalable AI Task Processing Platform built using the **MERN** stack, an asynchronous **Python worker**, **Redis** queueing, **Docker** multi-stage builds, and **Kubernetes** orchestrations deployed via **Argo CD (GitOps)**.

---

## 🔮 System Capabilities

* **User Authentication**: JWT security keys with salt-hashed bcrypt passwords.
* **Asynchronous Execution**: Express API pushes tasks to a Redis queue, letting workers handle compute-heavy operations in the background.
* **Operations**: Uppercase conversion, Lowercase conversion, String reversal, and Word counting.
* **Live Telemetry & Logs**: A custom console-style terminal inside the React UI showing worker execution traces (including worker replica names) and results.
* **Auto-Recovery**: Graceful failure management. If Redis is unavailable, task states are set to `failed` dynamically.
* **Scalable Workers**: Python processes run in parallel under Kubernetes, pull tasks atomically, and auto-scale to meet load demands.
* **Kubernetes Deployments**: Container images run as unprivileged, non-root users inside an NGINX Ingress environment.

---

## 📂 Project Structure

```text
├── backend/                  # Node.js + Express API Gateway
│   ├── src/
│   │   ├── config/           # DB & Redis connection setups
│   │   ├── controllers/      # Route logic for auth and tasks
│   │   ├── middleware/       # JWT auth, rate limits, error management
│   │   ├── models/           # Mongoose User and Task Schemas
│   │   └── routes/           # REST endpoints
│   ├── Dockerfile            # Multi-stage non-root container configuration
│   └── package.json
├── frontend/                 # React UI Client
│   ├── src/
│   │   ├── components/      # UI Dashboard widgets
│   │   ├── context/          # Auth Context & storage helpers
│   │   ├── pages/            # Login, Register, and Dashboard views
│   │   ├── styles/           # Modern custom CSS styling system
│   │   ├── App.jsx           # Main component route controller
│   │   └── main.jsx
│   ├── Dockerfile            # Multi-stage non-root container served via unprivileged Nginx
│   └── package.json
├── worker/                   # Python Job Processing Daemon
│   ├── worker.py             # Pulls tasks, runs operations, writes logs
│   ├── Dockerfile            # Multi-stage non-root python environment
│   └── requirements.txt
├── infra/                    # Kubernetes Manifests (GitOps-ready)
│   ├── namespace.yaml        # 'ai-task-platform' segment
│   ├── configmap.yaml        # Env variables
│   ├── secrets.yaml          # Base64 encrypted secrets
│   ├── mongodb-*.yaml        # Database deployments & services
│   ├── redis-*.yaml          # Queue deployments & services
│   ├── backend-*.yaml        # API gateway deployments & services
│   ├── worker-*.yaml         # Scaling python workers deployment (3 replicas)
│   ├── frontend-*.yaml       # Client UI deployments & services
│   └── ingress.yaml          # Ingress routing rules (API under /api, UI under /)
├── .github/
│   └── workflows/
│       └── ci-cd.yml         # CI/CD linter, builder, and GitOps tag update pipeline
├── docker-compose.yml        # Development multi-container orchestration
├── architecture.md           # Deep architectural analysis and diagrams
└── README.md                 # Setup and run guide (this file)
```

---

## ⚡ Local Development Setup

### Prerequisites
Make sure you have [Docker](https://www.docker.com/products/docker-desktop/) and [Docker Compose](https://docs.docker.com/compose/install/) installed.

### Step 1: Clone the Repository
```bash
git clone <your-repository-url>
cd <project-folder>
```

### Step 2: Configure Environment Variables
Copy the template to a local environment file:
```bash
cp .env.example .env
```
*(The default values are already pre-configured to work immediately inside Docker Compose.)*

### Step 3: Run the Platform
Start all five containers (MongoDB, Redis, Backend API, Python Worker, and React Frontend) with a single command:
```bash
docker-compose up --build
```

### Step 4: Access the UI
Open your browser and navigate to:
* **Frontend Dashboard**: [http://localhost:3000](http://localhost:3000)
* **Backend Health Check**: [http://localhost:5000/health](http://localhost:5000/health)

---

## ☸️ Kubernetes Deployment

These manifests are structured for standard clusters like **k3s**, **Minikube**, or cloud services (EKS, GKE).

### Manual Manifest Application
Deploy all services in the correct namespace using:
```bash
# 1. Create namespace
kubectl apply -f infra/namespace.yaml

# 2. Apply config and secrets
kubectl apply -f infra/configmap.yaml
kubectl apply -f infra/secrets.yaml

# 3. Deploy databases
kubectl apply -f infra/mongodb-deployment.yaml -f infra/mongodb-service.yaml
kubectl apply -f infra/redis-deployment.yaml -f infra/redis-service.yaml

# 4. Deploy apps
kubectl apply -f infra/backend-deployment.yaml -f infra/backend-service.yaml
kubectl apply -f infra/worker-deployment.yaml
kubectl apply -f infra/frontend-deployment.yaml -f infra/frontend-service.yaml

# 5. Apply Ingress routing
kubectl apply -f infra/ingress.yaml
```

---

## 🐙 GitOps Deployment with Argo CD

To set up automated deployments using Argo CD, follow these steps:

### Step 1: Install Argo CD on your Cluster
```bash
kubectl create namespace argocd
kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
```

### Step 2: Expose the Argo CD Server (Port Forward)
```bash
kubectl port-forward svc/argocd-server -n argocd 8080:443
```
*(Log in to the Argo CD UI at `https://localhost:8080` using the username `admin` and the password retrieved via `kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath="{.data.password}" | base64 -d`)*

### Step 3: Apply the Argo CD Application Manifest
Create the following file as `argocd-app.yaml` to sync your cluster with your repository:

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
Apply the application configuration:
```bash
kubectl apply -f argocd-app.yaml
```
Argo CD will automatically detect the manifests in your `infra/` folder, spin up the workloads, and monitor their health states in real time.

---

## 🔒 Security Profile

1. **Helmet Middleware**: Configures secure HTTP headers to prevent Clickjacking, Cross-Site Scripting (XSS), and MIME-sniffing.
2. **Rate Limiting**:
   * General API requests: Max 100 requests per 15 minutes.
   * Auth (Login/Register) endpoints: Max 15 attempts per 15 minutes to block brute-force attacks.
   * Task creation: Max 10 tasks per minute to prevent queue overload.
3. **Non-Root Containers**:
   * **Backend**: Runs under the default unprivileged `node` user.
   * **Worker**: Runs under a custom `workeruser` system user.
   * **Frontend**: Served via Nginx running on a non-root `nginx` account on port `8080`.
4. **Secrets Management**: Credentials like the JWT signing key are separated into Kubernetes Secret manifests instead of being hardcoded in the codebase.
5. **Strict Input Sanitization**: Express and PyMongo configurations enforce robust input validation to prevent SQL/NoSQL Injection vulnerabilities.
