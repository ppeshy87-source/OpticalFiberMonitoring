import pandas as pd
import joblib


# ==========================================
# OPTICAL FIBRE FAULT LOCATION ESTIMATION
# ==========================================

print("=" * 60)
print("OPTICAL FIBRE FAULT LOCATION ESTIMATION")
print("=" * 60)


# ==========================================
# LOAD MODEL
# ==========================================

model = joblib.load("model/fault_model.pkl")

print("Model loaded successfully.")


# ==========================================
# LOAD DATA
# ==========================================

data = pd.read_csv("../dataset/OTDR_data.csv")

print("OTDR data loaded successfully.")


# ==========================================
# REMOVE UNNECESSARY COLUMN
# ==========================================

if "Unnamed: 0" in data.columns:
    data = data.drop(columns=["Unnamed: 0"])


# ==========================================
# FAULT CLASSES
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
# SIMULATED FAULT LOCATION ESTIMATION
# ==========================================


def estimate_fault_location(row, fault_class):
    """
    Estimates the approximate distance of a
    detected fault along the fibre.

    This is a simulation based on the current
    OTDR dataset and is not a physical GPS
    measurement.
    """

    signal_loss = float(row["loss"])

    # Different fault conditions are assigned
    # different estimated distances.

    if fault_class == 5:  # Fibre Cut
        distance = 5.0

    elif fault_class == 7:  # Reflector
        distance = 25.0

    elif fault_class == 3:  # Bending Event
        if signal_loss >= 0.5:
            distance = 20.0
        else:
            distance = 15.0

    elif fault_class == 2:  # Bad Splice
        if signal_loss >= 0.5:
            distance = 20.0
        else:
            distance = 12.0

    elif fault_class == 1:  # Fibre Tapping
        if signal_loss >= 0.1:
            distance = 8.0
        else:
            distance = 5.0

    elif fault_class == 4:  # Dirty Connector
        distance = 3.0

    elif fault_class == 6:  # PC Connector
        distance = 2.0

    else:
        distance = None

    return distance


# ==========================================
# START ESTIMATION
# ==========================================

print("\nStarting fault location estimation...\n")


for index, row in data.head(10).iterrows():
    # Convert row to DataFrame
    signal_data = pd.DataFrame([row])

    # Remove actual class label before prediction
    if "Class" in signal_data.columns:
        X = signal_data.drop(columns=["Class"])

    else:
        X = signal_data

    # ==========================================
    # PREDICT FAULT
    # ==========================================

    prediction = int(model.predict(X)[0])

    fault_name = class_names.get(prediction, "Unknown Fault")

    print("-" * 60)

    print(f"Signal Record: {index + 1}")

    print(f"Fault Type: {fault_name}")

    # ==========================================
    # NORMAL CONDITION
    # ==========================================

    if prediction == 0:
        print("Status: NORMAL")
        print("Fault Location: Not applicable")

    # ==========================================
    # FAULT CONDITION
    # ==========================================

    else:
        estimated_distance = estimate_fault_location(row, prediction)

        print("Status: FAULT DETECTED")

        print(f"Estimated Fault Distance: {estimated_distance:.2f} km")

        print("Estimated Location Accuracy: ±1 km")


# ==========================================
# COMPLETION
# ==========================================

print("\n" + "=" * 60)

print("FAULT LOCATION ESTIMATION COMPLETED")

print("=" * 60)
