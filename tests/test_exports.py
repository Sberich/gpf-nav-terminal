import csv
import json
import os
import sys
import tempfile
import unittest
import openpyxl

# Ensure scripts directory is on sys.path
SCRIPTS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "scripts"))
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

from generate_exports import (
    DEFAULT_CSV_EXPORT_PATH,
    DEFAULT_EXPORT_DIR,
    DEFAULT_HISTORY_PATH,
    DEFAULT_SUMMARY_PATH,
    DEFAULT_XLSX_EXPORT_PATH,
    EXPORT_COLUMNS_SUMMARY,
    TARGET_PLANS,
    generate_csv,
    generate_exports,
    generate_xlsx,
)


class TestExports(unittest.TestCase):
    def setUp(self):
        self.sample_history = [
            {
                "date": "2026-11-10",
                "plans": {
                    "แผนเชิงรุก 20": 30.7500,
                    "แผนเชิงรุก 35": 36.3000,
                    "แผนเชิงรุก 65": 44.5000,
                    "แผนเชิงรุก 75": 48.1000,
                    "แผนเงินฝากและตราสารหนี้ระยะสั้น": 19.5000,
                    "แผนตราสารหนี้": 20.8000,
                    "แผนตราสารหนี้ต่างประเทศ": 11.2000,
                    "แผนหุ้นไทย": 15.3000,
                    "แผนหุ้นต่างประเทศ": 22.4000,
                    "แผนกองทุนอสังหาริมทรัพย์ไทย": 12.1000,
                    "แผนทองคำ": 18.9000,
                    "แผนกองทุนรวมวายุภักษ์": 10.4500,
                    "แผนการลงทุนตามหลักชะรีอะฮ์": 14.8000,
                    "แผนลงทุนพื้นฐานทั่วไป": 25.1000,
                    "แผนเกษียณสบายใจ 2569": 10.0500,
                },
            },
            {
                "date": "2026-11-11",
                "plans": {
                    "แผนเชิงรุก 20": 30.8801,
                    "แผนเชิงรุก 35": 36.5238,
                    "แผนเชิงรุก 65": 44.8680,
                    "แผนเชิงรุก 75": 48.4500,
                    "แผนเงินฝากและตราสารหนี้ระยะสั้น": 19.5020,
                    "แผนตราสารหนี้": 20.8150,
                    "แผนตราสารหนี้ต่างประเทศ": 11.2100,
                    "แผนหุ้นไทย": 15.4200,
                    "แผนหุ้นต่างประเทศ": 22.5600,
                    "แผนกองทุนอสังหาริมทรัพย์ไทย": 12.1500,
                    "แผนทองคำ": 19.0500,
                    "แผนกองทุนรวมวายุภักษ์": 10.4800,
                    "แผนการลงทุนตามหลักชะรีอะฮ์": 14.8500,
                    "แผนลงทุนพื้นฐานทั่วไป": 25.1800,
                    "แผนเกษียณสบายใจ 2569": None,  # Test null handling
                },
            },
        ]

        self.sample_summary = {
            "updatedAt": "2026-11-15T08:00:00Z",
            "latestDate": "2026-11-11",
            "totalTradingDays": 2393,
            "plans": {
                "แผนเชิงรุก 20": {
                    "key": "แผนเชิงรุก 20",
                    "category": "active",
                    "color": "#00BCD4",
                    "latestNav": 30.8801,
                    "prevNav": 30.7500,
                    "change": 0.1301,
                    "changePct": 0.42,
                    "returns": {
                        "1D": 0.42,
                        "1M": -0.42,
                        "3M": -0.64,
                        "6M": 0.89,
                        "1Y": 4.23,
                        "YTD": 4.29,
                        "3Y_annualized": 5.01,
                        "5Y_annualized": 2.82,
                    },
                    "ath": {"nav": 31.1430, "date": "2026-08-14"},
                    "atl": {"nav": 21.8412, "date": "2017-01-18"},
                },
                "แผนเชิงรุก 35": {
                    "key": "แผนเชิงรุก 35",
                    "category": "active",
                    "color": "#2196F3",
                    "latestNav": 36.5238,
                    "prevNav": 36.3000,
                    "change": 0.2238,
                    "changePct": 0.62,
                    "returns": {
                        "1D": 0.62,
                        "1M": -1.08,
                        "3M": -0.81,
                        "6M": 1.44,
                        "1Y": 6.83,
                        "YTD": 7.27,
                        "3Y_annualized": 6.62,
                        "5Y_annualized": 3.20,
                    },
                    "ath": {"nav": 36.9949, "date": "2026-10-05"},
                    "atl": {"nav": 23.9715, "date": "2017-01-19"},
                },
            },
        }

    def test_csv_generation_headers_and_newest_first_order(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            csv_path = os.path.join(tmpdir, "test.csv")
            generate_csv(self.sample_history, csv_path)

            self.assertTrue(os.path.exists(csv_path))
            with open(csv_path, "r", encoding="utf-8-sig") as f:
                reader = list(csv.reader(f))

            # Row 1 must be header
            self.assertEqual(reader[0][0], "Date")
            self.assertEqual(reader[0][1:], TARGET_PLANS)
            self.assertEqual(len(reader[0]), 16)

            # Row 2 must be NEWEST date (2026-11-11)
            self.assertEqual(reader[1][0], "2026-11-11")
            self.assertEqual(reader[1][1], "30.8801")
            # Null value for 'แผนเกษียณสบายใจ 2569' at column index 15
            self.assertEqual(reader[1][15], "")

            # Row 3 must be older date (2026-11-10)
            self.assertEqual(reader[2][0], "2026-11-10")
            self.assertEqual(reader[2][1], "30.7500")

            # Total rows = 1 header + 2 data rows
            self.assertEqual(len(reader), 3)

    def test_xlsx_generation_sheets_and_formatting(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            xlsx_path = os.path.join(tmpdir, "test.xlsx")
            generate_xlsx(self.sample_history, self.sample_summary, xlsx_path)

            self.assertTrue(os.path.exists(xlsx_path))

            # Open with openpyxl to verify sheets and styles
            wb = openpyxl.load_workbook(xlsx_path, data_only=False)
            try:
                self.assertIn("ภาพรวมและผลตอบแทน", wb.sheetnames)
                self.assertIn("ประวัติราคา NAV", wb.sheetnames)

                # Test Sheet 1: ภาพรวมและผลตอบแทน
                ws_summary = wb["ภาพรวมและผลตอบแทน"]
                # Check freeze panes
                self.assertIsNotNone(ws_summary.freeze_panes)

                # Find table header row
                header_row = None
                for row_idx in range(1, 10):
                    cell_val = ws_summary.cell(row=row_idx, column=1).value
                    if cell_val == "แผนการลงทุน":
                        header_row = row_idx
                        break
                self.assertIsNotNone(header_row, "Header row with 'แผนการลงทุน' not found")

                headers = [
                    ws_summary.cell(row=header_row, column=c).value
                    for c in range(1, ws_summary.max_column + 1)
                ]
                expected_headers = [
                    "แผนการลงทุน",
                    "หมวดหมู่สินทรัพย์",
                    "NAV ล่าสุด",
                    "เปลี่ยนแปลง (฿)",
                    "เปลี่ยนแปลง (%)",
                    "1 เดือน (%)",
                    "3 เดือน (%)",
                    "6 เดือน (%)",
                    "1 ปี (%)",
                    "YTD (%)",
                    "3 ปี (CAGR % ต่อปี)",
                    "5 ปี (CAGR % ต่อปี)",
                    "จุดสูงสุด (ATH)",
                    "จุดต่ำสุด (ATL)",
                ]
                self.assertEqual(headers, expected_headers)

                # Test Sheet 2: ประวัติราคา NAV
                ws_history = wb["ประวัติราคา NAV"]
                self.assertIsNotNone(ws_history.freeze_panes)

                # Row 1 header
                hist_headers = [
                    ws_history.cell(row=1, column=c).value
                    for c in range(1, ws_history.max_column + 1)
                ]
                self.assertEqual(hist_headers[0], "Date")
                self.assertEqual(hist_headers[1:], TARGET_PLANS)

                # Row 2 newest date
                self.assertEqual(ws_history.cell(row=2, column=1).value, "2026-11-11")
                self.assertAlmostEqual(ws_history.cell(row=2, column=2).value, 30.8801, places=4)
                # Check number format for NAV
                self.assertEqual(ws_history.cell(row=2, column=2).number_format, "#,##0.0000")

                # Row 3 older date
                self.assertEqual(ws_history.cell(row=3, column=1).value, "2026-11-10")
            finally:
                wb.close()

    def test_generate_exports_end_to_end(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            hist_file = os.path.join(tmpdir, "nav_history.json")
            sum_file = os.path.join(tmpdir, "nav_summary.json")
            exp_dir = os.path.join(tmpdir, "export")

            with open(hist_file, "w", encoding="utf-8") as f:
                json.dump(self.sample_history, f)
            with open(sum_file, "w", encoding="utf-8") as f:
                json.dump(self.sample_summary, f)

            result = generate_exports(
                history_path=hist_file,
                summary_path=sum_file,
                export_dir=exp_dir,
            )

            self.assertIn("csv", result)
            self.assertIn("xlsx", result)
            self.assertTrue(os.path.exists(result["csv"]))
            self.assertTrue(os.path.exists(result["xlsx"]))
            self.assertGreater(os.path.getsize(result["csv"]), 0)
            self.assertGreater(os.path.getsize(result["xlsx"]), 0)

    def test_generate_exports_missing_files_raise_error(self):
        with self.assertRaises(FileNotFoundError):
            generate_exports(history_path="non_existent_history.json", summary_path="non_existent_summary.json")

    def test_summary_sheet_values_and_formatting(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            xlsx_path = os.path.join(tmpdir, "test_summary.xlsx")
            generate_xlsx(self.sample_history, self.sample_summary, xlsx_path)

            wb = openpyxl.load_workbook(xlsx_path, data_only=False)
            try:
                ws = wb["ภาพรวมและผลตอบแทน"]
                # Row 5 is 'แผนเชิงรุก 20'
                self.assertEqual(ws.cell(row=5, column=1).value, "แผนเชิงรุก 20")
                self.assertEqual(ws.cell(row=5, column=2).value, "เชิงรุก (Active)")
                self.assertAlmostEqual(ws.cell(row=5, column=3).value, 30.8801, places=4)
                self.assertAlmostEqual(ws.cell(row=5, column=4).value, 0.1301, places=4)
                # Change % is 0.42% -> 0.0042
                self.assertAlmostEqual(ws.cell(row=5, column=5).value, 0.0042, places=4)
                self.assertEqual(ws.cell(row=5, column=5).number_format, "+0.00%;-0.00%;0.00%")

                # 3Y CAGR is 5.01% -> 0.0501
                self.assertAlmostEqual(ws.cell(row=5, column=11).value, 0.0501, places=4)
                self.assertEqual(ws.cell(row=5, column=11).number_format, "+0.00%;-0.00%;0.00%")

                # ATH / ATL
                self.assertAlmostEqual(ws.cell(row=5, column=13).value, 31.1430, places=4)
                self.assertAlmostEqual(ws.cell(row=5, column=14).value, 21.8412, places=4)

                # Exactly 15 plan rows + header (row 4) + title rows (rows 1-2)
                # Last plan is at row 4 + 15 = 19
                self.assertEqual(ws.cell(row=19, column=1).value, "แผนเกษียณสบายใจ 2569")
            finally:
                wb.close()


if __name__ == "__main__":
    unittest.main()
