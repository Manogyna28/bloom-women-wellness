
from pathlib import Path
import pandas as pd

from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OrdinalEncoder
from sklearn.pipeline import Pipeline

from sklearn.ensemble import (
    RandomForestClassifier,
    ExtraTreesClassifier,
    GradientBoostingClassifier
)
from sklearn.linear_model import LogisticRegression

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    classification_report,
    confusion_matrix
)

BASE = Path(__file__).resolve().parent
DATA = BASE / "data" / "student_sleep_dataset.csv"

df = pd.read_csv(DATA)
df.columns = df.columns.str.strip()

gender_column = "2. What is your gender?"
target = "6. How would you rate the overall quality of your sleep?"

df = df[
    df[gender_column].astype(str).str.strip().str.lower() == "female"
].copy()

features = [
    "4. On average, how many hours of sleep do you get on a typical day?",
    "3. How often do you have difficulty falling asleep at night?",
    "5. How often do you wake up during the night and have trouble falling back asleep?",
    "11. How often do you use electronic devices (e.g., phone, computer) before going to sleep?",
    "14. How would you describe your stress levels related to academic workload?"
]

data = df[features + [target]].dropna().copy()
X = data[features]
y = data[target].astype(str).str.strip()

categories = [
    ["Less than 4 hours", "4-5 hours", "6-7 hours", "7-8 hours", "More than 8 hours"],
    ["Never", "Rarely (1-2 times a week)", "Sometimes (3-4 times a week)", "Often (5-6 times a week)", "Every night"],
    ["Never", "Rarely (1-2 times a week)", "Sometimes (3-4 times a week)", "Often (5-6 times a week)", "Every night"],
    ["Never", "Rarely (1-2 times a week)", "Sometimes (3-4 times a week)", "Often (5-6 times a week)", "Every night"],
    ["No stress", "Low stress", "High stress", "Extremely high stress"]
]

preprocessor = ColumnTransformer([
    ("ordinal", OrdinalEncoder(
        categories=categories,
        handle_unknown="use_encoded_value",
        unknown_value=-1
    ), features)
])

X_train, X_test, y_train, y_test = train_test_split(
    X, y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

models = {
    "Logistic Regression": LogisticRegression(
        max_iter=3000, class_weight="balanced"
    ),
    "Random Forest": RandomForestClassifier(
        n_estimators=400, min_samples_leaf=5,
        class_weight="balanced", random_state=42
    ),
    "Extra Trees": ExtraTreesClassifier(
        n_estimators=400, min_samples_leaf=5,
        class_weight="balanced", random_state=42
    ),
    "Gradient Boosting": GradientBoostingClassifier(
        random_state=42
    )
}

n_splits = min(5, int(y_train.value_counts().min()))

cv = StratifiedKFold(
    n_splits=n_splits,
    shuffle=True,
    random_state=42
)

results = []
pipelines = {}

for name, estimator in models.items():
    pipe = Pipeline([
        ("preprocessing", preprocessor),
        ("classifier", estimator)
    ])

    scores = cross_val_score(
        pipe, X_train, y_train,
        cv=cv, scoring="f1_macro"
    )

    pipe.fit(X_train, y_train)
    predictions = pipe.predict(X_test)

    results.append({
        "Model": name,
        "CV Macro F1": scores.mean(),
        "Test Accuracy": accuracy_score(y_test, predictions),
        "Test Macro F1": f1_score(
            y_test, predictions,
            average="macro", zero_division=0
        )
    })

    pipelines[name] = pipe

results_df = pd.DataFrame(results).sort_values(
    "CV Macro F1", ascending=False
)

best_name = results_df.iloc[0]["Model"]
best_predictions = pipelines[best_name].predict(X_test)

print("\nSLEEP QUALITY MODEL COMPARISON")
print(results_df.to_string(index=False))

print("\nSELECTED MODEL:", best_name)

print("\nACCURACY:",
      accuracy_score(y_test, best_predictions))

print("MACRO PRECISION:",
      precision_score(y_test, best_predictions,
                      average="macro", zero_division=0))

print("MACRO RECALL:",
      recall_score(y_test, best_predictions,
                   average="macro", zero_division=0))

print("MACRO F1:",
      f1_score(y_test, best_predictions,
               average="macro", zero_division=0))

print("\nCLASSIFICATION REPORT")
print(classification_report(
    y_test, best_predictions, zero_division=0
))

labels = sorted(y.unique())

print("\nCONFUSION MATRIX")
print("Class order:", labels)
print(confusion_matrix(
    y_test, best_predictions, labels=labels
))

print("\nEvaluation completed. No existing model files were changed.")
