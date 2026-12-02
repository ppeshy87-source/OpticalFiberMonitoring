import sys
import json
import joblib
import pandas as pd
import os

# Load trained model
MODEL_PATH = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "model", "fault_model.pkl"
)

model = joblib.load(MODEL_PATH)

# Exact features used during training
FEATURES = [
    "SNR",
    "P1",
    "P2",
    "P3",
    "P4",
    "P5",
    "P6",
    "P7",
    "P8",
    "P9",
    "P10",
    "P11",
    "P12",
    "P13",
    "P14",
    "P15",
    "P16",
    "P17",
    "P18",
    "P19",
    "P20",
    "P21",
    "P22",
    "P23",
    "P24",
    "P25",
    "P26",
    "P27",
    "P28",
    "P29",
    "P30",
    "Position",
    "Reflectance",
    "loss",
]

# Fault class names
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
    # Receive JSON from Node.js
    input_data = json.loads(sys.stdin.read())

    # Check for missing features
    missing_features = [feature for feature in FEATURES if feature not in input_data]

    if missing_features:
        raise ValueError(f"Missing features: {missing_features}")

    # Create DataFrame using exact training feature order
    data = pd.DataFrame(
        [[input_data[feature] for feature in FEATURES]], columns=FEATURES
    )

    # Make prediction
    prediction = int(model.predict(data)[0])

    # Get fault name
    fault_name = CLASS_NAMES.get(prediction, "Unknown Fault")

    # Determine status
    status = "NORMAL" if prediction == 0 else "FAULT"

    # Return result
    result = {
        "predicted_class": prediction,
        "predicted_fault": fault_name,
        "signal_status": status,
    }

    print(json.dumps(result))

except Exception as e:
    print(json.dumps({"error": str(e)}))
