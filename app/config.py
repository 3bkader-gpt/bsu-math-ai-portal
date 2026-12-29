import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    PROJECT_NAME: str = "Academic Content Pipeline Engine"
    VERSION: str = "1.0.0"
    
    # Paths
    BASE_DIR: Path = Path(__file__).resolve().parent.parent
    COLLEGE_DIR: Path = Path(
        os.getenv(
            "COLLEGE_DIR",
            r"D:\الكليه" if os.name == "nt" else str(Path(__file__).resolve().parent.parent / "college_data"),
        )
    )
    MEDIA_DIR: Path = Path(__file__).resolve().parent.parent / "media_storage"
    
    # Database (SQLite by default, or Supabase PostgreSQL)
    DATABASE_URL: str = "sqlite:///./bot_database.db"
    
    # Telegram Storage Backend
    TELEGRAM_BOT_TOKEN: str = os.getenv("TELEGRAM_BOT_TOKEN", "")
    TELEGRAM_CHANNEL_ID: str = os.getenv("TELEGRAM_CHANNEL_ID", "")  # e.g., "-1001234567890" or "@my_storage_channel"
    TELEGRAM_API_ID: int = int(os.getenv("TELEGRAM_API_ID", "0"))
    TELEGRAM_API_HASH: str = os.getenv("TELEGRAM_API_HASH", "")
    TELETHON_SESSION_STRING: str = os.getenv("TELETHON_SESSION_STRING", "")

    # Dedicated Student Issue-Report Telegram Bot (completely isolated from storage bot)
    REPORT_TELEGRAM_BOT_TOKEN: str = os.getenv("REPORT_TELEGRAM_BOT_TOKEN", "")
    REPORT_TELEGRAM_CHAT_ID: str = os.getenv("REPORT_TELEGRAM_CHAT_ID", "")
    APP_GIT_SHA: str = os.getenv("APP_GIT_SHA", "")

    ALLOWED_ORIGINS: str = os.getenv("ALLOWED_ORIGINS", "*")
    
    # Supabase Settings
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
    SUPABASE_ANON_KEY: str = os.getenv("SUPABASE_ANON_KEY", "")
    SUPABASE_SERVICE_ROLE_KEY: str = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")

    # Admin Cloud Ops Secrets — returned to the admin dashboard ONLY after a
    # successful server-verified login, then stored in the admin's localStorage.
    # Never hardcode these in the frontend bundle.
    ADMIN_MASTER_KEY: str = os.getenv("ADMIN_MASTER_KEY", "")
    GITHUB_DISPATCH_TOKEN: str = os.getenv("GITHUB_DISPATCH_TOKEN", "")
    
    # NotebookLM Settings
    NOTEBOOKLM_DEFAULT_LANG: str = "ar_eg"
    NOTEBOOKLM_PROFILE: str = "default"

    # Web Push VAPID Settings — private key must be provided via environment
    # variables (.env / deployment secrets) and never hardcoded in source control.
    VAPID_PUBLIC_KEY: str = os.getenv("VAPID_PUBLIC_KEY", "BJics30vzT2o5f-L7eXIc1yANZExKb27eH5Hh6b8ZbLgx1jgSGorgiBIaPb12J7G5kinSC9GUB9xie6zDwI9J0o")
    VAPID_PRIVATE_KEY: str = os.getenv("VAPID_PRIVATE_KEY", "")
    VAPID_CLAIMS_EMAIL: str = os.getenv("VAPID_CLAIMS_EMAIL", "mailto:medo.omar.salama@gmail.com")

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
settings.MEDIA_DIR.mkdir(parents=True, exist_ok=True)
