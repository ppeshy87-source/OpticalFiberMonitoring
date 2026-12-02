import sys
import json
import os
import pandas as pd
import joblib

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

DATASET_PATH = os.path.join(BASE_DIR, "..", "dataset", "OTDR_data.csv")

MODEL_PATH = os.path.join(BASE_DIR, "model", "fault_model.pkl")

FEATURES = ["SNR", *[f"P{i}" for i in range(1, 31)], "Position", "Reflectance", "loss"]

CLASS_NAMES = {
    0: "Normal / No Fault",
    1: "Fibre Tapping",
    2: "Bad Splice",
    3: "Bending Event",
    4: "Dirty Connector",
    5: "Fibre Cut",
    6: "PC Connector",
    7: "Reflector",
}

try:
    request = json.loads(sys.stdin.read())

    count = int(request.get("count", 2000))
    seed = int(request.get("random_state", 42))

    if count < 1 or count > 2000:
        raise ValueError("Count must be between 1 and 2000")

    # Load dataset
    df = pd.read_csv(DATASET_PATH)

    # Validate features
    missing = [f for f in FEATURES if f not in df.columns]

    if missing:
        raise ValueError(f"Missing features: {missing}")

    # Select unique records
    sample = df.sample(n=count, random_state=seed).copy()

    # Validate readings
    if sample[FEATURES].isnull().any().any():
        raise ValueError("Selected records contain missing values")

    # Load trained model
    model = joblib.load(MODEL_PATH)

    # Predict all records together
    predictions = model.predict(sample[FEATURES])

    records = []

    for (_, row), prediction in zip(sample.iterrows(), predictions):
        predicted_class = int(prediction)

        records.append(
            {
                "source_row": int(row.name),
                "SNR": float(row["SNR"]),
                "Reflectance": float(row["Reflectance"]),
                "loss": float(row["loss"]),
                "predicted_class": predicted_class,
                "predicted_fault": CLASS_NAMES[predicted_class],
                "signal_status": ("NORMAL" if predicted_class == 0 else "FAULT"),
            }
        )

    result = {"success": True, "total_records": len(records), "records": records}

    print(json.dumps(result))

except Exception as e:
    print(json.dumps({"success": False, "error": str(e)}))
    sys.exit(1)
