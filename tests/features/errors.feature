@errors
Feature: The system check and the error pages
  As the administrator of the wiki
  I want the wiki to check itself, refuse what it does not know, and keep its files to itself
  So that a broken or open setup shows at once

  Scenario: The system check reports to the administrator
    Given I am a logged in user with the "administrator" user
    When I open the page "start" with the action "check"
    Then the wiki should show the success "Debugging support is disabled"
    And the wiki should show the info "You are part of the groups admin, user"

  Scenario: Debugging is turned off
    Given I am a logged in user with the "administrator" user
    When I open the page "start" with the action "debug"
    Then the wiki should show the error "Action unknown: debug"

  Scenario: An unknown action is refused, the page shown anyway
    Given I am not logged in
    When I open the page "start" with the action "nosuchaction"
    Then the wiki should show the error "Action unknown: nosuchaction"
    And the page heading should be "Welcome to the Webship test wiki"

  Scenario: A page shows no error
    Given I am not logged in
    When I open the page "projects:alpha"
    Then the wiki should show no error

  Scenario: The wiki keeps its data and settings to itself
    Given I am not logged in
    Then the wiki should not serve "/data/pages/start.txt"
    And the wiki should not serve "/data/pages/private/plans.txt"
    And the wiki should not serve "/conf/users.auth.php"
    And the wiki should not serve "/conf/local.php"

  Scenario: A media file the wiki does not have is not found
    Given I am not logged in
    Then the media file "projects:no-such-file.png" should not be found
