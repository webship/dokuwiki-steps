<?php
/**
 * A test wiki, set up and read from inside its web container (no database: the wiki keeps everything in files). Run
 * with the wiki's folder as the first argument and a command as the second; what a command needs (accounts and their
 * passwords) comes on stdin as JSON, never on the command line.
 *
 *   configure  the settings and the access rules a person sets in the wiki's installer, and the accounts given
 *              (stdin: {"title": "…", "accounts": [{"login", "name", "email", "password", "groups"}]}); install.php is
 *              removed, as the installer asks
 *   accounts   add the accounts given, or give them back their password, name, e-mail and groups (stdin as above)
 *   cancel     delete the accounts named (stdin: {"logins": ["…"]}): the wiki cannot suspend an account
 *   content    the sample content: the pages (some with several revisions, saved as "administrator" and "editor"), a
 *              media file, and the access rules of the private namespace
 *   counts     what the wiki holds, as JSON (a run must leave it as it found it)
 *   tidy       put back what a stopped run may leave behind: edit locks, drafts, the pages and files of the sandbox
 *              namespace
 */

if (PHP_SAPI !== 'cli') exit(1);
[$self, $dir, $command] = array_pad($argv, 3, '');
$dir = rtrim(realpath($dir) ?: '', '/');
if (!$dir || !is_file("$dir/doku.php")) {
    fwrite(STDERR, "No wiki at the folder given.\n");
    exit(1);
}
$input = in_array($command, ['configure', 'accounts', 'cancel'], true) ? json_decode(stream_get_contents(STDIN), true) : [];
if (!is_array($input)) $input = [];

/** The lines of users.auth.php, by login (comments and blank lines kept apart, in order). */
function read_users(string $file): array
{
    $head = [];
    $users = [];
    foreach (is_file($file) ? file($file, FILE_IGNORE_NEW_LINES) : [] as $line) {
        if ($line === '' || $line[0] === '#') {
            if (!$users) $head[] = $line;
            continue;
        }
        $users[explode(':', $line, 2)[0]] = $line;
    }
    if (!$head) $head = ['# users.auth.php', '# <?php exit()?>', '# login:passwordhash:Real Name:email:groups,comma,separated', ''];
    return [$head, $users];
}

/** Write users.auth.php with the accounts given added or replaced; refuses a field the file format cannot hold. */
function write_accounts(string $file, array $accounts, bool $replaceAll = false): int
{
    [$head, $users] = read_users($file);
    if ($replaceAll) $users = [];
    foreach ($accounts as $a) {
        $login = strtolower(trim((string)($a['login'] ?? '')));
        $password = (string)($a['password'] ?? '');
        $fields = [$login, (string)($a['name'] ?? $login), (string)($a['email'] ?? ''), (string)($a['groups'] ?? 'user')];
        if (!preg_match('/^[a-z0-9._-]+$/', $login) || strlen($password) < 8) {
            fwrite(STDERR, "An account needs a login of letters, digits, dots, dashes or underscores and a password of 8 characters or more.\n");
            return 1;
        }
        foreach ($fields as $f) {
            if (preg_match('/[:\n]/', $f)) {
                fwrite(STDERR, "A field of the account $login has a colon or a line break, which the accounts file cannot hold.\n");
                return 1;
            }
        }
        $users[$login] = implode(':', [$login, password_hash($password, PASSWORD_BCRYPT), $fields[1], $fields[2], $fields[3]]);
    }
    file_put_contents($file, implode("\n", array_merge($head, array_values($users))) . "\n");
    @chmod($file, 0640);
    return 0;
}

if ($command === 'configure') {
    $title = str_replace(["'", '\\', "\n"], '', (string)($input['title'] ?? 'Webship test wiki'));
    // The settings a person sets in the installer, and the wiki working offline (no update check).
    file_put_contents("$dir/conf/local.php", "<?php\n/* Written by the test wiki's build. */\n"
        . "\$conf['title'] = '$title';\n"
        . "\$conf['lang'] = 'en';\n"
        . "\$conf['license'] = 'cc-by-sa';\n"
        . "\$conf['useacl'] = 1;\n"
        . "\$conf['superuser'] = '@admin';\n"
        . "\$conf['updatecheck'] = 0;\n"
        . "\$conf['dnslookups'] = 0;\n");
    // Everybody reads; signed-in users (the "user" group) edit and upload.
    file_put_contents("$dir/conf/acl.auth.php", "# acl.auth.php\n# <?php exit()?>\n"
        . "*               @ALL          1\n"
        . "*               @user         8\n");
    $status = write_accounts("$dir/conf/users.auth.php", $input['accounts'] ?? [], true);
    if ($status) exit($status);
    @unlink("$dir/install.php");
    echo "Configured.\n";
    exit(0);
}

if ($command === 'accounts') {
    $status = write_accounts("$dir/conf/users.auth.php", $input['accounts'] ?? []);
    if (!$status) echo "Accounts written.\n";
    exit($status);
}

if ($command === 'cancel') {
    [$head, $users] = read_users("$dir/conf/users.auth.php");
    foreach ((array)($input['logins'] ?? []) as $login) unset($users[strtolower((string)$login)]);
    file_put_contents("$dir/conf/users.auth.php", implode("\n", array_merge($head, array_values($users))) . "\n");
    echo "Accounts deleted.\n";
    exit(0);
}

