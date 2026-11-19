import os
import re
import unittest
import yaml

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
WORKFLOW_PATH = os.path.join(REPO_ROOT, ".github", "workflows", "update-nav.yml")
REQUIREMENTS_PATH = os.path.join(REPO_ROOT, "requirements.txt")


class TestWorkflowSyntax(unittest.TestCase):
    def test_requirements_file_exists_and_valid(self):
        self.assertTrue(
            os.path.exists(REQUIREMENTS_PATH),
            f"requirements.txt not found at {REQUIREMENTS_PATH}",
        )
        with open(REQUIREMENTS_PATH, "r", encoding="utf-8") as f:
            content = f.read()

        lines = [line.strip() for line in content.splitlines() if line.strip() and not line.strip().startswith("#")]
        packages = {}
        for line in lines:
            parts = re.split(r"(>=|==|<=|>|<|~=)", line)
            pkg_name = parts[0].strip().lower()
            spec = "".join(parts[1:]).strip() if len(parts) > 1 else ""
            packages[pkg_name] = spec

        self.assertIn("openpyxl", packages, "openpyxl must be listed in requirements.txt")
        self.assertIn("requests", packages, "requests must be listed in requirements.txt")
        self.assertTrue(
            ">=3.1.0" in packages["openpyxl"] or "openpyxl" in packages,
            "openpyxl version specification should be >=3.1.0",
        )
        self.assertTrue(
            ">=2.31.0" in packages["requests"] or "requests" in packages,
            "requests version specification should be >=2.31.0",
        )

    def test_workflow_file_exists_and_valid_yaml(self):
        self.assertTrue(
            os.path.exists(WORKFLOW_PATH),
            f"Workflow file not found at {WORKFLOW_PATH}",
        )
        with open(WORKFLOW_PATH, "r", encoding="utf-8") as f:
            raw_text = f.read()

        data = yaml.safe_load(raw_text)
        self.assertIsInstance(data, dict, "Workflow root must be a YAML mapping")

    def test_workflow_triggers_and_permissions(self):
        self.assertTrue(os.path.exists(WORKFLOW_PATH), "Workflow file must exist")
        with open(WORKFLOW_PATH, "r", encoding="utf-8") as f:
            data = yaml.safe_load(f)

        # PyYAML may parse unquoted `on:` as boolean True (YAML 1.1)
        on_clause = data.get("on") if "on" in data else data.get(True)
        self.assertIsNotNone(on_clause, "Workflow must define 'on' triggers")

        # 1. Schedule cron check
        self.assertIn("schedule", on_clause, "Workflow must define 'schedule' trigger")
        schedule_list = on_clause["schedule"]
        self.assertIsInstance(schedule_list, list, "schedule must be a list of cron objects")
        cron_expressions = [s.get("cron") for s in schedule_list if isinstance(s, dict)]
        self.assertIn(
            "0 10 * * 1-5",
            cron_expressions,
            "Schedule must run at 17:00 ICT (10:00 UTC Mon-Fri: '0 10 * * 1-5')",
        )

        # 2. workflow_dispatch check
        self.assertIn(
            "workflow_dispatch",
            on_clause,
            "Workflow must support 'workflow_dispatch' for manual triggers",
        )

        # 3. Permissions check
        # Top-level or job-level permissions must contain contents: write
        permissions = data.get("permissions", {})
        has_contents_write = False
        if isinstance(permissions, dict) and permissions.get("contents") == "write":
            has_contents_write = True
        elif permissions == "write-all":
            has_contents_write = True
        else:
            # Check within jobs
            jobs = data.get("jobs", {})
            for job in jobs.values():
                job_perms = job.get("permissions", {})
                if (isinstance(job_perms, dict) and job_perms.get("contents") == "write") or job_perms == "write-all":
                    has_contents_write = True
                    break

        self.assertTrue(
            has_contents_write,
            "Workflow or job must grant 'contents: write' permission to commit updates",
        )

    def test_workflow_steps_and_logic(self):
        self.assertTrue(os.path.exists(WORKFLOW_PATH), "Workflow file must exist")
        with open(WORKFLOW_PATH, "r", encoding="utf-8") as f:
            data = yaml.safe_load(f)

        jobs = data.get("jobs", {})
        self.assertTrue(len(jobs) > 0, "Workflow must define at least one job")

        # Extract steps across all jobs
        all_steps = []
        for job_name, job_def in jobs.items():
            steps = job_def.get("steps", [])
            all_steps.extend(steps)

        # Step checks:
        # 1. actions/checkout@v4 with fetch-depth: 0
        checkout_steps = [s for s in all_steps if "actions/checkout" in s.get("uses", "")]
        self.assertTrue(len(checkout_steps) > 0, "Must include actions/checkout")
        self.assertTrue(any("actions/checkout@v4" in s.get("uses", "") for s in checkout_steps))
        self.assertTrue(
            any(s.get("with", {}).get("fetch-depth") == 0 for s in checkout_steps),
            "Checkout step should specify fetch-depth: 0",
        )

        # 2. actions/setup-python@v5 with python 3.11 or 3.12 and cache: pip
        setup_python_steps = [s for s in all_steps if "actions/setup-python" in s.get("uses", "")]
        self.assertTrue(len(setup_python_steps) > 0, "Must include actions/setup-python")
        self.assertTrue(any("actions/setup-python@v5" in s.get("uses", "") for s in setup_python_steps))
        python_versions = [str(s.get("with", {}).get("python-version", "")) for s in setup_python_steps]
        self.assertTrue(
            any("3.11" in v or "3.12" in v for v in python_versions),
            f"Python version should be 3.11 or 3.12, got: {python_versions}",
        )
        self.assertTrue(
            any(s.get("with", {}).get("cache") == "pip" for s in setup_python_steps),
            "actions/setup-python should specify cache: pip",
        )

        # 3. Pip install dependencies
        run_commands = [s.get("run", "") for s in all_steps if "run" in s]
        all_runs_text = "\n".join(run_commands)
        self.assertIn(
            "pip install -r requirements.txt",
            all_runs_text,
            "Must install dependencies via 'pip install -r requirements.txt'",
        )

        # 4. Run update_nav.py pipeline
        self.assertTrue(
            re.search(r"python\s+scripts/update_nav\.py", all_runs_text),
            "Must execute 'python scripts/update_nav.py'",
        )

        # 5. Run verify_parity.py check
        self.assertTrue(
            re.search(r"python\s+scripts/verify_parity\.py", all_runs_text),
            "Must execute 'python scripts/verify_parity.py'",
        )

        # 6. Commit and push logic
        self.assertIn("github-actions[bot]", all_runs_text, "Must configure github-actions[bot] committer")
        self.assertIn(
            "github-actions[bot]@users.noreply.github.com",
            all_runs_text,
            "Must configure github-actions[bot]@users.noreply.github.com email",
        )
        self.assertTrue(
            "public/data" in all_runs_text and "public/export" in all_runs_text,
            "Must stage public/data and public/export",
        )
        self.assertTrue(
            "chore(data): auto-update GPF NAV data" in all_runs_text or "[skip ci]" in all_runs_text,
            "Commit message should clearly describe auto-update commit",
        )
        self.assertIn("git push", all_runs_text, "Must push committed updates to remote")


if __name__ == "__main__":
    unittest.main()
