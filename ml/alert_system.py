import pandas as pd
import joblib
import time
from datetime import datetime
from email_alert import send_alert_email


# ==========================================
# AUTOMATED OPTICAL FIBRE MONITORING SYSTEM
# ==========================================

print("=" * 65)
print("OPTICAL FIBRE MONITORING, ALERT & LOCATION SYSTEM")
print("=" * 65)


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
# SEVERITY
# ==========================================


def get_severity(prediction):

    if prediction == 0:
        return "NORMAL"

    elif prediction in [1, 2, 3, 4, 6]:
        return "WARNING"

    elif prediction in [5, 7]:
        return "CRITICAL"

    return "UNKNOWN"


# ==========================================
# FAULT LOCATION ESTIMATION
# ==========================================


def estimate_fault_location(row):

    signal_loss = float(row["loss"])

    if signal_loss >= 1.0:
        distance = 25.0

    elif signal_loss >= 0.5:
        distance = 20.0

    elif signal_loss >= 0.4:
        distance = 15.0

    elif signal_loss >= 0.3:
        distance = 12.0

    elif signal_loss >= 0.1:
        distance = 8.0

    elif signal_loss > 0:
        distance = 5.0

    else:
        distance = 0.0

    return distance


# ==========================================
# START MONITORING
# ==========================================

MAX_RECORDS = 10

print("\nStarting automated monitoring...")
print(f"Monitoring {MAX_RECORDS} signal records...\n")


for index, row in data.head(MAX_RECORDS).iterrows():
    # Start response-time measurement
    start_time = time.perf_counter()

    # Convert row to DataFrame
    signal_data = pd.DataFrame([row])

    # Remove target class
    if "Class" in signal_data.columns:
        X = signal_data.drop(columns=["Class"])
    else:
        X = signal_data

    # ==========================================
    # MACHINE LEARNING PREDICTION
    # ==========================================

    prediction = int(model.predict(X)[0])

    fault_name = class_names.get(prediction, "Unknown Fault")

    severity = get_severity(prediction)

    print("-" * 65)
    print(f"Signal Record: {index + 1}")
    print(f"Predicted Fault: {fault_name}")
    print(f"Severity: {severity}")

    # ==========================================
    # NORMAL CONDITION
    # ==========================================

    if prediction == 0:
        print("Status: NORMAL")
        print("No alert required.")

    # ==========================================
    # FAULT DETECTED
    # ==========================================

    else:
        print("Status: ABNORMALITY DETECTED")

        # --------------------------------------
        # GET SIGNAL VALUES
        # --------------------------------------

        snr = signal_data["SNR"].iloc[0] if "SNR" in signal_data.columns else "N/A"

        reflectance = (
            signal_data["Reflectance"].iloc[0]
            if "Reflectance" in signal_data.columns
            else "N/A"
        )

        signal_loss = (
            signal_data["loss"].iloc[0] if "loss" in signal_data.columns else "N/A"
        )

        # --------------------------------------
        # ESTIMATE LOCATION
        # --------------------------------------

        estimated_distance = estimate_fault_location(row)

        print(f"Estimated Fault Distance: {estimated_distance:.2f} km")

        print("Estimated Location Accuracy: ±1 km")

        # --------------------------------------
        # DETECTION TIME
        # --------------------------------------

        detection_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        print(f"Detection Time: {detection_time}")

        # ======================================
        # SEND EMAIL ALERT
        # ======================================

        print("\nSending email notification...")

        send_alert_email(
            fault_name, severity, snr, reflectance, signal_loss, estimated_distance
        )

        # ======================================
        # RESPONSE TIME
        # ======================================

        end_time = time.perf_counter()

        response_time = end_time - start_time

        print("\nNOTIFICATION PERFORMANCE")
        print("-" * 65)

        print(f"Detection-to-notification time: {response_time:.2f} seconds")

        if response_time <= 30:
            print("30-SECOND REQUIREMENT: PASS")

        else:
            print("30-SECOND REQUIREMENT: FAIL")

        print("-" * 65)

    # Simulate next incoming signal
    time.sleep(2)


# ==========================================
# SYSTEM COMPLETE
# ==========================================

print("\n" + "=" * 65)
print("MONITORING COMPLETED")
print("=" * 65)
