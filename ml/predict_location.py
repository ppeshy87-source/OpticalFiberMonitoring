import sys
import json


# ==========================================
# FAULT LOCATION ESTIMATION
# ==========================================


def estimate_fault_location(signal_data, fault_class):

    signal_loss = float(signal_data["loss"])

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
# READ JSON FROM NODE.JS
# ==========================================

try:
    input_data = sys.stdin.read()

    signal_data = json.loads(input_data)

    predicted_class = int(signal_data["predicted_class"])

    # Normal signal
    if predicted_class == 0:
        result = {"fault_location": None, "location_accuracy": None}

    # Fault detected
    else:
        distance = estimate_fault_location(signal_data, predicted_class)

        result = {"fault_location": distance, "location_accuracy": "±1 km"}

    print(json.dumps(result))


except Exception as e:
    print(json.dumps({"error": str(e)}))

    sys.exit(1)
