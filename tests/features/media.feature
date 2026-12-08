@media
Feature: The media manager
  As an editor of the wiki
  I want to upload pictures and files to a namespace
  So that the pages can show them

  Scenario: A picture is uploaded and listed with its details
    Given I am a logged in user with the "editor" user
    When I upload the file "upload-test.png" to the namespace "sandbox"
    Then the upload should succeed
    And the namespace "sandbox" should list the file "upload-test.png"
    When I open the media file "sandbox:upload-test.png"
    Then the media file should show "Width" as "64"
    And the media file should show "Height" as "48"
    And the media file should not offer "Delete"
    When I open the recent changes of media files
    Then the recent changes should show a change to "sandbox:upload-test.png" by "editor"

  Scenario: A file that exists is not replaced
    Given I am a logged in user with the "editor" user
    When I upload the file "upload-test.png" to the namespace "projects" as "diagram.png"
    Then the upload should be refused with "File already exists. Nothing done."

  Scenario: A forbidden extension is refused
    Given I am a logged in user with the "editor" user
    When I upload the file "not-allowed.exe" to the namespace "sandbox"
    Then the upload should be refused with "Upload denied. This file extension is forbidden!"
    And the namespace "sandbox" should not list the file "not-allowed.exe"

  Scenario: The administrator deletes a file
    Given I am a logged in user with the "administrator" user
    When I upload the file "upload-test.png" to the namespace "sandbox" as "delete-me.png"
    Then the upload should succeed
    When I open the media file "sandbox:delete-me.png"
    Then the media file should offer "Delete"
    When I delete the media file
    Then the wiki should show the success "has been deleted"
    And the namespace "sandbox" should not list the file "delete-me.png"

  Scenario: The reader may not upload
    Given I am a logged in user with the "reader" user
    When I open the media manager at the namespace "projects"
    Then the namespace "projects" should list the file "diagram.png"
    And the media manager should not offer the upload to the namespace "projects"
