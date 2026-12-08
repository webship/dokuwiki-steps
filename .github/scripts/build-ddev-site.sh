#!/usr/bin/env bash
# Build the test wiki of this pack in a DDEV project, as the Webship Workspace's DokuWiki plugin builds one: the wiki at
# the release pinned below (its archive checked against the digest of the release), on a php project (Apache, PHP 8.4)
# with no database (the wiki keeps everything in files), the default template; the build writes the settings, the
# access rules and the accounts of the suite (no installer), then the pages (some with several revisions) and a media
# file, and builds the search index. It is what CI runs; on a machine with Docker and DDEV it makes the same wiki.
#
#   SITE_DIR=<folder>   where the project goes (default: ../dokuwiki-site beside the pack)
#   COUNTS_ONLY=1       build nothing: print what the wiki holds, one count a line (a run must leave them as it found them)
#   TIDY_ONLY=1         build nothing: put back what a stopped run may leave (edit locks, drafts, the sandbox namespace)
#
# The wiki answers at https://dokuwikisteps.ddev.site, the address cucumber.js opens by default.
set -euo pipefail

PACK="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-${PACK}/../dokuwiki-site}"
NAME=dokuwikisteps
URL="https://${NAME}.ddev.site"
RELEASE=2026-07-14c
SHA256=7e9b4dcb5ecb91a57f71b9b77dcec7bcf929959881464796611349ed1d183176
FILES=files
PASSWORD='dD.123123ddd'

# The site script in the web container; what is piped in reaches it.
site() {
  ( cd "${SITE_DIR}" && ddev exec "php /var/www/html/${FILES}/dokuwiki-site.php /var/www/html/web $1" )
}
# The accounts of the suite, on the site script's input: administrator (the admin group, the superuser), editor (the
# user group: edits and uploads) and reader (the readers group: reads only).
answers() {
  python3 -c 'import json, sys
p = sys.argv[1]
print(json.dumps({"title": "Webship test wiki", "accounts": [
    {"login": "administrator", "name": "Administrator", "email": "administrator@example.com", "password": p, "groups": "admin,user"},
    {"login": "editor", "name": "Editor", "email": "editor@example.com", "password": p, "groups": "user"},
    {"login": "reader", "name": "Reader", "email": "reader@example.com", "password": p, "groups": "readers"}]}))' "${PASSWORD}"
}

if [ "${COUNTS_ONLY:-}" = 1 ] ; then
  site counts < /dev/null | tr -d '\r' | grep '^{' | python3 -c 'import json, sys
for k, v in sorted(json.load(sys.stdin).items()): print("%s: %s" % (k, v))'
  exit 0
fi
if [ "${TIDY_ONLY:-}" = 1 ] ; then
  site tidy < /dev/null
  exit 0
fi

mkdir -p "${SITE_DIR}/${FILES}" "${SITE_DIR}/.ddev"
SITE_DIR="$(cd "${SITE_DIR}" && pwd)"
cd "${SITE_DIR}"

echo "Fetching the wiki ${RELEASE}."
for i in 1 2 3 4 5 ; do
  curl -fsSL --retry 3 -o "${FILES}/release.tgz" "https://github.com/dokuwiki/dokuwiki/releases/download/release-${RELEASE}/dokuwiki-${RELEASE}.tgz" && break
  [ "${i}" = 5 ] && exit 1 ; sleep 5
done
echo "${SHA256}  ${FILES}/release.tgz" | sha256sum -c --quiet -
rm -rf release web && mkdir release && tar -xzf "${FILES}/release.tgz" -C release && mv "release/dokuwiki-${RELEASE}" web && rm -rf release "${FILES}/release.tgz"

ddev config --project-type=php --project-name="${NAME}" --docroot=web --php-version=8.4 --webserver-type=apache-fpm --omit-containers=db < /dev/null
# The web container never takes more than 1 GB.
cat > .ddev/docker-compose.memory.yaml <<'YAML'
services:
  web:
    mem_limit: 1g
YAML
cp "${PACK}/site/dokuwiki-site.php" "${FILES}/"

echo "Starting the project."
ddev start -y < /dev/null

echo "The settings, the access rules and the accounts of the suite."
answers | site configure
echo "The pages, their revisions, the media file and the access rules of the private namespace."
site content < /dev/null
echo "The search index."
ddev exec "php /var/www/html/web/bin/indexer.php -q" < /dev/null

echo "The wiki: ${URL}"
[ -n "${GITHUB_ENV:-}" ] && echo "LAUNCH_URL=${URL}" >> "${GITHUB_ENV}"
exit 0
