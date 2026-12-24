"""Validate a trained model on approved data. Never downloads anything.

Reports QWK / Brier / log-loss, a calibration table (predicted vs
observed long-stay rate per decile), and subgroup metrics by species
and health so a model that only works for easy animals is visible.
Exits with a clear message if the data or model path is missing.
"""
import argparse
import pickle
import sys
from pathlib import Path

from train import REQUIRED_COLUMNS, build_features, metrics


def calibration_table(y, p):
    import pandas as pd
    frame = pd.DataFrame({"y": y, "p": p})
    frame["decile"] = pd.qcut(frame["p"], 10, duplicates="drop")
    return frame.groupby("decile", observed=True).agg(
        n=("y", "size"), predicted=("p", "mean"), observed=("y", "mean"))


def subgroup_metrics(df, y, p) -> None:
    import numpy as np
    for column, labels in [("Type", {1: "Dog", 2: "Cat"}),
                           ("Health", {1: "Healthy", 2: "Minor", 3: "Serious"})]:
        for code, label in labels.items():
            mask = (df[column] == code).to_numpy()
            if mask.sum() > 20 and len(np.unique(y[mask])) == 2:
                print(f"{column}={label:8s} n={int(mask.sum()):6d} "
                      f"{metrics(y[mask], p[mask])}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", required=True, help="Path to approved CSV")
    parser.add_argument("--model", default="artifacts/model.pkl")
    args = parser.parse_args()
    for path, what in [(Path(args.data), "data"), (Path(args.model), "model")]:
        if not path.is_file():
            print(f"ERROR: {what} file not found: {path}. Nothing will be "
                  "downloaded; see README.md for approvals needed.",
                  file=sys.stderr)
            return 2
    import pandas as pd
    df = pd.read_csv(args.data)
    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        print(f"ERROR: missing expected columns {missing}.", file=sys.stderr)
        return 2
    with open(args.model, "rb") as fh:
        bundle = pickle.load(fh)
    X = build_features(df)[bundle["feature_order"]]
    y = (df["AdoptionSpeed"] >= 3).astype(int).to_numpy()
    p = bundle["model"].predict_proba(X)[:, 1]
    print("Overall:", metrics(y, p))
    print("\nCalibration (predicted vs observed by decile):")
    print(calibration_table(y, p).round(3).to_string())
    print("\nSubgroups:")
    subgroup_metrics(df, y, p)
    print("\nNote: in-sample validation is optimistic. Trust the "
          "GroupKFold-by-rescuer numbers from train.py for reporting.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
