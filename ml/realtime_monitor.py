import pandas as pd
import joblib
import time

# ==========================================
# REAL-TIME OPTICAL FIBRE MONITORING SYSTEM
# ==========================================

print("=" * 55)
print("REAL-TIME OPTICAL FIBRE MONITORING SYSTEM")
print("=" * 55)


# ==========================================
# LOAD TRAINED MODEL
# ==========================================

model = joblib.load("model/fault_model.pkl")

print("Model loaded successfully.")


# ==========================================
# LOAD SIMULATED OTDR SIGNAL DATA
# ==========================================

data = pd.read_csv("../dataset/OTDR_data.csv")

print("OTDR signal data loaded successfully.")


# ==========================================
# REMOVE UNNECESSARY COLUMN
# ==========================================

if "Unnamed: 0" in data.columns:
    data = data.drop(columns=["Unnamed: 0"])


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
# SEVERITY LEVEL
# ==========================================


def get_status(prediction):

    if prediction == 0:
        return "NORMAL"

    elif prediction in [1, 2, 3, 4, 6]:
        return "WARNING"

    elif prediction in [5, 7]:
        return "CRITICAL"

    else:
        return "UNKNOWN"


# ==========================================
# NUMBER OF RECORDS FOR DEMONSTRATION
# ==========================================

MAX_RECORDS = 30


# ==========================================
# START REAL-TIME MONITORING
# ==========================================

print("\nStarting simulated real-time monitoring...")
print(f"Monitoring {MAX_RECORDS} signal records.\n")


for index, row in data.head(MAX_RECORDS).iterrows():
    # Convert one signal record into a DataFrame
    signal_data = pd.DataFrame([row])

    # Remove Class column because it is the target label
    if "Class" in signal_data.columns:
        X = signal_data.drop(columns=["Class"])
    else:
        X = signal_data

    # Make prediction
    prediction = int(model.predict(X)[0])

    # Get fault name and severity status
    fault_name = class_names.get(prediction, "Unknown Fault")
    status = get_status(prediction)

    # ==========================================
    # DISPLAY MONITORING RESULT
    # ==========================================

    print("-" * 55)
    print(f"SIGNAL RECORD: {index + 1}")

    print("\nSIGNAL MEASUREMENTS:")

    if "SNR" in signal_data.columns:
        print(f"  SNR: {signal_data['SNR'].iloc[0]:.4f}")

    if "Reflectance" in signal_data.columns:
        print(f"  Reflectance: {signal_data['Reflectance'].iloc[0]:.4f}")

    if "loss" in signal_data.columns:
        print(f"  Signal Loss: {signal_data['loss'].iloc[0]:.4f}")

    print("\nANALYSIS RESULT:")
    print(f"  Predicted Class: {prediction}")
    print(f"  Fault Type: {fault_name}")
    print(f"  System Status: {status}")

    print("-" * 55)

    # Simulate real-time arrival of the next signal record
    time.sleep(2)


# ==========================================
# MONITORING COMPLETE
# ==========================================

print("\n" + "=" * 55)
print("SIMULATED REAL-TIME MONITORING COMPLETED")
print(f"{MAX_RECORDS} signal records were successfully analyzed.")
print("=" * 55)
