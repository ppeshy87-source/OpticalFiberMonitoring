import pandas as pd
import matplotlib.pyplot as plt

# Load dataset
data = pd.read_csv("../dataset/OTDR_data.csv")

# Remove unnecessary index column
data = data.drop(columns=["Unnamed: 0"])

# Plot class distribution
class_counts = data["Class"].value_counts().sort_index()

plt.figure(figsize=(8, 5))
class_counts.plot(kind="bar")
plt.title("Distribution of Optical Fibre Fault Classes")
plt.xlabel("Class")
plt.ylabel("Number of Samples")
plt.xticks(rotation=0)
plt.tight_layout()
plt.show()
