import pandas as pd
import joblib

# ==========================================
# LOAD THE TRAINED MODEL
# ==========================================

model = joblib.load("model/fault_model.pkl")

print("Model loaded successfully.")


# ==========================================
# LOAD THE DATA TO BE PREDICTED
# ==========================================

data = pd.read_csv("../dataset/OTDR_data.csv")

print("Data loaded successfully.")


# ==========================================
# REMOVE UNNECESSARY COLUMN
# ==========================================

if "Unnamed: 0" in data.columns:
    data = data.drop(columns=["Unnamed: 0"])


# ==========================================
# KEEP ONLY THE INPUT FEATURES
# ==========================================

if "Class" in data.columns:
    X = data.drop(columns=["Class"])
else:
    X = data


# ==========================================
# MAKE PREDICTIONS
# ==========================================

predictions = model.predict(X).astype(int)


# ==========================================
# FAULT CLASS NAMES
# ==========================================

class_names = {
    0: "Normal / No Fault",
    1: "Fibre Tapping",
    2: "Bad Splice",
    3: "Bending Event",
    4: "Dirty Connector",
    5: "Fibre Cut",
    6: "PC Connector",
    7: "Reflector",
}


# ==========================================
# DISPLAY THE FIRST 10 PREDICTIONS
# ==========================================

print("\nFirst 10 Predictions:\n")

for i, prediction in enumerate(predictions[:10], start=1):
    fault_name = class_names.get(prediction, "Unknown Fault")

    print(f"Record {i}")
    print(f"Predicted Class: {prediction}")
    print(f"Fault Type: {fault_name}")
    print("-" * 30)