if (!defined('DOKU_INC')) define('DOKU_INC', "$dir/");
define('NOSESSION', 1);
require_once DOKU_INC . 'inc/init.php';

/** Save a page as an account, with a summary: a revision in its history. */
function save_as(string $user, string $id, string $text, string $summary, bool $minor = false): void
{
    global $INPUT;
    $INPUT->server->set('REMOTE_USER', $user);
    saveWikiText($id, $text, $summary, $minor);
    // Revisions are kept by the second.
    sleep(1);
}

if ($command === 'content') {
    // The private namespace: for the "user" group only.
    $acl = file_get_contents(DOKU_CONF . 'acl.auth.php');
    if (!str_contains($acl, 'private:*')) {
        file_put_contents(DOKU_CONF . 'acl.auth.php', rtrim($acl, "\n") . "\n"
            . "private:*       @ALL          0\n"
            . "private:*       @user         8\n");
    }
    save_as('administrator', 'start', <<<'TXT'
====== Welcome to the Webship test wiki ======

This wiki is the test site of a step pack. Its pages are made by the build.

===== Projects =====

The [[projects:start|projects]] namespace holds a page for each project: [[projects:alpha]] and [[projects:beta]].

===== Help =====

See the [[wiki:syntax|formatting syntax]] for how to write a page.

===== Contact =====

Write to the team at the [[projects:start|projects]] page.
TXT, 'Created the start page');
    save_as('administrator', 'projects:start', <<<'TXT'
====== Projects ======

  * [[alpha|Project Alpha]]
  * [[beta|Project Beta]]
TXT, 'Created the projects page');
    save_as('editor', 'projects:alpha', <<<'TXT'
====== Project Alpha ======

Project Alpha is the first project of the team.
TXT, 'First draft');
    save_as('editor', 'projects:alpha', <<<'TXT'
====== Project Alpha ======

Project Alpha is the first project of the team.

===== Schedule =====

The work starts in spring.
TXT, 'Added the schedule');
    save_as('administrator', 'projects:alpha', <<<'TXT'
====== Project Alpha ======

Project Alpha is the first project of the team.

===== Schedule =====

The work starts in summer.

===== Team =====

Three people work on it.
TXT, 'Moved the start and added the team');
    save_as('editor', 'projects:beta', <<<'TXT'
====== Project Beta ======

Project Beta follows Project Alpha.

{{projects:diagram.png|The diagram}}
TXT, 'Created the page');
    save_as('administrator', 'private:plans', <<<'TXT'
====== Plans ======

The plans for next year, for the team only.
TXT, 'Created the plans');
    // A media file in the projects namespace (the wiki's own logo, under another name).
    io_makeFileDir(mediaFN('projects:diagram.png'));
    copy(mediaFN('wiki:dokuwiki-128.png'), mediaFN('projects:diagram.png'));
    echo "Content made.\n";
    exit(0);
}

/** The ids of the pages (or media files) under a folder of the data, sorted. */
function ids(string $base, string $ext): array
{
    $out = [];
    if (!is_dir($base)) return $out;
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($base, FilesystemIterator::SKIP_DOTS));
    foreach ($it as $f) {
        if (!$f->isFile()) continue;
        $rel = substr($f->getPathname(), strlen($base) + 1);
        if ($ext && !str_ends_with($rel, $ext)) continue;
        $out[] = str_replace('/', ':', $ext ? substr($rel, 0, -strlen($ext)) : $rel);
    }
    sort($out);
    return $out;
}

if ($command === 'counts') {
    global $conf;
    echo json_encode([
        'pages' => implode(' ', ids($conf['datadir'], '.txt')),
        'media' => implode(' ', ids($conf['mediadir'], '')),
        'users' => implode(' ', array_keys(read_users(DOKU_CONF . 'users.auth.php')[1])),
        'acl' => md5_file(DOKU_CONF . 'acl.auth.php'),
        'settings' => md5_file(DOKU_CONF . 'local.php'),
        'locks' => count(glob($conf['lockdir'] . '/*.lock') ?: []),
        'drafts' => count(ids($conf['cachedir'], '.draft')),
    ]) . "\n";
    exit(0);
}

if ($command === 'tidy') {
    global $conf;
    // Edit locks and drafts left by a scenario that stopped in the editor.
    foreach (glob($conf['lockdir'] . '/*.lock') ?: [] as $f) @unlink($f);
    foreach (ids($conf['cachedir'], '.draft') as $d) @unlink($conf['cachedir'] . '/' . str_replace(':', '/', $d) . '.draft');
    // Pages and files a stopped scenario left in the sandbox namespace, with their history.
    foreach (['datadir', 'olddir', 'metadir', 'mediadir', 'mediaolddir', 'mediametadir'] as $k) {
        $d = $conf[$k] . '/sandbox';
        if (is_dir($d)) io_rmdir($d, true);
    }
    echo "Tidied.\n";
    exit(0);
}

fwrite(STDERR, "Unknown command: $command\n");
exit(1);
