"""Run PHPUnit with an ephemeral Laravel base, SQLite memory DB and no host environment."""
import base64
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix="autoserve-test-") as directory:
    base = Path(directory)
    for name in ("bootstrap/cache", "storage/framework/cache/data", "storage/framework/views",
                 "storage/framework/sessions", "storage/app/private", "storage/app/public",
                 "storage/logs", "public", "database"):
        (base / name).mkdir(parents=True, exist_ok=True)
    for name in ("public/assets", "app", "config", "routes", "resources", "database/migrations",
                 "database/seeders", "database/factories", "vendor"):
        (base / name).symlink_to(root / name, target_is_directory=True)
    for name in ("bootstrap/app.php", "bootstrap/providers.php", "composer.json"):
        shutil.copyfile(root / name, base / name)
    # No project .env, persistent DB, shared uploads, real worker or provider credentials.
    env = dict(PATH=os.environ["PATH"], APP_BASE_PATH=directory, APP_ENV="testing", TMPDIR=directory,
               APP_KEY="base64:" + base64.b64encode(os.urandom(32)).decode(),
               DB_CONNECTION="sqlite", DB_DATABASE=":memory:", MAIL_MAILER="array",
               LOG_CHANNEL="single", CACHE_STORE="array", SESSION_DRIVER="array",
               FILESYSTEM_DISK="local", QUEUE_CONNECTION="sync")
    result = subprocess.run([root / "vendor/bin/phpunit", "--do-not-cache-result", *sys.argv[1:]],
                            cwd=root, env=env)
    sys.exit(result.returncode)
