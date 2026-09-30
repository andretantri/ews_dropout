"""
POST /api/predict        — Prediksi satu mahasiswa
POST /api/predict/batch  — Prediksi batch
"""
from fastapi import APIRouter, HTTPException
from app.core.model_store import model_store
from app.ml.preprocessor import preprocess_single, get_recommendations
from app.schemas.predict import (
    PredictionRequest,
    PredictionResponse,
    PredictionDetail,
    BatchPredictionRequest,
    BatchPredictionResponse,
)

router = APIRouter()


@router.post("/predict", response_model=PredictionResponse)
async def predict(req: PredictionRequest):
    """
    Prediksi risiko dropout satu mahasiswa.

    Perhitungan sesuai AWEL_PSO_Manual di perhitungan.xlsx:
      P_dropout = w_NB_norm * P_NB + w_KNN_norm * P_KNN + w_DT_norm * P_DT
      (bobot ternormalisasi agar sum=1)

    Risk Level:
      - High Risk   : P_dropout >= 0.70
      - Medium Risk : P_dropout >= 0.40
      - Low Risk    : P_dropout < 0.40
    """
    model = model_store.get_model_or_raise()

    # Preprocess (nilai hilang diimputasi median training, bukan 0)
    feature_dict = req.to_feature_dict()
    X = preprocess_single(feature_dict, model.feature_names, model.feature_defaults)

    # Predict
    result = model.predict_single(X)

    # Generate rekomendasi
    recs = get_recommendations(result["risk_level"], result["probability_dropout"], feature_dict)

    return PredictionResponse(
        prediction=          result["prediction"],
        probability_dropout= result["probability_dropout"],
        probability_graduate=result["probability_graduate"],
        risk_level=          result["risk_level"],
        threshold=           result["threshold"],
        recommendation=      recs,
        model_version=       result["model_version"],
        detail=PredictionDetail(
            nb_probability=      result["detail"]["nb_probability"],
            knn_probability=     result["detail"]["knn_probability"],
            dt_probability=      result["detail"]["dt_probability"],
            weights_normalized=  result["detail"]["weights_normalized"],
            weights_raw=         result["detail"]["weights_raw"],
            formula=             result["detail"]["formula"],
        ),
        student_nim=  req.student_nim,
        student_nama= req.student_nama,
    )


@router.post("/predict/batch", response_model=BatchPredictionResponse)
async def predict_batch(req: BatchPredictionRequest):
    """
    Prediksi batch — hingga 500 mahasiswa sekaligus.
    Berguna untuk prediksi massal dari tabel students.
    """
    model = model_store.get_model_or_raise()

    results = []
    high = medium = low = 0

    for record in req.records:
        feature_dict = record.to_feature_dict()
        X = preprocess_single(feature_dict, model.feature_names, model.feature_defaults)
        res = model.predict_single(X)
        recs = get_recommendations(res["risk_level"], res["probability_dropout"], feature_dict)

        resp = PredictionResponse(
            prediction=          res["prediction"],
            probability_dropout= res["probability_dropout"],
            probability_graduate=res["probability_graduate"],
            risk_level=          res["risk_level"],
            threshold=           res["threshold"],
            recommendation=      recs,
            model_version=       res["model_version"],
            detail=PredictionDetail(
                nb_probability=     res["detail"]["nb_probability"],
                knn_probability=    res["detail"]["knn_probability"],
                dt_probability=     res["detail"]["dt_probability"],
                weights_normalized= res["detail"]["weights_normalized"],
                weights_raw=        res["detail"]["weights_raw"],
                formula=            res["detail"]["formula"],
            ),
            student_nim=  record.student_nim,
            student_nama= record.student_nama,
        )
        results.append(resp)

        if res["risk_level"] == "High Risk":
            high += 1
        elif res["risk_level"] == "Medium Risk":
            medium += 1
        else:
            low += 1

    return BatchPredictionResponse(
        total=len(results),
        results=results,
        summary={
            "high_risk":   high,
            "medium_risk": medium,
            "low_risk":    low,
            "dropout_predicted": sum(1 for r in results if r.prediction == "Dropout"),
            "graduate_predicted": sum(1 for r in results if r.prediction == "Graduate"),
        },
    )
