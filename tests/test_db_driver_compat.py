"""Regression coverage for PostgreSQL URL driver compatibility in SQLite-only CI.

SQLAlchemy 2.1 changed the default driver for plain ``postgresql://`` URLs from
``psycopg2`` to ``psycopg`` (v3). Because this project ships ``psycopg2-binary``
and uses standard ``postgresql://`` connection strings, SQLite-only CI tests
would otherwise miss a broken fresh-build startup against PostgreSQL.
"""
from pathlib import Path
import re

import sqlalchemy


REPO_ROOT = Path(__file__).resolve().parent.parent


def test_plain_postgresql_url_resolves_psycopg2_driver():
    """create_engine('postgresql://...') must resolve psycopg2 without psycopg v3."""
    engine = sqlalchemy.create_engine("postgresql://user:pass@127.0.0.1:5432/postgres")
    try:
        assert engine.dialect.name == "postgresql"
        assert engine.dialect.driver == "psycopg2"
        major, minor = (int(part) for part in sqlalchemy.__version__.split(".")[:2])
        assert (major, minor) >= (2, 0) and (major, minor) < (2, 1), (
            f"Expected SQLAlchemy 2.0.x for psycopg2 default driver, got {sqlalchemy.__version__}"
        )
    finally:
        engine.dispose()


def test_requirements_manifests_bound_sqlalchemy_and_inherit_for_workers():
    """requirements.txt must bound SQLAlchemy <2.1 and requirements-worker.txt must inherit it."""
    req_text = (REPO_ROOT / "requirements.txt").read_text(encoding="utf-8")
    worker_req_text = (REPO_ROOT / "requirements-worker.txt").read_text(encoding="utf-8")

    assert re.search(r"^sqlalchemy>=2\.0\.28,<2\.1\s*$", req_text, re.MULTILINE), (
        "requirements.txt must bound sqlalchemy>=2.0.28,<2.1 while using psycopg2-binary"
    )
    assert re.search(r"^psycopg2-binary>=", req_text, re.MULTILINE)
    assert re.search(r"^-r\s+requirements\.txt\s*$", worker_req_text, re.MULTILINE), (
        "requirements-worker.txt must inherit requirements.txt"
    )
