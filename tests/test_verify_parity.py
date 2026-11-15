import json
import os
import sys
import tempfile
import unittest

# Ensure scripts directory is on sys.path
SCRIPTS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "scripts"))
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

from verify_parity import (
    DEFAULT_CSV_URL,
    DEFAULT_JSON_PATH,
    TARGET_PLANS,
    ParityResult,
    verify_parity,
    verify_parity_files,
)


class TestVerifyParity(unittest.TestCase):
    def setUp(self):
        self.sample_csv = (
            "Date,แผนเชิงรุก 20,แผนเชิงรุก 35,แผนเชิงรุก 65,แผนเชิงรุก 75,"
            "แผนเงินฝากและตราสารหนี้ระยะสั้น,แผนตราสารหนี้,แผนตราสารหนี้ต่างประเทศ,"
            "แผนหุ้นไทย,แผนหุ้นต่างประเทศ,แผนกองทุนอสังหาริมทรัพย์ไทย,แผนทองคำ,"
            "แผนกองทุนรวมวายุภักษ์,แผนการลงทุนตามหลักชะรีอะฮ์,แผนลงทุนพื้นฐานทั่วไป,แผนเกษียณสบายใจ 2569\n"
            "04/01/2017,10.0000,24.0148,15.1111,16.2222,11.0000,12.0000,13.0000,14.0000,15.0000,16.0000,10.5000,11.5000,12.5000,22.4963,10.1000\n"
            "05/01/2017,10.0100,24.0200,15.1200,16.2300,11.0100,12.0100,13.0100,14.0100,15.0100,16.0100,10.5100,11.5100,12.5100,22.5000,10.1100\n"
        )
        self.matching_json = [
            {
                "date": "2017-01-04",
                "plans": {
                    "แผนเชิงรุก 20": 10.0,
                    "แผนเชิงรุก 35": 24.0148,
                    "แผนเชิงรุก 65": 15.1111,
                    "แผนเชิงรุก 75": 16.2222,
                    "แผนเงินฝากและตราสารหนี้ระยะสั้น": 11.0,
                    "แผนตราสารหนี้": 12.0,
                    "แผนตราสารหนี้ต่างประเทศ": 13.0,
                    "แผนหุ้นไทย": 14.0,
                    "แผนหุ้นต่างประเทศ": 15.0,
                    "แผนกองทุนอสังหาริมทรัพย์ไทย": 16.0,
                    "แผนทองคำ": 10.5,
                    "แผนกองทุนรวมวายุภักษ์": 11.5,
                    "แผนการลงทุนตามหลักชะรีอะฮ์": 12.5,
                    "แผนลงทุนพื้นฐานทั่วไป": 22.4963,
                    "แผนเกษียณสบายใจ 2569": 10.1,
                },
            },
            {
                "date": "2017-01-05",
                "plans": {
                    "แผนเชิงรุก 20": 10.01,
                    "แผนเชิงรุก 35": 24.02,
                    "แผนเชิงรุก 65": 15.12,
                    "แผนเชิงรุก 75": 16.23,
                    "แผนเงินฝากและตราสารหนี้ระยะสั้น": 11.01,
                    "แผนตราสารหนี้": 12.01,
                    "แผนตราสารหนี้ต่างประเทศ": 13.01,
                    "แผนหุ้นไทย": 14.01,
                    "แผนหุ้นต่างประเทศ": 15.01,
                    "แผนกองทุนอสังหาริมทรัพย์ไทย": 16.01,
                    "แผนทองคำ": 10.51,
                    "แผนกองทุนรวมวายุภักษ์": 11.51,
                    "แผนการลงทุนตามหลักชะรีอะฮ์": 12.51,
                    "แผนลงทุนพื้นฐานทั่วไป": 22.5,
                    "แผนเกษียณสบายใจ 2569": 10.11,
                },
            },
        ]

    def test_parity_passes_when_json_and_csv_match(self):
        result = verify_parity(self.sample_csv, self.matching_json)
        self.assertTrue(result.is_parity)
        self.assertEqual(len(result.discrepancies), 0)
        self.assertEqual(result.rows_compared, 2)
        self.assertEqual(result.matching_fields, 30)
        self.assertEqual(result.total_fields, 30)
        self.assertIn("100% Parity Verified", result.summary)

    def test_parity_fails_when_value_is_altered(self):
        altered_json = [dict(r) for r in self.matching_json]
        altered_json[0] = {
            "date": "2017-01-04",
            "plans": dict(self.matching_json[0]["plans"]),
        }
        # Alter value of 'แผนเชิงรุก 35'
        altered_json[0]["plans"]["แผนเชิงรุก 35"] = 99.9999

        result = verify_parity(self.sample_csv, altered_json)
        self.assertFalse(result.is_parity)
        self.assertGreater(len(result.discrepancies), 0)
        self.assertTrue(
            any("แผนเชิงรุก 35" in d and "2017-01-04" in d for d in result.discrepancies)
        )

    def test_parity_fails_when_row_is_missing(self):
        # CSV has 2 rows, JSON has only 1 row
        partial_json = [self.matching_json[0]]
        result = verify_parity(self.sample_csv, partial_json)
        self.assertFalse(result.is_parity)
        self.assertGreater(len(result.discrepancies), 0)
        self.assertTrue(
            any("Row count mismatch" in d or "Missing date" in d for d in result.discrepancies)
        )

    def test_parity_with_null_values(self):
        csv_with_null = (
            "Date,แผนเชิงรุก 20,แผนเชิงรุก 35\n"
            "04/01/2017,,24.0148\n"
        )
        json_with_null = [
            {
                "date": "2017-01-04",
                "plans": {
                    "แผนเชิงรุก 20": None,
                    "แผนเชิงรุก 35": 24.0148,
                    "แผนเชิงรุก 65": None,
                    "แผนเชิงรุก 75": None,
                    "แผนเงินฝากและตราสารหนี้ระยะสั้น": None,
                    "แผนตราสารหนี้": None,
                    "แผนตราสารหนี้ต่างประเทศ": None,
                    "แผนหุ้นไทย": None,
                    "แผนหุ้นต่างประเทศ": None,
                    "แผนกองทุนอสังหาริมทรัพย์ไทย": None,
                    "แผนทองคำ": None,
                    "แผนกองทุนรวมวายุภักษ์": None,
                    "แผนการลงทุนตามหลักชะรีอะฮ์": None,
                    "แผนลงทุนพื้นฐานทั่วไป": None,
                    "แผนเกษียณสบายใจ 2569": None,
                },
            }
        ]
        result = verify_parity(csv_with_null, json_with_null)
        self.assertTrue(result.is_parity)
        self.assertEqual(len(result.discrepancies), 0)

    def test_parity_fails_when_null_mismatch(self):
        csv_with_null = (
            "Date,แผนเชิงรุก 20,แผนเชิงรุก 35\n"
            "04/01/2017,,24.0148\n"
        )
        json_with_val = [
            {
                "date": "2017-01-04",
                "plans": {
                    "แผนเชิงรุก 20": 10.0,  # CSV is None, JSON is 10.0
                    "แผนเชิงรุก 35": 24.0148,
                },
            }
        ]
        result = verify_parity(csv_with_null, json_with_val)
        self.assertFalse(result.is_parity)
        self.assertTrue(any("แผนเชิงรุก 20" in d for d in result.discrepancies))

    def test_parity_tolerance(self):
        # Difference within 1e-5 passes with default tolerance 1e-4
        json_within_tol = [
            {
                "date": "2017-01-04",
                "plans": dict(self.matching_json[0]["plans"]),
            },
            {
                "date": "2017-01-05",
                "plans": dict(self.matching_json[1]["plans"]),
            },
        ]
        json_within_tol[0]["plans"]["แผนเชิงรุก 35"] = 24.01480001
        res_pass = verify_parity(self.sample_csv, json_within_tol, tolerance=1e-4)
        self.assertTrue(res_pass.is_parity)

        # Difference of 0.001 exceeds tolerance 1e-4
        json_exceed_tol = [
            {
                "date": "2017-01-04",
                "plans": dict(self.matching_json[0]["plans"]),
            },
            {
                "date": "2017-01-05",
                "plans": dict(self.matching_json[1]["plans"]),
            },
        ]
        json_exceed_tol[0]["plans"]["แผนเชิงรุก 35"] = 24.0158
        res_fail = verify_parity(self.sample_csv, json_exceed_tol, tolerance=1e-4)
        self.assertFalse(res_fail.is_parity)

    def test_verify_parity_files(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            csv_path = os.path.join(tmpdir, "test.csv")
            json_path = os.path.join(tmpdir, "test.json")
            with open(csv_path, "w", encoding="utf-8") as f:
                f.write(self.sample_csv)
            with open(json_path, "w", encoding="utf-8") as f:
                json.dump(self.matching_json, f, ensure_ascii=False)

            result = verify_parity_files(csv_path=csv_path, json_path=json_path)
            self.assertTrue(result.is_parity)
            self.assertIn("✅ 100% Parity Verified: 2 rows and 15 plans match exactly.", result.summary)


if __name__ == "__main__":
    unittest.main()
