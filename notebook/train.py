"""Train the long-stay model. READY FOR APPROVED DATA ONLY.

Guard: exits with a clear message if the data path is missing. This
script never downloads anything and never joins a competition. Charles
has no Kaggle account yet; joining/downloading needs his explicit
approval first (see README.md). Until then the app ships the labelled
synthetic demo model (demo-logistic-v0) in src/domain/model.ts.

Feature schema is shared with the app (model.ts):
  species, ageMonths, gender, feeMYR, health,
  vaccinated, dewormed, sterilised, photoCount, descriptionLength
Target: long stay = AdoptionSpeed >= 3 (31+ days / no adoption).
Column codes below follow the original PetFinder.my schema and MUST be
re-verified against the AI Fur Good data dictionary after approval.
"""
import argparse
import json
import math
import pickle
import sys
from pathlib import Path

# Heavy dependencies (numpy/pandas/sklearn) are imported inside the
# functions that need them, so the missing-data guard in main() fires
# with a clear message even before requirements.txt is installed.

FEATURE_ORDER = [
    "is_cat", "is_male", "log_age_years", "is_senior", "log_fee",
    "health_minor", "health_serious", "not_vaccinated", "not_dewormed",
    "not_sterilised", "photos_capped", "description_frac",
]
REQUIRED_COLUMNS = [
    "Type", "Age", "Gender", "Fee", "Health", "Vaccinated", "Dewormed",
    "Sterilized", "PhotoAmt", "Description", "RescuerID", "AdoptionSpeed",
]


def build_features(df):
    """Map raw competition columns to the shared app feature schema."""
    import numpy as np
    import pandas as pd
    desc_len = df["Description"].fillna("").astype(str).str.len()
    return pd.DataFrame({
        "is_cat": (df["Type"] == 2).astype(float),
        "is_male": (df["Gender"] == 1).astype(float),
        "log_age_years": np.log1p(df["Age"].clip(lower=0) / 12.0),
        "is_senior": (df["Age"] >= 96).astype(float),
        "log_fee": np.log1p(df["Fee"].clip(lower=0) / 100.0),
        "health_minor": (df["Health"] == 2).astype(float),
        "health_serious": (df["Health"] == 3).astype(float),
        # Care codes: 1 = yes; 2 = no; 3 = not sure (treated as not done).
        "not_vaccinated": (df["Vaccinated"] != 1).astype(float),
        "not_dewormed": (df["Dewormed"] != 1).astype(float),
        "not_sterilised": (df["Sterilized"] != 1).astype(float),
        "photos_capped": df["PhotoAmt"].clip(0, 8).astype(float),
        "description_frac": desc_len.clip(0, 500) / 500.0,
    })[FEATURE_ORDER]


def feature_row_from_input(item: dict) -> list[float]:
    """Same transforms for one app ListingInput (parity vectors)."""
    age, fee = max(0, item["ageMonths"]), max(0, item["feeMYR"])
    return [
        float(item["species"] == "Cat"), float(item["gender"] == "Male"),
        math.log1p(age / 12.0), float(age >= 96),
        math.log1p(fee / 100.0),
        float(item["health"] == "Minor"), float(item["health"] == "Serious"),
        float(not item["vaccinated"]), float(not item["dewormed"]),
        float(not item["sterilised"]),
        float(min(max(0, item["photoCount"]), 8)),
        min(max(0, item["descriptionLength"]), 500) / 500.0,
    ]


def metrics(y_true, p) -> dict:
    import numpy as np
    from sklearn.metrics import brier_score_loss, cohen_kappa_score, log_loss
    return {
        "qwk": round(float(cohen_kappa_score(y_true, (p >= 0.5).astype(int),
                                             weights="quadratic")), 4),
        "brier": round(float(brier_score_loss(y_true, p)), 4),
        "log_loss": round(float(log_loss(y_true, np.clip(p, 1e-6, 1 - 1e-6))), 4),
    }


def cross_validate(X, y, groups) -> dict:
    """GroupKFold by rescuer: a rescuer never appears in train and test,
    so the score cannot memorise one rescuer's listing style."""
    import numpy as np
    from sklearn.calibration import CalibratedClassifierCV
    from sklearn.dummy import DummyClassifier
    from sklearn.linear_model import LogisticRegression
    from sklearn.model_selection import GroupKFold
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler
    models = {
        "dummy_prior": DummyClassifier(strategy="prior"),
        "fee_only": make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000)),
        "age_only": make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000)),
        "logistic": make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000)),
        "logistic_calibrated": CalibratedClassifierCV(
            make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000)),
            method="isotonic", cv=3),
    }
    columns = {"fee_only": ["log_fee"], "age_only": ["log_age_years", "is_senior"]}
    results = {}
    folds = list(GroupKFold(n_splits=5).split(X, y, groups))
    for name, model in models.items():
        cols = columns.get(name, FEATURE_ORDER)
        oof = np.zeros(len(y))
        for train_idx, test_idx in folds:
            model_clone = pickle.loads(pickle.dumps(model))
            model_clone.fit(X[cols].iloc[train_idx], y.iloc[train_idx])
            oof[test_idx] = model_clone.predict_proba(X[cols].iloc[test_idx])[:, 1]
        results[name] = metrics(y, oof)
        print(f"{name:22s} {results[name]}")
    return results


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", required=True, help="Path to approved train.csv")
    parser.add_argument("--out", default="artifacts", help="Output directory")
    args = parser.parse_args()
    data_path = Path(args.data)
    if not data_path.is_file():
        print(f"ERROR: data file not found: {data_path}\n"
              "No data will be downloaded. Joining the competition and "
              "downloading data need Charles's explicit approval first "
              "(see README.md). The app runs on labelled synthetic demo "
              "data until then.", file=sys.stderr)
        return 2
    import pandas as pd
    from sklearn.calibration import CalibratedClassifierCV
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler
    df = pd.read_csv(data_path)
    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        print(f"ERROR: missing expected columns {missing}. Verify the data "
              "dictionary before changing the schema.", file=sys.stderr)
        return 2
    X, y = build_features(df), (df["AdoptionSpeed"] >= 3).astype(int)
    print(f"Rows {len(df)}, long-stay rate {y.mean():.3f}, "
          f"rescuers {df['RescuerID'].nunique()}")
    results = cross_validate(X, y, df["RescuerID"])
    final = CalibratedClassifierCV(
        make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000)),
        method="isotonic", cv=5).fit(X, y)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    with open(out / "model.pkl", "wb") as fh:
        pickle.dump({"model": final, "feature_order": FEATURE_ORDER}, fh)
    (out / "cv_metrics.json").write_text(json.dumps(results, indent=2))
    print(f"Saved {out / 'model.pkl'} and {out / 'cv_metrics.json'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
