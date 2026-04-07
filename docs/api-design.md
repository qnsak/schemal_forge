# SchemaForge API Design

## Overview

SchemaForge exposes two types of APIs:

1. Admin API (Control Plane)
2. Mock Runtime API (Data Plane)

---

## 1. Admin API

Base path:

/admin/api

---

### Resource API

#### Create Resource

POST /admin/api/resources

Request:

{
  "name": "article",
  "routePath": "/article"
}

---

#### Get Resources

GET /admin/api/resources

---

### Field API

POST /admin/api/resources/{resourceId}/fields

Request:

{
  "name": "title",
  "type": "string",
  "isRequired": true
}

---

### Record API

POST /admin/api/resources/{resourceId}/records

Request:

{
  "data": {
    "id": 1,
    "name": "First Article",
    "context": "Content",
    "date": "2026-01-01"
  }
}

---

### Response Rule API

POST /admin/api/resources/{resourceId}/rules

Request:

{
  "method": "GET",
  "statusCode": 200,
  "bodySourceType": "resource_data",
  "responseShape": "single"
}

---

## 2. Mock Runtime API

Base path:

/mock

---

### Dynamic Route

GET /mock/{path}

Examples:

- /mock/article
- /mock/users
- /mock/orders

---

## Runtime Flow

1. Receive request at /mock/{path}
2. Normalize path
3. Find matching resource
4. Find response rule
5. Retrieve records
6. Build response
7. Return HTTP response

---

## Response Model

Response is composed of:

- statusCode
- headers
- body
- delay (optional)

---

## Body Source Types

- resource_data
- static
- empty

---

## Response Shape

- single
- list

---

## Error Handling

### Resource not found

404 Not Found

### Rule not found

404 Not Found

---

## Design Principles

- Do not create one controller per resource
- Always use fixed runtime entrypoint
- Keep Admin API explicit and predictable
- Keep runtime dynamic and data-driven

---

## Future Extensions

- query filtering
- path parameters
- OpenAPI import
- advanced rule matching
