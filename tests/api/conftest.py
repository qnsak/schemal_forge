from __future__ import annotations

import json
from typing import Any
from urllib import error, request

import pytest


DEFAULT_BASE_URL = "http://localhost:5091"


def pytest_addoption(parser: pytest.Parser) -> None:
    parser.addoption(
        "--base-url",
        action="store",
        default=DEFAULT_BASE_URL,
        help=f"API base URL. Defaults to {DEFAULT_BASE_URL}.",
    )


@pytest.fixture
def base_url(pytestconfig: pytest.Config) -> str:
    return str(pytestconfig.getoption("base_url"))


@pytest.fixture
def get_response(base_url: str):
    def _get_response(path: str) -> tuple[int, str]:
        url = f"{base_url.rstrip('/')}{path}"
        req = request.Request(url, method="GET")

        try:
            with request.urlopen(req) as response:
                return response.status, response.read().decode("utf-8")
        except error.HTTPError as exc:
            return exc.code, exc.read().decode("utf-8")

    return _get_response


@pytest.fixture
def get_json(get_response):
    def _get_json(path: str) -> tuple[int, object | None, str]:
        status, body = get_response(path)

        if not body:
            return status, None, body

        return status, json.loads(body), body

    return _get_json


@pytest.fixture
def post_json(base_url: str):
    def _post_json(path: str, payload: dict[str, Any]) -> tuple[int, object | None, str]:
        url = f"{base_url.rstrip('/')}{path}"
        data = json.dumps(payload).encode("utf-8")
        req = request.Request(
            url,
            data=data,
            method="POST",
            headers={"Content-Type": "application/json"},
        )

        try:
            with request.urlopen(req) as response:
                body = response.read().decode("utf-8")
                return response.status, json.loads(body) if body else None, body
        except error.HTTPError as exc:
            body = exc.read().decode("utf-8")
            return exc.code, json.loads(body) if body else None, body

    return _post_json
