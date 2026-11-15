import json
import os
import sys
import tempfile
import unittest

# Ensure scripts directory is on sys.path
SCRIPTS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "scripts"))
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

from seed_history import (
    DEFAULT_CSV_URL,
    TARGET_PLANS,
    normalize_date,
    parse_csv_content,
    seed_history,
)


class TestSeedHistory(unittest.TestCase):
    def test_target_plans_contains_15_plans(self):
        self.assertEqual(len(TARGET_PLANS), 15)
        self.assertIn("แผนเชิงรุก 20", TARGET_PLANS)
        self.assertIn("แผนเชิงรุก 35", TARGET_PLANS)
        self.assertIn("แผนเชิงรุก 65", TARGET_PLANS)
        self.assertIn("แผนเชิงรุก 75", TARGET_PLANS)
        self.assertIn("แผนเงินฝากและตราสารหนี้ระยะสั้น", TARGET_PLANS)
        self.assertIn("แผนตราสารหนี้", TARGET_PLANS)
        self.assertIn("แผนตราสารหนี้ต่างประเทศ", TARGET_PLANS)
        self.assertIn("แผนหุ้นไทย", TARGET_PLANS)
        self.assertIn("แผนหุ้นต่างประเทศ", TARGET_PLANS)
        self.assertIn("แผนกองทุนอสังหาริมทรัพย์ไทย", TARGET_PLANS)
        self.assertIn("แผนทองคำ", TARGET_PLANS)
        self.assertIn("แผนกองทุนรวมวายุภักษ์", TARGET_PLANS)
        self.assertIn("แผนการลงทุนตามหลักชะรีอะฮ์", TARGET_PLANS)
        self.assertIn("แผนลงทุนพื้นฐานทั่วไป", TARGET_PLANS)
        self.assertIn("แผนเกษียณสบายใจ 2569", TARGET_PLANS)

    def test_normalize_date_gregorian_dd_mm_yyyy(self):
        self.assertEqual(normalize_date("04/01/2017"), "2017-01-04")
        self.assertEqual(normalize_date("31/12/2023"), "2023-12-31")

    def test_normalize_date_iso_yyyy_mm_dd(self):
        self.assertEqual(normalize_date("2026-11-11"), "2026-11-11")
        self.assertEqual(normalize_date("2017-01-04"), "2017-01-04")

    def test_normalize_date_buddhist_era(self):
        # 2560 B.E. = 2017 C.E.
        self.assertEqual(normalize_date("04/01/2560"), "2017-01-04")
        # 2569 B.E. = 2026 C.E.
        self.assertEqual(normalize_date("2569-11-11"), "2026-11-11")

    def test_normalize_date_invalid_raises(self):
        with self.assertRaises(ValueError):
            normalize_date("invalid-date")
        with self.assertRaises(ValueError):
            normalize_date("")

    def test_parse_csv_content_sorting_and_nulls(self):
        # Sample CSV with 2 rows in reverse order, missing plans, and extra reserve fund column
        sample_csv = (
            "Date,แผนเชิงรุก 35,แผนลงทุนพื้นฐานทั่วไป,แผนทองคำ,ไม่รวมเงินสำรอง (บาท)\n"
            "10/01/2017,24.0391,22.5110,,\n"
            "04/01/2017,24.0148,,10.5000,\"361,769,760,032\"\n"
        )
        records = parse_csv_content(sample_csv)

        # Must have 2 records, sorted chronologically (2017-01-04 before 2017-01-10)
        self.assertEqual(len(records), 2)
        self.assertEqual(records[0]["date"], "2017-01-04")
        self.assertEqual(records[1]["date"], "2017-01-10")

        # Check values in record 0 (2017-01-04)
        plans_0 = records[0]["plans"]
        self.assertEqual(plans_0["แผนเชิงรุก 35"], 24.0148)
        self.assertIsNone(plans_0["แผนลงทุนพื้นฐานทั่วไป"])
        self.assertEqual(plans_0["แผนทองคำ"], 10.5)
        # All 15 plans should be present in the dict
        self.assertEqual(len(plans_0), 15)
        self.assertIsNone(plans_0["แผนเชิงรุก 20"])

        # Check values in record 1 (2017-01-10)
        plans_1 = records[1]["plans"]
        self.assertEqual(plans_1["แผนเชิงรุก 35"], 24.0391)
        self.assertEqual(plans_1["แผนลงทุนพื้นฐานทั่วไป"], 22.511)
        self.assertIsNone(plans_1["แผนทองคำ"])

    def test_seed_history_writes_valid_json_file(self):
        sample_csv = (
            "Date,แผนเชิงรุก 35,แผนลงทุนพื้นฐานทั่วไป\n"
            "04/01/2017,24.0148,22.4963\n"
        )
        with tempfile.TemporaryDirectory() as tmpdir:
            out_path = os.path.join(tmpdir, "public", "data", "nav_history.json")
            result = seed_history(output_path=out_path, csv_content=sample_csv)

            self.assertTrue(os.path.exists(out_path))
            with open(out_path, "r", encoding="utf-8") as f:
                loaded = json.load(f)

            self.assertEqual(loaded, result)
            self.assertEqual(len(loaded), 1)
            self.assertEqual(loaded[0]["date"], "2017-01-04")
            self.assertEqual(loaded[0]["plans"]["แผนเชิงรุก 35"], 24.0148)


if __name__ == "__main__":
    unittest.main()
