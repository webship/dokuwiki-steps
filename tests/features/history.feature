@history
Feature: Old revisions, the diff and recent changes
  As a member of the wiki
  I want to see who changed a page, what changed and when
  So that I can follow the work and undo a mistake

  Scenario: The history names each revision, its summary and its account
    Given I am not logged in
    When I open the history of the page "projects:alpha"
    Then the history should list 3 revisions
    And the history should list the revision "First draft" by "editor"
    And the history should list the revision "Moved the start and added the team" by "administrator"

  Scenario: Two revisions are compared side by side and inline
    Given I am not logged in
    When I open the history of the page "projects:alpha"
    And I compare the revisions "First draft" and "Added the schedule"
    Then the comparison should be between "First draft" and "Added the schedule"
    And the changes should show "===== Schedule =====" added
    When I show the differences inline
    Then the changes should show "The work starts in spring." added

  Scenario: A revision is compared with the current text
    Given I am not logged in
    When I open the history of the page "projects:alpha"
    And I compare the revision "Added the schedule" with the current one
    Then the changes should show "The work starts in spring." removed
    And the changes should show "The work starts in summer." added

  Scenario: An old revision is shown and restored
    Given I am a logged in user with the "editor" user
    And the page "sandbox:history" has the text "First version." with the summary "First version"
    And the page "sandbox:history" has the text "Second version." with the summary "Second version"
    When I open the history of the page "sandbox:history"
    And I open the revision "First version"
    Then I should see an old revision of the page
    And the page text should contain "First version."
    When I restore this revision
    Then I should not see an old revision of the page
    And the page text should contain "First version."
    When I open the history of the page "sandbox:history"
    Then the history should list the revision "Second version" by "administrator"

  Scenario: Recent changes show a change as it is saved
    Given I am a logged in user with the "editor" user
    And the page "sandbox:recent" does not exist
    When I edit the page "sandbox:recent"
    And I set the wikitext to "A recent change."
    And I save the page with the summary "Recent note"
    And I open the recent changes of pages
    Then the recent changes should show a change to "sandbox:recent" with the summary "Recent note" by "editor"

  Scenario: Recent changes list only what the account may read
    Given I am not logged in
    When I open the recent changes
    Then the recent changes should show a change to "projects:alpha" with the summary "Moved the start and added the team"
    And the recent changes should not show a change to "private:plans"
