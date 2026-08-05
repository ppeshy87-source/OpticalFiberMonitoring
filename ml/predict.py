import pandas as pd
import joblib

# Load trained model
model = joblib.load("model/fault_model.pkl")

# Load new data
data = pd.read_csv("../dataset/OTDR_data.csv")

# Remove unnecessary column
if "Unnamed: 0" in data.columns:
    data = data.drop(columns=["Unnamed: 0"])

# Keep only features
if "Class" in data.columns:
    X = data.drop(columns=["Class"])
else:
    X = data

# Predict
predictions = model.predict(X)

print("First 10 Predictions:")
print(predictions[:10])
