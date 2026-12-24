# Fee Cover Fund — model notebook

Predicts which listings risk a long stay (AdoptionSpeed >= 3, i.e. still
waiting after the first month) so donor fee waivers go to the animals
most likely to be overlooked. The product name is a placeholder pending
a fresh naming round; it lives in one config constant in the app.

## Status: skeleton, no real data yet

Charles has no Kaggle account yet. Nothing here joins a competition or
downloads data, and no script in this folder ever will. The app runs on
labelled synthetic demo listings with a hand-set demo model
(`demo-logistic-v0`). This notebook is the ready-to-run pipeline for
when real data is approved.

## Approvals needed before any real training

1. Charles explicitly approves creating/joining with a Kaggle account
   and accepting the PetFinder.my AI Fur Good competition rules.
2. Charles explicitly approves downloading the competition data.
3. The data dictionary is checked against the schema assumptions in
   `train.py` (column codes, AdoptionSpeed class definitions, fee
   distribution). If the median fee differs materially from RM150, the
   RM350 cap and gift tiers get restated before training.
4. No submission, deployment, registration or spend without Charles's
   explicit say-so, each time.

## Pipeline (once approved)

```bash
pip install -r requirements.txt
python train.py --data /path/to/approved/train.csv
python validate.py --data /path/to/approved/train.csv
python export_onnx.py
```

- `train.py` — shared feature schema with the app; GroupKFold by
  rescuer (no rescuer in both train and test); baselines dummy /
  fee-only / age-only / logistic / calibrated logistic; QWK, Brier and
  log-loss reported for every model, not just the winner.
- `validate.py` — calibration table (predicted vs observed by decile)
  and subgroup metrics by species and health.
- `export_onnx.py` — ONNX export for in-browser inference (RM0 server
  inference) with a sklearn-vs-ONNX parity check on
  `parity_vectors.json`.
- Every script exits with a clear message if its data/model path is
  missing. None of them downloads anything.

## Honesty rules

- The demo model is not trained on competition data; say so wherever
  its scores appear. See `MODEL_CARD.md`.
- The model predicts long stay. Nothing here proves a waiver causes an
  adoption; redemption probability is unknown until a real pilot.
- Report the baselines and the calibration, failures included.
