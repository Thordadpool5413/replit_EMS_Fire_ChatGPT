"""Compare ATLAS calculations with synthetic cases using independent decimal arithmetic.

Run from the repository root after installing workspace dependencies. Nothing is
written to the database or the public directory. This covers arithmetic and
selected opportunity rules, not data quality or commercial outcomes.
"""
import json
import random
import subprocess
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parents[1]


def rounded(value):
    return int(value.quantize(Decimal(1), rounding=ROUND_HALF_UP))


def scenarios(rng):
    for i in range(25000):
        age = rng.choice([None, 0, 4, 5, 6, 7, 8, 9, 10])
        brand = rng.choice(["Other", "ZOLL", "unknown"])
        calls = rng.choice([None, 0, 499, 500, 999, 1000, 1799, 1800])
        grant, safer = (rng.choice([False, True, None]) for _ in range(2))
        software = rng.choice(["Other", "ZOLL", "unknown"])
        weights = [rng.randint(0, 1000) / 10 for _ in range(4)] if i % 5 else [40, 27, 20, 13]
        if i % 37 == 0:
            weights = [0] * 4
        fleet = 0
        if age is not None and brand != "unknown":
            if brand == "ZOLL":
                fleet = 30 if age < 7 else 75
            else:
                fleet = 40 if age < 5 else 65 if age < 7 else 85 if age < 9 else 100
        volume = 0 if calls is None else 50 if calls < 500 else 70 if calls < 1000 else 85 if calls < 1800 else 100
        funding = 100 if grant else 60 if safer else 25 if grant is False and safer is False else 0
        factors = [fleet, volume, funding, {"Other": 95, "ZOLL": 35, "unknown": 0}[software]]
        w = [Decimal(str(n)) for n in weights]
        weighted = sum(k * v for k, v in zip(w, factors))
        score = min(99, rounded(weighted / sum(w))) if sum(w) else 0

        amount = Decimal(rng.randrange(10**9)) / 100
        rate = Decimal(rng.randint(0, 10**6)) / 10000
        price, credit = (rng.randrange(10**7) for _ in range(2))
        units, requested = rng.randint(1, 400), rng.randint(0, 500)
        quantity = min(units, requested)
        gross = quantity * price
        applied = min(gross, quantity * credit)
        yield ([age, brand, calls, grant, safer, software, weights, str(amount), str(rate),
                price / 100, credit / 100, units, requested],
               [score, rounded(amount * rate / 100), gross, applied, gross - applied])


def pipelines(rng):
    for _ in range(1000):
        rows = []
        active = 0
        amounts = {"USD": [], "CAD": []}
        for _ in range(rng.randint(1, 75)):
            stage = rng.choice(["research", "qualified", "evaluation", "procurement", "won", "closed"])
            currency = rng.choice(["USD", "CAD"])
            amount = rng.choice(["0", "0.00", "9.01", str(Decimal(rng.randrange(10**12)) / 100),
                                 None, "1.001", "-10"])
            rows.append([stage, currency, amount])
            if stage in ("qualified", "evaluation", "procurement"):
                active += 1
                if amount not in (None, "1.001", "-10"):
                    amounts[currency].append(int(Decimal(amount) * 100))
        usd, cad = amounts.values()
        yield rows, [active, len(usd) + len(cad), len(usd), len(cad),
                     sum(usd) if usd else None, sum(cad) if cad else None]


def deadlines():
    for day in range(-5, 371):
        for bid in (True, False):
            band = None
            if day >= 0 and (bid or day <= 365):
                if bid and day <= 14:
                    band = "verify-now"
                elif day <= (45 if bid else 90):
                    band = "verify-soon"
                else:
                    band = "plan-research"
            yield [day, bid, band]


def main():
    rng = random.Random(536)
    inputs, figures = zip(*scenarios(rng))
    deals, totals = zip(*pipelines(rng))
    result = subprocess.run(
        ["node", "--import", "tsx", "commercial-scenarios.mjs"], cwd=SCRIPTS,
        input=json.dumps([inputs, deals]), text=True, stdout=subprocess.PIPE, check=True,
    )
    observed = json.loads(result.stdout)
    expected = [figures, totals, list(deadlines())]
    if len(observed) != len(expected):
        raise ValueError("Missing or unexpected commercial result sets")
    for name, want, got in zip(["score and finance", "pipeline", "deadline"], expected, observed):
        if len(got) != len(want):
            raise ValueError(f"{name} returned {len(got)} rows, expected {len(want)}")
        for i, (ref, actual) in enumerate(zip(want, got)):
            if ref != actual:
                raise ValueError(f"{name} case {i} expected {ref}, received {actual}")
        print(f"{name} passed {len(want):,} cases")


if __name__ == "__main__":
    main()
