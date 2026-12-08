@find
Feature: Search and the sitemap
  As a reader of the wiki
  I want to find a page by its name or its words, or in the tree of namespaces
  So that I reach what I look for

  Scenario: The search box suggests pages by their names
    Given I am not logged in
    When I open the page "start"
    And I type "alph" in the search box
    Then the search suggestions should list "alpha (projects)"
    And the search suggestions should not list "beta (projects)"

  Scenario: The full text search finds a page by its words
    Given I am not logged in
    When I search for "schedule"
    Then the search results should list the page "projects:alpha"
    And the search result "projects:alpha" should mention "Schedule"
    And the search results should not list the page "projects:beta"

  Scenario: The search does not show the private pages to a visitor
    Given I am not logged in
    When I search for "plans"
    Then the search results should not list the page "private:plans"

  Scenario: The sitemap opens a namespace and lists its pages
    Given I am not logged in
    When I open the sitemap
    Then the sitemap should list the namespace "projects"
    And the sitemap should not list the page "projects:alpha"
    When I open the namespace "projects" in the sitemap
    Then the sitemap should list the page "projects:alpha"
    And the sitemap should list the page "projects:beta"

  Scenario: The sitemap keeps the private pages from the reader
    Given I am a logged in user with the "reader" user
    When I open the sitemap
    And I open the namespace "private" in the sitemap
    Then the sitemap should not list the page "private:plans"
