import datetime
import json
import os
import sys
import tempfile
import unittest

# Ensure scripts directory is on sys.path
SCRIPTS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "scripts"))
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

from update_nav import (
    LOOKBACK_DELTAS,
    PLAN_CATEGORIES,
    PLAN_COLORS,
    TARGET_PLANS,
    calculate_cagr,
    calculate_returns,
    downsample_unified_indices,
    find_baseline_record,
    generate_nav_chart,
    generate_nav_summary,
    ingest_new_records,
    update_nav,
)


class TestAnalytics(unittest.TestCase):
    def setUp(self):
        # Create a synthetic dataset of trading days
        # Base date: 2026-11-11
        # Let's create mock records covering > 5 years (2021 to 2026)
        self.sample_records = [
            # 5Y baseline (~ 2021-11-10)
            {
                "date": "2021-11-10",
                "plans": {
                    "แผนเชิงรุก 35": 20.0,
                    "แผนหุ้นไทย": 15.0,
                    "แผนกองทุนรวมวายุภักษ์": None,  # Not active yet
                },
            },
            # 3Y baseline (~ 2023-11-12, Saturday/Sunday -> preceding Friday 2023-11-10)
            {
                "date": "2023-11-10",
                "plans": {
                    "แผนเชิงรุก 35": 25.0,
                    "แผนหุ้นไทย": 18.0,
                    "แผนกองทุนรวมวายุภักษ์": None,  # Not active yet
                },
            },
            # 1Y baseline (~ 2025-11-11)
            {
                "date": "2025-11-11",
                "plans": {
                    "แผนเชิงรุก 35": 27.5,
                    "แผนหุ้นไทย": 19.5,
                    "แผนกองทุนรวมวายุภักษ์": 9.8,
                },
            },
            # YTD baseline (last trading day of 2025: 2025-12-30)
            {
                "date": "2025-12-30",
                "plans": {
                    "แผนเชิงรุก 35": 28.0,
                    "แผนหุ้นไทย": 20.0,
                    "แผนกองทุนรวมวายุภักษ์": 10.0,  # Now active
                },
            },
            # 6M baseline (~ 2026-05-13)
            {
                "date": "2026-05-13",
                "plans": {
                    "แผนเชิงรุก 35": 30.0,
                    "แผนหุ้นไทย": 21.0,
                    "แผนกองทุนรวมวายุภักษ์": 10.5,
                },
            },
            # 3M baseline (~ 2026-08-12)
            {
                "date": "2026-08-12",
                "plans": {
                    "แผนเชิงรุก 35": 32.0,
                    "แผนหุ้นไทย": 22.0,
                    "แผนกองทุนรวมวายุภักษ์": 11.0,
                },
            },
            # 1M baseline (~ 2026-10-12)
            {
                "date": "2026-10-12",
                "plans": {
                    "แผนเชิงรุก 35": 34.0,
                    "แผนหุ้นไทย": 23.0,
                    "แผนกองทุนรวมวายุภักษ์": 11.5,
                },
            },
            # ATH day
            {
                "date": "2026-11-05",
                "plans": {
                    "แผนเชิงรุก 35": 36.5,
                    "แผนหุ้นไทย": 24.5,
                    "แผนกองทุนรวมวายุภักษ์": 12.5,
                },
            },
            # Previous trading day (prevNav)
            {
                "date": "2026-11-10",
                "plans": {
                    "แผนเชิงรุก 35": 35.0,
                    "แผนหุ้นไทย": 24.0,
                    "แผนกองทุนรวมวายุภักษ์": 12.0,
                },
            },
            # Latest trading day (latestNav)
            {
                "date": "2026-11-11",
                "plans": {
                    "แผนเชิงรุก 35": 35.7,
                    "แผนหุ้นไทย": 24.24,
                    "แผนกองทุนรวมวายุภักษ์": 12.24,
                },
            },
        ]

    def test_plan_categories_and_colors(self):
        self.assertEqual(len(TARGET_PLANS), 15)
        self.assertEqual(len(PLAN_CATEGORIES), 15)
        self.assertEqual(len(PLAN_COLORS), 15)

        # Check category mappings
        self.assertEqual(PLAN_CATEGORIES["แผนเชิงรุก 20"], "active")
        self.assertEqual(PLAN_CATEGORIES["แผนเชิงรุก 35"], "active")
        self.assertEqual(PLAN_CATEGORIES["แผนเงินฝากและตราสารหนี้ระยะสั้น"], "fixed_income")
        self.assertEqual(PLAN_CATEGORIES["แผนหุ้นไทย"], "equity")
        self.assertEqual(PLAN_CATEGORIES["แผนทองคำ"], "special")
        self.assertEqual(PLAN_CATEGORIES["แผนกองทุนรวมวายุภักษ์"], "special")

        # Check color for แผนเชิงรุก 35
        self.assertEqual(PLAN_COLORS["แผนเชิงรุก 35"], "#2196F3")

    def test_calculate_cagr(self):
        # 20.0 to 35.7 over 5 years
        # CAGR = ((35.7 / 20.0) ** (1/5) - 1) * 100
        # 1.785 ** 0.2 - 1 = 0.12285... -> 12.29%
        cagr_5y = calculate_cagr(latest_nav=35.7, base_nav=20.0, years=5.0)
        self.assertAlmostEqual(cagr_5y, 12.29, places=2)

        # Edge cases: base_nav <= 0 or None
        self.assertIsNone(calculate_cagr(latest_nav=35.7, base_nav=0.0, years=5.0))
        self.assertIsNone(calculate_cagr(latest_nav=35.7, base_nav=None, years=5.0))
        self.assertIsNone(calculate_cagr(latest_nav=None, base_nav=20.0, years=5.0))

    def test_find_baseline_record_preceding_trading_day(self):
        # Target date 2026-10-13 (Tuesday)
        # Preceding date in records is 2026-10-12
        rec = find_baseline_record(self.sample_records, target_date_str="2026-10-13")
        self.assertIsNotNone(rec)
        self.assertEqual(rec["date"], "2026-10-12")

        # Target date on exact match: 2026-10-12
        rec_exact = find_baseline_record(self.sample_records, target_date_str="2026-10-12")
        self.assertEqual(rec_exact["date"], "2026-10-12")

        # Target date before first record: 2020-01-01
        rec_early = find_baseline_record(self.sample_records, target_date_str="2020-01-01")
        self.assertIsNone(rec_early)

    def test_calculate_returns_active_plan(self):
        # Plan active throughout: แผนเชิงรุก 35
        returns = calculate_returns(self.sample_records, plan_name="แผนเชิงรุก 35")
        self.assertIsNotNone(returns)

        # 1D: (35.7 - 35.0) / 35.0 * 100 = 2.0%
        self.assertAlmostEqual(returns["1D"], 2.00, places=2)

        # 1M: baseline 2026-10-12 (34.0) -> (35.7 - 34.0) / 34.0 * 100 = 5.0%
        self.assertAlmostEqual(returns["1M"], 5.00, places=2)

        # YTD: baseline 2025-12-30 (28.0) -> (35.7 - 28.0) / 28.0 * 100 = 27.5%
        self.assertAlmostEqual(returns["YTD"], 27.50, places=2)

        # 3Y: baseline 2023-11-10 (25.0) -> (35.7 - 25.0) / 25.0 * 100 = 42.8%
        self.assertAlmostEqual(returns["3Y_cumulative"], 42.80, places=2)
        # 3Y CAGR: (35.7 / 25.0) ** (1/3) - 1 = 12.61%
        self.assertAlmostEqual(returns["3Y_annualized"], 12.61, places=2)

        # 5Y: baseline 2021-11-10 (20.0) -> (35.7 - 20.0) / 20.0 * 100 = 78.5%
        self.assertAlmostEqual(returns["5Y_cumulative"], 78.50, places=2)
        # 5Y CAGR: 12.29%
        self.assertAlmostEqual(returns["5Y_annualized"], 12.29, places=2)

        # allTime: first record is 20.0 -> 78.5%
        self.assertAlmostEqual(returns["allTime"], 78.50, places=2)

    def test_calculate_returns_handles_null_before_inception(self):
        # แผนกองทุนรวมวายุภักษ์ was None in 2021 and 2023, active starting 2025
        returns = calculate_returns(self.sample_records, plan_name="แผนกองทุนรวมวายุภักษ์")
        self.assertIsNotNone(returns)

        # 1D, 1M, YTD should be valid numbers
        self.assertIsNotNone(returns["1D"])
        self.assertIsNotNone(returns["1M"])
        self.assertIsNotNone(returns["YTD"])

        # 3Y and 5Y cumulative & annualized MUST be None / null
        self.assertIsNone(returns["3Y_cumulative"])
        self.assertIsNone(returns["3Y_annualized"])
        self.assertIsNone(returns["5Y_cumulative"])
        self.assertIsNone(returns["5Y_annualized"])

    def test_downsample_unified_indices(self):
        # Check that downsampling returns threshold count and identical indices
        n_records = 2500
        y_ref = [10.0 + i * 0.01 for i in range(n_records)]
        threshold = 2000

        indices = downsample_unified_indices(y_ref, threshold=threshold)
        self.assertEqual(len(indices), threshold)
        self.assertEqual(indices[0], 0)
        self.assertEqual(indices[-1], n_records - 1)
        # Strictly ascending
        self.assertTrue(all(indices[i] < indices[i + 1] for i in range(len(indices) - 1)))

        # When n <= threshold, returns all indices without downsampling
        small_ref = [10.0, 11.0, 12.0]
        small_indices = downsample_unified_indices(small_ref, threshold=2000)
        self.assertEqual(small_indices, [0, 1, 2])

    def test_generate_nav_chart_structure(self):
        chart_data = generate_nav_chart(self.sample_records, max_points=2000)

        # Assert structure
        self.assertIn("dates", chart_data)
        self.assertIn("series", chart_data)
        self.assertIn("count", chart_data)

        self.assertEqual(chart_data["count"], len(self.sample_records))
        self.assertEqual(len(chart_data["dates"]), len(self.sample_records))
        self.assertEqual(len(chart_data["series"]), 15)

        # All series must share identical length matching dates
        dates_len = len(chart_data["dates"])
        for s in chart_data["series"]:
            self.assertEqual(len(s["data"]), dates_len)

    def test_generate_nav_summary_structure(self):
        # Create full records with all 15 plans populated
        full_records = []
        for r in self.sample_records:
            full_plans = {}
            for p in TARGET_PLANS:
                full_plans[p] = r["plans"].get(p, 10.0)
            full_records.append({"date": r["date"], "plans": full_plans})

        summary = generate_nav_summary(full_records)

        self.assertIn("updatedAt", summary)
        self.assertEqual(summary["latestDate"], "2026-11-11")
        self.assertEqual(summary["totalTradingDays"], len(full_records))
        self.assertIn("plans", summary)

        # Every target plan should be in summary['plans']
        for p in TARGET_PLANS:
            self.assertIn(p, summary["plans"])
            p_data = summary["plans"][p]
            self.assertEqual(p_data["key"], p)
            self.assertIn(p_data["category"], ["active", "fixed_income", "equity", "special"])
            self.assertTrue(p_data["color"].startswith("#"))
            self.assertIn("latestNav", p_data)
            self.assertIn("prevNav", p_data)
            self.assertIn("change", p_data)
            self.assertIn("changePct", p_data)
            self.assertIn("returns", p_data)
            self.assertIn("ath", p_data)
            self.assertIn("atl", p_data)
            self.assertIn("nav", p_data["ath"])
            self.assertIn("date", p_data["ath"])
            self.assertIn("nav", p_data["atl"])
            self.assertIn("date", p_data["atl"])

    def test_ingest_new_records_appends_only_newer(self):
        existing = [
            {"date": "2026-11-10", "plans": {"แผนเชิงรุก 35": 35.0}},
            {"date": "2026-11-11", "plans": {"แผนเชิงรุก 35": 35.7}},
        ]
        # Upstream CSV contains 1 older, 1 duplicate, and 1 newer record
        upstream_csv = (
            "Date,แผนเชิงรุก 35\n"
            "09/11/2026,34.8000\n"
            "11/11/2026,35.7000\n"
            "12/11/2026,36.0000\n"
        )
        updated, count_added = ingest_new_records(existing, upstream_csv)
        self.assertEqual(count_added, 1)
        self.assertEqual(len(updated), 3)
        self.assertEqual(updated[-1]["date"], "2026-11-12")
        self.assertEqual(updated[-1]["plans"]["แผนเชิงรุก 35"], 36.0)

    def test_update_nav_pipeline_end_to_end(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            history_path = os.path.join(tmpdir, "public", "data", "nav_history.json")
            summary_path = os.path.join(tmpdir, "public", "data", "nav_summary.json")
            chart_path = os.path.join(tmpdir, "public", "data", "nav_chart.json")
            csv_path = os.path.join(tmpdir, "upstream.csv")

            # Seed initial history
            os.makedirs(os.path.dirname(history_path), exist_ok=True)
            with open(history_path, "w", encoding="utf-8") as f:
                json.dump(self.sample_records, f)

            # Write upstream CSV with one new day
            with open(csv_path, "w", encoding="utf-8") as f:
                f.write("Date,แผนเชิงรุก 35\n12/11/2026,36.0000\n")

            # Run pipeline
            res = update_nav(
                csv_file=csv_path,
                history_path=history_path,
                summary_path=summary_path,
                chart_path=chart_path,
            )

            self.assertTrue(os.path.exists(history_path))
            self.assertTrue(os.path.exists(summary_path))
            self.assertTrue(os.path.exists(chart_path))

            with open(history_path, "r", encoding="utf-8") as f:
                history_data = json.load(f)
            self.assertEqual(history_data[-1]["date"], "2026-11-12")

            with open(summary_path, "r", encoding="utf-8") as f:
                summary_data = json.load(f)
            self.assertEqual(summary_data["latestDate"], "2026-11-12")

            with open(chart_path, "r", encoding="utf-8") as f:
                chart_data = json.load(f)
            self.assertEqual(chart_data["dates"][-1], "2026-11-12")

    def test_update_nav_idempotency_no_phantom_commits(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            history_path = os.path.join(tmpdir, "public", "data", "nav_history.json")
            summary_path = os.path.join(tmpdir, "public", "data", "nav_summary.json")
            chart_path = os.path.join(tmpdir, "public", "data", "nav_chart.json")
            csv_path = os.path.join(tmpdir, "upstream.csv")

            os.makedirs(os.path.dirname(history_path), exist_ok=True)
            with open(history_path, "w", encoding="utf-8") as f:
                json.dump(self.sample_records, f)

            with open(csv_path, "w", encoding="utf-8") as f:
                f.write("Date,แผนเชิงรุก 35\n12/11/2026,36.0000\n")

            # 1. First run: 1 record added
            res1 = update_nav(
                csv_file=csv_path,
                history_path=history_path,
                summary_path=summary_path,
                chart_path=chart_path,
            )
            self.assertEqual(res1["records_added"], 1)
            with open(summary_path, "r", encoding="utf-8") as f:
                summary_1 = json.load(f)
            first_updated_at = summary_1["updatedAt"]

            # 2. Second run: same CSV, 0 records added, not forced
            res2 = update_nav(
                csv_file=csv_path,
                history_path=history_path,
                summary_path=summary_path,
                chart_path=chart_path,
                force=False,
            )
            self.assertEqual(res2["records_added"], 0)

            # Verify updatedAt has NOT changed and files were not rewritten
            with open(summary_path, "r", encoding="utf-8") as f:
                summary_2 = json.load(f)
            self.assertEqual(summary_2["updatedAt"], first_updated_at)

            # 3. Third run: force=True should regenerate
            res3 = update_nav(
                csv_file=csv_path,
                history_path=history_path,
                summary_path=summary_path,
                chart_path=chart_path,
                force=True,
            )
            self.assertEqual(res3["records_added"], 0)

    def test_upsert_records_updates_past_nulls_and_revisions(self):
        from update_nav import upsert_records
        existing = [
            {"date": "2026-11-10", "plans": {"แผนเชิงรุก 35": 35.0, "แผนทองคำ": None}},
            {"date": "2026-11-11", "plans": {"แผนเชิงรุก 35": 35.5, "แผนทองคำ": 50.0}},
        ]
        incoming = [
            # 1. Update past null on 2026-11-10 (Gold now populated)
            {"date": "2026-11-10", "plans": {"แผนเชิงรุก 35": 35.0, "แผนทองคำ": 49.8}},
            # 2. Update revision on 2026-11-11 (Active 35 revised from 35.5 to 35.6)
            {"date": "2026-11-11", "plans": {"แผนเชิงรุก 35": 35.6, "แผนทองคำ": 50.0}},
            # 3. Insert brand new date
            {"date": "2026-11-12", "plans": {"แผนเชิงรุก 35": 36.0, "แผนทองคำ": 50.2}},
        ]
        updated, added, updated_cnt = upsert_records(existing, incoming)
        self.assertEqual(added, 1)
        self.assertEqual(updated_cnt, 2)
        self.assertEqual(len(updated), 3)

        # Verify 2026-11-10 was backfilled
        rec_10 = next(r for r in updated if r["date"] == "2026-11-10")
        self.assertEqual(rec_10["plans"]["แผนทองคำ"], 49.8)

        # Verify 2026-11-11 was updated
        rec_11 = next(r for r in updated if r["date"] == "2026-11-11")
        self.assertEqual(rec_11["plans"]["แผนเชิงรุก 35"], 35.6)

        # Verify 2026-11-12 was appended
        self.assertEqual(updated[-1]["date"], "2026-11-12")
        self.assertEqual(updated[-1]["plans"]["แผนเชิงรุก 35"], 36.0)


if __name__ == "__main__":
    unittest.main()
