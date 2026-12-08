@must-fail
Feature: Assertions that must fail
  Each scenario asserts something that is not true on the test wiki, at its last step: a step that cannot fail proves
  nothing. tests/check-must-fail.js runs them and checks each fails with the message its description announces, and a
  hint. They only read the wiki.

  Scenario: A page that is not the one shown
    Fails with: The page shown is "start", not "projects:beta".
    Given I am not logged in
    When I open the page "start"
    Then I should see the page "projects:beta"

  Scenario: A heading the page does not have
    Fails with: The page heading is "Project Alpha", not "Project Gamma".
    Given I am not logged in
    When I open the page "projects:alpha"
    Then the page heading should be "Project Gamma"

  Scenario: A text the page does not contain
    Fails with: The page text does not contain "in winter".
    Given I am not logged in
    When I open the page "projects:alpha"
    Then the page text should contain "in winter"

  Scenario: A section the page does not have
    Fails with: The page has no section "Budget"; its sections: Project Alpha, Schedule, Team.
    Given I am not logged in
    When I open the page "projects:alpha"
    Then the page should have the section "Budget"

  Scenario: A page that may be read is not refused
    Fails with: The wiki did not refuse the page "projects:alpha"
    Given I am a logged in user with the "reader" user
    Then I should be refused access to the page "projects:alpha"

  Scenario: The editor may edit, so the page is not read only
    Fails with: The page "projects:alpha" is not read only: its editor opens.
    Given I am a logged in user with the "editor" user
    Then the page "projects:alpha" should be read only

  Scenario: The wrong account logged in
    Fails with: The page is logged in as "editor", not as the "reader" user (reader).
    Given I am a logged in user with the "editor" user
    Then I should be logged in with the "reader" user

  Scenario: A revision the history does not have
    Fails with: The history has no revision "Second draft"; it has: "Moved the start and added the team", "Added the schedule", "First draft".
    Given I am not logged in
    When I open the history of the page "projects:alpha"
    Then the history should list the revision "Second draft"

  Scenario: A count of revisions that is wrong
    Fails with: The history lists 3 revisions, not 4.
    Given I am not logged in
    When I open the history of the page "projects:alpha"
    Then the history should list 4 revisions

  Scenario: A newest revision that is another
    Fails with: The newest revision is "Moved the start and added the team", not "Added the schedule".
    Given I am not logged in
    When I open the history of the page "projects:alpha"
    Then the newest revision should be "Added the schedule"

  Scenario: A line the comparison does not show
    Fails with: The comparison does not show "in winter" added
    Given I am not logged in
    When I open the history of the page "projects:alpha"
    And I compare the revisions "First draft" and "Added the schedule"
    Then the changes should show "in winter" added

  Scenario: A page the search does not find
    Fails with: The search results do not list the page "projects:beta"; they list: projects:alpha.
    Given I am not logged in
    When I search for "schedule"
    Then the search results should list the page "projects:beta"

  Scenario: A page of a closed namespace in the sitemap
    Fails with: The sitemap does not list the page "projects:alpha"
    Given I am not logged in
    When I open the sitemap
    Then the sitemap should list the page "projects:alpha"

  Scenario: A file the namespace does not have
    Fails with: The namespace "projects" does not list the file "photo.png"; it lists: diagram.png.
    Given I am a logged in user with the "editor" user
    Then the namespace "projects" should list the file "photo.png"

  Scenario: A size the media file does not have
    Fails with: The media file shows "Width" as "128", not "64".
    Given I am a logged in user with the "editor" user
    When I open the media file "projects:diagram.png"
    Then the media file should show "Width" as "64"

  Scenario: An account the user manager does not list
    Fails with: The user manager does not list the account "nobody"; it lists: administrator, editor, reader.
    Given I am a logged in user with the "administrator" user
    When I open "User Manager" in the administration
    Then the user manager should list the account "nobody"

  Scenario: An access rule that is not set so
    Fails with: The access rule for "private:*" and "@ALL" is "None", not "Read".
    Given I am a logged in user with the "administrator" user
    When I open "Access Control List Management" in the administration
    Then the access rule for "private:*" and "@ALL" should be "Read"

  Scenario: A setting with another value
    Fails with: The setting "title" is "Webship test wiki", not "My wiki".
    Given I am a logged in user with the "administrator" user
    When I open "Configuration Settings" in the administration
    Then the setting "title" should be "My wiki"

  Scenario: An error the wiki does not show
    Fails with: The wiki shows no error "Action unknown: debug"; it shows: nothing.
    Given I am not logged in
    When I open the page "start"
    Then the wiki should show the error "Action unknown: debug"

  Scenario: A file the wiki serves
    Fails with: The wiki serves "/feed.php" (200).
    Given I am not logged in
    Then the wiki should not serve "/feed.php"
