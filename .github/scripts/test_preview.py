import io
import json
import os
import stat
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import DEFAULT, patch

import preview

SHA = "a" * 40
OTHER_SHA = "b" * 40


def pull_request(*, commit=SHA, labelled=True, state="open", repo_id=77):
    return {
        "state": state,
        "labels": [{"name": preview.LABEL}] if labelled else [],
        "base": {"ref": "main", "repo": {"id": 10}},
        "head": {"ref": "feature", "sha": commit, "repo": {"id": repo_id}},
    }


def build_event():
    return {
        "workflow_run": {
            "id": 5,
            "event": "pull_request",
            "conclusion": "success",
            "path": preview.BUILD_WORKFLOW,
            "repository": {"id": 10},
            "head_repository": {"id": 77},
            "head_branch": "feature",
            "head_sha": SHA,
            "pull_requests": [],
        }
    }


def make_zip(files):
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w") as archive:
        for name, data in files:
            archive.writestr(name, data)
    return stream.getvalue()


class ResolvePreview(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, {"GITHUB_REPOSITORY_ID": "10"})
        self.env.start()
        self.addCleanup(self.env.stop)
        self.artifact = {"id": 81, "name": "preview-site-pr-12", "expired": False}

    def resolve_fork(self, current):
        with patch.object(preview, "github", return_value={"artifacts": [self.artifact]}) as api, \
             patch.object(preview, "pull_request", return_value=current) as get_pull:
            result = preview.resolve("workflow_run", build_event())
        api.assert_called_once_with("actions/runs/5/artifacts?per_page=100")
        get_pull.assert_called_once_with(12)
        return result

    def test_fork_is_resolved_even_when_run_has_no_linked_prs(self):
        self.assertEqual(self.resolve_fork(pull_request()), {"number": 12, "artifact": 81, "commit": SHA})

    def test_stale_unlabelled_closed_and_wrong_fork_builds_are_ignored(self):
        cases = [pull_request(commit=OTHER_SHA), pull_request(labelled=False),
                 pull_request(state="closed"), pull_request(repo_id=78)]
        for case in cases:
            with self.subTest(case=case):
                self.assertEqual(self.resolve_fork(case), {})

    def test_skipped_build_without_artifact_is_ignored(self):
        with patch.object(preview, "github", return_value={"artifacts": []}):
            self.assertEqual(preview.resolve("workflow_run", build_event()), {})

    def test_cleanup_uses_pr_number_from_the_event(self):
        self.assertEqual(preview.resolve("pull_request_target", {"pull_request": {"number": 12}}), {"number": 12})


class PreviewArtifact(unittest.TestCase):
    def test_valid_static_site_has_no_worker_entrypoint(self):
        data = make_zip([("index.html", "<h1>Preview</h1>"), ("lab/example/index.html", "Example")])
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            site = directory / "site"
            preview.extract_site(data, site)
            config = json.loads(preview.prepare_worker(directory, "preview-pr-12", SHA).read_text())
            self.assertTrue((site / "lab/example/index.html").is_file())
            self.assertNotIn("main", config)
            self.assertNotIn("routes", config)
            self.assertIn(f"X-Preview-Commit: {SHA}", (site / "_headers").read_text())

    def test_unsafe_or_nonstatic_entries_are_rejected(self):
        symbolic_link = zipfile.ZipInfo("example.js")
        symbolic_link.external_attr = stat.S_IFLNK << 16
        for name in ("../example.html", "/example.html", "assets\\example.html", "_headers",
                     "_worker.js", "example.py", symbolic_link):
            with self.subTest(name=name), tempfile.TemporaryDirectory() as temporary:
                data = make_zip([("index.html", "Preview"), (name, "fixture")])
                with self.assertRaises(ValueError):
                    preview.extract_site(data, Path(temporary) / "site")

    def test_download_rejects_a_mismatched_checksum(self):
        metadata = {"size_in_bytes": 10, "expired": False, "digest": "sha256:" + SHA}
        with patch.object(preview, "github", side_effect=[metadata, b"test data"]):
            with self.assertRaisesRegex(ValueError, "checksum"):
                preview.download_artifact("81")


class ReconcilePreview(unittest.TestCase):
    def test_current_build_is_deployed_then_verified_before_the_comment(self):
        data = make_zip([("index.html", "Example")])
        url = "https://automation-portfolio-preview-pr-12.example.workers.dev/"
        with patch.object(preview, "pull_request", return_value=pull_request()), \
             patch.object(preview, "workers_subdomain", return_value="example"), \
             patch.object(preview, "download_artifact", return_value=data), \
             patch.multiple(preview, run=DEFAULT, verify_served_commit=DEFAULT, update_comment=DEFAULT) as calls:
            preview.reconcile(12, "81", SHA)
        install, deploy = calls["run"].call_args_list
        self.assertIn("CLOUDFLARE_API_TOKEN", install.kwargs["without"])
        self.assertIn("GH_TOKEN", deploy.kwargs["without"])
        self.assertEqual(deploy.args[0][1], "deploy")
        calls["verify_served_commit"].assert_called_once_with(url, SHA)
        self.assertIn(url, calls["update_comment"].call_args.args[1])

    def test_unlabelled_pr_removes_the_worker(self):
        with patch.object(preview, "pull_request", return_value=pull_request(labelled=False)), \
             patch.object(preview, "remove_preview") as remove:
            preview.reconcile(12, "81", SHA)
        remove.assert_called_once_with(12, "automation-portfolio-preview-pr-12")

    def test_removal_event_queued_before_relabelling_leaves_the_worker(self):
        with patch.object(preview, "pull_request", return_value=pull_request()), \
             patch.object(preview, "remove_preview") as remove:
            preview.reconcile(12, "", "")
        remove.assert_not_called()

    def test_head_is_checked_again_after_cli_installation(self):
        data = make_zip([("index.html", "Example")])
        with patch.object(preview, "pull_request", side_effect=[pull_request(), pull_request(commit=OTHER_SHA)]), \
             patch.object(preview, "workers_subdomain", return_value="example"), \
             patch.object(preview, "download_artifact", return_value=data), \
             patch.object(preview, "run") as command, \
             patch.object(preview, "update_comment") as comment:
            preview.reconcile(12, "81", SHA)
        command.assert_called_once()
        self.assertEqual(command.call_args.args[0][:2], ["npm", "install"])
        comment.assert_not_called()

    def test_existing_bot_comment_is_updated(self):
        marker = preview.COMMENT_MARKER
        comments = [
            {"id": 1, "user": {"login": "someone"}, "body": f"{marker}\nExample"},
            {"id": 2, "user": None, "body": "Example"},
            {"id": 3, "user": {"login": "github-actions[bot]"}, "body": f"{marker}\nOld preview"},
        ]
        with patch.object(preview, "github", side_effect=[comments, {}]) as api:
            preview.update_comment(12, "New preview")
        api.assert_called_with("issues/comments/3", "PATCH", {"body": f"{marker}\nNew preview"})

    def test_cleanup_does_not_create_a_comment(self):
        with patch.object(preview, "github", return_value=[]) as api:
            preview.update_comment(12, "Preview removed", create=False)
        api.assert_called_once()


if __name__ == "__main__":
    unittest.main()
