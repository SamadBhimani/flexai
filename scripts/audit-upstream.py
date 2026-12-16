"""Inspect upstream files without importing unlicensed application modules."""

import argparse, hashlib, json, statistics, subprocess, zipfile
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument("repository", type=Path)
p.add_argument("--output", type=Path, required=True)
args = p.parse_args()
root = args.repository
models = []
for file in sorted(root.rglob("*.keras")):
    with zipfile.ZipFile(file) as archive:
        config = json.loads(archive.read("config.json"))
        layers = config["config"].get("layers", [])
        models.append(
            {
                "path": str(file.relative_to(root)),
                "bytes": file.stat().st_size,
                "sha256": hashlib.sha256(file.read_bytes()).hexdigest(),
                "architecture": config["class_name"],
                "input_shapes": [
                    layer["config"].get("batch_shape")
                    for layer in layers
                    if layer["class_name"] == "InputLayer"
                ],
            }
        )
metrics = [json.loads(file.read_text()) for file in root.rglob("*_meta.json")]
mae = [x["test_mae_0_10"] for x in metrics if "test_mae_0_10" in x]
try:
    commit = subprocess.check_output(
        ["git", "-C", str(root), "rev-parse", "HEAD"],
        stderr=subprocess.DEVNULL,
        text=True,
    ).strip()
except subprocess.CalledProcessError:
    commit = None
result = dict(
    repository="https://github.com/AhmedAly0/AI-Virtual-Coach",
    commit=commit,
    license_files=[str(x.relative_to(root)) for x in root.glob("*LICENSE*")],
    models=models,
    assessment_metadata_count=len(metrics),
    upstream_reported_assessment_mae=(
        dict(mean=statistics.mean(mae), minimum=min(mae), maximum=max(mae))
        if mae
        else None
    ),
    pose_assets=[str(x.relative_to(root)) for x in root.rglob("*.task")],
    dataset_video_count=sum(
        1 for x in root.rglob("*") if x.suffix.lower() in [".mp4", ".mov", ".avi"]
    ),
    independent_accuracy=None,
    independent_latency=None,
    limitations="Static inspection only. Upstream metrics are not independently reproduced. No dataset or license grant bundled.",
)
args.output.parent.mkdir(parents=True, exist_ok=True)
args.output.write_text(json.dumps(result, indent=2))
print(f"Inspected {len(models)} model archives; report: {args.output}")
