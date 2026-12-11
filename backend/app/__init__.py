"""MaaPath AI FastAPI Backend Package."""

# Preload tree-ensemble OpenMP runtimes before PyTorch/SentenceTransformer on macOS
# to prevent dual-libomp initialization conflicts during ML inference.
import lightgbm  # noqa: F401
import shap  # noqa: F401
import xgboost  # noqa: F401
