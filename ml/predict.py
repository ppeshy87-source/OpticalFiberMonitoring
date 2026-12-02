import pandas as pd

data = pd.read_csv("../dataset/OTDR_data.csv")

if "Unnamed: 0" in data.columns:
    data = data.drop(columns=["Unnamed: 0"])

if "Class" in data.columns:
    X = data.drop(columns=["Class"])
else:
    X = data

print("Number of features:", len(X.columns))
print("Features:")
print(X.columns.tolist())
