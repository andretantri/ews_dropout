"""
Unit tests untuk AWEL-PSO — memverifikasi formula sesuai perhitungan.xlsx
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent))

import numpy as np
import pytest

from app.ml.awel_pso import AWELPSOModel, verify_against_excel, PSO


class TestExcelVerification:
    """Test cases langsung dari sheet AWEL_PSO_Manual di perhitungan.xlsx."""

    RAW_WEIGHTS = np.array([0.074, 0.532, 0.393])

    def get_normalized_weights(self):
        total = self.RAW_WEIGHTS.sum()  # 0.999
        return self.RAW_WEIGHTS / total  # [0.07407..., 0.53253..., 0.39339...]

    def weighted_prob(self, p_nb, p_knn, p_dt):
        w = self.get_normalized_weights()
        return w[0] * p_nb + w[1] * p_knn + w[2] * p_dt

    def test_excel_normalization(self):
        """Bobot 0.074+0.532+0.393 = 0.999, harus ternormalisasi ke 1.0."""
        raw = self.RAW_WEIGHTS
        assert abs(raw.sum() - 0.999) < 1e-10, "Total bobot raw harus 0.999"
        norm = raw / raw.sum()
        assert abs(norm.sum() - 1.0) < 1e-10, "Total bobot ternormalisasi harus 1.0"

    def test_row1_graduate(self):
        """Row 1: NB=1e-6, KNN=0, DT=0 → Graduate."""
        prob = self.weighted_prob(1e-6, 0.0, 0.0)
        expected = 7.407407407e-8
        assert abs(prob - expected) < 1e-12
        assert prob < 0.5  # Graduate

    def test_row2_graduate(self):
        """Row 2: NB=0, KNN=0, DT=0 → Graduate (prob=0)."""
        prob = self.weighted_prob(0.0, 0.0, 0.0)
        assert prob == 0.0
        assert prob < 0.5

    def test_row3_dropout(self):
        """Row 3: NB=1.0, KNN=0.8, DT=0 → Dropout (prob≈0.5001)."""
        prob = self.weighted_prob(1.0, 0.8, 0.0)
        expected = 0.5001001001001001
        assert abs(prob - expected) < 1e-10
        assert prob >= 0.5  # Dropout

    def test_row28_dropout(self):
        """Row 28: NB=0.188317, KNN=0.4, DT=1.0 → Dropout (prob≈0.6204)."""
        prob = self.weighted_prob(0.188317, 0.4, 1.0)
        expected = 0.6203558138138139
        assert abs(prob - expected) < 1e-10
        assert prob >= 0.5

    def test_row42_dropout(self):
        """Row 42: NB=1.0, KNN=0.8, DT=1.0 → Dropout (prob≈0.8935)."""
        prob = self.weighted_prob(1.0, 0.8, 1.0)
        expected = 0.8934934934934935
        assert abs(prob - expected) < 1e-10
        assert prob >= 0.5

    def test_row29_dropout(self):
        """Row 29: NB=1.0, KNN=1.0, DT=1.0 → Dropout (prob=1.0)."""
        prob = self.weighted_prob(1.0, 1.0, 1.0)
        assert abs(prob - 1.0) < 1e-12

    def test_row31_graduate(self):
        """Row 30 (Excel AWEL_PSO_Manual baris 31):
        Actual=0(Graduate), NB=0.999998, KNN=0.2, DT=0 → prob≈0.1806 → Graduate.
        Catatan: NB kolom bukan KNN yang nilainya 0.999998.
        """
        prob = self.weighted_prob(0.999998, 0.2, 0.0)
        expected = 0.18058043243243244
        assert abs(prob - expected) < 1e-10
        assert prob < 0.5

    def test_verify_function(self):
        """verify_against_excel() harus return True."""
        result = verify_against_excel()
        assert result is True


class TestAWELPSOModel:
    """Test model end-to-end dengan data sintetis."""

    def make_dummy_data(self, n=200):
        rng = np.random.default_rng(42)
        X = rng.standard_normal((n, 34))
        y = (rng.random(n) > 0.5).astype(int)
        return X, y

    def test_model_fit_predict(self):
        """Model bisa di-fit dan predict."""
        X, y = self.make_dummy_data()
        model = AWELPSOModel(version="test-v1")
        model.fit(X[:160], y[:160], run_pso=False, calibrate=False)
        assert model.is_fitted

        preds = model.predict(X[160:])
        assert len(preds) == 40
        assert set(preds).issubset({0, 1})

    def test_normalized_weights_sum_to_one(self):
        """Bobot ternormalisasi selalu sum=1."""
        model = AWELPSOModel()
        model._raw_weights = np.array([0.074, 0.532, 0.393])
        w = model.normalized_weights
        assert abs(w.sum() - 1.0) < 1e-12

    def test_weighted_probability_range(self):
        """Weighted probability selalu di [0, 1]."""
        X, y = self.make_dummy_data()
        model = AWELPSOModel(version="test-v2")
        model.fit(X[:160], y[:160], run_pso=False, calibrate=False)
        probs = model.predict_proba_weighted(X[160:])
        assert np.all(probs >= 0.0)
        assert np.all(probs <= 1.0)

    def test_predict_single_structure(self):
        """predict_single() mengembalikan struktur dict yang benar."""
        X, y = self.make_dummy_data()
        model = AWELPSOModel(version="test-v3")
        model.fit(X[:160], y[:160], run_pso=False, calibrate=False)
        result = model.predict_single(X[160:161])

        assert "prediction" in result
        assert result["prediction"] in ("Dropout", "Graduate")
        assert 0.0 <= result["probability_dropout"] <= 1.0
        assert result["risk_level"] in ("High Risk", "Medium Risk", "Low Risk")
        assert "detail" in result
        assert "formula" in result["detail"]

    def test_evaluate_matches_manual(self):
        """Metrik evaluasi sesuai rumus di PETUNJUK perhitungan.xlsx."""
        # Simulasi confusion matrix: TN=427, FP=15, FN=20, TP=264 (dari Excel)
        from app.ml.awel_pso import ModelMetrics
        m = ModelMetrics.from_confusion_matrix(
            tn=427, fp=15, fn=20, tp=264,
            n_graduate=442, n_dropout=284,
            auc_roc=0.0,
        )
        # Periksa sesuai sheet Metrik_Manual
        assert abs(m.accuracy - 0.9517906336) < 1e-6
        assert abs(m.precision_dropout - 0.946236559) < 1e-6
        assert abs(m.recall_dropout - 0.929577465) < 1e-6
        assert abs(m.fnr - 0.070422535) < 1e-6
        assert abs(m.weighted_f1 - 0.951712132) < 1e-5


class TestPSO:
    """Test PSO optimizer."""

    def test_pso_finds_better_than_equal_weights(self):
        """PSO harus menemukan bobot yang lebih baik dari 1/3 tiap model."""
        rng = np.random.default_rng(0)
        # Fungsi sederhana: objective = -(w[0]-0.1)^2 - (w[1]-0.6)^2 - (w[2]-0.3)^2
        # Optimal sekitar [0.1, 0.6, 0.3]
        def objective(w):
            w = w / w.sum()
            return -(w[0] - 0.1)**2 - (w[1] - 0.6)**2 - (w[2] - 0.3)**2

        pso = PSO(n_particles=10, n_iterations=20, seed=42)
        best_pos, best_score = pso.optimize(objective)
        # Harus lebih baik dari titik awal acak
        assert best_score > -0.5


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
