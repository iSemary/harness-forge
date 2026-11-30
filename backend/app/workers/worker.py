from arq.connections import RedisSettings

from app.core.config import settings
from app.workers.tasks import ingest_kb_document_task, reindex_knowledge_base_task


class WorkerSettings:
    functions = [
        ingest_kb_document_task,
        reindex_knowledge_base_task,
    ]
    redis_settings = RedisSettings.from_dsn(settings.REDIS_URL)
    max_jobs = 10
    poll_delay = 0.5
