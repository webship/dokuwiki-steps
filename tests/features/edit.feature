@edit
Feature: Editing a page
  As an editor of the wiki
  I want to write a page with the toolbar, preview it and save it with a summary
  So that the team reads what changed and why

  Scenario: A new page is written, previewed and saved
    Given I am a logged in user with the "editor" user
    And the page "sandbox:note" does not exist
    When I edit the page "sandbox:note"
    And I set the wikitext to:
      """
      ====== Note ======

      A first line.
      word
      """
    And I select "word" in the editor
    And I press the "Bold Text" button of the toolbar
    Then the wikitext should contain "**word**"
    When I preview the page
    Then the preview should show "A first line."
    And the preview should not show "**word**"
    When I save the page with the summary "First note"
    Then the page should be created
    And the page heading should be "Note"
    And the page should be last modified by "editor"

  Scenario: A minor change is saved and marked in the history
    Given I am a logged in user with the "editor" user
    And the page "sandbox:note" has the text "A note with a tpyo." with the summary "First note"
    When I edit the page "sandbox:note"
    And I set the wikitext to "A note without a typo."
    And I save the page as a minor edit with the summary "Fixed a typo"
    Then the edit should be saved
    When I open the history of the page "sandbox:note"
    Then the history should list the revision "Fixed a typo" by "editor"
    And the revision "Fixed a typo" should be a minor change
    And the revision "First note" should not be a minor change

  Scenario: A section is edited alone and the wiki returns to it
    Given I am a logged in user with the "editor" user
    And the page "sandbox:sections" has the text:
      """
      ====== Sections ======

      Intro.

      ===== First =====

      One.

      ===== Second =====

      Two.
      """
    When I open the page "sandbox:sections"
    And I edit the section "Second"
    Then the wikitext should be "===== Second =====\n\nTwo."
    When I set the wikitext to "===== Second =====\n\nTwo, changed."
    And I save the page
    Then the edit should be saved
    And I should be at the section "Second"
    And the page text should contain "Two, changed."
    And the page text should contain "One."

  Scenario: Saving a text that did not change makes no revision
    Given I am a logged in user with the "editor" user
    And the page "sandbox:unchanged" has the text "Nothing changes here." with the summary "Only version"
    When I edit the page "sandbox:unchanged"
    And I save the page with the summary "No change"
    And I open the history of the page "sandbox:unchanged"
    Then the newest revision should be "Only version"
    And the history should not list the revision "No change"

  Scenario: An empty text deletes the page
    Given I am a logged in user with the "editor" user
    And the page "sandbox:gone" has the text "Soon gone." with the summary "Made"
    When I edit the page "sandbox:gone"
    And I set the wikitext to ""
    And I save the page with the summary "Removed"
    Then the page should not exist anymore

  Scenario: Cancelling leaves the page as it was
    Given I am a logged in user with the "editor" user
    And the page "sandbox:note" has the text "Kept as it is."
    When I edit the page "sandbox:note"
    And I set the wikitext to "Never saved."
    And I cancel the edit
    Then I should see the page "sandbox:note"
    And the page text should contain "Kept as it is."

  Scenario: Text with blocked words is refused and the editor keeps it
    Given I am a logged in user with the "editor" user
    And the page "sandbox:note" does not exist
    When I edit the page "sandbox:note"
    And I set the wikitext to "Buy wow gold here"
    And I save the page with the summary "Spam"
    Then the edit should be refused with "Your change was not saved because it contains blocked text (spam)."
    And the wikitext should be "Buy wow gold here"

  Scenario: A page another account is editing is locked
    Given I am a logged in user with the "editor" user
    And the page "sandbox:shared" has the text "Shared page."
    And another account is editing the page "sandbox:shared"
    When I edit the page "sandbox:shared"
    Then the page should be locked by "administrator"

  Scenario: The reader may not edit
    Given I am a logged in user with the "reader" user
    When I open the page "start"
    Then the page tools should offer "Show pagesource"
    And the page "start" should be read only
