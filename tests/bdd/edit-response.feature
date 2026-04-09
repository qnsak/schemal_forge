Feature: Edit Response Template
  Control Plane can save response templates and runtime returns saved template.

  Scenario: Save single response template and get object response
    Given a resource "/hello" exists in Control Plane
    And route path is "/hello"
    And response shape is "single"
    When I save response template:
      """
      {
        "name": "Tom",
        "no": 0
      }
      """
    And I call GET /mock/hello
    Then response status should be 200
    And response body should contain:
      | key  | value |
      | name | Tom   |
      | no   | 0     |

  Scenario: Save list response template and get array response
    Given a resource "/hello" exists in Control Plane
    And route path is "/hello"
    And response shape is "list"
    When I save response template:
      """
      [
        {
          "name": "Tom",
          "no": 0
        }
      ]
      """
    And I call GET /mock/hello
    Then response status should be 200
    And response body should be an array
    And first item should contain:
      | key  | value |
      | name | Tom   |
      | no   | 0     |

  Scenario: Reject invalid shape and template combination
    Given a resource "/hello" exists in Control Plane
    And route path is "/hello"
    And response shape is "list"
    When I save response template:
      """
      {
        "name": "Tom"
      }
      """
    Then save request status should be 400
