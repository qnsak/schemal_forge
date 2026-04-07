from __future__ import annotations

import uuid


def test_health(get_json) -> None:
    status, data, _ = get_json("/health")

    assert status == 200
    assert isinstance(data, dict)
    assert data["status"] == "ok"


def test_mock_article(get_json) -> None:
    status, data, _ = get_json("/mock/article")

    assert status == 200
    assert isinstance(data, dict)
    assert data["id"] == 1
    assert data["name"] == "Hello SchemaForge"
    assert data["context"] == "First seeded article record"
    assert data["date"] == "2026-03-31"


def test_not_found(get_response) -> None:
    status, body = get_response("/mock/not-found")

    assert status == 404
    assert body == ""


def test_add_field_to_resource(post_json, get_json) -> None:
    route_path = f"/articles-{uuid.uuid4().hex[:8]}"

    create_status, create_data, _ = post_json(
        "/admin/api/resources",
        {"routePath": route_path},
    )

    assert create_status == 201
    assert isinstance(create_data, dict)
    resource_id = create_data["id"]

    add_field_status, add_field_data, _ = post_json(
        f"/admin/api/resources/{resource_id}/fields",
        {"name": "title"},
    )

    assert add_field_status == 200
    assert isinstance(add_field_data, dict)
    assert add_field_data["id"] == resource_id
    assert add_field_data["fieldCount"] == 1

    list_status, list_data, _ = get_json("/admin/api/resources")

    assert list_status == 200
    assert isinstance(list_data, list)
    resource = next(item for item in list_data if item["id"] == resource_id)
    assert resource["routePath"] == route_path
    assert resource["fieldCount"] == 1
