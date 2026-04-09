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

  Scenario: Save conditional case and return matched template
    Given a resource "/hello" exists in Control Plane
    And route path is "/hello"
    And response shape is "single"
    And default response template is:
      """
      {
        "name": "Default"
      }
      """
    When I add conditional case with priority 1:
      | query key | query value |
      | status    | active      |
    And case response template is:
      """
      {
        "name": "Active"
      }
      """
    And I save response
    And I call GET /mock/hello?status=active
    Then response status should be 200
    And response body should contain:
      | key  | value  |
      | name | Active |

  Scenario: Multi-condition case should match only when all conditions are satisfied
    Given a resource "/hello" exists in Control Plane
    And route path is "/hello"
    And response shape is "single"
    And default response template is:
      """
      {
        "name": "Default"
      }
      """
    When I add conditional case with priority 1:
      | query key | query value |
      | status    | active      |
      | role      | admin       |
    And case response template is:
      """
      {
        "name": "AdminActive"
      }
      """
    And I save response
    And I call GET /mock/hello?status=active&role=admin
    Then response status should be 200
    And response body should contain:
      | key  | value       |
      | name | AdminActive |
    When I call GET /mock/hello?status=active
    Then response status should be 200
    And response body should contain:
      | key  | value   |
      | name | Default |

  Scenario: Preview mismatch details should explain why no case matched
    Given a resource "/hello" exists in Control Plane
    And Edit Response has conditional cases:
      | priority | conditions                   |
      | 1        | status=active               |
      | 2        | status=active AND role=admin |
    When I input preview query string "status=draft&role=guest"
    Then Case Match Preview should show "Matched case: default response"
    And Mismatch Details should include:
      | case | reason                          |
      | 1    | value mismatch (status=active)  |
      | 2    | value mismatch (status=active)  |
