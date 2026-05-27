import os
import sys
import json
import time
import uuid
import signal
import logging
from datetime import datetime
from bson import ObjectId
from pymongo import MongoClient
import redis

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(message)s',
    handlers=[logging.StreamHandler(sys.stdout)]
)
logger = logging.getLogger("ai-worker")

# Generate a unique worker instance name (extremely useful when scaling replicas in K8s!)
WORKER_ID = f"worker-replica-{uuid.uuid4().hex[:6]}"
logger.info(f"Initializing {WORKER_ID}...")

# Environment variables
MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017/ai_tasks")
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379")
QUEUE_NAME = "task_queue"

# Shared flag for graceful shutdown
running = True

def handle_shutdown(signum, frame):
    global running
    logger.info(f"Signal {signum} received. Commencing graceful shutdown...")
    running = False

# Register signal handlers
signal.signal(signal.SIGINT, handle_shutdown)
signal.signal(signal.SIGTERM, handle_shutdown)

def connect_mongodb(uri):
    """Establishes connection to MongoDB, retrying with backoff if it fails."""
    while running:
        try:
            logger.info("Connecting to MongoDB...")
            client = MongoClient(uri, serverSelectionTimeoutMS=5000)
            # Trigger connection check
            client.server_info()
            db = client.get_default_database()
            logger.info("MongoDB connection successful.")
            return client, db
        except Exception as e:
            logger.error(f"MongoDB connection failed: {e}. Retrying in 5 seconds...")
            time.sleep(5)
    sys.exit(0)

def connect_redis(url):
    """Establishes connection to Redis, retrying with backoff if it fails."""
    while running:
        try:
            logger.info(f"Connecting to Redis at {url}...")
            r = redis.Redis.from_url(url, socket_connect_timeout=5, decode_responses=True)
            r.ping()
            logger.info("Redis connection successful.")
            return r
        except Exception as e:
            logger.error(f"Redis connection failed: {e}. Retrying in 5 seconds...")
            time.sleep(5)
    sys.exit(0)

def append_task_log(db, task_id, message):
    """Helper function to append a log line to a task's logs array in MongoDB."""
    timestamp = datetime.utcnow().isoformat() + "Z"
    formatted_message = f"[{timestamp}] [{WORKER_ID}] {message}"
    try:
        db.tasks.update_one(
            {"_id": ObjectId(task_id)},
            {"$push": {"logs": formatted_message}}
        )
        logger.info(f"[{task_id}] {message}")
    except Exception as e:
        logger.error(f"Failed to write log for task {task_id}: {e}")

def process_task(task_data, db):
    task_id = task_data.get("taskId")
    input_text = task_data.get("inputText", "")
    operation = task_data.get("operation")

    if not task_id or not operation:
        logger.error(f"Invalid task payload received: {task_data}")
        return

    logger.info(f"Starting processing for task {task_id}")
    
    # 1. Update status to 'running'
    try:
        db.tasks.update_one(
            {"_id": ObjectId(task_id)},
            {"$set": {"status": "running"}}
        )
        append_task_log(db, task_id, f"Worker accepted job. Changing status to: running.")
    except Exception as e:
        logger.error(f"Failed to update task {task_id} status to 'running': {e}")
        return

    # 2. Perform AI / Operation logic
    try:
        result = None
        append_task_log(db, task_id, f"Executing operation: '{operation}' on input text of length {len(input_text)} characters.")

        if operation == "uppercase":
            result = input_text.upper()
            append_task_log(db, task_id, "Converted text to uppercase.")

        elif operation == "lowercase":
            result = input_text.lower()
            append_task_log(db, task_id, "Converted text to lowercase.")

        elif operation == "reverse":
            result = input_text[::-1]
            append_task_log(db, task_id, "Reversed the input string.")

        elif operation == "word_count":
            # Strip whitespace, split by spaces, filter empty elements
            words = [w for w in input_text.split() if w.strip()]
            count = len(words)
            result = str(count)
            append_task_log(db, task_id, f"Computed word count. Total words: {count}")

        else:
            raise ValueError(f"Unknown operation: '{operation}'")

        # 3. Save successful result and update status to 'success'
        db.tasks.update_one(
            {"_id": ObjectId(task_id)},
            {
                "$set": {
                    "status": "success",
                    "result": result
                }
            }
        )
        append_task_log(db, task_id, "Task processing completed successfully. Status set to: success.")

    except Exception as err:
        error_msg = str(err)
        logger.error(f"Processing failed for task {task_id}: {error_msg}")
        
        # 4. Save failure status and details
        try:
            db.tasks.update_one(
                {"_id": ObjectId(task_id)},
                {"$set": {"status": "failed"}}
            )
            append_task_log(db, task_id, f"Error occurred during processing: {error_msg}")
            append_task_log(db, task_id, "Task execution failed. Status set to: failed.")
        except Exception as db_err:
            logger.error(f"Failed to write failure status to DB for task {task_id}: {db_err}")

def main():
    global running
    logger.info("AI Worker Daemon started.")
    
    # Connect databases
    mongo_client, db = connect_mongodb(MONGODB_URI)
    r_client = connect_redis(REDIS_URL)

    logger.info(f"Worker {WORKER_ID} entering main poll loop listening on queue '{QUEUE_NAME}'.")
    
    while running:
        try:
            # Check Redis connection
            try:
                r_client.ping()
            except (redis.ConnectionError, redis.TimeoutError):
                logger.warning("Lost connection to Redis. Attempting to reconnect...")
                r_client = connect_redis(REDIS_URL)
                continue

            # Check MongoDB connection
            try:
                mongo_client.server_info()
            except Exception:
                logger.warning("Lost connection to MongoDB. Attempting to reconnect...")
                mongo_client, db = connect_mongodb(MONGODB_URI)
                continue

            # Pop job from Redis queue (blocking call with 2-second timeout to check 'running' flag periodically)
            job = r_client.brpop(QUEUE_NAME, timeout=2)
            
            if job:
                # job is a tuple: (queue_name, payload_json_string)
                _, payload = job
                logger.info(f"Popped job from queue: {payload}")
                
                try:
                    task_data = json.loads(payload)
                    process_task(task_data, db)
                except json.JSONDecodeError:
                    logger.error(f"Failed to parse job payload as JSON: {payload}")
                except Exception as ex:
                    logger.error(f"Unexpected error handling job: {ex}")

        except Exception as e:
            logger.error(f"Error in main polling loop: {e}")
            time.sleep(2)

    # Clean up database connections on shutdown
    logger.info("Closing database connections...")
    try:
        mongo_client.close()
    except Exception:
        pass
    logger.info("AI Worker Daemon stopped cleanly.")

if __name__ == "__main__":
    main()
