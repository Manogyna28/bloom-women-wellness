
import pandas as pd
import numpy as np

from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.ensemble import RandomForestClassifier

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    classification_report,
    confusion_matrix
)

# Load the same cleaned dataset
df = pd.read_csv("data/menstrual_cleaned.csv")

features = [
    "cramps_ord",
    "headaches_ord",
    "fatigue_ord",
    "bloating_ord",
    "moodswing_ord",
    "sorebreasts_ord",
    "foodcravings_ord"
]

X = df[features]

encoder = LabelEncoder()
y = encoder.fit_transform(df["phase"])

# Same train-test split as original training script
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.2,
    random_state=42,
    stratify=y
)

# Recreate the selected Random Forest pipeline
model = Pipeline([
    ("imputer", SimpleImputer(strategy="median")),
    ("scaler", StandardScaler()),
    ("classifier", RandomForestClassifier(
        n_estimators=100,
        random_state=42,
        class_weight="balanced"
    ))
])

model.fit(X_train, y_train)
predictions = model.predict(X_test)

print("\nMENSTRUAL MODEL EVALUATION")
print("--------------------------")

print("Accuracy:", accuracy_score(y_test, predictions))
print("Precision:", precision_score(
    y_test, predictions, average="macro", zero_division=0
))
print("Recall:", recall_score(
    y_test, predictions, average="macro", zero_division=0
))
print("Macro F1:", f1_score(
    y_test, predictions, average="macro", zero_division=0
))

print("\nCLASSIFICATION REPORT")
print(classification_report(
    y_test,
    predictions,
    labels=np.arange(len(encoder.classes_)),
    target_names=encoder.classes_,
    zero_division=0
))

print("\nCONFUSION MATRIX")
print("Class order:", list(encoder.classes_))
print(confusion_matrix(
    y_test,
    predictions,
    labels=np.arange(len(encoder.classes_))
))
