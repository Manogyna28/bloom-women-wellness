
from pathlib import Path
import joblib
import pandas as pd

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter(
    prefix="/ml/menstrual",
    tags=["Menstrual ML"]
)

# Load the symptom-based model
ML_DIR = Path(__file__).resolve().parents[2] / "ml"

model = joblib.load(ML_DIR / "menstrual_symptom_model.pkl")
encoder = joblib.load(ML_DIR / "menstrual_symptom_encoder.pkl")
features = joblib.load(ML_DIR / "menstrual_symptom_features.pkl")


# Receive the 7 symptoms from Cycle.jsx
class MenstrualInput(BaseModel):
    cramps_ord: float = 0
    headaches_ord: float = 0
    fatigue_ord: float = 0
    bloating_ord: float = 0
    moodswing_ord: float = 0
    sorebreasts_ord: float = 0
    foodcravings_ord: float = 0



@router.post("/predict")
def predict_menstrual_phase(data: MenstrualInput):
    try:
        input_data = pd.DataFrame(
            [[getattr(data, feature) for feature in features]],
            columns=features
        )

        print("Received symptoms:", input_data.to_dict(orient="records"))

        prediction = model.predict(input_data)[0]
        probabilities = model.predict_proba(input_data)[0]

        phase = encoder.inverse_transform([prediction])[0]

        print("Predicted class:", phase)
        print(
            "Class probabilities:",
            dict(zip(encoder.classes_, probabilities))
        )

        return {
            "predicted_phase": phase,
            "message": "Symptom-based menstrual phase prediction completed"
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
