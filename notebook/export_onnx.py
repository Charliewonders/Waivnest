"""Export the trained model to ONNX for in-browser inference ($0 server).

Parity: runs parity_vectors.json through both the sklearn model and the
ONNX runtime and fails if they disagree beyond tolerance. The expected
values in parity_vectors.json are from the current DEMO model
(demo-logistic-v0, hand-set coefficients); after real training they are
regenerated from the trained model and the demo values retired.
Never downloads anything; exits clearly if model or libraries missing.
"""
import argparse
import json
import pickle
import sys
from pathlib import Path


from train import feature_row_from_input

TOLERANCE = 1e-4


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", default="artifacts/model.pkl")
    parser.add_argument("--out", default="artifacts/model.onnx")
    parser.add_argument("--vectors", default="parity_vectors.json")
    args = parser.parse_args()
    if not Path(args.model).is_file():
        print(f"ERROR: model not found: {args.model}. Train first on "
              "approved data (see README.md); nothing will be downloaded.",
              file=sys.stderr)
        return 2
    try:
        import onnxruntime as ort
        from skl2onnx import convert_sklearn
        from skl2onnx.common.data_types import FloatTensorType
    except ImportError as exc:
        print(f"ERROR: missing export library ({exc.name}). "
              "Install requirements.txt in your own environment first.",
              file=sys.stderr)
        return 2
    import numpy as np
    with open(args.model, "rb") as fh:
        bundle = pickle.load(fh)
    model, order = bundle["model"], bundle["feature_order"]
    vectors = json.loads(Path(args.vectors).read_text())["vectors"]
    X = np.array([feature_row_from_input(v["input"]) for v in vectors],
                 dtype=np.float32)
    sklearn_p = model.predict_proba(X)[:, 1]

    onnx_model = convert_sklearn(
        model, initial_types=[("input", FloatTensorType([None, len(order)]))],
        options={"zipmap": False})
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    Path(args.out).write_bytes(onnx_model.SerializeToString())

    session = ort.InferenceSession(args.out, providers=["CPUExecutionProvider"])
    outputs = session.run(None, {"input": X})
    # Probability output is the [n, 2] tensor; take the positive class.
    proba = next(o for o in outputs if getattr(o, "ndim", 0) == 2)
    onnx_p = np.asarray(proba)[:, 1]
    drift = float(np.max(np.abs(sklearn_p - onnx_p)))
    print(f"Exported {args.out}; max sklearn-vs-ONNX drift {drift:.2e} "
          f"over {len(vectors)} parity vectors.")
    if drift > TOLERANCE:
        print("ERROR: parity check failed; do not ship this export.",
              file=sys.stderr)
        return 1
    print("Parity check passed. Regenerate parity_vectors.json expected "
          "values from this model before wiring it into the app.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
