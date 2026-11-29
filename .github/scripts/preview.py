"""Publish the labelled PR's static artifact without running PR code in this job."""

import hashlib
import io
import json
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

LABEL = "deploy-preview"
BUILD_WORKFLOW = ".github/workflows/preview-build.yml"
COMMENT_MARKER = "<!-- automation-portfolio-preview -->"
WORKER_PREFIX = "automation-portfolio-preview-pr-"
WRANGLER = "wrangler@4.169.1"
MAX_ARCHIVE_BYTES = 25 * 1024 * 1024
MAX_SITE_BYTES = 100 * 1024 * 1024
MAX_FILES = 2_000
STATIC_EXTENSIONS = frozenset("""
    .avif .css .gif .html .ico .jpeg .jpg .js .json .mjs .pdf .png
    .svg .txt .webp .woff .woff2 .xml
""".split())
ARTIFACT_NAME = re.compile(r"preview-site-pr-([1-9][0-9]{0,9})")
PATH_PART = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]*")
COMMIT = re.compile(r"[a-f0-9]{40}")


def run(command, *, without=(), **options):
    env = {key: value for key, value in os.environ.items() if key not in without}
    return subprocess.run(command, check=True, env=env, **options)


def github(path, method="GET", body=None, *, raw=False):
    command = ["gh", "api", "--method", method, f"repos/{os.environ['GITHUB_REPOSITORY']}/{path}"]
    options = {}
    if body is not None:
        command += ["--input", "-"]
        options["input"] = json.dumps(body).encode()
    response = run(command, without=("CLOUDFLARE_API_TOKEN",), stdout=subprocess.PIPE, **options).stdout
    return response if raw else json.loads(response)


def pull_request(number):
    return github(f"pulls/{number}")


def wants_preview(pull):
    return (
        pull["state"] == "open"
        and pull["base"]["ref"] == "main"
        and any(label["name"] == LABEL for label in pull["labels"])
    )


def resolve(event_name, event):
    if event_name == "pull_request_target":
        return {"number": event["pull_request"]["number"]}

    build = event["workflow_run"]
    if (
        build["event"] != "pull_request"
        or build["conclusion"] != "success"
        or build["path"] != BUILD_WORKFLOW
        or build["repository"]["id"] != int(os.environ["GITHUB_REPOSITORY_ID"])
        or not COMMIT.fullmatch(build["head_sha"])
        or not build.get("head_repository")
    ):
        return {}

    artifacts = github(f"actions/runs/{build['id']}/artifacts?per_page=100")["artifacts"]
    candidates = [
        (artifact, match)
        for artifact in artifacts
        if not artifact["expired"] and (match := ARTIFACT_NAME.fullmatch(artifact["name"]))
    ]
    if not candidates:
        return {}
    if len(candidates) != 1:
        raise ValueError("Expected one PR preview artifact")

    artifact, match = candidates[0]
    number = int(match[1])
    pull = pull_request(number)
    head = pull["head"]
    if (
        pull["base"]["repo"]["id"] != build["repository"]["id"]
        or not wants_preview(pull)
        or not head.get("repo")
        or head["repo"]["id"] != build["head_repository"]["id"]
        or head["ref"] != build["head_branch"]
        or head["sha"] != build["head_sha"]
    ):
        print("Ignoring a build that no longer matches a labelled PR head.")
        return {}
    return {"number": number, "artifact": artifact["id"], "commit": head["sha"]}


def download_artifact(artifact_id):
    metadata = github(f"actions/artifacts/{artifact_id}")
    if metadata["expired"] or metadata["size_in_bytes"] > MAX_ARCHIVE_BYTES:
        raise ValueError("The preview artifact has expired or exceeds 25 MiB")
    data = github(f"actions/artifacts/{artifact_id}/zip", raw=True)
    digest = f"sha256:{hashlib.sha256(data).hexdigest()}"
    if len(data) > MAX_ARCHIVE_BYTES or digest != metadata.get("digest"):
        raise ValueError("The preview artifact failed its size or checksum check")
    return data


def extract_site(data, site):
    """Extract regular static files only. The archive is supplied by the PR."""
    site.mkdir()
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        members = archive.infolist()
        if len(members) > MAX_FILES or sum(member.file_size for member in members) > MAX_SITE_BYTES:
            raise ValueError("The preview artifact exceeds its file or expanded size limit")

        for member in members:
            parts = member.filename.rstrip("/").split("/")
            mode = stat.S_IFMT(member.external_attr >> 16)
            if member.filename != member.orig_filename or not all(PATH_PART.fullmatch(part) for part in parts):
                raise ValueError("The preview archive contains an invalid path")
            target = site.joinpath(*parts)
            if member.is_dir() and mode in (0, stat.S_IFDIR):
                target.mkdir(parents=True, exist_ok=True)
                continue
            if mode not in (0, stat.S_IFREG) or target.suffix.lower() not in STATIC_EXTENSIONS:
                raise ValueError("Only regular static files can be deployed as previews")
            target.parent.mkdir(parents=True, exist_ok=True)
            with archive.open(member) as source, target.open("xb") as destination:
                shutil.copyfileobj(source, destination)

    if not (site / "index.html").is_file():
        raise ValueError("The preview must contain a root index.html")


