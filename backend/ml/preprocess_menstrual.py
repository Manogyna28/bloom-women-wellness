
import pandas as pd

# Load original dataset
df = pd.read_csv("data/menstrual_dataset.csv")

print("Original shape:", df.shape)

# Treat impossible daily sleep durations as missing
df.loc[df["sleep_minutes"] > 1440, "sleep_minutes"] = pd.NA

# Treat zero or negative heart rate as missing
df.loc[df["resting_hr"] <= 0, "resting_hr"] = pd.NA

# Check unusual temperature values without deleting them
print("\nVery low wrist temperature values:")
print((df["wrist_temp_delta"] < -5).sum())

# Display missing values after quality handling
print("\nMissing values after cleaning:")
print(df.isnull().sum())

# Save cleaned dataset
df.to_csv("data/menstrual_cleaned.csv", index=False)

print("\nCleaned dataset saved successfully!")
print("Final shape:", df.shape)
