@admin
Feature: The administration
  As the administrator of the wiki
  I want to see its accounts, access rules and settings
  So that I know who may do what

  Scenario: The administration lists its tasks to the administrator only
    Given I am a logged in user with the "administrator" user
    When I open the administration
    Then the administration should list "User Manager"
    And the administration should list "Access Control List Management"
    Given I am a logged in user with the "editor" user
    When I open the administration
    Then the administration should not list "User Manager"

  Scenario: The user manager lists the accounts and filters them
    Given I am a logged in user with the "administrator" user
    When I open "User Manager" in the administration
    Then the user manager should show 3 accounts
    And the user manager should list the account "administrator" in the group "admin"
    And the user manager should list the account "reader" in the group "readers"
    When I filter the user manager by the login "edit"
    Then the user manager should show 1 account
    And the user manager should list the account "editor" in the group "user"

  Scenario: The user manager refuses a taken login and passwords that differ
    Given I am a logged in user with the "administrator" user
    When I open "User Manager" in the administration
    And I try to add the account "editor" with the password "Password-one-1" and the confirmation "Password-one-1"
    Then the account should not be added, with "Sorry, a user with this login already exists."
    When I try to add the account "someone-new" with the password "Password-one-1" and the confirmation "Password-two-2"
    Then the account should not be added, with "The two given passwords are not identical"
    And the user manager should not list the account "someone-new"
    And the user manager should show 3 accounts

  Scenario: The access rules and the settings are read
    Given I am a logged in user with the "administrator" user
    When I open "Access Control List Management" in the administration
    Then the access rule for "private:*" and "@ALL" should be "None"
    And the access rule for "private:*" and "@user" should be "Upload"
    And the access rule for "*" and "@ALL" should be "Read"
    When I open "Configuration Settings" in the administration
    Then the setting "title" should be "Webship test wiki"
    And the setting "superuser" should be "@admin"
