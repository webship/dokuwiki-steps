@pages
Feature: Reading pages and namespaces
  As a reader of the wiki
  I want to read its pages, their sections and links
  So that I find what the team wrote

  Scenario: The start page shows its sections and table of contents
    Given I am not logged in
    When I open the page "start"
    Then I should see the page "start"
    And the page heading should be "Welcome to the Webship test wiki"
    And the page should have the section "Projects"
    And the table of contents should list "Contact"
    And the page should link to the page "projects:alpha"
    And the wiki should make no outside requests

  Scenario: A link leads to a page of a namespace
    Given I am not logged in
    When I open the page "start"
    And I follow the link to the page "projects:beta"
    Then I should see the page "projects:beta"
    And the page should be in the namespace "projects"
    And the page text should contain "Project Beta follows Project Alpha."
    And the page should be last modified by "editor"

  Scenario: The table of contents leads to a section
    Given I am not logged in
    When I open the page "projects:alpha"
    And I follow "Team" in the table of contents
    Then I should be at the section "Team"

  Scenario: A page that was never written does not exist yet
    Given I am a logged in user with the "editor" user
    When I open the page "projects:gamma"
    Then the page should not exist yet
    And the page tools should offer "Create this page"

  Scenario: A visitor may read a page but not edit it
    Given I am not logged in
    When I open the page "projects:alpha"
    Then the page tools should offer "Show pagesource"
    And the page tools should not offer "Edit this page"
    And the page "projects:alpha" should be read only

  Scenario: The reader may read the public pages, not the private ones
    Given I am a logged in user with the "reader" user
    Then I should not be refused access to the page "projects:alpha"
    And the page "projects:alpha" should be read only
    And I should be refused access to the page "private:plans"

  Scenario: A visitor is refused the private namespace
    Given I am not logged in
    Then I should be refused access to the page "private:plans"

  Scenario: The editor reads the private namespace and may edit
    Given I am a logged in user with the "editor" user
    Then I should not be refused access to the page "private:plans"
    And the page text should contain "The plans for next year"
    And the page "projects:alpha" should not be read only