def update_comment(number, body, *, create=True):
    message = f"{COMMENT_MARKER}\n{body}"
    for comments in comment_pages(number):
        for comment in comments:
            author = comment.get("user") or {}
            if author.get("login") == "github-actions[bot]" and comment["body"].startswith(COMMENT_MARKER + "\n"):
                if comment["body"] != message:
                    github(f"issues/comments/{comment['id']}", "PATCH", {"body": message})
                return
    if create:
        github(f"issues/{number}/comments", "POST", {"body": message})


def comment_pages(number):
    page = 1
    while True:
        comments = github(f"issues/{number}/comments?per_page=100&page={page}")
        yield comments
        if len(comments) < 100:
            return
        page += 1


def cloudflare(path, method="GET"):
    account = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "")
    token = os.environ.get("CLOUDFLARE_API_TOKEN", "")
    if not re.fullmatch(r"[a-f0-9]{32}", account) or not token:
        raise ValueError("Configure the Cloudflare account ID and API token in the preview-host environment")

    request = urllib.request.Request(
        f"https://api.cloudflare.com/client/v4/accounts/{account}/workers/{path}",
        headers={"Authorization": f"Bearer {token}"},
        method=method,
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            payload = json.load(response)
    except urllib.error.HTTPError as error:
        if method == "DELETE" and error.code == 404:
            return None
        raise RuntimeError(f"Cloudflare {method} failed (HTTP {error.code})") from None
    if not payload["success"]:
        raise RuntimeError(f"Cloudflare {method} failed")
    return payload["result"]


def remove_preview(number, worker):
    cloudflare(f"scripts/{worker}", "DELETE")
    update_comment(number, "Preview removed. Add `deploy-preview` to an open PR to publish it again.", create=False)


def prepare_worker(directory, worker, commit):
    site = directory / "site"
    (site / "_headers").write_text(
        f"/*\n  X-Robots-Tag: noindex, nofollow\n  X-Preview-Commit: {commit}\n",
        encoding="utf8",
    )
    config = directory / "wrangler.json"
    config.write_text(json.dumps({
        "name": worker,
        "compatibility_date": "2025-04-01",
        "workers_dev": True,
        "preview_urls": False,
        "assets": {"directory": "./site", "html_handling": "auto-trailing-slash", "not_found_handling": "404-page"},
    }), encoding="utf8")
    return config


def workers_subdomain():
    result = cloudflare("subdomain") or {}
    subdomain = result.get("subdomain", "")
    if not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", subdomain):
        raise ValueError("Register a workers.dev subdomain in the preview account")
    return subdomain


def verify_served_commit(url, commit):
    request = urllib.request.Request(url + "?preview-commit=" + commit, method="HEAD")
    for attempt in range(6):
        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                if response.url == request.full_url and response.headers.get("X-Preview-Commit") == commit:
                    return
        except urllib.error.URLError:
            pass
        if attempt < 5:
            time.sleep(5)
    raise RuntimeError("The requested commit is not yet serving from the preview URL")


def reconcile(number, artifact, commit):
    worker = WORKER_PREFIX + str(number)
    pull = pull_request(number)
    if not wants_preview(pull):
        remove_preview(number, worker)
        return
    if not artifact or pull["head"]["sha"] != commit:
        print("The PR is still labelled and this event has no current build to publish.")
        return

    url = f"https://{worker}.{workers_subdomain()}.workers.dev/"
    with tempfile.TemporaryDirectory(dir=os.environ.get("RUNNER_TEMP")) as temporary:
        directory = Path(temporary)
        extract_site(download_artifact(artifact), directory / "site")
        config = prepare_worker(directory, worker, commit)
        env_without_tokens = ("GH_TOKEN", "GITHUB_TOKEN", "CLOUDFLARE_API_TOKEN")
        run(["npm", "install", "--prefix", str(directory), "--no-audit", "--no-fund", "--save-exact", WRANGLER],
            without=env_without_tokens)

        pull = pull_request(number)
        if not wants_preview(pull):
            remove_preview(number, worker)
            return
        if pull["head"]["sha"] != commit:
            print("A newer PR commit is available. Skipping this build.")
            return
        wrangler = directory / "node_modules" / ".bin" / "wrangler"
        run([str(wrangler), "deploy", "--config", str(config)],
            cwd=directory, without=("GH_TOKEN", "GITHUB_TOKEN"))

    verify_served_commit(url, commit)
    pull = pull_request(number)
    if not wants_preview(pull):
        remove_preview(number, worker)
    elif pull["head"]["sha"] == commit:
        update_comment(number, f"**Preview** · [Open preview]({url}) · commit `{commit[:12]}`")


def main():
    if sys.argv[1] == "resolve":
        event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf8"))
        outputs = resolve(os.environ["GITHUB_EVENT_NAME"], event)
        with Path(os.environ["GITHUB_OUTPUT"]).open("a", encoding="utf8") as file:
            for name, value in outputs.items():
                print(f"{name}={value}", file=file)
    elif sys.argv[1] == "reconcile":
        number = int(os.environ["PREVIEW_NUMBER"])
        artifact = os.environ.get("PREVIEW_ARTIFACT")
        commit = os.environ.get("PREVIEW_COMMIT", "")
        if number < 1 or (artifact and (not artifact.isdecimal() or not COMMIT.fullmatch(commit))):
            raise ValueError("Invalid deployment inputs")
        reconcile(number, artifact, commit)


if __name__ == "__main__":
    main()
