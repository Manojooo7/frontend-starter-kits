"""Settings, read from the environment or `.env`. `.env.example` explains each one."""

from functools import cached_property
from pathlib import Path

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    # An empty value, as in `.env.example`, means "not set".
    model_config = SettingsConfigDict(env_file=".env", env_ignore_empty=True, extra="ignore")

    # The model
    model: str
    model_base_url: str | None = None
    model_api_key: str | None = None

    # Who is signed in
    trust_proxy_headers: bool = False
    dev_user_email: str | None = None
    role_groups: str = ""

    # Where chats are kept
    database_url: str = "sqlite:///chats.db"
    lakebase_endpoint: str | None = None

    static_dir: Path = ROOT / "static"

    # Set by Databricks, never by hand
    databricks_app_port: int | None = None
    databricks_host: str | None = None

    max_question_chars: int = Field(default=20_000, gt=0)

    @property
    def on_databricks(self) -> bool:
        return self.databricks_app_port is not None

    @model_validator(mode="after")
    def _check(self) -> "Settings":
        if self.on_databricks:
            # Databricks puts its own sign-in in front, and nobody can go around it.
            self.trust_proxy_headers = True
        if self.trust_proxy_headers:
            self.dev_user_email = None
        elif not self.dev_user_email:
            raise ValueError("Nobody can sign in. Set DEV_USER_EMAIL or TRUST_PROXY_HEADERS.")
        if not self.model_api_key and not self.on_databricks and not self.databricks_host:
            raise ValueError("Set MODEL_API_KEY, or DATABRICKS_HOST to use a Databricks model.")
        _ = self.groups_by_role  # A typo here should stop the start, not a user's first visit.
        return self

    @cached_property
    def groups_by_role(self) -> list[tuple[str, str]]:
        """`admin:group-a,member:group-b` as pairs."""
        pairs = []
        for pair in filter(None, (part.strip() for part in self.role_groups.split(","))):
            role, _, group = pair.partition(":")
            if not role.strip() or not group.strip():
                raise ValueError(f'ROLE_GROUPS: "{pair}" must look like role:group-name')
            pairs.append((role.strip(), group.strip()))
        return pairs
