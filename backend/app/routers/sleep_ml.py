
from pathlib import Path
import joblib
import pandas as pd
import json

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(tags=["Sleep ML"])

MODEL_DIR = (
    Path(__file__).resolve().parents[2]
    / "ml"
    / "models"
)

# --------------------------------------------------
# ORIGINAL SLEEP MODEL (KEPT UNCHANGED)
# --------------------------------------------------

MODEL_PATH = MODEL_DIR / "sleep_model.joblib"

model = joblib.load(MODEL_PATH)


class SleepInput(BaseModel):
    age: float = Field(ge=27, le=59)
    sleep_duration: float = Field(ge=5.8, le=8.5)
    physical_activity: float = Field(ge=30, le=90)
    stress_level: float = Field(ge=3, le=8)


@router.post("/predict")
def predict_sleep(data: SleepInput):
    try:
        features = pd.DataFrame(
            [[
                data.age,
                data.sleep_duration,
                data.physical_activity,
                data.stress_level,
            ]],
            columns=[
                "Age",
                "Sleep Duration",
                "Physical Activity Level",
                "Stress Level",
            ],
        )

        prediction = int(model.predict(features)[0])
        probabilities = model.predict_proba(features)[0]

        classes = list(model.classes_)
        confidence = float(
            probabilities[classes.index(prediction)]
        )

        return {
            "prediction": (
                "likely_good" if prediction == 1
                else "likely_lower"
            ),
            "estimated_confidence": confidence,
        }

    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


# --------------------------------------------------
# FEMALE-ONLY SLEEP QUALITY MODEL V1
# --------------------------------------------------

STUDENT_MODEL_PATH = MODEL_DIR / "student_sleep_female_v1.joblib"
STUDENT_INFO_PATH = MODEL_DIR / "student_sleep_female_v1_info.json"

student_sleep_model = joblib.load(STUDENT_MODEL_PATH)

with open(STUDENT_INFO_PATH, "r", encoding="utf-8") as file:
    student_sleep_info = json.load(file)


class StudentSleepInput(BaseModel):
    sleep_duration: str
    difficulty_falling_asleep: str
    night_waking: str
    screen_usage: str
    academic_stress: str


@router.post("/predict-sleep-quality")
def predict_student_sleep(data: StudentSleepInput):
    try:
        features = pd.DataFrame([{
            "4. On average, how many hours of sleep do you get on a typical day?":
                data.sleep_duration,

            "3. How often do you have difficulty falling asleep at night?":
                data.difficulty_falling_asleep,

            "5. How often do you wake up during the night and have trouble falling back asleep?":
                data.night_waking,

            "11. How often do you use electronic devices (e.g., phone, computer) before going to sleep?":
                data.screen_usage,

            "14. How would you describe your stress levels related to academic workload?":
                data.academic_stress,
        }])

        prediction = student_sleep_model["pipeline"].predict(features)[0]

        return {
            "prediction": str(prediction),
            "model": student_sleep_model["selected_model"],
            "gender_filter": "Female",
            "experimental": True,
            "test_accuracy": student_sleep_info["test_accuracy"],
            "test_macro_f1": student_sleep_info["test_macro_f1"],
            "message": (
                "Experimental educational estimate only. "
                "Not a medical diagnosis."
            )
        }

    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


# --------------------------------------------------
# FEMALE-ONLY STRESS PREDICTION MODEL V2
# --------------------------------------------------

STRESS_MODEL_PATH = MODEL_DIR / "female_stress_model_v2.joblib"
STRESS_INFO_PATH = MODEL_DIR / "female_stress_model_v2_info.json"

stress_v2_model = joblib.load(STRESS_MODEL_PATH)

with open(STRESS_INFO_PATH, "r", encoding="utf-8") as file:
    stress_v2_info = json.load(file)


class StressV2Input(BaseModel):
    year_of_study: str = Field(min_length=1)

    difficulty_falling_asleep: str = Field(min_length=1)

    sleep_duration: str = Field(min_length=1)

    night_waking: str = Field(min_length=1)

    sleep_quality: str = Field(min_length=1)

    screen_usage: str = Field(min_length=1)

    caffeine_use: str = Field(min_length=1)

    physical_activity: str = Field(min_length=1)


@router.post("/predict-stress")
def predict_stress_v2(data: StressV2Input):
    try:
        features = pd.DataFrame([{
            "1. What is your year of study?":
                data.year_of_study,

            "3. How often do you have difficulty falling asleep at night?":
                data.difficulty_falling_asleep,

            "4. On average, how many hours of sleep do you get on a typical day?":
                data.sleep_duration,

            "5. How often do you wake up during the night and have trouble falling back asleep?":
                data.night_waking,

            "6. How would you rate the overall quality of your sleep?":
                data.sleep_quality,

            "11. How often do you use electronic devices (e.g., phone, computer) before going to sleep?":
                data.screen_usage,

            "12. How often do you consume caffeine (coffee, energy drinks) to stay awake or alert?":
                data.caffeine_use,

            "13. How often do you engage in physical activity or exercise?":
                data.physical_activity,
        }])

        prediction = stress_v2_model["pipeline"].predict(features)[0]

        return {
            "prediction": str(prediction),
            "model": stress_v2_model["selected_model"],
            "version": "V2",
            "gender_filter": "Female",
            "experimental": True,
            "cv_macro_f1": stress_v2_info["cv_macro_f1_mean"],
            "test_accuracy": stress_v2_info["test_accuracy"],
            "test_macro_f1": stress_v2_info["test_macro_f1"],
            "message": (
                "Experimental academic workload stress estimate only. "
                "Not a mental health diagnosis."
            )
        }

    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))
