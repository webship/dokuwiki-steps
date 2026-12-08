@session
Feature: Logging in and out
  As a member of the wiki
  I want to log in with my account and out again
  So that the wiki knows who changes its pages

  Scenario: An account logs in through the form and out again
    Given I am not logged in
    When I log in with the "editor" user
    Then I should be logged in with the "editor" user
    When I log out of the wiki
    Then I should not be logged in

  @js-off
  Scenario: A wrong password is refused
    Given I am not logged in
    When I log in as "editor" with the password "not-the-right-password"
    Then the login should be refused with "Sorry, username or password was wrong."
    And I should not be logged in

  Scenario: Each account of the registry logs in
    Given I am a logged in user with the "administrator" user
    Then I should be logged in with the "administrator" user
    Given I am a logged in user with the "reader" user
    Then I should be logged in with the "reader" user

  Scenario: The registration refuses a login that is taken
    Given I am not logged in
    When I try to register the login "editor" with the name "Someone" and the e-mail "someone@example.com"
    Then the registration should be refused with "Sorry, a user with this login already exists."

  Scenario: The profile shows the account's name and e-mail address
    Given I am a logged in user with the "editor" user
    When I open my profile
    Then my profile should show the name "Editor" and the e-mail "editor@example.com"
    And the wiki should make no outside requests
