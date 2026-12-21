#!/usr/bin/env python3
"""
Builds holidays/<CC>.json for the Public Holidays page and the Working Days
calculator (v1.19.0). Data comes from the open-source `holidays` package
(MIT licence): national public holidays only, no regional ones.

    pip install holidays
    python3 scripts/build_holidays.py

Re-run once a year and bump YEARS so the next years are covered.
"""

import json
import pathlib

import holidays

YEARS = range(2025, 2031)

COUNTRIES = {
    "IN": "India", "US": "United States", "GB": "United Kingdom", "CA": "Canada",
    "AU": "Australia", "NZ": "New Zealand", "IE": "Ireland", "DE": "Germany",
    "FR": "France", "ES": "Spain", "IT": "Italy", "NL": "Netherlands", "BE": "Belgium",
    "CH": "Switzerland", "SE": "Sweden", "NO": "Norway", "DK": "Denmark", "PL": "Poland",
    "PT": "Portugal", "AT": "Austria", "SG": "Singapore", "MY": "Malaysia",
    "PH": "Philippines", "ID": "Indonesia", "TH": "Thailand", "VN": "Vietnam",
    "JP": "Japan", "KR": "South Korea", "CN": "China", "HK": "Hong Kong", "TW": "Taiwan",
    "AE": "United Arab Emirates", "SA": "Saudi Arabia", "QA": "Qatar", "PK": "Pakistan",
    "BD": "Bangladesh", "NP": "Nepal", "LK": "Sri Lanka", "ZA": "South Africa",
    "NG": "Nigeria", "KE": "Kenya", "EG": "Egypt", "MA": "Morocco", "BR": "Brazil",
    "MX": "Mexico", "AR": "Argentina", "CL": "Chile", "CO": "Colombia", "TR": "Turkey",
    "IL": "Israel", "RU": "Russia",
}

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "holidays"


def main():
    OUT.mkdir(exist_ok=True)
    for code in COUNTRIES:
        cal = holidays.country_holidays(code, years=list(YEARS), language="en_US")
        days = [[d.isoformat(), name] for d, name in sorted(cal.items())]
        data = {"country": COUNTRIES[code], "code": code, "years": [YEARS[0], YEARS[-1]], "days": days}
        (OUT / f"{code}.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"wrote {len(COUNTRIES)} countries, {YEARS[0]}-{YEARS[-1]}")


if __name__ == "__main__":
    main()
